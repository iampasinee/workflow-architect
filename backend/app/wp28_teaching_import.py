"""Review explicit Section numbers and instructor identities before a teaching import."""

import csv
import re
from collections import defaultdict
from io import StringIO
from pathlib import PurePath
from uuid import UUID
from zipfile import BadZipFile

from defusedxml.common import DefusedXmlException
from fastapi import APIRouter, Request
from openpyxl.utils.exceptions import InvalidFileException
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from sqlalchemy import text
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import UploadFile
from starlette.exceptions import HTTPException

from app.import_batches import finalize_review, get_review, store_preview
from app.observability import problem
from app.wp23_models import faculty
from app.wp25_academic import AcademicError, active_path, get
from app.wp25_routes import admin_operation, audit
from app.wp26_import import FILE_LIMIT, Commit, bounded, digest_file, spreadsheet
from app.wp26_masters import period
from app.wp27_catalog import CourseInput, Semester, save
from app.wp28_sections import ensure_period, insert_section

router = APIRouter(prefix="/api/v1/teaching/imports", tags=["Teaching plan imports"])
KIND = "teaching_plan"
REQUIRED = {"courseCode", "courseName", "sectionNumber", "primaryTeacherEmail"}


class Scope(BaseModel):
    model_config = ConfigDict(extra="forbid")
    academicYear: int = Field(ge=2500, le=2999)
    semester: Semester
    createMissing: bool
    facultyId: UUID | None = None


def clean(value):
    return value.strip() if isinstance(value, str) else ""


def read(data, filename):
    if not data or len(data) > FILE_LIMIT:
        raise AcademicError(413, "IMPORT_FILE_SIZE")
    try:
        extension = PurePath(filename).suffix.lower()
        if extension == ".csv":
            decoded = data.decode("utf-8-sig")
            if "\0" in decoded:
                raise ValueError("NUL in import")
            table = bounded(csv.reader(StringIO(decoded, newline=""), strict=True))
        elif extension == ".xlsx":
            table = spreadsheet(data, preserve_types=True)
        else:
            raise AcademicError(415, "TEACHING_IMPORT_FORMAT_UNSUPPORTED")
    except (
        ValueError,
        csv.Error,
        BadZipFile,
        InvalidFileException,
        DefusedXmlException,
        KeyError,
        IndexError,
        TypeError,
        OSError,
        RecursionError,
    ):
        raise AcademicError(422, "INVALID_IMPORT_TABLE") from None
    if not 1 < len(table) <= 501:
        raise AcademicError(422, "IMPORT_LIMIT_EXCEEDED")
    headers = [clean(cell) for cell in table[0]]
    if not REQUIRED <= set(headers) <= REQUIRED | {"coTeacherEmails"} or len(set(headers)) != len(
        headers
    ):
        raise AcademicError(422, "TEACHING_IMPORT_HEADERS_REQUIRED")
    mapping = {header: index for index, header in enumerate(headers)}
    result = []

    def value(cells, field):
        position = mapping.get(field, len(cells))
        return cells[position] if position < len(cells) else None

    for index, cells in enumerate(table[1:], 2):
        number = value(cells, "sectionNumber")
        if type(number) is int:
            number = str(number)
        digits = clean(number)
        section = int(digits) if re.fullmatch(r"[0-9]{1,10}", digits) else 0
        code = value(cells, "courseCode")
        co = value(cells, "coTeacherEmails")
        result.append(
            {
                "line": index,
                "sectionNumber": section,
                "code": clean(code).upper(),
                "name": clean(value(cells, "courseName")),
                "primary": clean(value(cells, "primaryTeacherEmail")).lower(),
                "co": [email.strip().lower() for email in clean(co).split(";")]
                if clean(co)
                else [],
                "invalidShape": len(cells) > len(headers)
                or not isinstance(code, str)
                or not isinstance(co, (str, type(None))),
            }
        )
    return result


def state(connection, scope, input_rows):
    codes = list({row["code"] for row in input_rows})
    emails = list({email for row in input_rows for email in (row["primary"], *row["co"])})
    courses = {
        row["code"]: row
        for row in connection.execute(
            text("""
        SELECT id, code, name, status, version FROM securelab.course WHERE code=ANY(:codes)
    """),
            {"codes": codes},
        ).mappings()
    }
    teachers = {
        row["email_normalized"]: row
        for row in connection.execute(
            text("""
        SELECT id, email_normalized, status, version FROM securelab.teacher_profile
        WHERE email_normalized=ANY(:emails)
    """),
            {"emails": emails},
        ).mappings()
    }
    sections = defaultdict(list)
    for assignment in connection.execute(
        text("""
        SELECT c.code, s.id, s.section_number, s.version, t.teacher_id, t.kind
        FROM securelab.section s JOIN securelab.course_period p ON p.id=s.period_id
        JOIN securelab.course c ON c.id=p.course_id
        LEFT JOIN securelab.section_teacher t ON t.section_id=s.id
        WHERE c.code=ANY(:codes) AND p.academic_year=:year AND p.semester=:semester
    """),
        {"codes": codes, "year": scope.academicYear, "semester": scope.semester},
    ).mappings():
        sections[(assignment["code"], assignment["section_number"])].append(assignment)
    return courses, teachers, sections


def review(connection, scope, input_rows):
    if scope.academicYear > period(connection)["currentAcademicYear"]:
        raise AcademicError(422, "INVALID_ACADEMIC_YEAR")
    parent = get(connection, faculty, scope.facultyId)
    can_create = scope.createMissing and active_path(connection, faculty, parent)
    courses, teachers, sections = state(connection, scope, input_rows)
    names, variants = defaultdict(set), defaultdict(set)
    for row in input_rows:
        names[row["code"]].add(row["name"])
        variants[(row["code"], row["sectionNumber"])].add(
            (row["primary"], tuple(sorted(row["co"])))
        )

    reviewed, new_sections, proposed = [], [], {}
    seen = set()
    for row in input_rows:
        code, name, number = row["code"], row["name"], row["sectionNumber"]
        key = (code, number)
        existing = courses.get(code)
        course_result = "EXISTING_COURSE_MATCH" if existing else "UNKNOWN_COURSE"
        if len(names[code]) != 1 or (existing and existing["name"] != name):
            course_result = "COURSE_IDENTITY_CONFLICT"
        members = [teachers.get(email) for email in [row["primary"], *row["co"]]]
        missing_teacher = any(not member or member["status"] != "active" for member in members)
        status, error = "NEW_SECTION", None
        if (
            row["invalidShape"]
            or not re.fullmatch(r"[A-Z0-9-]{1,20}", code)
            or not 1 <= len(name) <= 200
        ):
            status, error = "INVALID", "INVALID_COURSE"
        elif course_result == "COURSE_IDENTITY_CONFLICT":
            status, error = "INVALID", "COURSE_NAME_CONFLICT"
        elif not 1 <= number <= 2147483647:
            status, error = "INVALID", "INVALID_SECTION_NUMBER"
        elif existing and existing["status"] != "active":
            status, error = "INVALID", "INACTIVE_COURSE"
        elif missing_teacher:
            status, error = "INVALID", "INVALID_SECTION_INSTRUCTOR"
        elif len({member["id"] for member in members}) != len(members):
            status, error = "INVALID", "DUPLICATE_SECTION_INSTRUCTOR"
        elif len(variants[key]) != 1:
            status, error = "SECTION_CONFLICT", "SECTION_ASSIGNMENT_CONFLICT"
        elif sections[key] and {(item["teacher_id"], item["kind"]) for item in sections[key]} != {
            (member["id"], "co" if index else "primary") for index, member in enumerate(members)
        }:
            status, error = "SECTION_CONFLICT", "SECTION_ASSIGNMENT_CONFLICT"
        elif key in seen:
            status = "DUPLICATE_IN_FILE"
        elif sections[key]:
            status = "EXISTING_SECTION_MATCH"
        elif not existing and not can_create:
            status, error = "INVALID", "MISSING_COURSE_APPROVAL"
        else:
            if not existing:
                proposed[code] = CourseInput(
                    code=code, name=name, facultyId=scope.facultyId, status="active"
                )
            new_sections.append((code, number, [member["id"] for member in members]))
        seen.add(key)
        reviewed.append(
            {
                **row,
                "courseResult": course_result,
                "sectionResult": status,
                "unknownTeacher": missing_teacher,
                "errorCode": error,
            }
        )

    references = {
        "scope": scope.model_dump(mode="json"),
        "facultyVersion": parent["version"] if parent else None,
        "courses": sorted([str(row["id"]), row["version"]] for row in courses.values()),
        "teachers": sorted([str(row["id"]), row["version"]] for row in teachers.values()),
        "sections": sorted(
            {(str(row["id"]), row["version"]) for rows in sections.values() for row in rows}
        ),
    }
    references["sections"] = [list(item) for item in references["sections"]]
    return reviewed, new_sections, proposed, references, courses


@router.post("/preview")
async def preview(request: Request):
    denied = await run_in_threadpool(admin_operation, request, lambda _c, _a: None, write=True)
    if denied is not None:
        return denied
    try:
        async with request.form(max_files=1, max_fields=4, max_part_size=2048) as form:
            if len(form.multi_items()) != len(form) or set(form) - {
                "file",
                "academicYear",
                "semester",
                "createMissing",
                "facultyId",
            }:
                return problem(request, 422, "INVALID_REQUEST", "Invalid import fields.")
            scope = Scope.model_validate({key: form[key] for key in form if key != "file"})
            file = form.get("file")
            if not isinstance(file, UploadFile) or not file.filename:
                return problem(request, 422, "INVALID_REQUEST", "Upload one teaching plan.")
            data = await file.read(FILE_LIMIT + 1)
            normalized = await run_in_threadpool(read, data, file.filename)
    except (ValidationError, HTTPException, ValueError):
        return problem(request, 422, "INVALID_REQUEST", "Invalid import fields.")
    except AcademicError as error:
        return problem(
            request, error.status_code, error.code, "The teaching plan could not be read."
        )

    def operation(connection, actor):
        rows, _, proposed, snapshot, _ = review(connection, scope, normalized)
        batch = store_preview(
            connection,
            actor,
            KIND,
            normalized,
            snapshot,
            digest_file(data),
            not any(row["errorCode"] for row in rows),
        )
        return {**batch, "rows": rows, "proposedCount": len(proposed)}

    return await run_in_threadpool(admin_operation, request, operation, write=True)


@router.post("/commit")
def commit(request: Request, payload: Commit):
    def operation(connection, actor):
        batch = get_review(connection, actor, KIND, payload)
        expected = batch["dependency_versions"]
        if batch["state"] == "committed":
            return expected
        scope = Scope(**expected["scope"])
        try:
            outcome, sections, proposed, current, courses = review(
                connection, scope, batch["normalized_rows"]
            )
        except AcademicError:
            raise AcademicError(409, "STALE_IMPORT_PREVIEW") from None
        if current != expected or any(item["errorCode"] for item in outcome):
            raise AcademicError(409, "STALE_IMPORT_PREVIEW")
        ids = {code: row["id"] for code, row in courses.items()}
        for code, draft in proposed.items():
            ids[code] = save(connection, draft)
            audit(connection, request, actor, "course_create", "course", ids[code])
        periods = {}
        for code, number, (primary, *co_teachers) in sections:
            if code not in periods:
                periods[code] = ensure_period(
                    connection, ids[code], scope.academicYear, scope.semester
                )
            section = insert_section(connection, periods[code], number, primary, co_teachers)
            audit(connection, request, actor, "section_open", "section", section)
        connection.execute(
            text("""
            UPDATE securelab.course SET version=version+1 WHERE id=ANY(:courses)
        """),
            {"courses": [ids[code] for code in periods]},
        )
        result = {
            "createdCourses": len(proposed),
            "createdSections": len(sections),
            "skipped": len(outcome) - len(sections),
        }
        finalize_review(connection, payload.reviewToken, result)
        audit(
            connection,
            request,
            actor,
            "teaching_plan_import",
            "import_batch",
            payload.reviewToken,
            result,
        )
        return result

    return admin_operation(request, operation, write=True)

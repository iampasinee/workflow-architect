"""Faculty-scoped Course Catalog CSV preview and atomic confirmation."""

import csv
import re
from collections import defaultdict
from io import StringIO
from uuid import UUID

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, ValidationError
from sqlalchemy import text
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import UploadFile
from starlette.exceptions import HTTPException

from app.import_batches import finalize_review, get_review, store_preview
from app.observability import problem
from app.wp23_models import faculty
from app.wp25_academic import AcademicError, active_path, get
from app.wp25_routes import admin_operation, audit
from app.wp26_import import FILE_LIMIT, Commit, bounded, digest_file
from app.wp27_catalog import CourseInput, save

router = APIRouter(prefix="/api/v1/catalog/imports", tags=["Course catalog imports"])
KIND = "course_catalog"


class Scope(BaseModel):
    model_config = ConfigDict(extra="forbid")
    facultyId: UUID


def read(data, filename):
    if not data or len(data) > FILE_LIMIT:
        raise AcademicError(413, "IMPORT_FILE_SIZE")
    if not filename.lower().endswith(".csv"):
        raise AcademicError(415, "IMPORT_FORMAT_UNSUPPORTED")
    try:
        decoded = data.decode("utf-8-sig")
        if "\0" in decoded:
            raise ValueError("NUL in roster")
        table = bounded(csv.reader(StringIO(decoded, newline=""), strict=True))
    except (UnicodeError, ValueError, csv.Error):
        raise AcademicError(422, "INVALID_IMPORT_TABLE") from None
    if len(table) < 2:
        raise AcademicError(422, "EMPTY_IMPORT")
    header = [cell.strip() for cell in table[0]]
    if len(header) != 2 or set(header) != {"courseCode", "courseName"}:
        raise AcademicError(422, "COURSE_IMPORT_HEADERS_REQUIRED")
    i, j = header.index("courseCode"), header.index("courseName")
    return [
        {
            "rowNumber": line,
            "code": row[i].strip().upper() if len(row) > i else "",
            "name": row[j].strip() if len(row) > j else "",
            "invalidShape": len(row) != 2,
        }
        for line, row in enumerate(table[1:], 2)
    ]


def review(connection, scope, normalized):
    parent = get(connection, faculty, scope.facultyId)
    if not active_path(connection, faculty, parent):
        raise AcademicError(422, "INVALID_ACADEMIC_PARENT")
    codes = {row["code"] for row in normalized}
    existing = {
        row["code"]: row
        for row in connection.execute(
            text("""
            SELECT id, code, name, faculty_id, version FROM securelab.course WHERE code=ANY(:codes)
        """),
            {"codes": list(codes)},
        ).mappings()
    }
    variants = defaultdict(set)
    for row in normalized:
        if row["code"] and row["name"] and not row["invalidShape"]:
            variants[row["code"]].add(row["name"])

    seen, result, inserts = set(), [], []
    for row in normalized:
        code, name = row["code"], row["name"]
        match = existing.get(code)
        status = "NEW_VALID"
        if (
            row["invalidShape"]
            or not re.fullmatch(r"[A-Z0-9-]{1,20}", code)
            or not 1 <= len(name) <= 200
        ):
            status = "INVALID"
        elif len(variants[code]) > 1 or (
            match and (match["name"] != name or match["faculty_id"] != scope.facultyId)
        ):
            status = "CONFLICT"
        elif code in seen:
            status = "DUPLICATE_IN_FILE"
        elif match:
            status = "EXISTING_MATCH"
        else:
            inserts.append(
                CourseInput(code=code, name=name, facultyId=scope.facultyId, status="active")
            )
        seen.add(code)
        result.append(
            {
                "rowNumber": row["rowNumber"],
                "input": {
                    "code": code,
                    "name": name,
                    "facultyId": str(scope.facultyId),
                    "status": "active",
                },
                "status": status,
            }
        )
    dependency = {
        "facultyId": str(scope.facultyId),
        "facultyVersion": parent["version"],
        "courses": sorted([str(row["id"]), row["version"]] for row in existing.values()),
    }
    return result, inserts, dependency


def invalid(rows):
    return any(row["status"] in ("INVALID", "CONFLICT") for row in rows)


@router.post("/preview")
async def preview(request: Request):
    denied = await run_in_threadpool(admin_operation, request, lambda _c, _a: None, write=True)
    if denied is not None:
        return denied
    try:
        async with request.form(max_files=1, max_fields=1, max_part_size=2048) as form:
            if len(form.multi_items()) != 2 or set(form) != {"file", "facultyId"}:
                return problem(request, 422, "INVALID_REQUEST", "Invalid import fields.")
            scope = Scope.model_validate({"facultyId": form["facultyId"]})
            file = form.get("file")
            if not isinstance(file, UploadFile) or not file.filename:
                return problem(request, 422, "INVALID_REQUEST", "Upload one catalog file.")
            data = await file.read(FILE_LIMIT + 1)
            normalized = await run_in_threadpool(read, data, file.filename)
    except (ValidationError, HTTPException, ValueError):
        return problem(request, 422, "INVALID_REQUEST", "Invalid import fields.")
    except AcademicError as error:
        return problem(
            request, error.status_code, error.code, "The course catalog could not be read."
        )

    def operation(connection, actor):
        rows, _, snapshot = review(connection, scope, normalized)
        batch = store_preview(
            connection, actor, KIND, normalized, snapshot, digest_file(data), not invalid(rows)
        )
        return {**batch, "rows": rows}

    return await run_in_threadpool(admin_operation, request, operation, write=True)


@router.post("/commit")
def commit(request: Request, payload: Commit):
    def operation(connection, actor):
        batch = get_review(connection, actor, KIND, payload)
        expected = batch["dependency_versions"]
        if batch["state"] == "committed":
            return expected
        try:
            inspected, rows, current = review(
                connection, Scope(facultyId=expected["facultyId"]), batch["normalized_rows"]
            )
        except AcademicError:
            raise AcademicError(409, "STALE_IMPORT_PREVIEW") from None
        if current != expected or invalid(inspected):
            raise AcademicError(409, "STALE_IMPORT_PREVIEW")
        created = [str(save(connection, row)) for row in rows]
        result = {
            "created": len(created),
            "skipped": len(inspected) - len(created),
            "createdIds": created,
        }
        finalize_review(connection, payload.reviewToken, result)
        audit(
            connection,
            request,
            actor,
            "course_catalog_import",
            "import_batch",
            payload.reviewToken,
            {"created": result["created"], "skipped": result["skipped"]},
        )
        return result

    return admin_operation(request, operation, write=True)

"""Session-scoped Section lifecycle and roster endpoints."""

from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Query, Request, Response
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import UploadFile
from starlette.exceptions import HTTPException

from app import wp24_auth as auth
from app import wp26_import as import_files
from app import wp28_roster_import as roster_import
from app import wp28_rosters as rosters
from app.observability import problem
from app.wp23_audit import append_record
from app.wp24_routes import correlation, guarded_session, resolve_session, transact
from app.wp25_academic import AcademicError, integrity_error, require_version
from app.wp25_routes import expected_version, item_response
from app.wp26_masters import period
from app.wp26_routes import public_record
from app.wp27_catalog import Semester, Status, row_for
from app.wp28_sections import SectionNumber, ensure_period, insert_instructors

router = APIRouter(prefix="/api/v1", tags=["Section rosters"])


class SectionEdit(SectionNumber):
    courseId: UUID
    academicYear: int = Field(strict=True, ge=2500, le=2999)
    semester: Semester
    primaryTeacherId: UUID
    status: Status


class SectionStatus(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Status


class MemberBatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    action: Literal["include", "exclude"]
    studentIds: list[UUID] = Field(min_length=1, max_length=2500)


class MoveMember(BaseModel):
    model_config = ConfigDict(extra="forbid")
    studentId: UUID
    destinationSectionId: UUID
    destinationVersion: int = Field(strict=True, ge=1)


def scoped_operation(request, action, *, write=False, admin_only=False):
    def operation(connection):
        actor = (guarded_session if write else resolve_session)(connection, request)
        auth.require_password_changed(connection, actor, correlation(request))
        teacher_id = None
        if actor["role"] == "admin":
            if not auth.admin_profile(connection, actor, correlation(request)):
                return problem(request, 403, "ROLE_DENIED", "Administrator access is required.")
        elif actor["role"] == "teacher" and not admin_only:
            teacher_id = connection.scalar(
                text("""
                SELECT id FROM securelab.teacher_profile WHERE account_id=:id AND status='active'
            """),
                {"id": actor["id"]},
            )
            if teacher_id is None:
                return problem(request, 403, "ROLE_DENIED", "Instructor access is required.")
        else:
            return problem(request, 403, "ROLE_DENIED", "This role cannot access Section rosters.")
        try:
            if write:
                with connection.begin_nested():
                    return action(connection, actor, teacher_id)
            return action(connection, actor, teacher_id)
        except IntegrityError as failure:
            error = integrity_error(failure)
            if error is None:
                raise
            return problem(request, error.status_code, error.code, "Section constraint rejected.")
        except AcademicError as error:
            return problem(request, error.status_code, error.code, "Section command rejected.")

    return transact(request, operation)


def scoped_section(connection, section_id, teacher_id):
    if teacher_id is not None and not connection.scalar(
        text("""
        SELECT EXISTS (
            SELECT FROM securelab.section_teacher WHERE section_id=:id AND teacher_id=:teacher)
    """),
        {"id": section_id, "teacher": teacher_id},
    ):
        raise AcademicError(404, "SECTION_NOT_FOUND")
    return rosters.section_row(connection, section_id)


def section_view(connection, section):
    section_id = section["id"]
    assignments = (
        connection.execute(
            text("""
        SELECT teacher_id,kind FROM securelab.section_teacher
        WHERE section_id=:id ORDER BY teacher_id
    """),
            {"id": section_id},
        )
        .mappings()
        .all()
    )
    roster_overrides = rosters.overrides(connection, section_id)
    return {
        "id": str(section_id),
        "courseId": str(section["course_id"]),
        "periodId": str(section["period_id"]),
        "sectionNumber": section["section_number"],
        "academicYear": section["academic_year"],
        "semester": section["semester"],
        "version": section["version"],
        "status": section["status"],
        "rosterStatus": section["roster_status"],
        "primaryTeacherId": next(
            (str(a["teacher_id"]) for a in assignments if a["kind"] == "primary"), None
        ),
        "coTeacherIds": [str(a["teacher_id"]) for a in assignments if a["kind"] == "co"],
        "cohorts": [
            {"majorId": str(major), "admissionYear": year, "classGroupIds": [str(id) for id in ids]}
            for (_, major, year), ids in rosters.configuration(connection, section_id).items()
        ],
        "includedStudentIds": sorted(
            str(student) for student, effect in roster_overrides.items() if effect == "include"
        ),
        "excludedStudentIds": sorted(
            str(student) for student, effect in roster_overrides.items() if effect == "exclude"
        ),
    }


def section_audit(connection, request, actor, command, target, evidence=None):
    append_record(
        connection,
        command=command,
        target_kind="section",
        target_ref=str(target),
        correlation_id=correlation(request),
        actor_account_id=actor["id"],
        actor_role=actor["role"],
        principal_ref="wp28_roster",
        result="success",
        evidence=evidence or {},
    )


def exam_references(connection, section_id):
    return connection.scalar(text("SELECT to_regclass('securelab.exam') IS NOT NULL")) and (
        connection.scalar(
            text("SELECT EXISTS(SELECT FROM securelab.exam WHERE section_id=:id)"),
            {"id": section_id},
        )
    )


def check_instructors(connection, primary, co_teachers):
    ids = {primary, *co_teachers}
    if len(ids) != len(co_teachers) + 1:
        raise AcademicError(422, "DUPLICATE_SECTION_INSTRUCTOR")
    active = connection.scalar(
        text("""
        SELECT count(*) FROM securelab.teacher_profile WHERE status='active' AND id=ANY(:ids)
    """),
        {"ids": list(ids)},
    )
    if active != len(ids):
        raise AcademicError(422, "INVALID_SECTION_INSTRUCTOR")


@router.get("/sections")
def list_sections(
    request: Request,
    q: Annotated[str, Query(max_length=150)] = "",
    facultyId: UUID | None = None,
    departmentId: UUID | None = None,
    majorId: UUID | None = None,
    courseId: UUID | None = None,
    teacherId: UUID | None = None,
    year: int | None = None,
    semester: Semester | None = None,
    status: Status | None = None,
    rosterStatus: Literal["pending", "configured"] | None = None,
    order: Literal["code", "section", "year"] = "code",
    direction: Literal["asc", "desc"] = "asc",
    limit: Annotated[int, Query(ge=1, le=200)] = 10,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    def operation(connection, _actor, _teacher):
        filters = ["strpos(lower(concat_ws(' ',c.code,c.name)),lower(:q))>0"]
        params = {"q": q.strip(), "limit": limit, "offset": offset}
        for column, value in (
            ("c.faculty_id", facultyId),
            ("c.department_id", departmentId),
            ("c.id", courseId),
            ("p.academic_year", year),
            ("p.semester", semester),
            ("s.status", status),
            ("s.roster_status", rosterStatus),
        ):
            if value is not None:
                key = f"filter_{len(filters)}"
                filters.append(f"{column}=:{key}")
                params[key] = value
        if teacherId:
            filters.append("""EXISTS (SELECT FROM securelab.section_teacher t
                WHERE t.section_id=s.id AND t.teacher_id=:teacher)""")
            params["teacher"] = teacherId
        if majorId:
            filters.append("""EXISTS (SELECT FROM securelab.section_effective_members m
                JOIN securelab.student_profile st ON st.id=m.student_id
                WHERE m.section_id=s.id AND st.major_id=:major AND st.status='active')""")
            params["major"] = majorId
        source = """ FROM securelab.section s JOIN securelab.course_period p ON p.id=s.period_id
                     JOIN securelab.course c ON c.id=p.course_id WHERE """ + " AND ".join(filters)
        count = connection.scalar(text("SELECT count(*)" + source), params)
        sort = {"code": "c.code", "section": "s.section_number", "year": "p.academic_year"}[order]
        ids = connection.execute(
            text(
                "SELECT s.id"
                + source
                + f" ORDER BY {sort} {direction},s.id LIMIT :limit OFFSET :offset"
            ),
            params,
        ).scalars()
        return {"ids": [str(id) for id in ids], "filteredCount": count}

    return scoped_operation(request, operation, admin_only=True)


@router.get("/sections/{id}")
def get_section(request: Request, id: UUID):
    return scoped_operation(
        request, lambda c, _a, t: item_response(section_view(c, scoped_section(c, id, t)))
    )


@router.put("/sections/{id}")
def edit_section(request: Request, id: UUID, payload: SectionEdit):
    def operation(connection, actor, _teacher):
        previous = rosters.section_row(connection, id)
        require_version(previous, expected_version(request))
        moved = (payload.courseId, payload.academicYear, payload.semester) != (
            previous["course_id"],
            previous["academic_year"],
            previous["semester"],
        )
        course = row_for(connection, payload.courseId)
        if payload.courseId != previous["course_id"] and course["status"] != "active":
            raise AcademicError(409, "INACTIVE_COURSE")
        if payload.status == "active" and course["status"] != "active":
            raise AcademicError(409, "INACTIVE_COURSE")
        if moved and payload.academicYear > period(connection)["currentAcademicYear"]:
            raise AcademicError(422, "INVALID_ACADEMIC_YEAR")
        if moved and exam_references(connection, id):
            raise AcademicError(409, "SECTION_EXAM_REFERENCED")
        check_instructors(connection, payload.primaryTeacherId, payload.coTeacherIds)
        target = ensure_period(connection, payload.courseId, payload.academicYear, payload.semester)
        if connection.scalar(
            text("""
            SELECT EXISTS(SELECT FROM securelab.section WHERE period_id=:period
                          AND section_number=:number AND id<>:id)
        """),
            {"id": id, "period": target, "number": payload.sectionNumber},
        ):
            raise AcademicError(409, "SECTION_NUMBER_EXISTS")
        if moved and previous["roster_status"] == "configured":
            scoped = {
                **previous,
                "period_id": target,
                "faculty_id": course["facultyId"],
                "department_id": course["departmentId"],
            }
            cohorts = [
                rosters.Cohort(majorId=major, admissionYear=year, classGroupIds=groups)
                for (_, major, year), groups in rosters.configuration(connection, id).items()
            ]
            rosters.validate_cohorts(connection, scoped, cohorts)
            rosters.require_no_conflicts(connection, scoped, rosters.membership(connection, id))
        connection.execute(
            text("DELETE FROM securelab.section_teacher WHERE section_id=:id"), {"id": id}
        )
        insert_instructors(connection, id, payload.primaryTeacherId, payload.coTeacherIds)
        connection.execute(
            text("""
            UPDATE securelab.section SET period_id=:period, section_number=:number,
                status=:status, version=version+1 WHERE id=:id
        """),
            {"id": id, "period": target, "number": payload.sectionNumber, "status": payload.status},
        )
        section_audit(connection, request, actor, "section_update", id)
        return item_response(section_view(connection, rosters.section_row(connection, id)))

    return scoped_operation(request, operation, write=True, admin_only=True)


@router.put("/sections/{id}/status")
def set_section_status(request: Request, id: UUID, payload: SectionStatus):
    def operation(connection, actor, _teacher):
        section = rosters.section_row(connection, id)
        require_version(section, expected_version(request))
        if payload.status == "active" and section["course_status"] != "active":
            raise AcademicError(409, "INACTIVE_COURSE")
        connection.execute(
            text("""
            UPDATE securelab.section SET status=:status, version=version+1 WHERE id=:id
        """),
            {"id": id, "status": payload.status},
        )
        section_audit(connection, request, actor, "section_status", id)
        return item_response(section_view(connection, rosters.section_row(connection, id)))

    return scoped_operation(request, operation, write=True, admin_only=True)


@router.delete("/sections/{id}", status_code=204, response_class=Response)
def delete_section(request: Request, id: UUID):
    def operation(connection, actor, _teacher):
        require_version(rosters.section_row(connection, id), expected_version(request))
        if exam_references(connection, id):
            raise AcademicError(409, "SECTION_EXAM_REFERENCED")
        rosters.clear_cohorts(connection, id)
        for table in ("section_roster_exception", "section_teacher"):
            connection.execute(
                text(f"DELETE FROM securelab.{table} WHERE section_id=:id"), {"id": id}
            )
        connection.execute(text("DELETE FROM securelab.section WHERE id=:id"), {"id": id})
        section_audit(connection, request, actor, "section_delete", id)
        return Response(status_code=204)

    return scoped_operation(request, operation, write=True, admin_only=True)


@router.get("/sections/{id}/roster")
def roster(request: Request, id: UUID):
    def operation(connection, _actor, teacher):
        section = scoped_section(connection, id, teacher)
        rows = connection.execute(
            text("""
            SELECT p.id,p.student_code AS code,p.full_name AS "fullName",p.status,
                p.admission_year AS "admissionYear",
                a.code AS "majorCode", g.code AS "classGroupCode",
                CASE WHEN c.account_id IS NULL THEN 'not_activated'
                    ELSE 'activated' END AS registration
            FROM securelab.section_effective_members m
            JOIN securelab.student_profile p ON p.id=m.student_id
            JOIN securelab.major a ON a.id=p.major_id
            LEFT JOIN securelab.class_group g ON g.id=p.class_group_id
            LEFT JOIN securelab.password_credential c ON c.account_id=p.account_id
            WHERE m.section_id=:id ORDER BY p.student_code
        """),
            {"id": id},
        ).mappings()
        return {
            "section": section_view(connection, section),
            "items": [public_record(row) for row in rows],
            "exceptions": roster_exceptions(connection, id) if teacher is None else [],
        }

    return scoped_operation(request, operation)


def roster_exceptions(connection, id):
    rows = connection.execute(
        text("""
        SELECT p.id,p.student_code AS code,p.full_name AS "fullName",e.effect
        FROM securelab.section_roster_exception e
        JOIN securelab.student_profile p ON p.id=e.student_id
        WHERE e.section_id=:id ORDER BY p.student_code
    """),
        {"id": id},
    ).mappings()
    return [public_record(row) for row in rows]


@router.get("/sections/{id}/roster/candidates")
def candidates(request: Request, id: UUID, q: Annotated[str, Query(min_length=1, max_length=150)]):
    def operation(connection, _actor, teacher):
        section = scoped_section(connection, id, teacher)
        rosters.require_active(section)
        rows = connection.execute(
            text("""
            SELECT p.id,p.student_code AS code,p.full_name AS "fullName",p.status,
                p.admission_year AS "admissionYear",
                a.code AS "majorCode",g.code AS "classGroupCode", CASE
                    WHEN EXISTS(SELECT FROM securelab.section_effective_members m
                                WHERE m.section_id=:id AND m.student_id=p.id) THEN 'existing'
                    WHEN EXISTS(SELECT FROM securelab.section_effective_members m
                                JOIN securelab.section s ON s.id=m.section_id
                                WHERE s.period_id=:period AND m.student_id=p.id) THEN 'conflict'
                    WHEN :admin AND EXISTS(SELECT FROM securelab.section_roster_exception e
                                WHERE e.section_id=:id AND e.student_id=p.id
                                  AND e.effect='exclude') THEN 'excluded'
                    ELSE 'eligible' END AS eligibility
            FROM securelab.student_profile p
            JOIN securelab.major a ON a.id=p.major_id
            LEFT JOIN securelab.class_group g ON g.id=p.class_group_id
            WHERE p.status='active'
                AND strpos(lower(concat_ws(' ',p.student_code,p.full_name,p.email_normalized)),:q)>0
            ORDER BY p.student_code LIMIT 50
        """),
            {
                "id": id,
                "period": section["period_id"],
                "q": q.strip().lower(),
                "admin": teacher is None,
            },
        ).mappings()
        return {"items": [public_record(row) for row in rows]}

    if not q.strip():
        return problem(request, 422, "INVALID_REQUEST", "A search term is required.")
    return scoped_operation(request, operation)


@router.put("/sections/{id}/roster/configuration")
def configure(request: Request, id: UUID, payload: rosters.RosterConfiguration):
    def operation(connection, actor, _teacher):
        section = rosters.section_row(connection, id)
        require_version(section, expected_version(request))
        rosters.configure(connection, section, payload)
        section_audit(connection, request, actor, "section_roster_configure", id)
        return item_response(section_view(connection, rosters.section_row(connection, id)))

    return scoped_operation(request, operation, write=True, admin_only=True)


@router.post("/sections/{id}/roster/batch")
def change_members(request: Request, id: UUID, payload: MemberBatch):
    def operation(connection, actor, teacher):
        section = scoped_section(connection, id, teacher)
        require_version(section, expected_version(request))
        if teacher is None and payload.action == "include":
            effects = rosters.overrides(connection, id)
            if any(effects.get(student) == "exclude" for student in payload.studentIds):
                raise AcademicError(409, "SECTION_MEMBER_EXCLUDED")
        rosters.change_members(connection, section, payload.studentIds, payload.action == "include")
        section_audit(
            connection,
            request,
            actor,
            "section_roster_" + payload.action,
            id,
            {"count": len(payload.studentIds)},
        )
        return item_response(section_view(connection, rosters.section_row(connection, id)))

    return scoped_operation(request, operation, write=True)


@router.post("/sections/{id}/roster/moves")
def move_member(request: Request, id: UUID, payload: MoveMember):
    def operation(connection, actor, teacher):
        source = scoped_section(connection, id, teacher)
        target = scoped_section(connection, payload.destinationSectionId, teacher)
        require_version(source, expected_version(request))
        require_version(target, payload.destinationVersion)
        if source["id"] == target["id"] or source["period_id"] != target["period_id"]:
            raise AcademicError(409, "SECTION_MOVE_OUTSIDE_PERIOD")
        # Both changes share one transaction. Published exam snapshots are separate records.
        rosters.change_members(connection, source, [payload.studentId], adding=False)
        rosters.change_members(connection, target, [payload.studentId], adding=True)
        section_audit(
            connection,
            request,
            actor,
            "section_roster_move",
            id,
            {"destinationSectionId": str(target["id"])},
        )
        return item_response(section_view(connection, rosters.section_row(connection, id)))

    return scoped_operation(request, operation, write=True)


@router.post("/sections/{id}/roster/imports/preview")
async def preview_import(request: Request, id: UUID):
    access = {}

    def verify(connection, _actor, teacher):
        rosters.require_active(scoped_section(connection, id, teacher))
        access["teacher"] = teacher is not None

    denied = await run_in_threadpool(lambda: scoped_operation(request, verify, write=True))
    if denied is not None:
        return denied
    teacher_only = access["teacher"]
    try:
        async with request.form(max_files=1, max_fields=3, max_part_size=2048) as form:
            allowed = (
                {"file"} if teacher_only else {"file", "majorId", "admissionYear", "classGroupId"}
            )
            if len(form.multi_items()) != len(form) or set(form) - allowed:
                return problem(request, 422, "INVALID_REQUEST", "Invalid import fields.")
            fields = {key: form[key] for key in form if key != "file"}
            scope = import_files.Scope.model_validate(fields) if fields else None
            file = form.get("file")
            if not isinstance(file, UploadFile) or not file.filename:
                return problem(request, 422, "INVALID_REQUEST", "Upload one roster file.")
            data = await file.read(import_files.FILE_LIMIT + 1)
            rows = await run_in_threadpool(
                import_files.read, data, file.filename, code_only=teacher_only
            )
    except (ValidationError, HTTPException, ValueError):
        return problem(request, 422, "INVALID_REQUEST", "Invalid import fields.")
    except AcademicError as failure:
        return problem(request, failure.status_code, failure.code, "The roster could not be read.")

    def operation(connection, actor, teacher):
        if (teacher is not None) != teacher_only:
            raise AcademicError(403, "ROLE_DENIED")
        section = scoped_section(connection, id, teacher)
        require_version(section, expected_version(request))
        return roster_import.preview(
            connection,
            actor["id"],
            section,
            rows,
            scope,
            import_files.digest_file(data),
            teacher_only=teacher_only,
        )

    return await run_in_threadpool(lambda: scoped_operation(request, operation, write=True))


@router.post("/sections/{id}/roster/imports/commit")
def commit_import(request: Request, id: UUID, payload: import_files.Commit):
    def operation(connection, actor, teacher):
        section = scoped_section(connection, id, teacher)
        result, written = roster_import.commit(
            connection, actor["id"], section, payload, teacher_only=teacher is not None
        )
        if written:
            section_audit(connection, request, actor, "section_roster_import", id, result)
        return result

    return scoped_operation(request, operation, write=True)


@router.get("/me/sections")
def assigned_sections(request: Request):
    def operation(connection, _actor, teacher):
        if teacher is None:
            raise AcademicError(403, "ROLE_DENIED")
        rows = (
            connection.execute(
                text("""
            SELECT s.id FROM securelab.section_teacher t
            JOIN securelab.section s ON s.id=t.section_id
            JOIN securelab.course_period p ON p.id=s.period_id
            JOIN securelab.course c ON c.id=p.course_id
            WHERE t.teacher_id=:teacher
            ORDER BY p.academic_year DESC, p.semester DESC, c.code, s.section_number
        """),
                {"teacher": teacher},
            )
            .scalars()
            .all()
        )
        owned = [rosters.section_row(connection, id) for id in rows]
        return {
            "academicPeriod": period(connection),
            "items": [
                {
                    **section_view(connection, row),
                    "courseCode": row["code"],
                    "courseName": row["name"],
                    "courseStatus": row["course_status"],
                    "studentCount": connection.scalar(
                        text("""
                            SELECT count(*) FROM securelab.section_effective_members m
                            JOIN securelab.student_profile p ON p.id=m.student_id
                            WHERE m.section_id=:section AND p.status='active'
                        """),
                        {"section": row["id"]},
                    ),
                }
                for row in owned
            ],
        }

    return scoped_operation(request, operation)

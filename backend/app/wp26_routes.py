"""Admin-only Master Management routes. Registration remains separately gated."""

import json
from hmac import compare_digest, digest
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Query, Request
from sqlalchemy import text
from starlette.responses import Response

from app import wp26_masters as masters
from app.wp23_audit import append_record
from app.wp24_routes import correlation, csrf_key
from app.wp25_academic import AcademicError, dto, group
from app.wp25_routes import admin_operation, expected_version, idempotent, item_response
from app.wp26_accounts import update_master_status

router = APIRouter(prefix="/api/v1", tags=["Master management"])
STUDENT_FROM = """
FROM securelab.student_profile p
JOIN securelab.major m ON m.id = p.major_id
JOIN securelab.department d ON d.id = m.department_id
JOIN securelab.faculty f ON f.id = d.faculty_id
LEFT JOIN securelab.class_group cg ON cg.id = p.class_group_id
LEFT JOIN securelab.account a ON a.id = p.account_id
LEFT JOIN securelab.password_credential c ON c.account_id = a.id
"""
STUDENT_SELECT = """
SELECT p.id, p.account_id AS "accountId", p.student_code AS code, p.full_name AS "fullName",
       p.email_normalized AS email, p.status, p.version, a.status AS "accountStatus",
       p.major_id AS "majorId", p.admission_year AS "admissionYear",
       p.class_group_id AS "classGroupId", f.id AS "facultyId", d.id AS "departmentId",
       f.name AS "facultyName", d.name AS "departmentName", m.code AS "majorCode",
       m.name AS "majorName", cg.code AS "classGroupCode",
       CASE WHEN c.account_id IS NOT NULL THEN 'activated' ELSE 'not_activated' END AS registration,
       'not_enabled' AS "faceEnrollment",
       CASE WHEN :year >= p.admission_year THEN :year - p.admission_year + 1 END AS "yearLevel"
"""
TEACHER_FROM = """
FROM securelab.teacher_profile p LEFT JOIN securelab.account a ON a.id = p.account_id
"""
TEACHER_SELECT = """
SELECT p.id, p.account_id AS "accountId", p.teacher_code AS code, p.full_name AS "fullName",
       p.email_normalized AS email, p.status, p.version, a.status AS "accountStatus",
       p.faculty_id AS "facultyId", p.department_id AS "departmentId"
"""


def public_record(row):
    return {key: str(value) if isinstance(value, UUID) else value for key, value in row.items()}


def detail(connection, role, record_id):
    if role == "student":
        query = STUDENT_SELECT + STUDENT_FROM
        params = {"year": masters.period(connection)["currentAcademicYear"]}
    else:
        query = TEACHER_SELECT + TEACHER_FROM
        params = {}
    row = (
        connection.execute(
            text(query + " WHERE p.id = :id"),
            {**params, "id": record_id},
        )
        .mappings()
        .one_or_none()
    )
    if not row:
        raise AcademicError(404, "MASTER_NOT_FOUND")
    return public_record(row)


def append_audit(connection, request, actor, role, record_id, action):
    append_record(
        connection,
        command=f"{role}_master_{action}",
        correlation_id=correlation(request),
        target_kind=f"{role}_profile",
        target_ref=str(record_id),
        actor_account_id=actor,
        actor_role="admin",
        principal_ref="wp26_masters",
        result="success",
        evidence={},
    )


def change(request, role, action, record_id=None, payload=None):
    def operation(connection, actor):
        if action == "create":

            def execute():
                created_id = masters.save(connection, role, payload)
                if isinstance(payload, masters.StudentInput) and payload.status not in (
                    None,
                    "active",
                ):
                    masters.change_status(connection, role, created_id, 1, payload.status)
                append_audit(connection, request, actor, role, created_id, action)
                return {"id": str(created_id)}

            result = idempotent(
                connection, request, actor, f"{role}-master-create", payload, execute
            )
            return item_response(detail(connection, role, UUID(result["id"])), 201)
        expected = expected_version(request)
        if action == "delete":
            masters.remove(connection, role, record_id, expected)
            append_audit(connection, request, actor, role, record_id, action)
            return Response(status_code=204)
        if action == "status":
            if not payload.reason.strip():
                raise AcademicError(422, "STATUS_REASON_REQUIRED")
            if request.app.state.settings.lifecycle_enabled:
                update_master_status(
                    connection,
                    role,
                    record_id,
                    expected,
                    payload.status,
                    correlation(request),
                    actor,
                )
            else:
                masters.change_status(connection, role, record_id, expected, payload.status)
        else:
            masters.save(connection, role, payload, record_id, expected)
            if isinstance(payload, masters.StudentInput) and payload.status is not None:
                updated = masters.find(connection, role, record_id)
                if updated["status"] != payload.status:
                    if request.app.state.settings.lifecycle_enabled:
                        update_master_status(
                            connection,
                            role,
                            record_id,
                            updated["version"],
                            payload.status,
                            correlation(request),
                            actor,
                        )
                    else:
                        masters.change_status(
                            connection, role, record_id, updated["version"], payload.status
                        )
        append_audit(connection, request, actor, role, record_id, action)
        return item_response(detail(connection, role, record_id))

    return admin_operation(request, operation, write=True)


def cursor_signature(request, actor, scope, record, expiry):
    body = json.dumps([str(actor), scope, record, expiry], default=str, separators=(",", ":"))
    return digest(csrf_key(request), ("master-directory\0" + body).encode(), "sha256").hex()


def seek(request, connection, actor, scope, cursor, table, code_field, now):
    if not cursor:
        return {}
    try:
        raw_id, raw_expiry, signature = cursor.split(".")
        expiry = int(raw_expiry)
        record_id = UUID(raw_id)
    except (ValueError, TypeError):
        raise AcademicError(422, "INVALID_CURSOR") from None
    expected = cursor_signature(request, actor, scope, str(record_id), expiry)
    if expiry <= now or not compare_digest(signature, expected):
        raise AcademicError(422, "INVALID_CURSOR")
    row = (
        connection.execute(
            text(f"SELECT {code_field} AS code FROM {table} WHERE id = :id"),
            {"id": record_id},
        )
        .mappings()
        .one_or_none()
    )
    if not row:
        raise AcademicError(422, "INVALID_CURSOR")
    return {"after_code": row["code"], "after_id": record_id}


def page(request, connection, actor, role, filters, cursor, limit):
    table, code_field = masters.resolve(role)
    settings = masters.period(connection)
    year, term = settings["currentAcademicYear"], settings["term"]
    now = int(masters.clock(connection).timestamp())
    scope = [role, year, term, filters, limit]
    after = seek(request, connection, actor, scope, cursor, table, code_field, now)
    student = role == "student"
    source = STUDENT_FROM if student else TEACHER_FROM
    projection = STUDENT_SELECT if student else TEACHER_SELECT
    conditions = {
        "status": "p.status = :status",
        "faculty": "f.id = :faculty" if student else "p.faculty_id = :faculty",
        "department": "d.id = :department" if student else "p.department_id = :department",
        "major": "m.id = :major",
        "admission": "p.admission_year = :admission",
        "group": "p.class_group_id = :group",
        "unassigned": "(:unassigned AND p.class_group_id IS NULL)",
        "level": ":year - p.admission_year + 1 = :level",
        "registration": "(c.account_id IS NOT NULL) = :registration",
    }
    search_columns = f"p.{code_field}, p.full_name, p.email_normalized"
    if student:
        search_columns += ", m.code, m.name, cg.code"
    conditions["q"] = f"strpos(lower(concat_ws(' ', {search_columns})), :q) > 0"
    where = (
        " WHERE " + " AND ".join(conditions[key] for key in filters) if filters else " WHERE TRUE"
    )
    params = {**filters, "year": year}
    filtered = connection.scalar(text("SELECT count(*) " + source + where), params)
    if after:
        where += f" AND (p.{code_field}, p.id) > (:after_code, :after_id)"
    rows = (
        connection.execute(
            text(projection + source + where + f" ORDER BY p.{code_field}, p.id LIMIT :limit"),
            {**params, **after, "limit": limit + 1},
        )
        .mappings()
        .all()
    )
    next_cursor = None
    if len(rows) > limit:
        last_id = str(rows[limit - 1]["id"])
        expiry = now + 300
        signature = cursor_signature(request, actor, scope, last_id, expiry)
        next_cursor = f"{last_id}.{expiry}.{signature}"
    items = [public_record(row) for row in rows[:limit]]
    if not student:
        total = connection.scalar(text(f"SELECT count(*) FROM {table}"))
        result = {"items": items, "authorizedCount": total, "resultCount": filtered}
        if next_cursor:
            result["nextCursor"] = next_cursor
        return result
    counts = (
        connection.execute(
            text(
                """
        SELECT count(*) AS total, count(*) FILTER (WHERE p.status = 'active') AS active,
               count(*) FILTER (WHERE p.status = 'suspended') AS suspended,
               count(*) FILTER (WHERE p.status = 'graduated_inactive') AS "graduatedInactive",
               count(c.account_id) AS activated
    """
                + source
            )
        )
        .mappings()
        .one()
    )
    return {
        "items": items,
        "filteredCount": filtered,
        "nextCursor": next_cursor,
        "globalCounts": {**counts, "faceEnrolled": None},
        "academicPeriod": settings,
    }


@router.get("/students")
def students(
    request: Request,
    q: Annotated[str, Query(max_length=150)] = "",
    status: masters.MasterStatus | None = None,
    registration: Literal["not_activated", "activated"] | None = None,
    faceEnrollment: Literal["not_enabled"] | None = None,
    facultyId: UUID | None = None,
    departmentId: UUID | None = None,
    majorId: UUID | None = None,
    admissionYear: Annotated[int | None, Query(ge=2500, le=2999)] = None,
    yearLevel: Annotated[int | None, Query(ge=1, le=500)] = None,
    classGroupId: UUID | None = None,
    unassigned: bool = False,
    cursor: Annotated[str | None, Query(max_length=150)] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
):
    filters = {
        "q": q.strip().lower() or None,
        "status": status,
        "registration": None if registration is None else registration == "activated",
        "faculty": facultyId,
        "department": departmentId,
        "major": majorId,
        "admission": admissionYear,
        "level": yearLevel,
        "group": classGroupId,
        "unassigned": True if unassigned else None,
    }
    filters = {key: value for key, value in filters.items() if value is not None}
    # Session resolution takes the same transaction lock as directory mutations.
    # READ COMMITTED lets queued requests see the previous session refresh.
    return admin_operation(
        request,
        lambda c, a: page(request, c, a, "student", filters, cursor, limit),
    )


@router.get("/teachers")
def teachers(
    request: Request,
    q: Annotated[str, Query(max_length=150)] = "",
    status: masters.MasterStatus | None = None,
    facultyId: UUID | None = None,
    departmentId: UUID | None = None,
    cursor: Annotated[str | None, Query(max_length=150)] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
):
    filters = {
        "q": q.strip().lower() or None,
        "status": status,
        "faculty": facultyId,
        "department": departmentId,
    }
    filters = {key: value for key, value in filters.items() if value is not None}
    return admin_operation(
        request,
        lambda c, a: page(request, c, a, "teacher", filters, cursor, limit),
    )


@router.get("/students/{id}")
def student_details(request: Request, id: UUID):
    return admin_operation(request, lambda c, _: item_response(detail(c, "student", id)))


@router.post("/students", status_code=201)
def create_student(request: Request, payload: masters.StudentInput):
    return change(request, "student", "create", payload=payload)


@router.put("/students/{id}")
def update_student(request: Request, id: UUID, payload: masters.StudentInput):
    return change(request, "student", "edit", id, payload)


@router.put("/students/{id}/status")
def student_status(request: Request, id: UUID, payload: masters.StatusInput):
    return change(request, "student", "status", id, payload)


@router.delete("/students/{id}", status_code=204, response_class=Response)
def delete_student(request: Request, id: UUID):
    return change(request, "student", "delete", id)


@router.post("/teachers", status_code=201)
def create_teacher(request: Request, payload: masters.TeacherInput):
    return change(request, "teacher", "create", payload=payload)


@router.get("/teachers/{id}")
def teacher_details(request: Request, id: UUID):
    return admin_operation(request, lambda c, _: item_response(detail(c, "teacher", id)))


@router.put("/teachers/{id}")
def update_teacher(request: Request, id: UUID, payload: masters.TeacherInput):
    return change(request, "teacher", "edit", id, payload)


@router.put("/teachers/{id}/status")
def teacher_status(request: Request, id: UUID, payload: masters.StatusInput):
    return change(request, "teacher", "status", id, payload)


@router.delete("/teachers/{id}", status_code=204, response_class=Response)
def delete_teacher(request: Request, id: UUID):
    return change(request, "teacher", "delete", id)


@router.put("/academic/class-groups/{id}/members")
def class_group_members(request: Request, id: UUID, payload: masters.GroupMembers):
    def operation(connection, actor):
        def execute():
            target, changed = masters.assign_group(connection, id, payload)
            if changed:
                append_record(
                    connection,
                    command="class_group_members_assign",
                    correlation_id=correlation(request),
                    target_kind="class_group",
                    target_ref=str(id),
                    actor_account_id=actor,
                    actor_role="admin",
                    principal_ref="wp26_masters",
                    result="success",
                    evidence={"changed": changed},
                )
            return dto(group, target)

        result = idempotent(connection, request, actor, f"group-members:{id}", payload, execute)
        return item_response(result)

    return admin_operation(request, operation, write=True)

"""Admin Course Catalog and teaching plans backed by canonical periods."""

import re
from collections import defaultdict
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Query, Request, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import text

from app.wp23_models import department, faculty
from app.wp24_auth import select_one
from app.wp25_academic import AcademicError, active_path, get, require_version
from app.wp25_routes import admin_operation, audit, expected_version, idempotent, item_response
from app.wp26_routes import public_record

router = APIRouter(prefix="/api/v1", tags=["Course catalog"])
Status = Literal["active", "inactive"]
Semester = Literal["1", "2", "summer"]

COURSE = """
SELECT id, code, name, status, version, faculty_id AS "facultyId",
       department_id AS "departmentId"
FROM securelab.course
"""
PERIODS = """
SELECT p.id, p.academic_year AS "academicYear", p.semester, p.explicit_plan AS "explicitPlan",
       p.course_id AS "courseId", count(s.id) AS "sectionCount"
FROM securelab.course_period p LEFT JOIN securelab.section s ON s.period_id = p.id
WHERE p.course_id = ANY(:ids) GROUP BY p.id
HAVING p.explicit_plan OR count(s.id) > 0
ORDER BY p.academic_year, p.semester
"""


class CourseInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    code: str = Field(min_length=1, max_length=50)
    name: str = Field(min_length=1, max_length=200)
    status: Status
    facultyId: UUID
    departmentId: UUID | None = None


class TeachingPlan(BaseModel):
    model_config = ConfigDict(extra="forbid")
    academicYear: int = Field(strict=True, ge=2500, le=2999)
    semester: Semester
    action: Literal["add", "remove"]


def row_for(connection, id):
    row = select_one(connection, COURSE + " WHERE id = :id", id=id)
    if row is None:
        raise AcademicError(404, "COURSE_NOT_FOUND")
    return row


def detail(connection, id):
    return with_periods(connection, [row_for(connection, id)])[0]


def with_periods(connection, courses):
    if not courses:
        return []
    ids = [course["id"] for course in courses]
    periods = defaultdict(list)
    for period in connection.execute(text(PERIODS), {"ids": ids}).mappings():
        periods[period["courseId"]].append(public_record(period))
    sections = defaultdict(list)
    by_id = {}
    for section in connection.execute(
        text("""
        SELECT s.id, s.section_number AS "sectionNumber", s.status, s.version,
               s.roster_status AS "rosterStatus", p.course_id AS "courseId", p.id AS "periodId",
               p.academic_year AS "academicYear", p.semester
        FROM securelab.section s JOIN securelab.course_period p ON p.id=s.period_id
        WHERE p.course_id=ANY(:ids) ORDER BY p.academic_year, p.semester, s.section_number
    """),
        {"ids": ids},
    ).mappings():
        item = {**public_record(section), "primaryTeacherId": None, "coTeacherIds": []}
        by_id[section["id"]] = item
        sections[section["courseId"]].append(item)
    if by_id and connection.scalar(
        text("SELECT to_regclass('securelab.section_teacher') IS NOT NULL")
    ):
        for assignment in connection.execute(
            text("""
            SELECT section_id, teacher_id, kind FROM securelab.section_teacher
            WHERE section_id=ANY(:ids) ORDER BY teacher_id
        """),
            {"ids": list(by_id)},
        ).mappings():
            item = by_id[assignment["section_id"]]
            teacher_id = str(assignment["teacher_id"])
            if assignment["kind"] == "primary":
                item["primaryTeacherId"] = teacher_id
            else:
                item["coTeacherIds"].append(teacher_id)
    if by_id and connection.scalar(
        text("""
        SELECT to_regclass('securelab.section_effective_members') IS NOT NULL
    """)
    ):
        for item in by_id.values():
            item["studentCount"] = 0
        for row in connection.execute(
            text("""
            SELECT m.section_id,count(*) FROM securelab.section_effective_members m
            JOIN securelab.student_profile p ON p.id=m.student_id AND p.status='active'
            WHERE m.section_id=ANY(:ids) GROUP BY m.section_id
        """),
            {"ids": list(by_id)},
        ).mappings():
            by_id[row["section_id"]]["studentCount"] = row["count"]
    return [
        {
            **public_record(course),
            "periods": periods[course["id"]],
            "sections": sections[course["id"]],
        }
        for course in courses
    ]


def save(connection, payload, previous=None):
    code, name = payload.code.strip().upper(), payload.name.strip()
    if not re.fullmatch(r"[A-Z0-9-]{1,20}", code) or not name:
        raise AcademicError(422, "INVALID_COURSE")
    id = previous["id"] if previous else uuid4()
    if select_one(connection, COURSE + " WHERE code=:code AND id<>:id", code=code, id=id):
        raise AcademicError(409, "COURSE_CODE_EXISTS")
    faculty_row = get(connection, faculty, payload.facultyId)
    department_row = get(connection, department, payload.departmentId)
    if not faculty_row or (
        payload.departmentId
        and (not department_row or department_row["faculty_id"] != payload.facultyId)
    ):
        raise AcademicError(422, "INVALID_ACADEMIC_PARENT")
    if not previous or previous["facultyId"] != payload.facultyId:
        if not active_path(connection, faculty, faculty_row):
            raise AcademicError(422, "INVALID_ACADEMIC_PARENT")
    if department_row and (not previous or previous["departmentId"] != payload.departmentId):
        if not active_path(connection, department, department_row):
            raise AcademicError(422, "INVALID_ACADEMIC_PARENT")
    if (
        previous
        and (previous["facultyId"], previous["departmentId"])
        != (payload.facultyId, payload.departmentId)
        and connection.scalar(text("SELECT to_regclass('securelab.section_cohort')"))
    ):
        if connection.scalar(
            text("""
            SELECT EXISTS (
                SELECT FROM securelab.course_period p JOIN securelab.section s ON s.period_id=p.id
                JOIN securelab.section_cohort c ON c.section_id=s.id
                JOIN securelab.major m ON m.id=c.major_id
                JOIN securelab.department d ON d.id=m.department_id
                WHERE p.course_id=:id AND (
                    d.faculty_id<>:faculty OR (CAST(:department AS uuid) IS NOT NULL
                    AND d.id<>:department)))
        """),
            {"id": id, "faculty": payload.facultyId, "department": payload.departmentId},
        ):
            raise AcademicError(409, "COURSE_COHORT_REFERENCED")
    params = {
        "id": id,
        "code": code,
        "name": name,
        "status": payload.status,
        "faculty": payload.facultyId,
        "department": payload.departmentId,
    }
    sql = (
        """
        UPDATE securelab.course SET code=:code, name=:name, status=:status,
            faculty_id=:faculty, department_id=:department, version=version+1 WHERE id=:id
    """
        if previous
        else """
        INSERT INTO securelab.course (id, code, name, status, faculty_id, department_id)
        VALUES (:id, :code, :name, :status, :faculty, :department)
    """
    )
    connection.execute(text(sql), params)
    return id


@router.get("/courses")
def list_courses(
    request: Request,
    q: Annotated[str, Query(max_length=150)] = "",
    status: Status | None = None,
    facultyId: UUID | None = None,
    afterId: UUID | None = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
):
    def operation(connection, _actor):
        filters = ["strpos(lower(concat_ws(' ', code, name)), :q) > 0"]
        params = {"q": q.strip().lower(), "limit": limit + 1}
        if status:
            filters.append("status=:status")
            params["status"] = status
        if facultyId:
            filters.append("faculty_id=:faculty")
            params["faculty"] = facultyId
        where = " WHERE " + " AND ".join(filters)
        matching = connection.scalar(text("SELECT count(*) FROM securelab.course" + where), params)
        if afterId:
            after = row_for(connection, afterId)
            where += " AND (code,id) > (:after_code,:after_id)"
            params.update(after_code=after["code"], after_id=afterId)
        rows = (
            connection.execute(text(COURSE + where + " ORDER BY code,id LIMIT :limit"), params)
            .mappings()
            .all()
        )
        return {
            "items": with_periods(connection, rows[:limit]),
            "filteredCount": matching,
            "nextId": str(rows[limit - 1]["id"]) if len(rows) > limit else None,
        }

    return admin_operation(request, operation)


@router.post("/courses", status_code=201)
def create_course(request: Request, payload: CourseInput):
    def operation(connection, actor):
        def execute():
            course_id = save(connection, payload)
            audit(connection, request, actor, "course_create", "course", course_id)
            return {"id": str(course_id)}

        result = idempotent(connection, request, actor, "course-create", payload, execute)
        return item_response(detail(connection, UUID(result["id"])), 201)

    return admin_operation(request, operation, write=True)


@router.get("/courses/{id}")
def get_course(request: Request, id: UUID):
    return admin_operation(
        request, lambda connection, _actor: item_response(detail(connection, id))
    )


@router.put("/courses/{id}")
def edit_course(request: Request, id: UUID, payload: CourseInput):
    def operation(connection, actor):
        row = row_for(connection, id)
        require_version(row, expected_version(request))
        save(connection, payload, row)
        audit(connection, request, actor, "course_update", "course", id)
        return item_response(detail(connection, id))

    return admin_operation(request, operation, write=True)


@router.delete("/courses/{id}", status_code=204, response_class=Response)
def delete_course(request: Request, id: UUID):
    def operation(connection, actor):
        require_version(row_for(connection, id), expected_version(request))
        if select_one(
            connection,
            """
            SELECT s.id FROM securelab.section s JOIN securelab.course_period p ON p.id=s.period_id
            WHERE p.course_id=:id LIMIT 1
        """,
            id=id,
        ):
            raise AcademicError(409, "COURSE_REFERENCED")
        if select_one(
            connection,
            """SELECT id FROM securelab.course_period WHERE course_id=:id AND explicit_plan""",
            id=id,
        ):
            raise AcademicError(409, "COURSE_PLAN_REFERENCED")
        connection.execute(
            text("DELETE FROM securelab.course_period WHERE course_id=:id"), {"id": id}
        )
        connection.execute(text("DELETE FROM securelab.course WHERE id=:id"), {"id": id})
        audit(connection, request, actor, "course_delete", "course", id)
        return Response(status_code=204)

    return admin_operation(request, operation, write=True)


@router.put("/courses/{id}/teaching-plans")
def change_plan(request: Request, id: UUID, payload: TeachingPlan):
    def operation(connection, actor):
        row = row_for(connection, id)
        require_version(row, expected_version(request))
        adding = payload.action == "add"
        if adding and row["status"] != "active":
            raise AcademicError(409, "INACTIVE_COURSE")
        params = {"course": id, "year": payload.academicYear, "term": payload.semester}
        if adding:
            result = connection.execute(
                text("""
                INSERT INTO securelab.course_period
                    (id, course_id, academic_year, semester, explicit_plan)
                VALUES (:id, :course, :year, :term, true)
                ON CONFLICT (course_id, academic_year, semester) DO UPDATE SET explicit_plan=true
                WHERE NOT securelab.course_period.explicit_plan
            """),
                {**params, "id": uuid4()},
            )
        else:
            result = connection.execute(
                text("""
                UPDATE securelab.course_period SET explicit_plan=false
                WHERE course_id=:course AND academic_year=:year AND semester=:term AND explicit_plan
            """),
                params,
            )
        if result.rowcount:
            connection.execute(
                text("UPDATE securelab.course SET version=version+1 WHERE id=:id"), {"id": id}
            )
            audit(connection, request, actor, "teaching_plan_" + payload.action, "course", id)
        return item_response(detail(connection, id))

    return admin_operation(request, operation, write=True)

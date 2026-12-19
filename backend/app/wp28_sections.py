"""Atomic opening of pending Sections with canonical instructors."""

from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import text
from starlette.responses import JSONResponse

from app.wp24_auth import select_one
from app.wp25_academic import AcademicError
from app.wp25_routes import admin_operation, audit, idempotent
from app.wp26_masters import period
from app.wp27_catalog import Semester, row_for

router = APIRouter(prefix="/api/v1/sections", tags=["Sections"])


class SectionNumber(BaseModel):
    model_config = ConfigDict(extra="forbid")
    sectionNumber: int = Field(strict=True, ge=1, le=2147483647)
    coTeacherIds: list[UUID]


class SectionCourse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    courseId: UUID
    sections: Annotated[list[SectionNumber], Field(min_length=1, max_length=500)]


class SectionBatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    academicYear: int = Field(strict=True, ge=2500, le=2999)
    semester: Semester
    primaryTeacherId: UUID
    courses: Annotated[list[SectionCourse], Field(min_length=1, max_length=500)]


def ensure_period(connection, course_id, academic_year, semester):
    expected = {"course": course_id, "year": academic_year, "term": semester}
    connection.execute(
        text("""
        INSERT INTO securelab.course_period (id, course_id, academic_year, semester)
        VALUES (:id, :course, :year, :term)
        ON CONFLICT (course_id, academic_year, semester) DO NOTHING
    """),
        {**expected, "id": uuid4()},
    )
    row = select_one(
        connection,
        """
        SELECT id FROM securelab.course_period
        WHERE course_id=:course AND academic_year=:year AND semester=:term FOR UPDATE
    """,
        **expected,
    )
    return row["id"]


def insert_section(connection, period_id, number, primary, co_teachers):
    section_id = uuid4()
    connection.execute(
        text("""
        INSERT INTO securelab.section (id, period_id, section_number, status, roster_status)
        VALUES (:id, :period, :number, 'active', 'pending')
    """),
        {"id": section_id, "period": period_id, "number": number},
    )
    insert_instructors(connection, section_id, primary, co_teachers)
    return section_id


def insert_instructors(connection, section_id, primary, co_teachers):
    assignments = [{"section": section_id, "teacher": primary, "kind": "primary"}]
    assignments.extend({"section": section_id, "teacher": co, "kind": "co"} for co in co_teachers)
    connection.execute(
        text("""
        INSERT INTO securelab.section_teacher (section_id, teacher_id, kind)
        VALUES (:section, :teacher, :kind)
    """),
        assignments,
    )


def open_sections(connection, batch):
    if batch.academicYear > period(connection)["currentAcademicYear"]:
        raise AcademicError(422, "INVALID_ACADEMIC_YEAR")
    if len({course.courseId for course in batch.courses}) != len(batch.courses):
        raise AcademicError(422, "DUPLICATE_COURSE_IN_BATCH")
    if sum(len(course.sections) for course in batch.courses) > 500:
        raise AcademicError(422, "IMPORT_LIMIT_EXCEEDED")
    teachers = {batch.primaryTeacherId}
    for course in batch.courses:
        for section in course.sections:
            if (
                len(set(section.coTeacherIds)) != len(section.coTeacherIds)
                or batch.primaryTeacherId in section.coTeacherIds
            ):
                raise AcademicError(422, "DUPLICATE_SECTION_INSTRUCTOR")
            teachers.update(section.coTeacherIds)
    active = connection.scalar(
        text("""
        SELECT count(*) FROM securelab.teacher_profile WHERE id=ANY(:teachers) AND status='active'
    """),
        {"teachers": list(teachers)},
    )
    if active != len(teachers):
        raise AcademicError(422, "INVALID_SECTION_INSTRUCTOR")

    created = []
    for draft in batch.courses:
        course = row_for(connection, draft.courseId)
        if course["status"] != "active":
            raise AcademicError(409, "INACTIVE_COURSE")
        offering = ensure_period(connection, draft.courseId, batch.academicYear, batch.semester)
        previous = connection.scalar(
            text("""
            SELECT coalesce(max(section_number),0) FROM securelab.section WHERE period_id=:id
        """),
            {"id": offering},
        )
        for number, section in enumerate(draft.sections, previous + 1):
            if number != section.sectionNumber:
                raise AcademicError(409, "STALE_SECTION_NUMBERS")
            section_id = insert_section(
                connection, offering, number, batch.primaryTeacherId, section.coTeacherIds
            )
            created.append(
                {
                    "id": str(section_id),
                    "courseId": str(draft.courseId),
                    "periodId": str(offering),
                    "sectionNumber": number,
                    "rosterStatus": "pending",
                }
            )
        connection.execute(
            text("UPDATE securelab.course SET version=version+1 WHERE id=:id"),
            {"id": draft.courseId},
        )
    return created


@router.post("/batch", status_code=201)
def section_batch(request: Request, payload: SectionBatch):
    def operation(connection, actor):
        def execute():
            # Validate numbers and instructors again while holding the same lock as Course writes.
            sections = open_sections(connection, payload)
            for item in sections:
                audit(connection, request, actor, "section_open", "section", item["id"])
            return {"items": sections, "created": len(sections)}

        result = idempotent(connection, request, actor, "section-batch", payload, execute)
        return JSONResponse(result, status_code=201)

    return admin_operation(request, operation, write=True)

"""Canonical membership shared by Admin, assigned Teachers and import commands."""

from collections import defaultdict
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import text

from app.wp24_auth import select_one
from app.wp25_academic import AcademicError
from app.wp26_masters import period


class Cohort(BaseModel):
    model_config = ConfigDict(extra="forbid")
    majorId: UUID
    admissionYear: int = Field(strict=True, ge=2500, le=2999)
    classGroupIds: list[UUID] = Field(default_factory=list, max_length=500)


class RosterConfiguration(BaseModel):
    model_config = ConfigDict(extra="forbid")
    cohorts: list[Cohort] = Field(max_length=500)
    includedStudentIds: list[UUID] = Field(max_length=2500)
    excludedStudentIds: list[UUID] = Field(max_length=2500)


def section_row(connection, section_id):
    row = select_one(
        connection,
        """
        SELECT s.*, p.course_id, p.academic_year, p.semester, c.code, c.name,
               c.faculty_id, c.department_id, c.status AS course_status
        FROM securelab.section s JOIN securelab.course_period p ON p.id=s.period_id
        JOIN securelab.course c ON c.id=p.course_id WHERE s.id=:id
    """,
        id=section_id,
    )
    if row is None:
        raise AcademicError(404, "SECTION_NOT_FOUND")
    return row


def require_active(section):
    if section["status"] != "active" or section["course_status"] != "active":
        raise AcademicError(409, "INACTIVE_SECTION")


def configuration(connection, section_id):
    groups = defaultdict(list)
    rows = connection.execute(
        text("""
        SELECT c.id,c.major_id,c.admission_year,g.class_group_id FROM securelab.section_cohort c
        LEFT JOIN securelab.section_cohort_group g ON g.cohort_id=c.id WHERE c.section_id=:id
        ORDER BY c.major_id,c.admission_year,g.class_group_id
    """),
        {"id": section_id},
    ).mappings()
    for row in rows:
        key = (row["id"], row["major_id"], row["admission_year"])
        if row["class_group_id"] is not None:
            groups[key].append(row["class_group_id"])
        else:
            groups[key] = []
    return groups


def overrides(connection, section_id):
    rows = connection.execute(
        text("""
        SELECT student_id,effect FROM securelab.section_roster_exception WHERE section_id=:id
    """),
        {"id": section_id},
    ).mappings()
    return {row["student_id"]: row["effect"] for row in rows}


def identities(connection, view, section_id):
    # The view names are selected by the roster command, never by callers of the API.
    return set(
        connection.execute(
            text(f"SELECT student_id FROM securelab.{view} WHERE section_id=:id"),
            {"id": section_id},
        ).scalars()
    )


def membership(connection, section_id):
    return identities(connection, "section_effective_members", section_id)


def validate_cohorts(connection, section, cohorts):
    keys = [(item.majorId, item.admissionYear) for item in cohorts]
    if len(set(keys)) != len(keys):
        raise AcademicError(422, "DUPLICATE_COHORT")
    current = configuration(connection, section["id"])
    retained_groups = {group for groups in current.values() for group in groups}
    year = period(connection)["currentAcademicYear"]
    for item in cohorts:
        major = select_one(
            connection,
            """
            SELECT d.faculty_id,d.id FROM securelab.major m
            JOIN securelab.department d ON d.id=m.department_id AND d.status='active'
            JOIN securelab.faculty f ON f.id=d.faculty_id AND f.status='active'
            WHERE m.id=:id AND m.status='active'
        """,
            id=item.majorId,
        )
        if (
            not major
            or major["faculty_id"] != section["faculty_id"]
            or (section["department_id"] and major["id"] != section["department_id"])
            or item.admissionYear > year
        ):
            raise AcademicError(422, "INVALID_SECTION_COHORT")
        if len(set(item.classGroupIds)) != len(item.classGroupIds):
            raise AcademicError(422, "DUPLICATE_COHORT_GROUP")
        if item.classGroupIds:
            valid = connection.scalar(
                text("""
                SELECT count(*) FROM securelab.class_group WHERE id=ANY(:ids) AND major_id=:major
                    AND admission_year=:year AND (status='active' OR id=ANY(:retained))
            """),
                {
                    "ids": item.classGroupIds,
                    "major": item.majorId,
                    "year": item.admissionYear,
                    "retained": list(retained_groups),
                },
            )
            if valid != len(item.classGroupIds):
                raise AcademicError(422, "INVALID_CLASS_GROUP")
        collision = connection.scalar(
            text("""
            SELECT EXISTS (
                SELECT FROM securelab.section_cohort c JOIN securelab.section s ON s.id=c.section_id
                WHERE s.period_id=:period AND s.id<>:id AND c.major_id=:major
                    AND c.admission_year=:year AND (
                        :whole OR NOT EXISTS(SELECT FROM securelab.section_cohort_group g
                                             WHERE g.cohort_id=c.id)
                        OR EXISTS(SELECT FROM securelab.section_cohort_group g
                                  WHERE g.cohort_id=c.id AND g.class_group_id=ANY(:groups))))
        """),
            {
                "id": section["id"],
                "period": section["period_id"],
                "major": item.majorId,
                "year": item.admissionYear,
                "whole": not item.classGroupIds,
                "groups": item.classGroupIds,
            },
        )
        if collision:
            raise AcademicError(409, "SECTION_COHORT_OVERLAP")
    return {(major, year): id for id, major, year in current}


def conflicting_students(connection, section, student_ids):
    if not student_ids:
        return set()
    return set(
        connection.execute(
            text("""
        SELECT DISTINCT m.student_id FROM securelab.section_effective_members m
        JOIN securelab.section s ON s.id=m.section_id
        WHERE s.period_id=:period AND s.id<>:id AND m.student_id=ANY(:students)
    """),
            {
                "id": section["id"],
                "period": section["period_id"],
                "students": list(student_ids),
            },
        ).scalars()
    )


def require_no_conflicts(connection, section, student_ids):
    if conflicting_students(connection, section, student_ids):
        raise AcademicError(409, "SECTION_MEMBERSHIP_CONFLICT")


def clear_cohorts(connection, section_id, keep=()):
    args = {"id": section_id, "keep": list(keep)}
    connection.execute(
        text("""
        DELETE FROM securelab.section_cohort_group WHERE cohort_id IN (
            SELECT id FROM securelab.section_cohort WHERE section_id=:id)
    """),
        args,
    )
    connection.execute(
        text("""
        DELETE FROM securelab.section_cohort WHERE section_id=:id AND NOT (id=ANY(:keep))
    """),
        args,
    )


def insert_override(connection, section_id, student_id, effect):
    connection.execute(
        text("""
        INSERT INTO securelab.section_roster_exception (section_id,student_id,effect)
        VALUES (:id,:student,:effect)
    """),
        {"id": section_id, "student": student_id, "effect": effect},
    )


def set_override(connection, section_id, student_id, effect):
    connection.execute(
        text("""
        DELETE FROM securelab.section_roster_exception WHERE section_id=:id AND student_id=:student
    """),
        {"id": section_id, "student": student_id},
    )
    if effect is not None:
        insert_override(connection, section_id, student_id, effect)


def bump(connection, section_id, configure=False):
    connection.execute(
        text("""
        UPDATE securelab.section SET version=version+1,
            roster_status=CASE WHEN :configured THEN 'configured' ELSE roster_status END
        WHERE id=:id
    """),
        {"id": section_id, "configured": configure},
    )


def configure(connection, section, payload):
    require_active(section)
    current = validate_cohorts(connection, section, payload.cohorts)
    previous = membership(connection, section["id"])
    ids = payload.includedStudentIds + payload.excludedStudentIds
    if len(set(ids)) != len(ids):
        raise AcademicError(422, "DUPLICATE_ROSTER_EXCEPTION")
    if not set(ids) <= (
        active_students(connection, ids) | overrides(connection, section["id"]).keys()
    ):
        raise AcademicError(422, "INVALID_ROSTER_STUDENT")

    retained = [
        current[key]
        for item in payload.cohorts
        if (key := (item.majorId, item.admissionYear)) in current
    ]
    clear_cohorts(connection, section["id"], retained)
    for item in payload.cohorts:
        cohort_id = current.get((item.majorId, item.admissionYear))
        if cohort_id is None:
            cohort_id = uuid4()
            connection.execute(
                text("""
                INSERT INTO securelab.section_cohort (id,section_id,major_id,admission_year)
                VALUES (:id,:section,:major,:year)
            """),
                {
                    "id": cohort_id,
                    "section": section["id"],
                    "major": item.majorId,
                    "year": item.admissionYear,
                },
            )
        if item.classGroupIds:
            connection.execute(
                text("""
                INSERT INTO securelab.section_cohort_group
                    (cohort_id,class_group_id,major_id,admission_year)
                VALUES (:id,:group,:major,:year)
            """),
                [
                    {
                        "id": cohort_id,
                        "group": group,
                        "major": item.majorId,
                        "year": item.admissionYear,
                    }
                    for group in item.classGroupIds
                ],
            )
    connection.execute(
        text("DELETE FROM securelab.section_roster_exception WHERE section_id=:id"),
        {"id": section["id"]},
    )
    for effect, students in (
        ("include", payload.includedStudentIds),
        ("exclude", payload.excludedStudentIds),
    ):
        for student in students:
            insert_override(connection, section["id"], student, effect)
    bump(connection, section["id"], configure=True)
    require_no_conflicts(connection, section, membership(connection, section["id"]) - previous)


def active_students(connection, student_ids):
    return (
        set(
            connection.execute(
                text("""
        SELECT id FROM securelab.student_profile WHERE id=ANY(:ids) AND status='active'
    """),
                {"ids": student_ids},
            ).scalars()
        )
        if student_ids
        else set()
    )


def change_members(connection, section, student_ids, adding):
    require_active(section)
    section_id = section["id"]
    effective = membership(connection, section_id)
    selected = set(student_ids)
    if len(selected) != len(student_ids):
        raise AcademicError(422, "DUPLICATE_ROSTER_EXCEPTION")
    if adding:
        if not selected <= active_students(connection, student_ids):
            raise AcademicError(422, "INVALID_ROSTER_STUDENT")
        if selected & effective:
            raise AcademicError(409, "SECTION_MEMBER_EXISTS")
        require_no_conflicts(connection, section, selected)
    elif not selected <= effective:
        raise AcademicError(409, "SECTION_MEMBER_NOT_FOUND")
    base = identities(connection, "section_base_members", section_id)
    for student in student_ids:
        effect = (
            ("include" if student not in base else None)
            if adding
            else ("exclude" if student in base else None)
        )
        set_override(connection, section_id, student, effect)
    bump(connection, section_id, configure=adding)
    if adding and section["roster_status"] == "pending":
        require_no_conflicts(connection, section, membership(connection, section_id))

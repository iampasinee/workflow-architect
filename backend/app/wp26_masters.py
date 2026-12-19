"""Validation and persistence for Student and Teacher Master records."""

import re
from typing import Literal
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import text

from app.wp23_models import department, faculty, major
from app.wp24_auth import clock
from app.wp25_academic import (
    AcademicError,
    academic_period,
    active_path,
    get,
    group,
    require_version,
)

MasterRole = Literal["student", "teacher"]
MasterStatus = Literal["active", "suspended", "graduated_inactive"]


class MasterInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    code: str = Field(min_length=1, max_length=50)
    fullName: str = Field(min_length=1, max_length=150)
    email: str = Field(min_length=1, max_length=254)


class StudentInput(MasterInput):
    majorId: UUID
    admissionYear: int = Field(strict=True, ge=2500, le=2999)
    classGroupId: UUID | None = None
    status: MasterStatus | None = None


class TeacherInput(MasterInput):
    facultyId: UUID | None = None
    departmentId: UUID | None = None


class StatusInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: MasterStatus
    reason: str = Field(min_length=1, max_length=250)


class GroupMembers(BaseModel):
    model_config = ConfigDict(extra="forbid")
    studentIds: list[UUID] = Field(min_length=1)
    allowReassign: bool


def resolve(role: MasterRole):
    if role == "student":
        return "securelab.student_profile", "student_code"
    return "securelab.teacher_profile", "teacher_code"


def find(connection, role, record_id):
    table, _ = resolve(role)
    return (
        connection.execute(
            text(f"SELECT * FROM {table} WHERE id = :id"),
            {"id": record_id},
        )
        .mappings()
        .one_or_none()
    )


def period(connection):
    return academic_period(clock(connection))


def student_scope(connection, payload, previous):
    year = period(connection)["currentAcademicYear"]
    if not 2500 <= payload.admissionYear <= year:
        raise AcademicError(422, "INVALID_ADMISSION_YEAR")
    scope = {
        "major_id": payload.majorId,
        "admission_year": payload.admissionYear,
        "class_group_id": payload.classGroupId,
    }
    if not previous or any(previous[field] != value for field, value in scope.items()):
        if not active_path(connection, major, get(connection, major, payload.majorId)):
            raise AcademicError(422, "INVALID_ACADEMIC_PARENT")
        if payload.classGroupId:
            row = get(connection, group, payload.classGroupId)
            if (
                not active_path(connection, group, row)
                or row["major_id"] != payload.majorId
                or row["admission_year"] != payload.admissionYear
            ):
                raise AcademicError(422, "INVALID_CLASS_GROUP")
    return scope


def teacher_scope(connection, payload, previous):
    scope = {"faculty_id": payload.facultyId, "department_id": payload.departmentId}
    if not previous or any(previous[field] != value for field, value in scope.items()):
        faculty_row = get(connection, faculty, payload.facultyId)
        department_row = get(connection, department, payload.departmentId)
        if payload.facultyId and not active_path(connection, faculty, faculty_row):
            raise AcademicError(422, "INVALID_ACADEMIC_PARENT")
        if payload.departmentId and (
            not active_path(connection, department, department_row)
            or department_row["faculty_id"] != payload.facultyId
        ):
            raise AcademicError(422, "INVALID_ACADEMIC_PARENT")
    return scope


def require_roster_integrity(connection, ids):
    if not connection.scalar(text("SELECT to_regclass('securelab.section_effective_members')")):
        return
    if connection.scalar(
        text("""
        SELECT EXISTS (
            SELECT FROM securelab.section_effective_members m
            JOIN securelab.section s ON s.id=m.section_id
            WHERE m.student_id=ANY(:ids)
            GROUP BY m.student_id,s.period_id HAVING count(*) > 1)
    """),
        {"ids": ids},
    ):
        raise AcademicError(409, "SECTION_MEMBERSHIP_CONFLICT")


def save(connection, role, payload, record_id=None, expected=None):
    table, code_field = resolve(role)
    previous = find(connection, role, record_id) if record_id else None
    if record_id:
        require_version(previous, expected)
    full_name = " ".join(payload.fullName.split())
    code = payload.code.strip()
    email = payload.email.strip().lower()
    if role == "student":
        code = code.replace("-", "")
        if (
            not re.fullmatch(r"[0-9]{10,15}", code)
            or email != f"s{code}@email.kmutnb.ac.th"
            or len(full_name.split()) < 2
        ):
            raise AcademicError(422, "INVALID_MASTER_IDENTITY")
        scope = student_scope(connection, payload, previous)
    else:
        if not code or not full_name or not re.fullmatch(r"[^@\s]+@itm\.kmutnb\.ac\.th", email):
            raise AcademicError(422, "INVALID_MASTER_IDENTITY")
        scope = teacher_scope(connection, payload, previous)
    if previous and previous["account_id"] and previous["email_normalized"] != email:
        raise AcademicError(409, "LINKED_EMAIL_CHANGE_REQUIRED")

    values = {code_field: code, "full_name": full_name, "email_normalized": email, **scope}
    record_id = record_id or uuid4()
    if previous:
        assignments = ", ".join(f"{field} = :{field}" for field in values)
        connection.execute(
            text(f"UPDATE {table} SET {assignments}, version = version + 1 WHERE id = :id"),
            {**values, "id": record_id},
        )
    else:
        values.update(id=record_id, status="active")
        columns = ", ".join(values)
        parameters = ", ".join(f":{field}" for field in values)
        connection.execute(text(f"INSERT INTO {table} ({columns}) VALUES ({parameters})"), values)
    if role == "student" and (
        not previous or any(previous[field] != scope[field] for field in scope)
    ):
        require_roster_integrity(connection, [record_id])
    return record_id


def remove(connection, role, record_id, expected):
    table, _ = resolve(role)
    row = find(connection, role, record_id)
    require_version(row, expected)
    if row["account_id"]:
        raise AcademicError(409, "MASTER_REFERENCED")
    connection.execute(text(f"DELETE FROM {table} WHERE id = :id"), {"id": record_id})


def change_status(connection, role, record_id, expected, status):
    table, _ = resolve(role)
    row = find(connection, role, record_id)
    require_version(row, expected)
    if row["account_id"]:
        # Linked Accounts need the coordinated WP26 activation and revocation command.
        raise AcademicError(409, "LINKED_STATUS_REQUIRES_LIFECYCLE")
    connection.execute(
        text(f"UPDATE {table} SET status = :status, version = version + 1 WHERE id = :id"),
        {"id": record_id, "status": status},
    )


def assign_group(connection, group_id, payload):
    target = get(connection, group, group_id)
    if not active_path(connection, group, target):
        raise AcademicError(422, "INVALID_CLASS_GROUP")
    ids = list(set(payload.studentIds))
    rows = (
        connection.execute(
            text("""
            SELECT major_id, admission_year, class_group_id
            FROM securelab.student_profile WHERE id = ANY(:ids)
        """),
            {"ids": ids},
        )
        .mappings()
        .all()
    )
    if len(rows) != len(ids) or any(
        row["major_id"] != target["major_id"] or row["admission_year"] != target["admission_year"]
        for row in rows
    ):
        raise AcademicError(422, "STUDENT_COHORT_MISMATCH")
    if not payload.allowReassign and any(
        row["class_group_id"] not in (None, group_id) for row in rows
    ):
        raise AcademicError(409, "GROUP_REASSIGNMENT_REQUIRED")
    changed = connection.execute(
        text("""
            UPDATE securelab.student_profile SET class_group_id = :group_id, version = version + 1
            WHERE id = ANY(:ids) AND class_group_id IS DISTINCT FROM :group_id
        """),
        {"ids": ids, "group_id": group_id},
    ).rowcount
    if changed:
        require_roster_integrity(connection, ids)
    return target, changed

"""Persistence and validation for the Academic hierarchy."""

import re
from datetime import timedelta, timezone
from typing import Literal
from uuid import UUID, uuid4
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import (
    BigInteger,
    Column,
    ForeignKey,
    ForeignKeyConstraint,
    MetaData,
    SmallInteger,
    Table,
    Text,
    Uuid,
    delete,
    func,
    select,
    update,
)
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError

from app.db import metadata
from app.wp23_models import department, faculty, identifier, major, status, version
from app.wp24_auth import clock

Kind = Literal["faculties", "departments", "majors", "class-groups"]
Status = Literal["active", "inactive"]
TIME_ZONE = "Asia/Bangkok"
try:
    BANGKOK = ZoneInfo(TIME_ZONE)
except ZoneInfoNotFoundError:
    # Windows dev can lack IANA data. All supported academic years use UTC+07:00.
    BANGKOK = timezone(timedelta(hours=7), TIME_ZONE)

# WP23 commissioning checks the exact legacy inventory from its own metadata.
academic_metadata = MetaData(schema=metadata.schema, naming_convention=metadata.naming_convention)
counter = Table(
    "class_group_counter",
    academic_metadata,
    Column("major_id", Uuid, ForeignKey(major.c.id, ondelete="RESTRICT"), primary_key=True),
    Column("admission_year", SmallInteger, primary_key=True),
    Column("last_sequence", BigInteger, nullable=False),
)
group = Table(
    "class_group",
    academic_metadata,
    identifier(),
    Column("major_id", Uuid, nullable=False),
    Column("admission_year", SmallInteger, nullable=False),
    Column("sequence", BigInteger, nullable=False),
    Column("code", Text, nullable=False),
    Column("name", Text),
    status(),
    version(),
    ForeignKeyConstraint(
        ["major_id", "admission_year"],
        ["class_group_counter.major_id", "class_group_counter.admission_year"],
    ),
)
TABLES = {"faculties": faculty, "departments": department, "majors": major, "class-groups": group}
PARENTS = {
    department: (faculty, "faculty_id"),
    major: (department, "department_id"),
    group: (major, "major_id"),
}


class AcademicError(Exception):
    def __init__(self, status_code: int, code: str):
        self.status_code = status_code
        self.code = code


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")
    code: str | None = Field(None, max_length=30)
    name: str | None = Field(None, max_length=150)
    status: Status
    parentId: UUID | None = None
    majorId: UUID | None = None
    admissionYear: int | None = Field(None, strict=True, ge=2500, le=2999)


class Choice(BaseModel):
    model_config = ConfigDict(extra="forbid")
    mode: Literal["existing", "new"]
    existingId: UUID | None = None
    code: str = Field("", max_length=30)
    name: str = Field("", max_length=150)
    status: Status


class Structure(BaseModel):
    model_config = ConfigDict(extra="forbid")
    faculty: Choice
    department: Choice
    major: Choice
    admissionYear: int = Field(strict=True, ge=2500, le=2999)
    groupCount: int = Field(strict=True, ge=1, le=20)


def academic_period(now):
    local = now.astimezone(BANGKOK)
    year = local.year + 543 - (local.month < 6)
    term = "1" if 6 <= local.month < 12 else "summer" if 4 <= local.month < 6 else "2"
    return {
        "currentAcademicYear": year,
        "term": term,
        "timeZone": TIME_ZONE,
        "serverNow": now.isoformat(),
    }


def dto(table, row):
    item = {key: row[key] for key in ("code", "status", "version")}
    item["id"] = str(row["id"])
    if row["name"]:
        item["name"] = row["name"]
    if table is group:
        item.update(
            majorId=str(row["major_id"]),
            admissionYear=row["admission_year"],
            sequence=row["sequence"],
        )
    elif table in PARENTS:
        item["parentId"] = str(row[PARENTS[table][1]])
    return item


def get(connection, table, record_id):
    if record_id is None:
        return None
    return connection.execute(select(table).where(table.c.id == record_id)).mappings().one_or_none()


def active_path(connection, table, row):
    while row and row["status"] == "active":
        if table not in PARENTS:
            return True
        parent, foreign_key = PARENTS[table]
        row = get(connection, parent, row[foreign_key])
        table = parent
    return False


def sequence_letters(sequence):
    letters = ""
    while sequence:
        sequence, remainder = divmod(sequence - 1, 26)
        letters = chr(65 + remainder) + letters
    return letters


def allocation(connection, parent, year):
    major_id = parent["id"]
    statement = insert(counter).values(major_id=major_id, admission_year=year, last_sequence=1)
    sequence = connection.scalar(
        statement.on_conflict_do_update(
            index_elements=[counter.c.major_id, counter.c.admission_year],
            set_={"last_sequence": counter.c.last_sequence + 1},
        ).returning(counter.c.last_sequence)
    )
    previous_code = connection.scalar(
        select(group.c.code)
        .where(group.c.major_id == major_id)
        .order_by(group.c.admission_year, group.c.sequence)
        .limit(1)
    )
    prefix = previous_code.rsplit("-R", 1)[0] if previous_code else parent["code"]
    code = f"{prefix}-R{sequence_letters(sequence)}"
    if len(code) > 30:
        raise AcademicError(422, "INVALID_ACADEMIC_INPUT")
    return code, sequence


def require_version(row, expected):
    if not row:
        raise AcademicError(404, "ACADEMIC_RECORD_NOT_FOUND")
    if row["version"] != expected:
        raise AcademicError(409, "STALE_VERSION")


def save(connection, table, payload, record_id=None, expected=None):
    row = get(connection, table, record_id)
    if record_id is not None:
        require_version(row, expected)
    name = (payload.name or "").strip()
    raw_code = (payload.code or "").strip()
    retained_code = row is not None and raw_code == row["code"]
    code = raw_code if retained_code else raw_code.upper()
    values = {"name": name or None, "status": payload.status}
    parent_id = payload.majorId if table is group else payload.parentId
    if table is not group and (
        payload.majorId
        or payload.admissionYear
        or not name
        or (not retained_code and not re.fullmatch(r"[A-Z0-9-]{1,30}", code))
    ):
        raise AcademicError(422, "INVALID_ACADEMIC_INPUT")
    if table is group and (payload.parentId or payload.code is not None):
        raise AcademicError(422, "INVALID_ACADEMIC_INPUT")
    if table in PARENTS:
        parent_table, field = PARENTS[table]
        parent = get(connection, parent_table, parent_id)
        if not parent:
            raise AcademicError(422, "INVALID_ACADEMIC_PARENT")
        values[field] = parent_id
        changed_scope = not row or row[field] != parent_id
        if table is group:
            year = payload.admissionYear
            if year is None or year > academic_period(clock(connection))["currentAcademicYear"]:
                raise AcademicError(422, "INVALID_ADMISSION_YEAR")
            values["admission_year"] = year
            changed_scope = changed_scope or row["admission_year"] != year
        if (
            changed_scope or (row["status"] == "inactive" and payload.status == "active")
        ) and not active_path(connection, parent_table, parent):
            raise AcademicError(409, "INACTIVE_ACADEMIC_PARENT")
    elif parent_id is not None:
        raise AcademicError(422, "INVALID_ACADEMIC_PARENT")

    if table is group:
        code, sequence = (
            allocation(connection, parent, year)
            if changed_scope
            else (row["code"], row["sequence"])
        )
        values["sequence"] = sequence
    if table in (faculty, department):
        duplicate = select(table.c.id).where(func.lower(table.c.name) == name.lower())
        if table is department:
            duplicate = duplicate.where(table.c.faculty_id == parent_id)
        if row:
            duplicate = duplicate.where(table.c.id != record_id)
        if connection.scalar(duplicate.limit(1)):
            raise AcademicError(409, "ACADEMIC_DUPLICATE")
    values["code"] = code
    if row:
        statement = (
            update(table).where(table.c.id == record_id).values(**values, version=expected + 1)
        )
    else:
        statement = insert(table).values(**values, id=uuid4())
    return dto(table, connection.execute(statement.returning(table)).mappings().one())


def remove(connection, table, record_id, expected):
    require_version(get(connection, table, record_id), expected)
    connection.execute(delete(table).where(table.c.id == record_id))


def save_structure(connection, draft):
    result = {}
    parent = None
    for field, table in (("faculty", faculty), ("department", department), ("major", major)):
        choice = getattr(draft, field)
        if choice.mode == "new" and choice.status == "active" and choice.existingId is None:
            item = save(
                connection,
                table,
                Input(code=choice.code, name=choice.name, status=choice.status, parentId=parent),
            )
        elif choice.mode == "existing":
            row = get(connection, table, choice.existingId)
            if not active_path(connection, table, row) or (
                table in PARENTS and row[PARENTS[table][1]] != parent
            ):
                raise AcademicError(422, "INVALID_ACADEMIC_PARENT")
            item = dto(table, row)
        else:
            raise AcademicError(422, "INVALID_ACADEMIC_INPUT")
        result[field] = {**item, "mode": choice.mode}
        parent = UUID(item["id"])
    payload = Input(status="active", majorId=parent, admissionYear=draft.admissionYear)
    result["groupCodes"] = [
        save(connection, group, payload)["code"] for _ in range(draft.groupCount)
    ]
    result["admissionYear"] = draft.admissionYear
    return result


def integrity_error(error: IntegrityError):
    code = getattr(error.orig, "sqlstate", None)
    if code == "23505":
        return AcademicError(409, "ACADEMIC_DUPLICATE")
    if code == "23503":
        return AcademicError(409, "ACADEMIC_REFERENCED")
    return None

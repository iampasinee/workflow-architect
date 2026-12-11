from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    LargeBinary,
    SmallInteger,
    Table,
    Text,
    UniqueConstraint,
    Uuid,
    false,
)
from sqlalchemy.dialects.postgresql import JSONB

from app.db import metadata


def identifier():
    return Column("id", Uuid, primary_key=True)


def moment(name):
    return Column(name, DateTime(timezone=True), nullable=False)


def version():
    return Column("version", BigInteger, nullable=False, server_default="1")


def status():
    return Column("status", Text, nullable=False)


def reference(name, table, **kw):
    return Column(name, Uuid, ForeignKey(f"{table}.id", ondelete="RESTRICT"), **kw)


account = Table(
    "account", metadata, identifier(), Column("role", Text, nullable=False),
    Column("email_normalized", Text, nullable=False, unique=True), status(), version(),
    moment("created_at"), UniqueConstraint("id", "role"),
    CheckConstraint("role IN ('student','teacher','admin')", name="role"),
    CheckConstraint("status IN ('provisioned','active','suspended','archived')", name="status"),
    CheckConstraint(
        "email_normalized = lower(btrim(email_normalized)) AND "
        "((role = 'student' AND email_normalized ~ '^s[0-9]{10,15}@email[.]kmutnb[.]ac[.]th$') "
        "OR (role IN ('teacher','admin') AND "
        "email_normalized ~ '^[^@[:space:]]+@itm[.]kmutnb[.]ac[.]th$'))", name="email",
    ),
    CheckConstraint("version > 0", name="version"),
)
admin_profile = Table(
    "admin_profile", metadata, identifier(),
    Column("account_id", Uuid, nullable=False, unique=True),
    Column("account_role", Text, nullable=False),
    Column("admin_code", Text, nullable=False, unique=True),
    Column("full_name", Text, nullable=False), moment("provisioned_at"),
    Column("can_provision", Boolean, nullable=False, server_default=false()),
    ForeignKeyConstraint(
        ["account_id", "account_role"], ["account.id", "account.role"], ondelete="RESTRICT"
    ),
    CheckConstraint("account_role = 'admin'", name="role"),
    CheckConstraint(
        "btrim(full_name) <> '' AND btrim(admin_code) = admin_code AND admin_code <> ''",
        name="identity",
    ),
)
password_credential = Table(
    "password_credential", metadata, reference("account_id", "account", primary_key=True),
    Column("password_hash", Text, nullable=False), moment("changed_at"),
    CheckConstraint("left(password_hash, 10) = '$argon2id$'", name="argon2id"),
)
bootstrap_installation = Table(
    "bootstrap_installation", metadata, Column("singleton", SmallInteger, primary_key=True),
    reference("admin_account_id", "account", unique=True, nullable=False), moment("created_at"),
    CheckConstraint("singleton = 1", name="singleton"),
)
faculty = Table(
    "faculty", metadata, identifier(), Column("code", Text, nullable=False, unique=True),
    Column("name", Text, nullable=False), status(), version(),
    CheckConstraint("status IN ('active','inactive') AND version > 0", name="lifecycle"),
)
department = Table(
    "department", metadata, identifier(), reference("faculty_id", "faculty", nullable=False),
    Column("code", Text, nullable=False), Column("name", Text, nullable=False), status(), version(),
    UniqueConstraint("faculty_id", "code"), UniqueConstraint("id", "faculty_id"),
    CheckConstraint("status IN ('active','inactive') AND version > 0", name="lifecycle"),
)
major = Table(
    "major", metadata, identifier(), reference("department_id", "department", nullable=False),
    Column("code", Text, nullable=False), Column("name", Text, nullable=False), status(), version(),
    UniqueConstraint("department_id", "code"),
    CheckConstraint("status IN ('active','inactive') AND version > 0", name="lifecycle"),
)
floor = Table(
    "floor", metadata, identifier(), Column("floor_number", Integer, nullable=False, unique=True),
    status(), CheckConstraint("floor_number > 0 AND status IN ('active','inactive')", name="floor"),
)
physical_room = Table(
    "physical_room", metadata, identifier(), reference("floor_id", "floor", nullable=False),
    Column("room_code", Text, nullable=False), status(), UniqueConstraint("floor_id", "room_code"),
    CheckConstraint("status IN ('active','inactive')", name="status"),
)
audit_event = Table(
    "audit_event", metadata, identifier(), reference("actor_account_id", "account", index=True),
    Column("actor_role", Text), Column("principal_ref", Text), moment("occurred_at"),
    Column("target_kind", Text, nullable=False), Column("target_ref", Text, nullable=False),
    Column("command", Text, nullable=False), Column("result", Text, nullable=False),
    Column("reason_code", Text), Column("evidence", JSONB, nullable=False),
    Column("provenance", Text, nullable=False),
    Column("correlation_id", Uuid, nullable=False, index=True),
    Column("exam_id", Uuid), Column("attempt_id", Uuid), Column("admission_id", Uuid),
    Column("chain_seq", BigInteger, nullable=False, unique=True),
    Column("previous_digest", LargeBinary, nullable=False),
    Column("event_digest", LargeBinary, nullable=False, unique=True),
    Column("canonical_version", SmallInteger, nullable=False),
    CheckConstraint("exam_id IS NULL", name="wp23_exam_context"),
    CheckConstraint("attempt_id IS NULL", name="wp23_attempt_context"),
    CheckConstraint("admission_id IS NULL", name="wp23_admission_context"),
    CheckConstraint("result IN ('success','denied','failure')", name="result"),
    CheckConstraint("jsonb_typeof(evidence) = 'object'", name="evidence"),
    CheckConstraint(
        "chain_seq > 0 AND canonical_version = 1 AND "
        "octet_length(previous_digest) = 32 AND octet_length(event_digest) = 32", name="chain",
    ),
    Index("ix_audit_event_exam_occurred_id", "exam_id", "occurred_at", "id"),
)

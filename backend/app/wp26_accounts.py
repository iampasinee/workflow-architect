"""Transactions for the authorized WP26 account and profile lifecycle."""

import re
from typing import Literal
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import text

from app import wp24_auth as auth
from app import wp26_masters as masters
from app.wp25_academic import AcademicError, require_version


class Provision(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: masters.MasterRole
    profileId: UUID


class Lifecycle(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Literal["active", "suspended", "archived"]
    reason: str = Field(min_length=1, max_length=250)


class AdminInput(masters.MasterInput):
    canProvision: bool | None = None


def require_provisioner(connection, actor):
    if not auth.select_one(
        connection,
        """
        SELECT a.id FROM securelab.account a
        JOIN securelab.admin_profile p ON p.account_id = a.id
        WHERE a.id = :id AND a.status = 'active' AND p.can_provision
    """,
        id=actor,
    ):
        raise AcademicError(403, "PROVISIONING_DENIED")


def account(connection, account_id):
    row = auth.select_one(
        connection,
        """
        SELECT a.id, a.role, a.email_normalized AS email, a.status, a.version,
               p.account_id IS NOT NULL AS "hasPassword", b.singleton IS NOT NULL AS bootstrap
        FROM securelab.account a
        LEFT JOIN securelab.password_credential p ON p.account_id = a.id
        LEFT JOIN securelab.bootstrap_installation b ON b.admin_account_id = a.id
        WHERE a.id = :id
    """,
        id=account_id,
    )
    if not row:
        raise AcademicError(404, "ACCOUNT_NOT_FOUND")
    return row


def dto(row):
    return {**row, "id": str(row["id"])}


def insert_account(connection, role, email):
    account_id = uuid4()
    connection.execute(
        text("""
        INSERT INTO securelab.account (id, role, email_normalized, status, created_at)
        VALUES (:id, :role, :email, 'provisioned', clock_timestamp())
    """),
        {"id": account_id, "role": role, "email": email},
    )
    return account_id


def provision(connection, payload):
    master = masters.find(connection, payload.role, payload.profileId)
    if not master or master["status"] != "active" or master["account_id"]:
        raise AcademicError(409, "INELIGIBLE_MASTER")
    account_id = insert_account(connection, payload.role, master["email_normalized"])
    table, _ = masters.resolve(payload.role)
    connection.execute(
        text(f"""
        UPDATE {table} SET account_id = :account, version = version + 1 WHERE id = :id
    """),
        {"account": account_id, "id": payload.profileId},
    )
    row = account(connection, account_id)
    require_eligible(connection, row)
    return row


def require_eligible(connection, row):
    if not auth.select_one(
        connection,
        """
        SELECT id FROM securelab.wp26_eligible_account WHERE id = :id
    """,
        id=row["id"],
    ):
        raise AcademicError(409, "INELIGIBLE_MASTER")


def revoke_tickets(connection, account_id, now, *, activation_only=False):
    kinds = (
        ("account_activation",) if activation_only else ("account_activation", "password_recovery")
    )
    for table in kinds:
        connection.execute(
            text(f"""
            UPDATE securelab.{table} SET revoked_at = :now
            WHERE account_id = :id AND revoked_at IS NULL AND consumed_at IS NULL
        """),
            {"now": now, "id": account_id},
        )


def set_status(connection, row, status, correlation, actor):
    if row["bootstrap"] and status != "active":
        raise AcademicError(409, "BOOTSTRAP_ADMIN_PROTECTED")
    if status == row["status"]:
        return row
    if row["status"] == "archived":
        raise AcademicError(409, "ACCOUNT_ARCHIVED")
    if status == "active":
        if row["status"] != "suspended":
            raise AcademicError(409, "ACTIVATION_REQUIRED")
        require_eligible(connection, row)
        status = "active" if row["hasPassword"] else "provisioned"
    else:
        now = auth.clock(connection)
        auth.revoke_sessions(connection, row["id"], now)
        revoke_tickets(connection, row["id"], now)
        auth.audit(connection, "session_revocation", correlation, account_id=row["id"], actor=actor)
    connection.execute(
        text("""
        UPDATE securelab.account SET status = :status, version = version + 1 WHERE id = :id
    """),
        {"status": status, "id": row["id"]},
    )
    auth.audit(connection, "account_status_change", correlation, account_id=row["id"], actor=actor)
    return account(connection, row["id"])


def update_master_status(connection, role, record_id, version, status, correlation, actor):
    profile = masters.find(connection, role, record_id)
    require_version(profile, version)
    if not profile["account_id"]:
        masters.change_status(connection, role, record_id, version, status)
        return
    require_provisioner(connection, actor)
    row = account(connection, profile["account_id"])
    table, _ = masters.resolve(role)
    connection.execute(
        text(f"""
        UPDATE {table} SET status = :status, version = version + 1 WHERE id = :id
    """),
        {"status": status, "id": record_id},
    )
    if status == "active":
        if row["status"] == "suspended":
            set_status(connection, row, "active", correlation, actor)
    elif row["status"] not in ("suspended", "archived"):
        set_status(connection, row, "suspended", correlation, actor)


def admin_details(connection, profile_id):
    row = auth.select_one(
        connection,
        """
        SELECT p.id, a.id AS "accountId", p.admin_code AS code, p.full_name AS "fullName",
               a.email_normalized AS email, a.status, a.version, p.can_provision AS "canProvision",
               b.singleton IS NOT NULL AS bootstrap
        FROM securelab.admin_profile p JOIN securelab.account a ON a.id = p.account_id
        LEFT JOIN securelab.bootstrap_installation b ON b.admin_account_id = a.id
        WHERE p.id = :id
    """,
        id=profile_id,
    )
    if not row:
        raise AcademicError(404, "ADMIN_NOT_FOUND")
    return row


def save_admin(connection, payload, record_id=None, version=None):
    email, code, name = (
        payload.email.strip().lower(),
        payload.code.strip(),
        payload.fullName.strip(),
    )
    if not code or not name or not re.fullmatch(r"[^@\s]+@itm\.kmutnb\.ac\.th", email):
        raise AcademicError(422, "INVALID_MASTER_IDENTITY")
    if record_id:
        row = admin_details(connection, record_id)
        require_version(row, version)
        if row["email"] != email or (row["bootstrap"] and payload.canProvision is False):
            raise AcademicError(409, "ADMIN_IDENTITY_PROTECTED")
        provision = row["canProvision"] if payload.canProvision is None else payload.canProvision
        connection.execute(
            text("""
            UPDATE securelab.admin_profile SET admin_code=:code, full_name=:name,
                can_provision=:provision WHERE id=:id
        """),
            {"code": code, "name": name, "provision": provision, "id": record_id},
        )
        connection.execute(
            text("""
            UPDATE securelab.account SET version = version + 1 WHERE id = :id
        """),
            {"id": row["accountId"]},
        )
    else:
        record_id = uuid4()
        account_id = insert_account(connection, "admin", email)
        connection.execute(
            text("""
            INSERT INTO securelab.admin_profile
                (id, account_id, account_role, admin_code, full_name, provisioned_at, can_provision)
            VALUES (:id, :account, 'admin', :code, :name, clock_timestamp(), :provision)
        """),
            {
                "id": record_id,
                "account": account_id,
                "code": code,
                "name": name,
                "provision": bool(payload.canProvision),
            },
        )
    return admin_details(connection, record_id)


def remove_admin(connection, profile_id, version):
    row = admin_details(connection, profile_id)
    require_version(row, version)
    if row["bootstrap"] or row["status"] != "provisioned":
        raise AcademicError(409, "ADMIN_REFERENCED")
    connection.execute(text("DELETE FROM securelab.admin_profile WHERE id=:id"), {"id": profile_id})
    connection.execute(text("DELETE FROM securelab.account WHERE id=:id"), {"id": row["accountId"]})
    return row["accountId"]


def self_profile(connection, identity):
    role = identity["role"]
    if role == "student":
        profile_sql = """
            SELECT p.id, p.student_code AS code, p.full_name, p.admission_year,
                   f.name AS faculty, d.name AS department, m.name AS major
            FROM securelab.student_profile p JOIN securelab.major m ON m.id=p.major_id
            JOIN securelab.department d ON d.id=m.department_id
            JOIN securelab.faculty f ON f.id=d.faculty_id
            WHERE p.account_id=:id
        """
    else:
        profile_sql = """
            SELECT p.id, p.teacher_code AS code, p.full_name,
                   f.name AS faculty, d.name AS department
            FROM securelab.teacher_profile p
            LEFT JOIN securelab.department d ON d.id=p.department_id
            LEFT JOIN securelab.faculty f ON f.id=p.faculty_id
            WHERE p.account_id=:id
        """
    row = auth.select_one(
        connection,
        profile_sql,
        id=identity["id"],
    )
    if not row:
        raise auth.Rejected(401, "AUTH_REQUIRED")
    return {
        "id": str(row["id"]),
        "code": row["code"],
        "fullName": row["full_name"],
        "email": identity["email_normalized"],
        "role": role,
        "status": identity["status"],
        "faculty": row["faculty"],
        "department": row["department"],
        "academicPeriod": masters.period(connection),
        **(
            {"major": row["major"], "admissionYear": row["admission_year"]}
            if role == "student"
            else {}
        ),
    }

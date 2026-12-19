"""Operator-only WP23.1 verification and recovery around the canonical bootstrap transaction."""

import json

from argon2 import extract_parameters
from argon2.exceptions import VerifyMismatchError
from argon2.low_level import Type
from sqlalchemy import func, inspect, select

from app.config import SCHEMA, WP23_REVISION
from app.wp23_audit import lock_writes, verify_chain
from app.wp23_initialization import (
    HASHER,
    bootstrap,
    seed_references,
    validate_identity,
    validate_password,
)
from app.wp23_models import (
    account,
    admin_profile,
    audit_event,
    bootstrap_installation,
    metadata,
    password_credential,
)

REFERENCE_COUNTS = {"faculty": 1, "department": 1, "major": 5, "floor": 1, "physical_room": 7}
IDENTITY_TABLES = ("account", "admin_profile", "password_credential", "bootstrap_installation")
ADMIN_CODE = "ADM001"
ADMIN_NAME = "ผู้ดูแลระบบ SecureLab"


def read_handoff(stream):
    payload = json.loads(stream.read(4097))
    if (
        not isinstance(payload, dict)
        or set(payload) != {"email", "password"}
        or not all(isinstance(value, str) for value in payload.values())
    ):
        raise ValueError("Invalid handoff.")
    return payload


def commissioning_state(connection):
    lock_writes(connection)
    tables = {table.name: table for table in metadata.sorted_tables}
    if set(inspect(connection).get_table_names(schema=SCHEMA)) != {*tables, "alembic_version"}:
        raise RuntimeError("Unexpected WP23 table inventory.")
    counts = {
        name: connection.scalar(select(func.count()).select_from(table))
        for name, table in sorted(tables.items())
    }
    if any(counts[name] != total for name, total in REFERENCE_COUNTS.items()):
        raise RuntimeError("Unexpected reference counts.")
    seed_references(connection, academic=True, rooms=True, correlation_id=None, verify_only=True)
    chain = (
        connection.execute(select(audit_event).order_by(audit_event.c.chain_seq)).mappings().all()
    )
    if not verify_chain(chain):
        raise RuntimeError("Audit chain invalid.")
    bootstraps = [entry for entry in chain if entry["command"] == "bootstrap_admin"]
    identities = tuple(counts[name] for name in IDENTITY_TABLES)
    bootstrapped = identities == (1, 1, 1, 1)
    if bootstrapped:
        identity = current_admin(connection)
        if (
            identity is None
            or extract_parameters(identity.password_hash).type != Type.ID
            or len(bootstraps) != 1
            or bootstraps[0]["target_ref"] != str(identity.id)
            or bootstraps[0]["result"] != "success"
        ):
            raise RuntimeError("Existing bootstrap is inconsistent.")
    elif identities != (0, 0, 0, 0) or bootstraps:
        raise RuntimeError("Partial bootstrap records require review.")
    return {
        "counts": counts,
        "revision": WP23_REVISION,
        "bootstrapped": bootstrapped,
        "references_verified": True,
        "audit_verified": True,
    }


def current_admin(connection):
    identity = account.join(admin_profile).join(password_credential).join(bootstrap_installation)
    return connection.execute(
        select(account.c.id, account.c.email_normalized, password_credential.c.password_hash)
        .select_from(identity)
        .where(
            account.c.role == "admin",
            account.c.status == "active",
            admin_profile.c.can_provision.is_(True),
            bootstrap_installation.c.singleton == 1,
        )
    ).one_or_none()


def commission(connection, payload, correlation_id):
    email, code, name = validate_identity(payload["email"], ADMIN_CODE, ADMIN_NAME)
    password = payload["password"]
    validate_password(password)
    state = commissioning_state(connection)
    created = False
    if not state["bootstrapped"]:
        created = bootstrap(
            connection,
            email=email,
            admin_code=code,
            full_name=name,
            password=password,
            correlation_id=correlation_id,
        )
        state = commissioning_state(connection)
    identity = current_admin(connection)
    matches = False
    if identity.email_normalized == email:
        try:
            matches = HASHER.verify(identity.password_hash, password)
        except VerifyMismatchError:
            pass
    if created and not matches:
        raise RuntimeError("Prepared credential could not be verified.")
    return {
        **state,
        "status": "COMMISSIONED" if created else "ALREADY_INITIALIZED",
        "handoff_matches": matches,
        "correlationId": str(correlation_id),
    }

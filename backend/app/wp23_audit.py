import json
from datetime import UTC, datetime
from hashlib import sha256
from uuid import UUID, uuid4

from sqlalchemy import func, select, text

from app.wp23_models import audit_event

GENESIS = sha256(b"SecureLab:WP23:audit:genesis:v1").digest()
DOMAIN = b"SecureLab:WP23:audit:event:v1\0"
WP23_WRITE_LOCK = 23002491


def serialize(value):
    if isinstance(value, UUID):
        return str(value)
    if isinstance(value, datetime) and value.utcoffset() is not None:
        return value.astimezone(UTC).isoformat(timespec="microseconds")
    if isinstance(value, bytes):
        return value.hex()
    raise TypeError("Unsupported audit field.")


def event_digest(row):
    payload = {key: row[key] for key in audit_event.c.keys() if key != "event_digest"}
    encoded = json.dumps(
        payload, sort_keys=True, ensure_ascii=False, separators=(",", ":"),
        allow_nan=False, default=serialize,
    ).encode("utf-8")
    return sha256(DOMAIN + encoded).digest()


def lock_writes(connection):
    connection.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": WP23_WRITE_LOCK})


def append_event(connection, *, command, target_ref, correlation_id, count=0):
    if command not in ("bootstrap_admin", "seed_academic", "seed_physical_rooms"):
        raise ValueError("Unsupported audit command.")
    append_record(
        connection, command=command, target_ref=str(target_ref), correlation_id=correlation_id,
        target_kind="account" if command == "bootstrap_admin" else "reference_manifest",
        principal_ref="wp23_operator", result="success",
        evidence={"inserted": count} if command != "bootstrap_admin" else {},
    )


def append_record(connection, **fields):
    """Shared serialization and append transaction. Call through a typed event producer."""
    lock_writes(connection)
    previous = connection.execute(
        select(audit_event.c.chain_seq, audit_event.c.event_digest)
        .order_by(audit_event.c.chain_seq.desc()).limit(1)
    ).one_or_none()
    row = dict.fromkeys(audit_event.c.keys())
    row.update(
        id=uuid4(),
        occurred_at=connection.scalar(select(func.clock_timestamp())),
        provenance="server",
        chain_seq=previous.chain_seq + 1 if previous else 1,
        previous_digest=bytes(previous.event_digest) if previous else GENESIS, canonical_version=1,
    )
    row.update(fields)
    row["event_digest"] = event_digest(row)
    connection.execute(audit_event.insert().values(row))


def verify_chain(rows):
    previous = GENESIS
    for sequence, row in enumerate(rows, start=1):
        if (
            row["chain_seq"] != sequence or row["canonical_version"] != 1
            or row["previous_digest"] != previous or row["event_digest"] != event_digest(row)
        ):
            return False
        previous = bytes(row["event_digest"])
    return True

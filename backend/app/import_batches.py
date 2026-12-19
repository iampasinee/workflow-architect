"""Actor-scoped, time-bounded previews shared by domain import commands."""

import json
from datetime import timedelta
from uuid import uuid4

from sqlalchemy import text

from app.wp24_auth import clock, select_one
from app.wp25_academic import AcademicError


def store_preview(connection, actor, kind, rows, snapshot, digest, valid):
    batch_id = uuid4()
    expires = clock(connection) + timedelta(minutes=15)
    connection.execute(
        text("""
        INSERT INTO securelab.import_batch
            (id, actor_account_id, kind, input_digest, normalized_rows,
             dependency_versions, state, expires_at)
        VALUES (:id, :actor, :kind, :digest, CAST(:rows AS jsonb),
                CAST(:snapshot AS jsonb), :state, :expires)
    """),
        {
            "id": batch_id,
            "actor": actor,
            "kind": kind,
            "digest": digest,
            "rows": json.dumps(rows if valid else []),
            "snapshot": json.dumps(snapshot if valid else {}),
            "state": "previewed" if valid else "rejected",
            "expires": expires,
        },
    )
    return {
        "reviewToken": str(batch_id),
        "sourceDigest": digest.hex(),
        "expiresAt": expires.isoformat(),
    }


def get_review(connection, actor, kind, payload):
    batch = select_one(
        connection,
        """
        SELECT input_digest, normalized_rows, dependency_versions, state, expires_at
        FROM securelab.import_batch
        WHERE id=:id AND actor_account_id=:actor AND kind=:kind FOR UPDATE
    """,
        id=payload.reviewToken,
        actor=actor,
        kind=kind,
    )
    if not batch or batch["input_digest"].hex() != payload.digest:
        raise AcademicError(409, "IMPORT_REVIEW_REQUIRED")
    if batch["state"] == "committed":
        return batch
    if batch["state"] != "previewed" or batch["expires_at"] <= clock(connection):
        raise AcademicError(409, "IMPORT_REVIEW_REQUIRED")
    return batch


def finalize_review(connection, batch_id, result):
    updated = connection.execute(
        text("""
        UPDATE securelab.import_batch SET state='committed', committed_at=clock_timestamp(),
            normalized_rows='[]'::jsonb, dependency_versions=CAST(:result AS jsonb)
        WHERE id=:id AND clock_timestamp() < expires_at
    """),
        {"id": batch_id, "result": json.dumps(result)},
    )
    if updated.rowcount != 1:
        raise AcademicError(409, "IMPORT_REVIEW_REQUIRED")

"""Transactional authentication for the approved WP24 local mode."""

from datetime import UTC, datetime, timedelta
from functools import lru_cache
from hashlib import sha256
from hmac import compare_digest, digest
from secrets import token_urlsafe
from uuid import uuid4

from argon2.exceptions import VerificationError
from sqlalchemy import text

from app.wp23_audit import append_record, lock_writes
from app.wp23_initialization import HASHER, validate_password

IDLE = timedelta(minutes=30)
ABSOLUTE = timedelta(hours=12)
WINDOW = 900


class Rejected(Exception):
    def __init__(self, status, code):
        self.status = status
        self.code = code


def digest_token(token):
    return sha256(token.encode("utf-8")).digest()


def csrf_for(key, token):
    return digest(key, b"csrf\0" + token.encode("utf-8"), "sha256").hex()


def audit(
    connection,
    command,
    correlation,
    *,
    account_id=None,
    result="success",
    actor=None,
    actor_role="admin",
):
    append_record(
        connection,
        command=command,
        correlation_id=correlation,
        target_kind="account" if account_id else "authentication",
        target_ref=str(account_id) if account_id else "wp24",
        principal_ref="wp24_auth",
        actor_account_id=actor,
        actor_role=actor_role if actor else None,
        result=result,
        evidence={},
    )


def select_one(connection, statement, **params):
    return connection.execute(text(statement), params).mappings().one_or_none()


def clock(connection):
    return connection.scalar(text("SELECT clock_timestamp()"))


def record(connection, name, value, now, key, *, increment=False):
    window = datetime.fromtimestamp(int(now.timestamp()) // WINDOW * WINDOW, UTC)
    bucket = digest(key, f"{name}\0{value}".encode(), "sha256")
    params = {"key": bucket, "window": window, "end": window + timedelta(seconds=WINDOW)}
    if increment:
        connection.execute(
            text("""
            INSERT INTO securelab.auth_rate_bucket(bucket_key, window_start, failures, expires_at)
            VALUES (:key, :window, 1, :end)
            ON CONFLICT (bucket_key, window_start) DO UPDATE
            SET failures = securelab.auth_rate_bucket.failures + 1
        """),
            params,
        )
        return
    return (
        connection.scalar(
            text("""
        SELECT failures FROM securelab.auth_rate_bucket
        WHERE bucket_key = :key AND window_start = :window
    """),
            params,
        )
        or 0
    )


def prune_buckets(connection, now):
    connection.execute(
        text("""
        DELETE FROM securelab.auth_rate_bucket WHERE (bucket_key,window_start) IN (
            SELECT bucket_key,window_start FROM securelab.auth_rate_bucket
            WHERE expires_at <= :now ORDER BY expires_at LIMIT 128
        )
    """),
        {"now": now},
    )


@lru_cache(maxsize=1)
def dummy_hash():
    return HASHER.hash(token_urlsafe(32))


def password_matches(stored_hash, password):
    try:
        return HASHER.verify(stored_hash, password)
    except (VerificationError, UnicodeError):
        return False


def eligible(connection, identity, lifecycle=False):
    if not identity:
        return False
    if identity["role"] == "admin":
        return bool(identity["profile"])
    return lifecycle and bool(
        select_one(
            connection,
            """
        SELECT id FROM securelab.wp26_eligible_account WHERE id = :id AND role = :role
    """,
            id=identity["id"],
            role=identity["role"],
        )
    )


def issue_session(connection, account_id, now):
    token = token_urlsafe(32)
    connection.execute(
        text("""
        INSERT INTO securelab.account_session
            (id, account_id, token_hash, issued_at, last_seen_at, idle_expires_at, expires_at)
        VALUES (:id, :account_id, :digest, :now, :now, :idle, :expires)
    """),
        {
            "id": uuid4(),
            "account_id": account_id,
            "digest": digest_token(token),
            "now": now,
            "idle": now + IDLE,
            "expires": now + ABSOLUTE,
        },
    )
    return token


def login(connection, *, email, password, source, key, correlation, lifecycle=False):
    lock_writes(connection)
    now = clock(connection)
    normalized = email.strip().lower()
    limits = (("login_account", normalized, 10), ("login_source", source, 60))
    prune_buckets(connection, now)
    if any(record(connection, name, value, now, key) >= limit for name, value, limit in limits):
        audit(connection, "login_failure", correlation, result="denied")
        raise Rejected(429, "AUTH_RATE_LIMITED")

    identity = select_one(
        connection,
        """
        SELECT a.id, a.role, a.status, p.password_hash, p.must_change_password,
               ap.id IS NOT NULL AS profile
        FROM securelab.account a
        LEFT JOIN securelab.password_credential p ON p.account_id = a.id
        LEFT JOIN securelab.admin_profile ap ON ap.account_id = a.id
        WHERE a.email_normalized = :email
    """,
        email=normalized,
    )
    actual_hash = identity["password_hash"] if identity else None
    matches = password_matches(actual_hash or dummy_hash(), password)
    if not (
        eligible(connection, identity, lifecycle)
        and identity["status"] == "active"
        and actual_hash
        and matches
    ):
        for name, value, _ in limits:
            record(connection, name, value, now, key, increment=True)
        audit(connection, "login_failure", correlation, result="denied")
        raise Rejected(401, "INVALID_CREDENTIALS")

    account_id = identity["id"]
    now = clock(connection)
    if select_one(
        connection,
        """
        SELECT id FROM securelab.account_session
        WHERE account_id = :account_id AND revoked_at IS NULL
          AND idle_expires_at > :now AND expires_at > :now LIMIT 1
    """,
        account_id=account_id,
        now=now,
    ):
        audit(connection, "session_rejection", correlation, account_id=account_id, result="denied")
        raise Rejected(409, "SESSION_ALREADY_ACTIVE")
    token = issue_session(connection, account_id, now)
    for event in ("login_success", "session_issuance"):
        audit(
            connection,
            event,
            correlation,
            account_id=account_id,
            actor=account_id,
            actor_role=identity["role"],
        )
    return token, identity


def session(connection, token, *, touch=True, lifecycle=False):
    if not token or len(token) != 43:
        raise Rejected(401, "AUTH_REQUIRED")
    lock_writes(connection)
    now = clock(connection)
    identity = select_one(
        connection,
        """
        SELECT a.id, a.role, a.status, a.email_normalized, s.id AS session_id,
               s.expires_at, p.password_hash, p.must_change_password, ap.id IS NOT NULL AS profile
        FROM securelab.account_session s
        JOIN securelab.account a ON a.id = s.account_id
        JOIN securelab.password_credential p ON p.account_id = a.id
        LEFT JOIN securelab.admin_profile ap ON ap.account_id = a.id
        WHERE s.token_hash = :digest AND s.revoked_at IS NULL
          AND s.idle_expires_at > :now AND s.expires_at > :now AND a.status = 'active'
    """,
        digest=digest_token(token),
        now=now,
    )
    if not eligible(connection, identity, lifecycle):
        raise Rejected(401, "AUTH_REQUIRED")
    if touch:
        connection.execute(
            text("""
            UPDATE securelab.account_session SET last_seen_at = :now, idle_expires_at = :idle
            WHERE id = :id
        """),
            {
                "id": identity["session_id"],
                "now": now,
                "idle": min(now + IDLE, identity["expires_at"]),
            },
        )
    return identity


def require_csrf(key, token, supplied):
    if not supplied or not supplied.isascii() or not compare_digest(csrf_for(key, token), supplied):
        raise Rejected(403, "CSRF_DENIED")


def revoke_sessions(connection, account_id, now):
    connection.execute(
        text("""
        UPDATE securelab.account_session SET revoked_at = :now
        WHERE account_id = :id AND revoked_at IS NULL
    """),
        {"id": account_id, "now": now},
    )


def logout(connection, identity, correlation):
    account_id = identity["id"]
    connection.execute(
        text("""
        UPDATE securelab.account_session SET revoked_at = :now WHERE id = :id
    """),
        {"id": identity["session_id"], "now": clock(connection)},
    )
    for event in ("logout", "session_revocation"):
        audit(
            connection,
            event,
            correlation,
            account_id=account_id,
            actor=account_id,
            actor_role=identity["role"],
        )


def change_password(connection, identity, current, new, correlation):
    account_id = identity["id"]
    if not password_matches(identity["password_hash"], current):
        raise Rejected(401, "INVALID_CREDENTIALS")
    if current == new:
        raise Rejected(422, "PASSWORD_REUSE")
    try:
        validate_password(new)
    except (ValueError, UnicodeError):
        raise Rejected(422, "INVALID_PASSWORD") from None
    replacement = HASHER.hash(new)
    now = clock(connection)
    connection.execute(
        text("""
        UPDATE securelab.password_credential
        SET password_hash = :password, changed_at = :now, must_change_password = false
        WHERE account_id = :id
    """),
        {"password": replacement, "now": now, "id": account_id},
    )
    revoke_sessions(connection, account_id, now)
    token = issue_session(connection, account_id, now)
    event = "first_use_password_change" if identity["must_change_password"] else "password_change"
    for action in (event, "session_revocation", "session_issuance"):
        audit(
            connection,
            action,
            correlation,
            account_id=account_id,
            actor=account_id,
            actor_role=identity["role"],
        )
    return token


def require_password_changed(connection, identity, correlation):
    if identity["must_change_password"]:
        audit(
            connection,
            "authorization_denial",
            correlation,
            account_id=identity["id"],
            actor=identity["id"],
            actor_role=identity["role"],
            result="denied",
        )
        raise Rejected(403, "PASSWORD_CHANGE_REQUIRED")


def admin_profile(connection, identity, correlation):
    require_password_changed(connection, identity, correlation)
    return select_one(
        connection,
        """
        SELECT p.admin_code, p.full_name, p.can_provision
        FROM securelab.admin_profile p WHERE p.account_id = :id
    """,
        id=identity["id"],
    )


# Delivery is handled out of band; these values are never returned by a public endpoint.
TICKETS = {
    "activation": ("account_activation", timedelta(hours=24), "provisioned"),
    "recovery": ("password_recovery", timedelta(minutes=15), "active"),
}


def issue_ticket(
    connection,
    *,
    kind,
    account_id,
    issuer,
    credential,
    correlation,
    local=False,
    lifecycle=False,
):
    table, lifetime, status = TICKETS[kind]
    if len(credential) != 43:
        raise ValueError("Expected a generated one-time credential.")
    lock_writes(connection)
    target = select_one(
        connection,
        """
        SELECT a.id, a.role, a.status, ap.id IS NOT NULL AS profile,
               b.singleton IS NOT NULL AS bootstrap
        FROM securelab.account a LEFT JOIN securelab.admin_profile ap ON ap.account_id = a.id
        LEFT JOIN securelab.bootstrap_installation b ON b.admin_account_id = a.id WHERE a.id = :id
    """,
        id=account_id,
    )
    actor = select_one(
        connection,
        """
        SELECT a.status, p.can_provision, c.must_change_password
        FROM securelab.account a JOIN securelab.admin_profile p ON p.account_id = a.id
        JOIN securelab.password_credential c ON c.account_id = a.id WHERE a.id = :id
    """,
        id=issuer,
    )
    authorized = actor and actor["status"] == "active" and actor["can_provision"]
    if not eligible(connection, target, lifecycle) or target["status"] != status or not authorized:
        raise Rejected(403, "ISSUANCE_DENIED")
    if local:
        if kind != "recovery" or not target["bootstrap"] or issuer != account_id:
            raise Rejected(403, "ISSUANCE_DENIED")
    elif actor["must_change_password"] or target["bootstrap"]:
        raise Rejected(403, "ISSUANCE_DENIED")
    now = clock(connection)
    connection.execute(
        text(f"""
        UPDATE securelab.{table} SET revoked_at = :now
        WHERE account_id = :account AND consumed_at IS NULL AND revoked_at IS NULL
    """),
        {"now": now, "account": account_id},
    )
    connection.execute(
        text(f"""
        INSERT INTO securelab.{table}
        (id, account_id, issued_by, token_digest, issued_at, expires_at)
        VALUES (:id, :account, :issuer, :digest, :now, :expires)
    """),
        {
            "id": uuid4(),
            "account": account_id,
            "issuer": issuer,
            "digest": digest_token(credential),
            "now": now,
            "expires": now + lifetime,
        },
    )
    audit(connection, f"{kind}_issuance", correlation, account_id=account_id, actor=issuer)
    return now + lifetime


def consume_ticket(connection, *, kind, token, new, source, key, correlation, lifecycle=False):
    table, _, status = TICKETS[kind]
    lock_writes(connection)
    now = clock(connection)
    prune_buckets(connection, now)
    if record(connection, kind, source, now, key) >= 20:
        raise Rejected(429, "AUTH_RATE_LIMITED")
    record(connection, kind, source, now, key, increment=True)
    target = select_one(
        connection,
        f"""
        SELECT t.id AS ticket_id, a.id, a.role, a.status, ap.id IS NOT NULL AS profile
        FROM securelab.{table} t JOIN securelab.account a ON a.id = t.account_id
        LEFT JOIN securelab.admin_profile ap ON ap.account_id = a.id
        WHERE t.token_digest = :digest AND t.expires_at > :now
          AND t.consumed_at IS NULL AND t.revoked_at IS NULL
    """,
        digest=digest_token(token),
        now=now,
    )
    if not eligible(connection, target, lifecycle) or target["status"] != status:
        audit(connection, f"{kind}_consumption", correlation, result="denied")
        raise Rejected(401, "INVALID_CREDENTIALS")
    try:
        validate_password(new)
    except (ValueError, UnicodeError):
        raise Rejected(422, "INVALID_PASSWORD") from None
    account_id = target["id"]
    connection.execute(
        text(f"""
        UPDATE securelab.{table} SET consumed_at = :now WHERE id = :id
    """),
        {"id": target["ticket_id"], "now": now},
    )
    connection.execute(
        text("""
        INSERT INTO securelab.password_credential
        (account_id, password_hash, changed_at, must_change_password)
        VALUES (:id, :hash, :now, false)
        ON CONFLICT (account_id) DO UPDATE SET
            password_hash = excluded.password_hash, changed_at = excluded.changed_at,
            must_change_password = false
    """),
        {"id": account_id, "hash": HASHER.hash(new), "now": now},
    )
    if kind == "activation":
        version = ", version = version + 1" if lifecycle else ""
        connection.execute(
            text(f"""
            UPDATE securelab.account SET status = 'active'{version} WHERE id = :id
        """),
            {"id": account_id},
        )
    revoke_sessions(connection, account_id, now)
    for event in (f"{kind}_consumption", "session_revocation"):
        audit(
            connection,
            event,
            correlation,
            account_id=account_id,
            actor=account_id,
            actor_role=target["role"],
        )

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from secrets import token_urlsafe
from threading import Barrier
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import select, text
from sqlalchemy.exc import DBAPIError

from app import wp24_auth as auth
from app.config import WP23_REVISION, Settings
from app.main import create_app
from app.wp23_audit import verify_chain
from app.wp23_initialization import HASHER, bootstrap
from app.wp23_models import account, admin_profile, audit_event, password_credential

ADMIN = "synthetic-auth@itm.kmutnb.ac.th"
TEMP = "Synthetic WP24 original 3199"
NEW = "Updated synthetic auth 983"
ORIGIN = "http://127.0.0.1:43122"
COOKIE = "securelab-local-session"
HEADERS = {"Origin": ORIGIN, "X-SecureLab-Request": "1"}
pytestmark = pytest.mark.postgres


@pytest.fixture
def environment(owner_engine, test_settings, tmp_path):
    secret = tmp_path / "synthetic-key"
    secret.write_text("39" * 32, encoding="ascii")
    with owner_engine.begin() as conn:
        assert bootstrap(
            conn,
            email=ADMIN,
            admin_code="FIX-WP24",
            full_name="Synthetic Admin",
            password=TEMP,
            correlation_id=uuid4(),
        )
        id_ = conn.scalar(select(account.c.id))
    config = Config(Path(__file__).parents[1] / "alembic.ini")
    command.upgrade(config, "0003_wp24")
    settings = Settings(
        environment=test_settings.environment,
        database_host=test_settings.database_host,
        database_port=test_settings.database_port,
        runtime_password_file=test_settings.runtime_password_file,
        auth_origin=ORIGIN,
        auth_key_file=secret,
    )
    try:
        with TestClient(create_app(settings), base_url=ORIGIN) as client:
            yield client, owner_engine, id_
    finally:
        command.downgrade(config, "0001_foundation")
        command.upgrade(config, WP23_REVISION)


def login(client, password=TEMP, email=ADMIN, **kwargs):
    return client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
        headers=kwargs.get("headers", HEADERS),
    )


def change(client, csrf, current=TEMP, new=NEW):
    return client.post(
        "/api/v1/auth/password/change",
        json={"currentPassword": current, "newPassword": new},
        headers={**HEADERS, "X-CSRF-Token": csrf},
    )


def logout(client, csrf):
    return client.post("/api/v1/auth/logout", headers={**HEADERS, "X-CSRF-Token": csrf})


def test_first_use_in_postgres_and_real_cookie(environment):
    client, owner, id_ = environment
    assert login(client, headers={**HEADERS, "Origin": "https://other.invalid"}).status_code == 403
    assert login(client, "incorrect").status_code == 401
    unknown = login(client, email="unknown@itm.kmutnb.ac.th")
    assert unknown.status_code == 401 and unknown.json()["code"] == "INVALID_CREDENTIALS"
    first = login(client)
    assert first.status_code == 200, first.text
    assert first.json()["passwordChangeRequired"]
    cookie = first.headers["set-cookie"]
    assert "HttpOnly" in cookie and "SameSite=lax" in cookie and "Path=/" in cookie
    assert "Secure;" not in cookie and "Domain=" not in cookie
    token = client.cookies[COOKIE]
    assert token not in first.text
    with owner.connect() as conn:
        assert conn.scalar(text("SELECT token_hash FROM securelab.account_session")) == (
            auth.digest_token(token)
        )
    assert client.get("/api/v1/me/profile").status_code == 403
    assert change(client, "incorrect-csrf").status_code == 403
    assert login(client).status_code == 409
    assert change(client, first.json()["csrfToken"], current="incorrect").status_code == 401
    result = change(client, first.json()["csrfToken"])
    assert result.status_code == 204, result.text
    assert token != client.cookies[COOKIE]
    assert client.get("/api/v1/auth/session", cookies={COOKIE: token}).status_code == 401
    session = client.get("/api/v1/auth/session").json()
    assert not session["passwordChangeRequired"]
    profile = client.get("/api/v1/me/profile")
    assert profile.json() == {
        "email": ADMIN,
        "adminCode": "FIX-WP24",
        "fullName": "Synthetic Admin",
        "canProvision": True,
        "status": "active",
        "role": "admin",
    }
    assert logout(client, session["csrfToken"]).status_code == 204
    assert client.get("/api/v1/auth/session").status_code == 401
    assert login(client).status_code == 401
    assert login(client, NEW).status_code == 200
    with owner.connect() as conn:
        assert conn.scalar(select(account.c.id)) == id_
        assert HASHER.verify(conn.scalar(select(password_credential.c.password_hash)), NEW)
        chain = conn.execute(select(audit_event).order_by(audit_event.c.chain_seq)).mappings().all()
        assert verify_chain(chain) and {"first_use_password_change", "logout"} <= {
            event["command"] for event in chain
        }
        assert all(secret not in str(chain) for secret in (TEMP, NEW, token))


def test_concurrent_login_and_expiry(environment):
    client, owner, _ = environment
    barrier = Barrier(2)

    def attempt():
        barrier.wait(timeout=6)
        return login(client).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        a, b = pool.submit(attempt), pool.submit(attempt)
        assert sorted((a.result(), b.result())) == [200, 409]
    with owner.begin() as conn:
        conn.exec_driver_sql("""
            UPDATE securelab.account_session SET issued_at = now() - interval '31 minutes',
             last_seen_at = now() - interval '31 minutes',
             idle_expires_at = now() - interval '1 sec'
        """)
    assert client.get("/api/v1/auth/session").status_code == 401
    assert login(client).status_code == 200
    with owner.begin() as conn:
        conn.exec_driver_sql("""
            UPDATE securelab.account_session SET issued_at = now() - interval '13 hours',
             last_seen_at = now() - interval '12 hours', idle_expires_at = now() - interval '1 sec',
             expires_at = now() - interval '1 sec'
        """)
    assert client.get("/api/v1/auth/session").status_code == 401


def test_rate_limit_and_response_redaction(environment):
    client, owner, _ = environment
    for _ in range(10):
        assert login(client, password="incorrect").status_code == 401
    assert login(client).status_code == 429
    with owner.begin() as conn:
        conn.exec_driver_sql("""
            UPDATE securelab.auth_rate_bucket SET window_start = window_start - interval '1 hour',
                   expires_at = expires_at - interval '1 hour'
        """)
    assert login(client).status_code == 200
    malformed = login(client, password="SYNTHETIC_REDACTION_" * 50)
    assert malformed.status_code == 422 and "SYNTHETIC_REDACTION_" not in malformed.text


def test_activation_and_bootstrap_recovery(environment):
    client, owner, first_id = environment
    assert login(client).status_code == 200
    target = uuid4()
    email = "activation-fixture@itm.kmutnb.ac.th"
    with owner.begin() as conn:
        now = auth.clock(conn)
        conn.execute(
            account.insert().values(
                id=target,
                role="admin",
                status="provisioned",
                email_normalized=email,
                created_at=now,
            )
        )
        conn.execute(
            admin_profile.insert().values(
                id=uuid4(),
                account_id=target,
                account_role="admin",
                admin_code="FIX_ACTIVATE",
                full_name="Activation fixture",
                can_provision=False,
                provisioned_at=now,
            )
        )
        recovery = token_urlsafe(32)
        auth.issue_ticket(
            conn,
            kind="recovery",
            account_id=first_id,
            issuer=first_id,
            credential=recovery,
            correlation=uuid4(),
            local=True,
        )
    reset = "/api/v1/auth/password/reset"
    payload = {"token": recovery, "newPassword": NEW}
    assert (
        client.post(reset, json=payload, headers={**HEADERS, "Origin": "null"}).status_code == 403
    )
    result = client.post(reset, json=payload, headers=HEADERS)
    assert result.status_code == 204, result.text
    assert client.post(reset, json=payload, headers=HEADERS).status_code == 401
    assert login(client, NEW).status_code == 200
    old, active = token_urlsafe(32), token_urlsafe(32)
    with owner.begin() as conn:
        for value in (old, active):
            auth.issue_ticket(
                conn,
                kind="activation",
                account_id=target,
                issuer=first_id,
                credential=value,
                correlation=uuid4(),
            )
    activation = "/api/v1/auth/activate"
    assert (
        client.post(
            activation, headers=HEADERS, json={"token": old, "newPassword": NEW}
        ).status_code
        == 401
    )
    result = client.post(activation, headers=HEADERS, json={"token": active, "newPassword": NEW})
    assert result.status_code == 204, result.text
    assert (
        client.post(
            activation, headers=HEADERS, json={"token": active, "newPassword": NEW}
        ).status_code
        == 401
    )
    assert login(client, NEW, email).status_code == 200


def test_runtime_permission_and_suspension(environment):
    client, owner, _ = environment
    with client.app.state.database.engine.connect() as conn:
        with pytest.raises(DBAPIError) as denied:
            conn.exec_driver_sql("UPDATE securelab.account SET role = 'teacher'")
        assert denied.value.orig.sqlstate == "42501"
    with client.app.state.database.engine.connect() as conn:
        with pytest.raises(DBAPIError) as denied:
            conn.exec_driver_sql("DELETE FROM securelab.audit_event")
        assert denied.value.orig.sqlstate == "42501"
    with owner.begin() as conn:
        fixture = uuid4()
        conn.execute(
            account.insert().values(
                id=fixture,
                role="admin",
                status="suspended",
                email_normalized="suspended@itm.kmutnb.ac.th",
                created_at=auth.clock(conn),
            )
        )
    assert login(client, email="suspended@itm.kmutnb.ac.th").status_code == 401


def test_ticket_expiry_wrong_role_rate_limit_and_concurrent_consumption(environment):
    client, owner, issuer = environment
    expired = token_urlsafe(32)
    active = token_urlsafe(32)
    subject = uuid4()
    teacher = uuid4()
    with owner.begin() as conn:
        now = auth.clock(conn)
        conn.execute(
            account.insert(),
            [
                {
                    "id": subject,
                    "role": "admin",
                    "status": "provisioned",
                    "created_at": now,
                    "email_normalized": "ticket-test@itm.kmutnb.ac.th",
                },
                {
                    "id": teacher,
                    "role": "teacher",
                    "status": "provisioned",
                    "created_at": now,
                    "email_normalized": "teacher-ticket@itm.kmutnb.ac.th",
                },
            ],
        )
        conn.execute(
            admin_profile.insert().values(
                id=uuid4(),
                account_id=subject,
                account_role="admin",
                admin_code="FIX_TICKET",
                full_name="Ticket fixture",
                can_provision=False,
                provisioned_at=now,
            )
        )
        with pytest.raises(auth.Rejected):
            auth.issue_ticket(
                conn,
                kind="activation",
                account_id=teacher,
                issuer=issuer,
                credential=active,
                correlation=uuid4(),
                local=True,
            )
        auth.issue_ticket(
            conn,
            kind="recovery",
            account_id=issuer,
            issuer=issuer,
            credential=expired,
            correlation=uuid4(),
            local=True,
        )
        conn.exec_driver_sql("""
            UPDATE securelab.password_recovery
            SET issued_at = now() - interval '20 minutes',
                expires_at = now() - interval '5 minutes'
        """)
    denied = client.post(
        "/api/v1/auth/password/reset", headers=HEADERS, json={"token": expired, "newPassword": NEW}
    )
    assert denied.status_code == 401
    assert login(client).status_code == 200
    current = client.get("/api/v1/auth/session").json()
    assert change(client, current["csrfToken"]).status_code == 204

    with owner.begin() as conn:
        with pytest.raises(auth.Rejected):
            auth.issue_ticket(
                conn,
                kind="activation",
                account_id=teacher,
                issuer=issuer,
                credential=active,
                correlation=uuid4(),
            )
        auth.issue_ticket(
            conn,
            kind="activation",
            account_id=subject,
            issuer=issuer,
            credential=active,
            correlation=uuid4(),
        )
    gate = Barrier(2)

    def consume():
        gate.wait(timeout=6)
        return client.post(
            "/api/v1/auth/activate", headers=HEADERS, json={"token": active, "newPassword": NEW}
        ).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        first, second = pool.submit(consume), pool.submit(consume)
        assert sorted((first.result(), second.result())) == [204, 401]
    for _ in range(18):
        assert (
            client.post(
                "/api/v1/auth/activate", headers=HEADERS, json={"token": active, "newPassword": NEW}
            ).status_code
            == 401
        )
    assert (
        client.post(
            "/api/v1/auth/activate", headers=HEADERS, json={"token": active, "newPassword": NEW}
        ).status_code
        == 429
    )

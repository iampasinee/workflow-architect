import csv
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO, StringIO
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import select, text
from test_wp24_auth import HEADERS, ORIGIN, environment  # noqa: F401
from test_wp25_academic import CONFIG, catalog  # noqa: F401
from test_wp26_masters import create, masters  # noqa: F401

from app.main import create_app
from app.wp23_audit import verify_chain
from app.wp23_models import audit_event
from app.wp26_import import read

FIXTURES = Path(__file__).parents[2] / "e2e" / "fixtures"
PASSWORD = "Synthetic WP26 Pass 34"


@pytest.fixture
def lifecycle(masters):  # noqa: F811
    existing, owner, headers, year = masters
    cfg = Config(CONFIG)
    command.upgrade(cfg, "0006_wp26_lifecycle")
    settings = existing.app.state.settings.model_copy(update={"lifecycle_enabled": True})
    try:
        with TestClient(create_app(settings), base_url=ORIGIN) as client:
            client.cookies.update(existing.cookies)
            assert client.get("/health/ready").status_code == 200
            yield client, settings, owner, headers, year
    finally:
        command.downgrade(cfg, "0005_wp26_masters")


def subject(client, headers, role, year):
    if role == "teacher":
        body = {
            "code": "FIX-T26",
            "fullName": "Synthetic Teacher",
            "email": "fixture26@itm.kmutnb.ac.th",
        }
    else:
        major = client.get("/api/v1/academic/majors", params={"q": "INET"}).json()["items"][0]
        body = {
            "code": "6700000009871",
            "fullName": "Synthetic Student",
            "email": "s6700000009871@email.kmutnb.ac.th",
            "majorId": major["id"],
            "admissionYear": year,
        }
    created = create(client, f"/api/v1/{role}s", body, headers)
    assert created.status_code == 201, created.text
    return created.json()


def issue(client, headers, account):
    response = client.post(f"/api/v1/accounts/{account}/activation", headers=headers)
    assert response.status_code == 200, response.json().get("code")
    assert response.headers["cache-control"] == "no-store"
    return response.json()["credential"]


@pytest.mark.postgres
@pytest.mark.parametrize("role", ["student", "teacher"])
def test_scope_provisioning_activation_session_and_suspension(lifecycle, role):
    admin, settings, owner, headers, year = lifecycle
    master = subject(admin, headers, role, year)
    assert master["accountId"] is None
    account = create(admin, "/api/v1/accounts", {"role": role, "profileId": master["id"]}, headers)
    assert account.status_code == 200, account.text
    account_id = account.json()["id"]
    old = issue(admin, headers, account_id)
    current = issue(admin, headers, account_id)
    with TestClient(create_app(settings), base_url=ORIGIN) as user:
        credentials = {"email": master["email"], "password": PASSWORD}
        assert user.post("/api/v1/auth/login", json=credentials, headers=HEADERS).status_code == 401
        route = "/api/v1/auth/activate"
        assert (
            user.post(
                route, json={"token": old, "newPassword": PASSWORD}, headers=HEADERS
            ).status_code
            == 401
        )
        assert (
            user.post(
                route, json={"token": current, "newPassword": PASSWORD}, headers=HEADERS
            ).status_code
            == 204
        )
        assert (
            user.post(
                route, json={"token": current, "newPassword": PASSWORD}, headers=HEADERS
            ).status_code
            == 401
        )
        login = user.post("/api/v1/auth/login", json=credentials, headers=HEADERS)
        assert login.status_code == 200
        assert login.json()["role"] == role
        assert user.get("/api/v1/me/profile").json()["id"] == master["id"]
        assert user.get("/api/v1/students").status_code == 403
        assert user.get("/api/v1/academic/faculties").status_code == 403
        assert user.get("/api/v1/auth/session").status_code == 200
        detail = admin.get(f"/api/v1/{role}s/{master['id']}")
        change = admin.put(
            f"/api/v1/{role}s/{master['id']}/status",
            headers={
                **headers,
                "If-Match": detail.headers["ETag"],
            },
            json={"status": "suspended", "reason": "Synthetic lifecycle test"},
        )
        assert change.status_code == 200, change.text
        assert user.get("/api/v1/auth/session").status_code == 401
        assert user.post("/api/v1/auth/login", json=credentials, headers=HEADERS).status_code == 401
    with owner.connect() as connection:
        rows = (
            connection.execute(select(audit_event).order_by(audit_event.c.chain_seq))
            .mappings()
            .all()
        )
        assert verify_chain(rows)
        assert any(row["command"] == "login_success" and row["actor_role"] == role for row in rows)


@pytest.mark.postgres
def test_non_provisioning_admin_cannot_issue_and_bootstrap_is_protected(lifecycle):
    admin, settings, _, headers, _ = lifecycle
    (bootstrap,) = admin.get("/api/v1/admins").json()["items"]
    denied = admin.put(
        f"/api/v1/admins/{bootstrap['id']}/status",
        json={"status": "suspended", "reason": "Synthetic"},
        headers={**headers, "If-Match": f'"{bootstrap["version"]}"'},
    )
    assert denied.json()["code"] == "BOOTSTRAP_ADMIN_PROTECTED"
    response = create(
        admin,
        "/api/v1/admins",
        {
            "code": "FIX-ADMIN26",
            "fullName": "Synthetic Staff",
            "email": "staff26@itm.kmutnb.ac.th",
        },
        headers,
    )
    assert response.status_code == 201, response.text
    profile = response.json()
    token = issue(admin, headers, profile["accountId"])
    with TestClient(create_app(settings), base_url=ORIGIN) as user:
        assert (
            user.post(
                "/api/v1/auth/activate",
                headers=HEADERS,
                json={
                    "token": token,
                    "newPassword": PASSWORD,
                },
            ).status_code
            == 204
        )
        session = user.post(
            "/api/v1/auth/login",
            headers=HEADERS,
            json={
                "email": profile["email"],
                "password": PASSWORD,
            },
        )
        assert session.status_code == 200
        response = user.post(
            f"/api/v1/accounts/{profile['accountId']}/activation",
            headers={**HEADERS, "X-CSRF-Token": session.json()["csrfToken"]},
        )
        assert response.status_code == 403
        directory = admin.get("/api/v1/admins").json()["items"]
        current = next(item for item in directory if item["id"] == profile["id"])
        assert current["status"] == "active" and not current["canProvision"]
        suspended = admin.put(
            f"/api/v1/admins/{profile['id']}/status",
            headers={**headers, "If-Match": f'"{current["version"]}"'},
            json={"status": "suspended", "reason": "Synthetic administrator lifecycle"},
        )
        assert suspended.status_code == 200 and suspended.json()["status"] == "suspended"
        assert user.get("/api/v1/auth/session").status_code == 401


def roster_bytes(extension, rows):
    header = ["student_id", "email", "full_name"]
    if extension == "csv":
        stream = StringIO()
        csv.writer(stream).writerows([header, *rows])
        return stream.getvalue().encode("utf-8-sig")
    if extension == "xlsx":
        from openpyxl import Workbook

        book = Workbook()
        for row in [header, *rows]:
            book.active.append(row)
        stream = BytesIO()
        book.save(stream)
        return stream.getvalue()
    return (FIXTURES / "student-mixed.pdf").read_bytes()


@pytest.mark.postgres
@pytest.mark.parametrize("extension", ["csv", "xlsx", "pdf"])
def test_preview_commit_and_reimport(extension, lifecycle):
    client, _, owner, headers, _ = lifecycle
    major = client.get("/api/v1/academic/majors", params={"q": "INET"}).json()["items"][0]
    data = roster_bytes(
        extension,
        [
            ["6700000002221", "s6700000002221@email.kmutnb.ac.th", "Synthetic Student"],
            ["6700000002222", "s6700000002222@email.kmutnb.ac.th", "นักศึกษา ทดสอบ"],
        ],
    )

    def preview():
        result = client.post(
            "/api/v1/students/imports/preview",
            headers=headers,
            files={"file": (f"fixture.{extension}", data)},
            data={"majorId": major["id"], "admissionYear": "2567"},
        )
        assert result.status_code == 200, result.text
        assert all(row["errorCode"] is None for row in result.json()["rows"]), result.json()
        return result.json()

    def commit(result):
        response = client.post(
            "/api/v1/students/imports/commit",
            headers=headers,
            json={
                "reviewToken": result["reviewToken"],
                "digest": result["sourceDigest"],
            },
        )
        assert response.status_code == 201, response.text
        return response.json()

    result = preview()
    assert commit(result)["count"] >= 1
    assert commit(result)["count"] >= 1
    assert commit(preview())["count"] == 0
    with owner.connect() as connection:
        assert (
            connection.scalar(
                text("""
            SELECT count(*) FROM securelab.import_batch WHERE normalized_rows <> '[]'::jsonb
        """)
            )
            == 0
        )


def test_xlsx_preserves_zero_prefixed_ids():
    data = roster_bytes(
        "xlsx", [["00123456789", "s00123456789@email.kmutnb.ac.th", "Synthetic Student"]]
    )
    assert read(data, "fixture.xlsx")[0]["studentCode"] == "00123456789"


@pytest.mark.postgres
def test_parallel_directory_and_academic_reads_share_session(lifecycle):
    client, _, _, _, _ = lifecycle
    routes = ["/api/v1/students", "/api/v1/teachers", "/api/v1/academic/faculties"] * 5
    with ThreadPoolExecutor(max_workers=6) as workers:
        assert [response.status_code for response in workers.map(client.get, routes)] == [200] * 15


@pytest.mark.postgres
def test_import_mixed_invalid_conflict_and_stale_review(lifecycle):
    client, _, _, headers, _ = lifecycle
    year = 2567
    student = subject(client, headers, "student", year)
    new_code = "6700000012122"
    new = [new_code, f"s{new_code}@email.kmutnb.ac.th", "Synthetic New Student"]
    existing = [student["code"], student["email"], student["fullName"]]

    def preview(rows):
        response = client.post(
            "/api/v1/students/imports/preview",
            headers=headers,
            files={"file": ("roster.csv", roster_bytes("csv", rows))},
            data={"majorId": student["majorId"], "admissionYear": str(year)},
        )
        assert response.status_code == 200, response.text
        return response.json()

    def commit(batch):
        return client.post(
            "/api/v1/students/imports/commit",
            headers=headers,
            json={"reviewToken": batch["reviewToken"], "digest": batch["sourceDigest"]},
        )

    conflict = preview([[*existing[:2], "Different Synthetic Name"], new])
    assert [row["status"] for row in conflict["rows"]] == ["IDENTITY_CONFLICT", "NEW_VALID"]
    assert commit(conflict).status_code == 409
    invalid = preview([["invalid", "missing", "Incomplete"], new])
    assert invalid["rows"][0]["status"] == "INVALID_ROW"
    assert commit(invalid).status_code == 409
    assert client.get("/api/v1/students", params={"q": new_code}).json()["filteredCount"] == 0

    mixed = preview([existing, new, new])
    assert [row["status"] for row in mixed["rows"]] == [
        "EXISTING_MATCH",
        "NEW_VALID",
        "DUPLICATE_IN_FILE",
    ]
    parallel = preview([new])
    assert commit(mixed).json()["count"] == 1
    assert commit(parallel).json()["code"] == "STALE_IMPORT_PREVIEW"
    assert client.get(f"/api/v1/students/{student['id']}").json() == student
    assert client.get("/api/v1/students", params={"q": new_code}).json()["filteredCount"] == 1


@pytest.mark.postgres
def test_activation_expiry_revocation_password_change_and_logout(lifecycle):
    admin, settings, owner, headers, year = lifecycle
    student = subject(admin, headers, "student", year)
    response = create(
        admin, "/api/v1/accounts", {"role": "student", "profileId": student["id"]}, headers
    )
    account_id = response.json()["id"]
    expired = issue(admin, headers, account_id)
    with owner.begin() as connection:
        connection.execute(
            text("""
            UPDATE securelab.account_activation SET
                issued_at=clock_timestamp()-interval '25 hours',
                expires_at=clock_timestamp()-interval '1 hour'
            WHERE account_id=:id
        """),
            {"id": account_id},
        )
    with TestClient(create_app(settings), base_url=ORIGIN) as user:

        def activate(token):
            return user.post(
                "/api/v1/auth/activate",
                json={"token": token, "newPassword": PASSWORD},
                headers=HEADERS,
            ).status_code

        assert activate(expired) == 401
        route = f"/api/v1/accounts/{account_id}/activation"
        revoked = issue(admin, headers, account_id)
        assert admin.delete(route, headers=headers).status_code == 204
        assert activate(revoked) == 401
        ready = issue(admin, headers, account_id)
        assert activate(ready) == 204
        login = user.post(
            "/api/v1/auth/login",
            headers=HEADERS,
            json={
                "email": student["email"],
                "password": PASSWORD,
            },
        )
        change = user.post(
            "/api/v1/auth/password/change",
            json={
                "currentPassword": PASSWORD,
                "newPassword": "Synthetic Changed 601",
            },
            headers={**HEADERS, "X-CSRF-Token": login.json()["csrfToken"]},
        )
        assert change.status_code == 204
        session = user.get("/api/v1/auth/session")
        assert session.json()["role"] == "student"
        cookie = dict(user.cookies)
        assert (
            user.post(
                "/api/v1/auth/logout",
                headers={
                    **HEADERS,
                    "X-CSRF-Token": session.json()["csrfToken"],
                },
            ).status_code
            == 204
        )
        user.cookies.update(cookie)
        assert user.get("/api/v1/auth/session").status_code == 401

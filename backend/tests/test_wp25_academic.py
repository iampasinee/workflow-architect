from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path
from secrets import token_urlsafe
from types import SimpleNamespace
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import inspect, select
from test_wp24_auth import HEADERS, change, environment, login  # noqa: F401

from app.config import MigrationSettings
from app.wp23_audit import verify_chain
from app.wp23_initialization import seed_references
from app.wp23_models import account, audit_event, department, faculty, major, password_credential
from app.wp24_operator import issue
from app.wp25_academic import academic_period

CONFIG = Path(__file__).parents[1] / "alembic.ini"
BASE = "/api/v1/academic"


@pytest.mark.parametrize(
    ("instant", "year", "term"),
    [
        ("2026-05-31T16:59:59+00:00", 2568, "summer"),
        ("2026-05-31T17:00:00+00:00", 2569, "1"),
        ("2026-11-30T16:59:59+00:00", 2569, "1"),
        ("2026-11-30T17:00:00+00:00", 2569, "2"),
        ("2027-03-31T16:59:59+00:00", 2569, "2"),
        ("2027-03-31T17:00:00+00:00", 2569, "summer"),
    ],
)
def test_bangkok_boundaries(instant, year, term):
    result = academic_period(datetime.fromisoformat(instant))
    assert (result["currentAcademicYear"], result["term"], result["timeZone"]) == (
        year,
        term,
        "Asia/Bangkok",
    )


@pytest.mark.postgres
def test_wp24_bootstrap_recovery_operator_accepts_wp25_revision(catalog):
    _, owner, _ = catalog
    handoff = token_urlsafe(32)
    with owner.begin() as connection:
        issue(
            connection,
            MigrationSettings(),
            SimpleNamespace(kind="bootstrap-recovery", account=None, issuer=None),
            handoff,
            uuid4(),
        )
        rows = (
            connection.execute(select(audit_event).order_by(audit_event.c.chain_seq))
            .mappings()
            .all()
        )
        assert rows[-1]["command"] == "recovery_issuance"
        assert verify_chain(rows)


def snapshot(connection):
    return [
        connection.execute(select(table).order_by(table.c[order])).all()
        for table, order in (
            (account, "id"),
            (password_credential, "account_id"),
            (faculty, "id"),
            (department, "id"),
            (major, "id"),
            (audit_event, "chain_seq"),
        )
    ]


@pytest.fixture
def catalog(environment):  # noqa: F811 -- pytest injects the imported fixture
    client, owner, _ = environment
    with owner.begin() as connection:
        seed_references(connection, academic=True, rooms=True, correlation_id=uuid4())
        baseline = snapshot(connection)
        existing_tables = set(inspect(connection).get_table_names(schema="securelab"))
    try:
        command.upgrade(Config(CONFIG), "0004_wp25")
        with owner.connect() as connection:
            assert snapshot(connection) == baseline
            assert set(inspect(connection).get_table_names(schema="securelab")) == (
                existing_tables | {"class_group", "class_group_counter"}
            )
        assert client.get(f"{BASE}/majors").status_code == 401
        restricted = login(client)
        assert restricted.status_code == 200
        assert client.get(f"{BASE}/majors").json()["code"] == "PASSWORD_CHANGE_REQUIRED"
        assert change(client, restricted.json()["csrfToken"]).status_code == 204
        token = client.get("/api/v1/auth/session").json()["csrfToken"]
        yield client, owner, {**HEADERS, "X-CSRF-Token": token}
    finally:
        command.downgrade(Config(CONFIG), "0003_wp24")


@pytest.mark.postgres
def test_hierarchy_crud_and_authorization(catalog):
    client, owner, headers = catalog
    faculty_path = f"{BASE}/faculties"
    (faculty_item,) = client.get(faculty_path).json()["items"]
    (department_item,) = client.get(f"{BASE}/departments").json()["items"]
    assert department_item["parentId"] == faculty_item["id"]
    majors = client.get(f"{BASE}/majors", params={"limit": 2}).json()
    assert majors["resultCount"] == 5 and len(majors["items"]) == 2
    assert (
        len(client.get(f"{BASE}/majors", params={"cursor": majors["nextCursor"]}).json()["items"])
        == 3
    )

    faculty_id = faculty_item["id"]
    original = f"{faculty_path}/{faculty_id}"
    assert (
        client.delete(original, headers={**headers, "If-Match": '"1"'}).json()["code"]
        == "ACADEMIC_REFERENCED"
    )
    payload = {"code": "FIX-WP25", "name": "Synthetic faculty", "status": "active"}
    key = str(uuid4())
    create_headers = {**headers, "Idempotency-Key": key}
    assert client.post(faculty_path, json=payload, headers=HEADERS).status_code == 403
    created = client.post(faculty_path, json=payload, headers=create_headers)
    assert created.status_code == 201, created.text
    assert client.post(faculty_path, json=payload, headers=create_headers).json() == created.json()
    assert (
        client.post(faculty_path, json={**payload, "code": "OTHER"}, headers=create_headers).json()[
            "code"
        ]
        == "IDEMPOTENCY_CONFLICT"
    )
    target = f"{faculty_path}/{created.json()['id']}"
    assert client.put(target, json=payload, headers=headers).json()["code"] == "VERSION_REQUIRED"
    updated = client.put(
        target,
        json={**payload, "status": "inactive"},
        headers={
            **headers,
            "If-Match": created.headers["ETag"],
        },
    )
    assert updated.status_code == 200, updated.text
    assert (
        client.delete(target, headers={**headers, "If-Match": '"1"'}).json()["code"]
        == "STALE_VERSION"
    )
    denied = client.post(
        f"{BASE}/departments",
        headers={**headers, "Idempotency-Key": str(uuid4())},
        json={
            "code": "FIX-CHILD",
            "name": "Synthetic department",
            "status": "active",
            "parentId": created.json()["id"],
        },
    )
    assert denied.json()["code"] == "INACTIVE_ACADEMIC_PARENT"
    assert (
        client.delete(target, headers={**headers, "If-Match": updated.headers["ETag"]}).status_code
        == 204
    )
    with owner.connect() as connection:
        rows = (
            connection.execute(select(audit_event).order_by(audit_event.c.chain_seq))
            .mappings()
            .all()
        )
        assert verify_chain(rows)
        assert sum(row["command"] == "academic_create" for row in rows) == 1


@pytest.mark.postgres
def test_atomic_structure_and_concurrent_sequence(catalog):
    client, _, headers = catalog
    year = client.get("/api/v1/academic-settings").json()["currentAcademicYear"]
    major_item = next(
        item for item in client.get(f"{BASE}/majors").json()["items"] if item["code"] == "IT"
    )
    group_payload = {"majorId": major_item["id"], "admissionYear": year, "status": "active"}
    groups = f"{BASE}/class-groups"

    def allocate(_):
        response = client.post(
            groups, json=group_payload, headers={**headers, "Idempotency-Key": str(uuid4())}
        )
        assert response.status_code == 201, response.text
        return response.json()

    with ThreadPoolExecutor(max_workers=2) as pool:
        first, second = sorted(pool.map(allocate, range(2)), key=lambda row: row["sequence"])
    assert (first["code"], second["code"]) == ("IT-RA", "IT-RB")
    assert (
        client.delete(
            f"{groups}/{second['id']}", headers={**headers, "If-Match": '"1"'}
        ).status_code
        == 204
    )
    assert allocate(0)["code"] == "IT-RC"

    (faculty_item,) = client.get(f"{BASE}/faculties").json()["items"]
    new = {"mode": "new", "status": "active"}
    draft = {
        "faculty": {**new, "code": "FIX-ATOMIC", "name": "Synthetic new faculty"},
        "department": {**new, "code": "FIX-DEPT", "name": "Synthetic new department"},
        "major": {**new, "code": "FIX-MAJOR", "name": "Synthetic new major"},
        "admissionYear": year + 1,
        "groupCount": 2,
    }
    structure = "/api/v1/academic-structures"
    command_headers = {**headers, "Idempotency-Key": str(uuid4())}
    declined = client.post(structure, json=draft, headers=command_headers)
    assert declined.json()["code"] == "INVALID_ADMISSION_YEAR"
    assert client.get(f"{BASE}/faculties").json()["items"] == [faculty_item]
    valid = client.post(structure, json={**draft, "admissionYear": year}, headers=command_headers)
    assert valid.status_code == 201, valid.text
    assert valid.json()["groupCodes"] == ["FIX-MAJOR-RA", "FIX-MAJOR-RB"]

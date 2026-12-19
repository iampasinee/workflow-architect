from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from test_wp24_auth import ORIGIN, environment  # noqa: F401 -- shared guarded fixture
from test_wp25_academic import CONFIG, catalog  # noqa: F401 -- shared guarded fixture

from app.main import create_app

pytestmark = pytest.mark.postgres


@pytest.fixture
def masters(catalog):  # noqa: F811 -- pytest injects the imported fixture
    existing, owner, headers = catalog
    assert existing.get("/api/v1/students").status_code == 404
    config = Config(CONFIG)
    command.upgrade(config, "0005_wp26_masters")
    try:
        settings = existing.app.state.settings.model_copy(update={"masters_enabled": True})
        with TestClient(create_app(settings), base_url=ORIGIN) as client:
            assert client.get("/api/v1/students").status_code == 401
            client.cookies.update(existing.cookies)
            assert client.get("/health/ready").status_code == 200
            year = client.get("/api/v1/academic-settings").json()["currentAcademicYear"]
            yield client, owner, headers, year
    finally:
        command.downgrade(config, "0004_wp25")


def create(client, route, payload, headers):
    return client.post(
        route,
        json=payload,
        headers={**headers, "Idempotency-Key": str(uuid4())},
    )


def test_students_filters_counts_course_year_and_identity_persist(masters):
    client, owner, headers, year = masters
    major = client.get("/api/v1/academic/majors", params={"q": "INET"}).json()["items"][0]
    route = "/api/v1/students"
    payload = {
        "code": "00-12345-6789",
        "fullName": "A Student Fixture",
        "email": " S00123456789@EMAIL.KMUTNB.AC.TH ",
        "majorId": major["id"],
        "admissionYear": year - 5,
    }
    response = create(client, route, payload, headers)
    assert response.status_code == 201, response.text
    created = response.json()
    assert created["accountId"] is None
    assert created["yearLevel"] == 6
    assert created["faceEnrollment"] == "not_enabled"
    assert created["code"] == "00123456789"
    assert create(client, route, payload, headers).status_code == 409
    other = {
        **payload,
        "code": "00123456788",
        "fullName": "Z Student Fixture",
        "email": "s00123456788@email.kmutnb.ac.th",
        "admissionYear": year,
    }
    assert create(client, route, other, headers).status_code == 201
    response = client.get(route, params={"limit": 1})
    assert response.status_code == 200, response.text
    page = response.json()
    assert page["filteredCount"] == page["globalCounts"]["total"] == 2
    assert page["globalCounts"]["activated"] == 0
    assert page["nextCursor"]
    second = client.get(route, params={"limit": 1, "cursor": page["nextCursor"]}).json()
    assert second["items"][0]["id"] == created["id"]
    scoped = client.get(
        route,
        params={
            "q": "A Student",
            "limit": 1,
            "facultyId": created["facultyId"],
            "departmentId": created["departmentId"],
            "majorId": created["majorId"],
            "admissionYear": year - 5,
            "yearLevel": 6,
            "unassigned": True,
            "registration": "not_activated",
            "status": "active",
        },
    ).json()
    assert scoped["items"] == [created]
    assert scoped["filteredCount"] == 1 and scoped["globalCounts"]["total"] == 2
    assert scoped["nextCursor"] is None
    assert client.get(route, params={"q": "00123456789"}).json()["items"] == [created]
    assert (
        client.get(
            route,
            params={"limit": 1, "cursor": page["nextCursor"], "yearLevel": 6},
        ).json()["code"]
        == "INVALID_CURSOR"
    )
    filtered = client.get(route, params={"yearLevel": 6, "limit": 1}).json()
    assert filtered["filteredCount"] == 1
    assert filtered["items"] == [created]
    assert client.get(route, params={"q": "no match"}).json()["filteredCount"] == 0

    target = f"{route}/{created['id']}"
    updated = client.put(
        target,
        json={**payload, "fullName": "Edited Student Fixture"},
        headers={
            **headers,
            "If-Match": '"1"',
        },
    )
    assert updated.status_code == 200, updated.text
    assert client.get(target).json()["id"] == created["id"]
    assert (
        client.delete(target, headers={**headers, "If-Match": '"1"'}).json()["code"]
        == "STALE_VERSION"
    )
    status = client.put(
        f"{target}/status",
        json={"status": "suspended", "reason": "Test"},
        headers={**headers, "If-Match": updated.headers["ETag"]},
    )
    assert status.status_code == 200, status.text
    assert client.get(route, params={"status": "suspended"}).json()["filteredCount"] == 1
    with owner.connect() as connection:
        assert connection.scalar(text("SELECT count(*) FROM securelab.account")) == 1
    assert (
        client.delete(target, headers={**headers, "If-Match": status.headers["ETag"]}).status_code
        == 204
    )


def test_class_group_assignment_is_atomic_and_requires_explicit_reassignment(masters):
    client, _, headers, year = masters
    group_path = "/api/v1/academic/class-groups"
    student_path = "/api/v1/students"
    major_id = client.get("/api/v1/academic/majors", params={"q": "INET"}).json()["items"][0]["id"]
    group_data = {"majorId": major_id, "admissionYear": year, "status": "active"}
    first = create(client, group_path, group_data, headers).json()["id"]
    second = create(client, group_path, group_data, headers).json()["id"]
    data = {
        "code": "00123456789",
        "fullName": "Student Fixture",
        "email": "s00123456789@email.kmutnb.ac.th",
        "majorId": major_id,
        "admissionYear": year,
    }
    student = create(client, student_path, data, headers).json()["id"]
    other = create(
        client,
        student_path,
        {
            **data,
            "code": "00123456788",
            "email": "s00123456788@email.kmutnb.ac.th",
            "admissionYear": year - 1,
        },
        headers,
    ).json()["id"]

    def assign(target, ids, reassign=False):
        return client.put(
            f"{group_path}/{target}/members",
            json={"studentIds": ids, "allowReassign": reassign},
            headers={**headers, "Idempotency-Key": str(uuid4())},
        )

    location = f"{student_path}/{student}"
    assert assign(first, [student, other]).json()["code"] == "STUDENT_COHORT_MISMATCH"
    assert client.get(location).json()["classGroupId"] is None
    assert assign(first, [student]).status_code == 200
    assert assign(second, [student]).json()["code"] == "GROUP_REASSIGNMENT_REQUIRED"
    assert client.get(location).json()["classGroupId"] == first
    assert assign(second, [student], True).status_code == 200
    assert client.get(location).json()["classGroupId"] == second
    assert client.get(student_path, params={"classGroupId": second}).json()["filteredCount"] == 1
    assert client.get(student_path, params={"classGroupId": first}).json()["filteredCount"] == 0


def test_teacher_fk_and_role_binding_require_approved_identity(masters):
    client, owner, headers, _ = masters
    (faculty_item,) = client.get("/api/v1/academic/faculties").json()["items"]
    (department_item,) = client.get("/api/v1/academic/departments").json()["items"]
    route = "/api/v1/teachers"
    data = {
        "code": "FIX-TCH-001",
        "fullName": "Teacher Fixture",
        "email": "fixture-teacher@itm.kmutnb.ac.th",
        "departmentId": department_item["id"],
    }
    assert create(client, route, data, headers).json()["code"] == "INVALID_ACADEMIC_PARENT"
    result = create(client, route, {**data, "facultyId": faculty_item["id"]}, headers)
    assert result.status_code == 201, result.text
    item = client.get(route, params={"facultyId": faculty_item["id"]}).json()["items"][0]
    assert item["accountId"] is None
    assert item["departmentId"] == department_item["id"]
    with owner.begin() as connection:
        with pytest.raises(IntegrityError) as failure, connection.begin_nested():
            connection.execute(
                text("""
                UPDATE securelab.teacher_profile SET account_id = (SELECT id FROM securelab.account)
                WHERE id=:id
            """),
                {"id": item["id"]},
            )
        assert failure.value.orig.sqlstate == "23503"
    assert (
        client.delete(
            f"{route}/{item['id']}",
            headers={
                **headers,
                "If-Match": result.headers["ETag"],
            },
        ).status_code
        == 204
    )

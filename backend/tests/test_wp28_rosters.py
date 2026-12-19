from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from test_wp24_auth import HEADERS, ORIGIN, environment  # noqa: F401
from test_wp25_academic import CONFIG, catalog  # noqa: F401
from test_wp26_lifecycle import lifecycle, roster_bytes  # noqa: F401
from test_wp26_masters import create, masters  # noqa: F401
from test_wp27_catalog import catalog_runtime  # noqa: F401

from app.main import create_app


@pytest.mark.postgres
def test_section_filter_counts_effective_members_before_paging(roster_fixture):  # noqa: F811
    admin, _, _, headers, year = roster_fixture
    major, courses, teachers, students, sections = seed(admin, headers, year)
    for index in (0, 2):
        url = f"/api/v1/sections/{sections[index]['id']}"
        assert (
            admin.post(
                url + "/roster/batch",
                headers=versioned(headers, admin.get(url)),
                json={"action": "include", "studentIds": [students[index]["id"]]},
            ).status_code
            == 200
        )
    filters = {
        "courseId": courses[0]["id"],
        "teacherId": teachers[0]["id"],
        "majorId": major,
        "year": year,
        "semester": "2",
        "status": "active",
        "rosterStatus": "configured",
        "order": "section",
        "limit": 1,
    }
    for offset, index in enumerate((0, 2)):
        result = admin.get("/api/v1/sections", params={**filters, "offset": offset})
        assert result.status_code == 200, result.text
        assert result.json() == {"ids": [sections[index]["id"]], "filteredCount": 2}
    assert admin.get("/api/v1/sections", params={**filters, "majorId": str(uuid4())}).json() == {
        "ids": [],
        "filteredCount": 0,
    }


@pytest.mark.postgres
@pytest.mark.parametrize("extension", ["csv", "xlsx", "pdf"])
def test_admin_import_creates_and_enrolls_atomically(roster_fixture, extension):
    admin, _, _, headers, year = roster_fixture
    major, _, _, _, sections = seed(admin, headers, year)
    url = f"/api/v1/sections/{sections[0]['id']}"
    fields = {"majorId": major, "admissionYear": str(year)}
    code = f"{year % 100:02d}0000002901"
    if extension == "pdf":
        fields["admissionYear"] = "2567"
    csv_rows = [[code, f"s{code}@email.kmutnb.ac.th", "Synthetic Roster Student"]]
    document = roster_bytes(extension, csv_rows)
    preview = admin.post(
        url + "/roster/imports/preview",
        headers=versioned(headers, admin.get(url)),
        files={"file": (f"roster.{extension}", document)},
        data=fields,
    )
    assert preview.status_code == 200, preview.text
    body = preview.json()
    assert all(not row["errorCode"] for row in body["rows"]), body
    payload = {"reviewToken": body["reviewToken"], "digest": body["sourceDigest"]}
    other = f"/api/v1/sections/{sections[1]['id']}/roster/imports/commit"
    assert (
        admin.post(other, headers=headers, json=payload).json()["code"] == "IMPORT_REVIEW_REQUIRED"
    )
    commit = admin.post(url + "/roster/imports/commit", headers=headers, json=payload)
    assert commit.status_code == 200, commit.text
    assert commit.json()["created"] > 0
    assert commit.json()["created"] == commit.json()["enrolled"]
    assert admin.post(url + "/roster/imports/commit", headers=headers, json=payload).json() == (
        commit.json()
    )
    items = admin.get(url + "/roster").json()["items"]
    assert len(items) == commit.json()["enrolled"]
    assert all("email" not in row for row in items)
    repeated = admin.post(
        url + "/roster/imports/preview",
        headers=versioned(headers, admin.get(url)),
        files={"file": (f"roster.{extension}", document)},
    )
    assert repeated.status_code == 200, repeated.text
    repeated = repeated.json()
    assert not any(row["errorCode"] for row in repeated["rows"]), repeated
    duplicate = admin.post(
        url + "/roster/imports/commit",
        headers=headers,
        json={"reviewToken": repeated["reviewToken"], "digest": repeated["sourceDigest"]},
    )
    assert duplicate.json() == {"created": 0, "enrolled": 0}


@pytest.mark.postgres
def test_teacher_import_rejects_creation_and_stale_preview(roster_fixture):
    admin, settings, _, headers, year = roster_fixture
    _, _, teachers, students, sections = seed(admin, headers, year)
    url = f"/api/v1/sections/{sections[0]['id']}"
    with TestClient(create_app(settings), base_url=ORIGIN) as teacher:
        own_headers = authorize_teacher(admin, teacher, headers, teachers[1])
        code = students[0]["code"]

        def review(data):
            return teacher.post(
                url + "/roster/imports/preview",
                headers=versioned(own_headers, teacher.get(url)),
                files={"file": ("roster.csv", "student_id\n" + data)},
            ).json()

        missing = review(f"{year % 100:02d}9999990001\n")
        assert missing["rows"][0]["errorCode"] == "STUDENT_NOT_FOUND"
        assert (
            teacher.post(
                url + "/roster/imports/commit",
                headers=own_headers,
                json={
                    "reviewToken": missing["reviewToken"],
                    "digest": missing["sourceDigest"],
                },
            ).json()["code"]
            == "IMPORT_REVIEW_REQUIRED"
        )
        before = review(f"{code}\n{code}\n")
        assert [row["status"] for row in before["rows"]] == ["ELIGIBLE", "DUPLICATE_IN_FILE"]
        source = admin.get(url)
        assert (
            admin.put(
                url + "/roster/configuration",
                headers=versioned(headers, source),
                json={
                    "cohorts": [],
                    "includedStudentIds": [],
                    "excludedStudentIds": [],
                },
            ).status_code
            == 200
        )
        failed = teacher.post(
            url + "/roster/imports/commit",
            headers=own_headers,
            json={
                "reviewToken": before["reviewToken"],
                "digest": before["sourceDigest"],
            },
        )
        assert failed.json()["code"] == "STALE_IMPORT_PREVIEW"
        assert not admin.get(url + "/roster").json()["items"]
        current_preview = review(f"{code}\n")
        success = teacher.post(
            url + "/roster/imports/commit",
            headers=own_headers,
            json={
                "reviewToken": current_preview["reviewToken"],
                "digest": current_preview["sourceDigest"],
            },
        )
        assert success.json() == {"created": 0, "enrolled": 1}
        assert admin.get(url + "/roster").json()["items"][0]["id"] == students[0]["id"]


@pytest.mark.postgres
def test_class_group_reassignment_cannot_create_sibling_membership(roster_fixture):
    admin, _, _, headers, year = roster_fixture
    major, _, _, students, sections = seed(admin, headers, year)
    group = create(
        admin,
        "/api/v1/academic/class-groups",
        {"majorId": major, "admissionYear": year, "status": "active"},
        headers,
    )
    assert group.status_code == 201, group.text
    group_id = group.json()["id"]
    first, second = [f"/api/v1/sections/{section['id']}" for section in sections[:2]]
    first_config = admin.put(
        first + "/roster/configuration",
        headers=versioned(headers, admin.get(first)),
        json={
            "cohorts": [{"majorId": major, "admissionYear": year, "classGroupIds": [group_id]}],
            "includedStudentIds": [],
            "excludedStudentIds": [],
        },
    )
    assert first_config.status_code == 200, first_config.text
    student_id = students[0]["id"]
    response = admin.post(
        second + "/roster/batch",
        headers=versioned(headers, admin.get(second)),
        json={"action": "include", "studentIds": [student_id]},
    )
    assert response.status_code == 200, response.text
    route = f"/api/v1/academic/class-groups/{group_id}/members"
    update = admin.put(
        route,
        headers={**headers, "Idempotency-Key": str(uuid4())},
        json={"studentIds": [student_id], "allowReassign": True},
    )
    assert update.status_code == 409, update.text
    assert update.json()["code"] == "SECTION_MEMBERSHIP_CONFLICT"
    assert not admin.get(first + "/roster").json()["items"]
    assert admin.get(second + "/roster").json()["items"][0]["id"] == student_id
    assert admin.get(f"/api/v1/students/{student_id}").json()["classGroupId"] is None


@pytest.fixture
def roster_fixture(catalog_runtime):  # noqa: F811
    prior, owner, headers, year = catalog_runtime
    cfg = Config(CONFIG)
    command.upgrade(cfg, "0009_wp28_rosters")
    settings = prior.app.state.settings.model_copy(
        update={
            "section_assignments_enabled": True,
            "rosters_enabled": True,
        }
    )
    try:
        with TestClient(create_app(settings), base_url=ORIGIN) as client:
            assert client.get("/health/ready").status_code == 200
            client.cookies.update(prior.cookies)
            yield client, settings, owner, headers, year
    finally:
        command.downgrade(cfg, "0007_wp27_catalog")


def seed(client, headers, year):
    def insert(path, body):
        response = create(client, f"/api/v1/{path}", body, headers)
        assert response.status_code == 201, response.text
        return response.json()

    faculty = client.get("/api/v1/academic/faculties").json()["items"][0]["id"]
    major = client.get("/api/v1/academic/majors", params={"q": "INET"}).json()["items"][0]["id"]
    courses = [
        insert(
            "courses",
            {"code": code, "name": "Synthetic Course", "status": "active", "facultyId": faculty},
        )
        for code in ("WP28-A", "WP28-B")
    ]
    teachers = [
        insert(
            "teachers",
            {
                "code": f"WP28-{i}",
                "fullName": "Synthetic Teacher",
                "email": f"wp28-{i}@itm.kmutnb.ac.th",
            },
        )
        for i in range(3)
    ]
    students = []
    for i in range(3):
        code = f"{year % 100:02d}000000280{i}"
        students.append(
            insert(
                "students",
                {
                    "code": code,
                    "fullName": "Synthetic Student",
                    "email": f"s{code}@email.kmutnb.ac.th",
                    "majorId": major,
                    "admissionYear": year,
                },
            )
        )
    sections = insert(
        "sections/batch",
        {
            "academicYear": year,
            "semester": "2",
            "primaryTeacherId": teachers[0]["id"],
            "courses": [
                {
                    "courseId": courses[0]["id"],
                    "sections": [
                        {"sectionNumber": 1, "coTeacherIds": [teachers[1]["id"]]},
                        {"sectionNumber": 2, "coTeacherIds": [teachers[1]["id"]]},
                        {"sectionNumber": 3, "coTeacherIds": []},
                    ],
                }
            ],
        },
    )["items"]
    return major, courses, teachers, students, sections


def authorize_teacher(admin, client, headers, teacher):
    account = create(
        admin, "/api/v1/accounts", {"profileId": teacher["id"], "role": "teacher"}, headers
    )
    assert account.status_code == 200
    ticket = admin.post(f"/api/v1/accounts/{account.json()['id']}/activation", headers=headers)
    assert ticket.status_code == 200
    password = "Synthetic WP28 Pass 417"
    assert (
        client.post(
            "/api/v1/auth/activate",
            headers=HEADERS,
            json={
                "token": ticket.json()["credential"],
                "newPassword": password,
            },
        ).status_code
        == 204
    )
    login = client.post(
        "/api/v1/auth/login",
        headers=HEADERS,
        json={"email": teacher["email"], "password": password},
    )
    assert login.status_code == 200
    return {**HEADERS, "X-CSRF-Token": login.json()["csrfToken"]}


def current(client, section):
    url = f"/api/v1/sections/{section['id']}"
    response = client.get(url)
    assert response.status_code == 200, response.text
    return response


def versioned(headers, response):
    return {**headers, "If-Match": response.headers["ETag"]}


@pytest.mark.postgres
def test_roster_configuration_teacher_scope_conflicts_and_atomic_moves(roster_fixture):
    admin, settings, _, headers, year = roster_fixture
    major, _, teachers, students, sections = seed(admin, headers, year)
    first, second, private = [f"/api/v1/sections/{section['id']}" for section in sections]
    configured = {
        "cohorts": [{"majorId": major, "admissionYear": year}],
        "includedStudentIds": [],
        "excludedStudentIds": [students[1]["id"]],
    }
    original = current(admin, sections[0])
    assert original.json()["rosterStatus"] == "pending"
    response = admin.put(
        first + "/roster/configuration", json=configured, headers=versioned(headers, original)
    )
    assert response.status_code == 200, response.text
    assert response.json()["rosterStatus"] == "configured"
    assert [row["id"] for row in admin.get(first + "/roster").json()["items"]] == [
        students[0]["id"],
        students[2]["id"],
    ]
    collision = admin.put(
        second + "/roster/configuration",
        json=configured,
        headers=versioned(headers, current(admin, sections[1])),
    )
    assert collision.json()["code"] == "SECTION_COHORT_OVERLAP"
    empty = admin.put(
        second + "/roster/configuration",
        json={
            "cohorts": [],
            "includedStudentIds": [],
            "excludedStudentIds": [],
        },
        headers=versioned(headers, current(admin, sections[1])),
    )
    assert empty.json()["rosterStatus"] == "configured"
    assert admin.get(second + "/roster").json()["items"] == []

    with TestClient(create_app(settings), base_url=ORIGIN) as teacher:
        staff_headers = authorize_teacher(admin, teacher, headers, teachers[1])
        assigned = teacher.get("/api/v1/me/sections").json()["items"]
        assert {item["id"] for item in assigned} == {item["id"] for item in sections[:2]}
        assert teacher.get(private + "/roster").status_code == 404
        assert (
            teacher.put(
                first + "/roster/configuration",
                json=configured,
                headers=versioned(staff_headers, response),
            ).status_code
            == 403
        )
        assert (
            teacher.get(
                second + "/roster/candidates",
                params={
                    "q": students[0]["code"],
                },
            ).json()["items"][0]["eligibility"]
            == "conflict"
        )
        assert (
            teacher.post(
                first + "/roster/moves",
                headers=versioned(staff_headers, response),
                json={
                    "studentId": students[0]["id"],
                    "destinationSectionId": sections[2]["id"],
                    "destinationVersion": 1,
                },
            ).status_code
            == 404
        )
        moved = teacher.post(
            first + "/roster/moves",
            headers=versioned(staff_headers, response),
            json={
                "studentId": students[0]["id"],
                "destinationSectionId": sections[1]["id"],
                "destinationVersion": empty.json()["version"],
            },
        )
        assert moved.status_code == 200, moved.text
        assert students[0]["id"] in moved.json()["excludedStudentIds"]
        assert admin.get(second + "/roster").json()["items"][0]["id"] == students[0]["id"]
        assert (
            teacher.post(
                first + "/roster/batch",
                headers=versioned(staff_headers, response),
                json={"action": "exclude", "studentIds": [students[2]["id"]]},
            ).json()["code"]
            == "STALE_VERSION"
        )


@pytest.mark.postgres
def test_section_edits_preserve_identity_and_stale_versions(roster_fixture):
    admin, _, _, headers, year = roster_fixture
    _, courses, teachers, _, sections = seed(admin, headers, year)
    original = current(admin, sections[0])
    url = f"/api/v1/sections/{sections[0]['id']}"
    payload = {
        "courseId": courses[1]["id"],
        "semester": "1",
        "academicYear": year,
        "sectionNumber": 8,
        "primaryTeacherId": teachers[1]["id"],
        "coTeacherIds": [teachers[2]["id"]],
        "status": "active",
    }
    response = admin.put(url, json=payload, headers=versioned(headers, original))
    assert response.status_code == 200, response.text
    assert response.json()["id"] == original.json()["id"]
    assert response.json()["periodId"] != original.json()["periodId"]
    assert response.json()["primaryTeacherId"] == teachers[1]["id"]
    assert admin.delete(url, headers=versioned(headers, original)).json()["code"] == "STALE_VERSION"
    duplicate = admin.put(
        url,
        headers=versioned(headers, response),
        json={
            **payload,
            "courseId": courses[0]["id"],
            "semester": "2",
            "sectionNumber": 2,
        },
    )
    assert duplicate.json()["code"] == "SECTION_NUMBER_EXISTS"
    status = admin.put(
        url + "/status", headers=versioned(headers, response), json={"status": "inactive"}
    )
    assert status.json()["status"] == "inactive"
    assert admin.delete(url, headers=versioned(headers, status)).status_code == 204

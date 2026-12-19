from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import text
from test_wp24_auth import ORIGIN, environment  # noqa: F401
from test_wp25_academic import CONFIG, catalog  # noqa: F401
from test_wp26_lifecycle import lifecycle  # noqa: F401
from test_wp26_masters import create, masters  # noqa: F401

from app.main import create_app


@pytest.fixture
def catalog_runtime(lifecycle):  # noqa: F811
    prior, settings, owner, headers, year = lifecycle
    assert prior.get("/api/v1/courses").status_code == 404
    config = Config(CONFIG)
    command.upgrade(config, "0007_wp27_catalog")
    try:
        with TestClient(
            create_app(settings.model_copy(update={"catalog_enabled": True})), base_url=ORIGIN
        ) as client:
            assert client.get("/health/ready").status_code == 200
            assert client.get("/api/v1/courses").status_code == 401
            client.cookies.update(prior.cookies)
            yield client, owner, headers, year
    finally:
        command.downgrade(config, "0006_wp26_lifecycle")


@pytest.mark.postgres
def test_catalog_faculty_only_search_version_and_normalized_uniqueness(catalog_runtime):
    client, _, headers, _ = catalog_runtime
    faculty = client.get("/api/v1/academic/faculties").json()["items"][0]
    department = client.get("/api/v1/academic/departments").json()["items"][0]
    route = "/api/v1/courses"
    assert client.get(route).json()["items"] == []
    data = {
        "code": " fix-025 ",
        "name": "Synthetic Catalog Course",
        "status": "active",
        "facultyId": faculty["id"],
    }
    result = create(client, route, data, headers)
    assert result.status_code == 201, result.text
    row = result.json()
    assert row["code"] == "FIX-025" and row["departmentId"] is None
    assert create(client, route, {**data, "code": "FIX-025"}, headers).json()["code"] == (
        "COURSE_CODE_EXISTS"
    )
    assert (
        client.get(route, params={"q": "CATALOG", "facultyId": faculty["id"]}).json()[
            "filteredCount"
        ]
        == 1
    )
    target = route + "/" + row["id"]
    edit = client.put(
        target,
        headers={**headers, "If-Match": result.headers["ETag"]},
        json={**data, "departmentId": department["id"], "name": "Updated Course"},
    )
    assert edit.status_code == 200, edit.text
    assert edit.json()["id"] == row["id"] and edit.json()["departmentId"] == department["id"]
    assert (
        client.put(
            target, headers={**headers, "If-Match": result.headers["ETag"]}, json=data
        ).json()["code"]
        == "STALE_VERSION"
    )
    assert (
        client.delete(target, headers={**headers, "If-Match": edit.headers["ETag"]}).status_code
        == 204
    )


@pytest.mark.postgres
def test_clear_plan_retains_period_and_section_identity(catalog_runtime):
    client, owner, headers, year = catalog_runtime
    faculty = client.get("/api/v1/academic/faculties").json()["items"][0]
    course = create(
        client,
        "/api/v1/courses",
        {
            "code": "FIX-PLAN",
            "name": "Synthetic Plan Course",
            "status": "active",
            "facultyId": faculty["id"],
        },
        headers,
    )
    route = f"/api/v1/courses/{course.json()['id']}"
    plan = {"academicYear": year, "semester": "summer", "action": "add"}
    added = client.put(
        route + "/teaching-plans",
        json=plan,
        headers={**headers, "If-Match": course.headers["ETag"]},
    )
    assert added.status_code == 200, added.text
    (period,) = added.json()["periods"]
    assert period["explicitPlan"] and period["sectionCount"] == 0

    # WP27 does not grant Section mutations before the primary teacher workflow is backed by WP28.
    with owner.begin() as connection:
        connection.execute(
            text("""
            INSERT INTO securelab.section(id, period_id, section_number, status)
            VALUES (:section, :period, 1, 'active')
        """),
            {"section": uuid4(), "period": period["id"]},
        )
    clear = client.put(
        route + "/teaching-plans",
        json={**plan, "action": "remove"},
        headers={**headers, "If-Match": added.headers["ETag"]},
    )
    assert clear.status_code == 200, clear.text
    (preserved,) = clear.json()["periods"]
    assert preserved["id"] == period["id"] and preserved["sectionCount"] == 1
    assert not preserved["explicitPlan"]
    assert client.delete(route, headers={**headers, "If-Match": clear.headers["ETag"]}).json()[
        "code"
    ] == ("COURSE_REFERENCED")


@pytest.mark.postgres
def test_catalog_csv_preview_commit_replay_conflicts_and_stale_scope(catalog_runtime):
    client, _, headers, _ = catalog_runtime
    school = client.get("/api/v1/academic/faculties").json()["items"][0]
    branch = client.get("/api/v1/academic/departments").json()["items"][0]
    existing = create(
        client,
        "/api/v1/courses",
        {
            "code": "FIX-EXISTING",
            "name": "Existing Course",
            "facultyId": school["id"],
            "departmentId": branch["id"],
            "status": "active",
        },
        headers,
    )
    assert existing.status_code == 201

    def preview(rows):
        result = client.post(
            "/api/v1/catalog/imports/preview",
            headers=headers,
            data={"facultyId": school["id"]},
            files={"file": ("catalog.csv", ("courseCode,courseName\n" + rows).encode("utf-8-sig"))},
        )
        assert result.status_code == 200, result.text
        return result.json()

    def commit(batch):
        return client.post(
            "/api/v1/catalog/imports/commit",
            headers=headers,
            json={"reviewToken": batch["reviewToken"], "digest": batch["sourceDigest"]},
        )

    conflict = preview("FIX-EXISTING,Conflicting Course\nFIX-UNSAVED,Unsaved Course\n")
    assert [row["status"] for row in conflict["rows"]] == ["CONFLICT", "NEW_VALID"]
    assert commit(conflict).status_code == 409
    assert client.get("/api/v1/courses", params={"q": "FIX-UNSAVED"}).json()["filteredCount"] == 0
    valid = "FIX-EXISTING,Existing Course\nfix-new,New Course\nFIX-NEW,New Course\n"
    batch = preview(valid)
    stale = preview("FIX-NEW,New Course\n")
    assert [row["status"] for row in batch["rows"]] == [
        "EXISTING_MATCH",
        "NEW_VALID",
        "DUPLICATE_IN_FILE",
    ]
    first = commit(batch)
    assert first.status_code == 200, first.text
    assert (first.json()["created"], first.json()["skipped"]) == (1, 2)
    assert commit(batch).json() == first.json()
    assert commit(stale).json()["code"] == "STALE_IMPORT_PREVIEW"
    assert commit(preview(valid)).json()["created"] == 0
    original = client.get(f"/api/v1/courses/{existing.json()['id']}").json()
    assert original["departmentId"] == branch["id"]

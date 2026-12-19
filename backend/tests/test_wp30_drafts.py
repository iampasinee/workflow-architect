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
from test_wp27_catalog import catalog_runtime  # noqa: F401
from test_wp28_rosters import authorize_teacher, roster_fixture, seed, versioned  # noqa: F401

from app.main import create_app
from app.wp30_drafts import DraftState


def test_final_policy_resolves_inheritance_and_validates_custom_subsets():
    state = {
        "extensionMode": "allow_list",
        "acceptedExtensions": [".pdf", ".zip"],
        "maxSizeMb": 10,
        "questionCount": 2,
        "questionPolicyEnabled": True,
        "questionRequirements": [
            {
                "questionNumber": 1,
                "extensionMode": "inherit_global",
                "fileCount": {"mode": "exact", "count": 2},
                "allowedExtensions": [".py"],
            },
            {
                "questionNumber": 2,
                "fileCount": {"mode": "exact", "count": 1},
                "allowedExtensions": [".zip"],
            },
        ],
    }
    assert DraftState.model_validate(state).effective_final_file_policy() == {
        1: {".pdf", ".zip"},
        2: {".zip"},
    }
    assert DraftState.model_validate(
        {**state, "extensionMode": "allow_all"}
    ).effective_final_file_policy() == {1: None, 2: {".zip"}}
    for extensions in ([], [".pdf"]):
        with pytest.raises(ValueError):
            DraftState.model_validate(
                {**state, "acceptedExtensions": extensions}
            ).effective_final_file_policy()

    state["questionRequirements"][1]["allowedExtensions"] = []
    with pytest.raises(ValueError, match="Custom question extensions are required"):
        DraftState.model_validate(state).effective_final_file_policy()


@pytest.mark.postgres
def test_draft_is_private_versioned_and_cannot_create_an_exam(roster_fixture):  # noqa: F811
    admin, settings, database_owner, headers, year = roster_fixture
    config = Config(CONFIG)
    command.upgrade(config, "0011_wp30_exam_drafts")
    try:
        _, courses, teachers, students, sections = seed(admin, headers, year)
        settings = settings.model_copy(
            update={"inventory_enabled": True, "exam_drafts_enabled": True}
        )
        route = "/api/v1/exam-drafts"
        with (
            TestClient(create_app(settings), base_url=ORIGIN) as teacher,
            TestClient(create_app(settings), base_url=ORIGIN) as other,
            TestClient(create_app(settings), base_url=ORIGIN) as privilege,
        ):
            assert teacher.get("/health/ready").status_code == 200
            assert teacher.get(route).status_code == 401
            privilege.cookies.update(admin.cookies)
            assert privilege.get(route).status_code == 403
            owner_headers = authorize_teacher(admin, teacher, headers, teachers[1])
            other_headers = authorize_teacher(admin, other, headers, teachers[0])
            assert teacher.get(route).json()["items"] == []
            partial = {
                "state": {"examType": "quiz", "examName": "Practice Draft", "questionCount": 2}
            }
            key = {**owner_headers, "Idempotency-Key": str(uuid4())}
            added = teacher.post(route, headers=key, json=partial)
            assert added.status_code == 201, added.text
            id = added.json()["id"]
            preview = f"{route}/{id}/file-policy-preview"
            assert teacher.get(preview, headers=versioned(owner_headers, added)).json()["code"] == (
                "EXAM_DRAFT_FILE_POLICY_INVALID"
            )
            assert other.get(preview, headers=versioned(other_headers, added)).status_code == 404
            assert teacher.post(route, headers=key, json=partial).json()["id"] == id
            assert other.get(route).json()["items"] == []
            assert other.get(f"{route}/{id}").status_code == 404
            assert (
                other.delete(route + "/" + id, headers=versioned(other_headers, added)).status_code
                == 404
            )
            initial = partial["state"]
            file_policy = {
                "extensionMode": "allow_all",
                "acceptedExtensions": [".pdf"],
                "questionPolicyEnabled": True,
                "maxSizeMb": 25,
                "questionRequirements": [
                    {
                        "questionNumber": 1,
                        "fileCount": {"mode": "exact", "count": 2},
                        "extensionMode": "inherit_global",
                        "allowedExtensions": [".py", ".ipynb"],
                    },
                    {
                        "questionNumber": 2,
                        "extensionMode": "custom_allow_list",
                        "fileCount": {"mode": "exact", "count": 1},
                        "allowedExtensions": [".pdf"],
                    },
                ],
            }
            invalid = {**file_policy, "acceptedExtensions": [".pdf", ".pdf"]}
            rejected = teacher.put(
                f"{route}/{id}",
                headers=versioned(owner_headers, added),
                json={
                    "state": {**initial, **invalid},
                },
            )
            assert rejected.status_code == 422
            bad_mode = [{**file_policy["questionRequirements"][0], "extensionMode": "unknown"}]
            assert (
                teacher.put(
                    f"{route}/{id}",
                    headers=versioned(owner_headers, added),
                    json={"state": {**initial, **file_policy, "questionRequirements": bad_mode}},
                ).status_code
                == 422
            )
            assert (
                teacher.put(
                    route + "/" + id,
                    headers=versioned(owner_headers, added),
                    json={
                        "state": {**initial, "sectionId": sections[2]["id"]},
                    },
                ).json()["code"]
                == "SECTION_NOT_FOUND"
            )
            assert (
                teacher.put(
                    route + "/" + id,
                    headers=versioned(owner_headers, added),
                    json={
                        "state": {
                            **initial,
                            "sectionId": sections[0]["id"],
                            "courseId": courses[1]["id"],
                        },
                    },
                ).json()["code"]
                == "EXAM_DRAFT_SECTION_MISMATCH"
            )
            assert (
                teacher.put(
                    route + "/" + id,
                    headers=versioned(owner_headers, added),
                    json={
                        "state": {
                            **initial,
                            "sectionId": sections[0]["id"],
                            "importedStudentIds": [students[0]["id"]],
                        },
                    },
                ).json()["code"]
                == "EXAM_DRAFT_ROSTER_MISMATCH"
            )
            state = {
                **initial,
                **file_policy,
                "sectionId": sections[0]["id"],
                "courseId": courses[0]["id"],
            }
            updated = teacher.put(
                route + "/" + id, headers=versioned(owner_headers, added), json={"state": state}
            )
            assert updated.status_code == 200, updated.text
            detail = teacher.get(f"{route}/{id}")
            assert detail.json() == updated.json()
            assert detail.headers["ETag"] == updated.headers["ETag"]
            assert {key: detail.json()["state"][key] for key in file_policy} == file_policy
            assert teacher.get(preview, headers=versioned(owner_headers, added)).json()["code"] == (
                "STALE_VERSION"
            )
            checked = teacher.get(preview, headers=versioned(owner_headers, updated))
            assert checked.status_code == 200, checked.text
            assert checked.headers["ETag"] == updated.headers["ETag"]
            assert checked.json()["questions"] == [
                {
                    "questionNumber": 1,
                    "exactCount": 2,
                    "extensionMode": "allow_all",
                    "allowedExtensions": [],
                },
                {
                    "questionNumber": 2,
                    "exactCount": 1,
                    "extensionMode": "allow_list",
                    "allowedExtensions": [".pdf"],
                },
            ]
            assert teacher.get(route).json()["items"][0]["state"]["sectionId"] == sections[0]["id"]
            assert (
                teacher.delete(route + "/" + id, headers=versioned(owner_headers, added)).json()[
                    "code"
                ]
                == "STALE_VERSION"
            )
            assert (
                teacher.delete(
                    route + "/" + id, headers=versioned(owner_headers, updated)
                ).status_code
                == 204
            )
            assert teacher.get(route).json()["items"] == []
        with database_owner.connect() as connection:
            assert connection.scalar(text("SELECT to_regclass('securelab.exam') IS NULL"))
            assert connection.scalar(
                text("SELECT to_regclass('securelab.room_reservation') IS NULL")
            )
            commands = (
                connection.execute(
                    text("""
                SELECT command FROM securelab.audit_event WHERE target_kind='exam_draft'
                    ORDER BY chain_seq
            """)
                )
                .scalars()
                .all()
            )
            assert commands == ["exam_draft_create", "exam_draft_update", "exam_draft_delete"]
        command.upgrade(config, "0012_wp30_exam_schedule")
        with database_owner.connect() as connection:
            assert connection.scalar(
                text("SELECT to_regclass('securelab.room_reservation') IS NOT NULL")
            )
            assert connection.scalar(
                text("""
                SELECT has_table_privilege(
                    'securelab_runtime','securelab.exam_policy_version','SELECT')
                    AND NOT has_table_privilege(
                        'securelab_runtime','securelab.exam_policy_version','UPDATE,DELETE')
            """)
            )
            assert connection.scalar(text("SELECT count(*) FROM securelab.exam")) == 0
        command.downgrade(config, "0011_wp30_exam_drafts")
        with database_owner.connect() as connection:
            assert connection.scalar(text("SELECT to_regclass('securelab.exam') IS NULL"))
            assert connection.scalar(text("SELECT to_regclass('securelab.exam_draft') IS NOT NULL"))
    finally:
        command.downgrade(config, "0009_wp28_rosters")

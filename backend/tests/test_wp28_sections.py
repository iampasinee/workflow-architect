from io import BytesIO
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from openpyxl import Workbook
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from test_wp24_auth import ORIGIN, environment  # noqa: F401
from test_wp25_academic import CONFIG, catalog  # noqa: F401
from test_wp26_lifecycle import lifecycle  # noqa: F401
from test_wp26_masters import create, masters  # noqa: F401
from test_wp27_catalog import catalog_runtime  # noqa: F401

from app.main import create_app


@pytest.mark.postgres
def test_pending_sections_open_in_one_batch_with_stable_instructors(catalog_runtime):  # noqa: F811
    prior, owner, headers, year = catalog_runtime
    cfg = Config(CONFIG)
    command.upgrade(cfg, "0008_wp28_section_assignments")
    settings = prior.app.state.settings.model_copy(update={"section_assignments_enabled": True})
    try:
        with TestClient(create_app(settings), base_url=ORIGIN) as client:
            assert client.get("/health/ready").status_code == 200
            client.cookies.update(prior.cookies)
            school = client.get("/api/v1/academic/faculties").json()["items"][0]
            courses = []
            for code in ("FIX-OPEN-28A", "FIX-OPEN-28B"):
                course = create(
                    client,
                    "/api/v1/courses",
                    {
                        "code": code,
                        "name": "Synthetic Course",
                        "facultyId": school["id"],
                        "status": "active",
                    },
                    headers,
                )
                assert course.status_code == 201, course.text
                courses.append(course.json()["id"])
            teachers = []
            for suffix in ("p", "c"):
                teacher = create(
                    client,
                    "/api/v1/teachers",
                    {
                        "code": f"FIX-T28-{suffix}",
                        "fullName": "Synthetic Teacher",
                        "email": f"fix-t28-{suffix}@itm.kmutnb.ac.th",
                    },
                    headers,
                )
                assert teacher.status_code == 201, teacher.text
                teachers.append(teacher.json()["id"])

            payload = {
                "academicYear": year,
                "semester": "2",
                "primaryTeacherId": teachers[0],
                "courses": [
                    {
                        "courseId": course,
                        "sections": [
                            {"sectionNumber": 1, "coTeacherIds": teachers[1:]},
                        ],
                    }
                    for course in courses
                ],
            }
            command_headers = {**headers, "Idempotency-Key": str(uuid4())}
            created = client.post("/api/v1/sections/batch", json=payload, headers=command_headers)
            assert created.status_code == 201, created.text
            result = created.json()
            assert result["created"] == 2
            assert {row["rosterStatus"] for row in result["items"]} == {"pending"}
            assert (
                client.post("/api/v1/sections/batch", json=payload, headers=command_headers).json()
                == result
            )
            stale = create(client, "/api/v1/sections/batch", payload, headers)
            assert stale.json()["code"] == "STALE_SECTION_NUMBERS"

            payload["courses"][0]["sections"][0]["sectionNumber"] = 2
            stale_second = create(client, "/api/v1/sections/batch", payload, headers)
            assert stale_second.json()["code"] == "STALE_SECTION_NUMBERS"
            with owner.connect() as connection:
                assert connection.scalar(text("SELECT count(*) FROM securelab.section")) == 2
                assert (
                    connection.scalar(text("SELECT count(*) FROM securelab.section_teacher")) == 4
                )
                offering = result["items"][0]["periodId"]

            with pytest.raises(IntegrityError), owner.begin() as connection:
                connection.execute(
                    text("""
                    INSERT INTO securelab.section (id,period_id,section_number,status)
                    VALUES (:id,:period,2,'active')
                """),
                    {"id": uuid4(), "period": offering},
                )

            def preview(filename, contents, create_missing=False):
                result = client.post(
                    "/api/v1/teaching/imports/preview",
                    headers=headers,
                    files={"file": (filename, contents)},
                    data={
                        "academicYear": str(year),
                        "semester": "2",
                        "createMissing": str(create_missing),
                        "facultyId": school["id"],
                    },
                )
                assert result.status_code == 200, result.text
                return result.json()

            def confirm(review):
                return client.post(
                    "/api/v1/teaching/imports/commit",
                    headers=headers,
                    json={
                        "reviewToken": review["reviewToken"],
                        "digest": review["sourceDigest"],
                    },
                )

            header = [
                "courseCode",
                "courseName",
                "sectionNumber",
                "primaryTeacherEmail",
                "coTeacherEmails",
            ]
            first = (
                ",".join(header) + "\nFIX-OPEN-28A,Synthetic Course,2,fix-t28-p@itm.kmutnb.ac.th,\n"
            )
            csv_batch = preview("plan.csv", first.encode())
            assert csv_batch["rows"][0]["sectionResult"] == "NEW_SECTION"
            assert confirm(csv_batch).json()["createdSections"] == 1
            assert confirm(preview("plan.csv", first.encode())).json()["createdSections"] == 0

            workbook = Workbook()
            workbook.active.append(header)
            workbook.active.append(
                [
                    "00123",
                    "New Teaching Course",
                    4,
                    "fix-t28-p@itm.kmutnb.ac.th",
                    "fix-t28-c@itm.kmutnb.ac.th",
                ]
            )
            buffer = BytesIO()
            workbook.save(buffer)
            contents = buffer.getvalue()
            assert (
                preview("plan.xlsx", contents)["rows"][0]["errorCode"] == "MISSING_COURSE_APPROVAL"
            )
            approved = preview("plan.xlsx", contents, True)
            stale_preview = preview("plan.xlsx", contents, True)
            assert confirm(approved).json() == {
                "createdCourses": 1,
                "createdSections": 1,
                "skipped": 0,
            }
            assert confirm(stale_preview).json()["code"] == "STALE_IMPORT_PREVIEW"
            preserved = client.get("/api/v1/courses", params={"q": "00123"}).json()["items"][0]
            assert preserved["code"] == "00123" and preserved["sections"][0]["sectionNumber"] == 4
            assert preserved["sections"][0]["primaryTeacherId"] == teachers[0]
            assert preserved["sections"][0]["coTeacherIds"] == teachers[1:]
    finally:
        command.downgrade(cfg, "0007_wp27_catalog")

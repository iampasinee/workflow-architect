from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from test_wp24_auth import ORIGIN, environment  # noqa: F401
from test_wp25_academic import CONFIG, catalog  # noqa: F401
from test_wp26_lifecycle import lifecycle  # noqa: F401
from test_wp26_masters import create, masters  # noqa: F401
from test_wp27_catalog import catalog_runtime  # noqa: F401
from test_wp28_rosters import authorize_teacher, roster_fixture, seed, versioned  # noqa: F401

from app.main import create_app


@pytest.mark.postgres
def test_inventory_starts_empty_and_admin_capacity_preserves_physical_identity(
    roster_fixture,  # noqa: F811
):
    _, _, owner, _, _ = roster_fixture
    config = Config(CONFIG)
    command.upgrade(config, "0010_wp29_inventory")
    try:
        with owner.begin() as connection:
            references = connection.execute(
                text("""
                SELECT room_code,physical_room.id FROM securelab.physical_room
                JOIN securelab.floor ON floor.id=physical_room.floor_id
                WHERE floor.floor_number=4 ORDER BY room_code
            """)
            ).all()
            assert [code for code, _ in references] == [
                "B4-01A",
                "B4-01B",
                "B4-08",
                "B4-09",
                "B4-11",
                "B4-13",
                "B4-16",
            ]
            assert connection.scalar(text("SELECT count(*) FROM securelab.exam_room")) == 0
            assert connection.scalar(text("SELECT count(*) FROM securelab.seat")) == 0
            assert connection.scalar(text("SELECT count(*) FROM securelab.computer_device")) == 0
            assert (
                connection.scalar(text("SELECT count(*) FROM securelab.administrative_ready_seats"))
                == 0
            )

            room_id, first, second, computer_id = uuid4(), uuid4(), uuid4(), uuid4()
            connection.execute(
                text("""
                INSERT INTO securelab.exam_room
                    (id,physical_room_id,status,layout_status,rows,columns)
                VALUES (:room,:physical,'ready','configured',1,3)
            """),
                {"room": room_id, "physical": references[0][1]},
            )
            connection.execute(
                text("""
                INSERT INTO securelab.room_unused_position (exam_room_id,row_no,column_no,kind)
                VALUES (:room,1,2,'aisle')
            """),
                {"room": room_id},
            )
            connection.execute(
                text("""
                INSERT INTO securelab.seat (id,exam_room_id,row_no,column_no,seat_code)
                VALUES (:first,:room,1,1,'A01'),(:second,:room,1,3,'A03')
            """),
                {"first": first, "second": second, "room": room_id},
            )
            connection.execute(
                text("""
                INSERT INTO securelab.computer_device
                    (id,computer_code,serial_number,seat_id,status,ip_address,mac_address)
                VALUES (:computer,'Fixture 1','Fixture SN 1',:seat,'ready','192.0.2.20',
                    '02:00:00:00:00:01')
            """),
                {"computer": computer_id, "seat": first},
            )
            assert connection.execute(
                text("SELECT seat_id,device_id FROM securelab.administrative_ready_seats")
            ).all() == [(first, computer_id)]
            with pytest.raises(IntegrityError), connection.begin_nested():
                connection.execute(
                    text("""
                    INSERT INTO securelab.computer_device (id,computer_code,serial_number,status)
                    VALUES (:id,' fixture 1 ','Fixture SN 2','maintenance')
                """),
                    {"id": uuid4()},
                )
            with pytest.raises(IntegrityError), connection.begin_nested():
                connection.execute(text("DELETE FROM securelab.seat WHERE id=:id"), {"id": first})
            connection.execute(
                text("UPDATE securelab.computer_device SET status='maintenance' WHERE id=:id"),
                {"id": computer_id},
            )
            assert (
                connection.scalar(text("SELECT count(*) FROM securelab.administrative_ready_seats"))
                == 0
            )
            assert (
                connection.scalar(
                    text("SELECT managed FROM securelab.computer_device WHERE id=:id"),
                    {"id": computer_id},
                )
                is False
            )
    finally:
        command.downgrade(config, "0009_wp28_rosters")


@pytest.mark.postgres
def test_inventory_api_protects_seats_and_exposes_only_admin_capacity(roster_fixture):  # noqa: F811
    prior, settings, _, headers, year = roster_fixture
    config = Config(CONFIG)
    command.upgrade(config, "0010_wp29_inventory")
    try:
        settings = settings.model_copy(update={"inventory_enabled": True})
        with TestClient(create_app(settings), base_url=ORIGIN) as admin:
            assert admin.get("/health/ready").status_code == 200
            assert admin.get("/api/v1/rooms").status_code == 401
            admin.cookies.update(prior.cookies)
            _, _, teachers, _, _ = seed(admin, headers, year)
            baseline = admin.get("/api/v1/rooms").json()["items"]
            assert len(baseline) == 7 and all(room["id"] is None for room in baseline)
            assert admin.get("/api/v1/devices").json()["items"] == []
            payload = {"physicalRoomId": baseline[0]["physicalRoomId"], "status": "ready"}
            opened = create(admin, "/api/v1/rooms", payload, headers)
            assert opened.status_code == 201, opened.text
            assert opened.json()["layoutStatus"] == "unconfigured"
            route = f"/api/v1/rooms/{opened.json()['id']}"
            layout = {
                "rows": 1,
                "columns": 3,
                "positions": [{"row": 1, "column": 2, "kind": "aisle"}],
            }
            configured = admin.put(
                route, headers=versioned(headers, opened), json={**payload, "layout": layout}
            )
            assert configured.status_code == 200, configured.text
            initial = admin.get(route + "/seats").json()
            assert initial["unusedPositions"] == [{"row": 1, "col": 2, "kind": "aisle"}]
            a01, a03 = initial["seats"]
            device_payload = {
                "computerCode": "Lab Fixture 29",
                "serialNumber": "TEST-WP29-1",
                "seatId": a01["id"],
                "status": "ready",
                "ipAddress": "192.0.2.10",
                "macAddress": "02-00-00-00-00-01",
            }
            first = create(admin, "/api/v1/devices", device_payload, headers)
            assert first.status_code == 201, first.text
            assert not first.json()["managed"]
            assert first.json()["macAddress"] == "02:00:00:00:00:01"
            other = {
                **device_payload,
                "seatId": a03["id"],
                "computerCode": "lab fixture 29",
                "ipAddress": "192.0.2.11",
                "macAddress": "02-00-00-00-00-02",
            }
            assert create(admin, "/api/v1/devices", other, headers).status_code == 409
            assert admin.get("/api/v1/rooms").json()["items"][0]["readyCapacity"] == 1
            with TestClient(create_app(settings), base_url=ORIGIN) as teacher:
                authorize_teacher(admin, teacher, headers, teachers[0])
                assert len(teacher.get("/api/v1/rooms").json()["items"]) == 1
                assert teacher.get("/api/v1/devices").status_code == 403
                assert all(
                    "ipAddress" not in seat
                    for seat in teacher.get(route + "/seats").json()["seats"]
                )
            protected = admin.put(
                route,
                headers=versioned(headers, configured),
                json={
                    **payload,
                    "layout": {"rows": 0, "columns": 0},
                },
            )
            assert protected.json()["code"] == "SEAT_HAS_DEVICE"
            adjusted = admin.put(
                route,
                headers=versioned(headers, configured),
                json={
                    **payload,
                    "layout": {"rows": 1, "columns": 4},
                },
            )
            assert adjusted.status_code == 200, adjusted.text
            assert admin.get(route + "/seats").json()["seats"][0]["id"] == a01["id"]
            assert (
                admin.put(route, headers=versioned(headers, configured), json=payload).json()[
                    "code"
                ]
                == "STALE_VERSION"
            )
            device_route = f"/api/v1/devices/{first.json()['id']}"
            maintenance = admin.put(
                device_route,
                headers=versioned(headers, first),
                json={**device_payload, "status": "maintenance"},
            )
            assert maintenance.status_code == 200, maintenance.text
            assert admin.get("/api/v1/rooms").json()["items"][0]["readyCapacity"] == 0
            assert (
                admin.delete(device_route, headers=versioned(headers, maintenance)).status_code
                == 204
            )
            assert (
                admin.delete(route, headers=versioned(headers, adjusted)).json()["code"]
                == "ROOM_REFERENCED"
            )
    finally:
        command.downgrade(config, "0009_wp28_rosters")

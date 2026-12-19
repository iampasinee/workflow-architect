from uuid import UUID

from fastapi import APIRouter, Request, Response
from sqlalchemy import text

from app import wp29_inventory as inventory
from app.wp25_academic import AcademicError, require_version
from app.wp25_routes import audit, expected_version, idempotent, item_response
from app.wp26_routes import public_record
from app.wp28_roster_routes import scoped_operation

router = APIRouter(prefix="/api/v1", tags=["Room and device inventory"])


def public_room(row):
    return {**public_record(row), "layoutStatus": row["layoutStatus"] or "unconfigured"}


@router.get("/rooms")
def list_rooms(request: Request):
    def operation(connection, _actor, teacher):
        rows = inventory.available_rooms(connection)
        return {
            "items": [
                public_room(row) for row in rows if teacher is None or row["readyCapacity"] > 0
            ]
        }

    return scoped_operation(request, operation)


@router.get("/rooms/{id}/seats")
def list_seats(request: Request, id: UUID):
    def operation(connection, _actor, teacher):
        inventory.room(connection, id)
        result = inventory.seats(connection, id)
        if teacher is not None and not any(seat["ready"] for seat in result["seats"]):
            raise AcademicError(404, "ROOM_NOT_FOUND")
        return {
            "seats": [public_record(row) for row in result["seats"]],
            "unusedPositions": result["unusedPositions"],
        }

    return scoped_operation(request, operation)


@router.post("/rooms", status_code=201)
def create_room(request: Request, payload: inventory.RoomInput):
    def operation(connection, actor, _teacher):
        def execute():
            id = inventory.save_room(connection, payload)
            audit(connection, request, actor["id"], "room_create", "exam_room", id)
            return public_room(inventory.room(connection, id))

        result = idempotent(connection, request, actor["id"], "room_create", payload, execute)
        return item_response(result, 201)

    return scoped_operation(request, operation, write=True, admin_only=True)


@router.put("/rooms/{id}")
def update_room(request: Request, id: UUID, payload: inventory.RoomUpdate):
    def operation(connection, actor, _teacher):
        current = inventory.room(connection, id)
        require_version(current, expected_version(request))
        inventory.save_room(connection, payload, current)
        if payload.layout is not None:
            inventory.resize(connection, inventory.room(connection, id), payload.layout)
        updated = inventory.room(connection, id)
        audit(
            connection,
            request,
            actor["id"],
            "room_update",
            "exam_room",
            id,
            {
                "layoutVersion": updated["layoutVersion"],
                "status": updated["status"],
            },
        )
        return item_response(public_room(updated))

    return scoped_operation(request, operation, write=True, admin_only=True)


@router.delete("/rooms/{id}")
def delete_room(request: Request, id: UUID):
    def operation(connection, actor, _teacher):
        row = inventory.room(connection, id)
        require_version(row, expected_version(request))
        if inventory.room_referenced(connection, id) or connection.scalar(
            text("""
            SELECT EXISTS(SELECT FROM securelab.seat
                          WHERE exam_room_id=:id AND retired_at IS NULL)
        """),
            {"id": id},
        ):
            raise AcademicError(409, "ROOM_REFERENCED")
        connection.execute(
            text("DELETE FROM securelab.room_unused_position WHERE exam_room_id=:id"), {"id": id}
        )
        connection.execute(
            text("DELETE FROM securelab.seat WHERE exam_room_id=:id AND retired_at IS NOT NULL"),
            {"id": id},
        )
        connection.execute(text("DELETE FROM securelab.exam_room WHERE id=:id"), {"id": id})
        audit(connection, request, actor["id"], "room_delete", "exam_room", id)
        return Response(status_code=204)

    return scoped_operation(request, operation, write=True, admin_only=True)


@router.get("/devices")
def list_devices(request: Request):
    def operation(connection, _actor, _teacher):
        rows = connection.execute(
            text(inventory.DEVICES + " ORDER BY lower(computer_code)")
        ).mappings()
        return {"items": [public_record(row) for row in rows]}

    return scoped_operation(request, operation, admin_only=True)


@router.post("/devices", status_code=201)
def create_device(request: Request, payload: inventory.DeviceInput):
    def operation(connection, actor, _teacher):
        def execute():
            id = inventory.save_device(connection, payload)
            audit(connection, request, actor["id"], "device_create", "computer_device", id)
            return public_record(inventory.device(connection, id))

        result = idempotent(connection, request, actor["id"], "device_create", payload, execute)
        return item_response(result, 201)

    return scoped_operation(request, operation, write=True, admin_only=True)


@router.put("/devices/{id}")
def update_device(request: Request, id: UUID, payload: inventory.DeviceInput):
    def operation(connection, actor, _teacher):
        current = inventory.device(connection, id)
        require_version(current, expected_version(request))
        inventory.save_device(connection, payload, current)
        audit(
            connection,
            request,
            actor["id"],
            "device_update",
            "computer_device",
            id,
            {
                "status": payload.status,
                "seatAssigned": payload.seatId is not None,
            },
        )
        return item_response(public_record(inventory.device(connection, id)))

    return scoped_operation(request, operation, write=True, admin_only=True)


@router.delete("/devices/{id}")
def delete_device(request: Request, id: UUID):
    def operation(connection, actor, _teacher):
        current = inventory.device(connection, id)
        require_version(current, expected_version(request))
        if current["seatId"] and inventory.room_referenced(
            connection, inventory.seat_room(connection, current["seatId"])
        ):
            raise AcademicError(409, "DEVICE_REFERENCED")
        connection.execute(text("DELETE FROM securelab.computer_device WHERE id=:id"), {"id": id})
        audit(connection, request, actor["id"], "device_delete", "computer_device", id)
        return Response(status_code=204)

    return scoped_operation(request, operation, write=True, admin_only=True)

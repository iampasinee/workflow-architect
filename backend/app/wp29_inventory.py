"""Administrative room and device records for the fixed physical-room catalog."""

import re
from ipaddress import IPv4Address
from typing import Literal
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import text

from app.wp24_auth import select_one
from app.wp25_academic import AcademicError

Status = Literal["ready", "maintenance", "inactive"]


class RoomInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    physicalRoomId: UUID
    status: Status


class Position(BaseModel):
    model_config = ConfigDict(extra="forbid")
    row: int = Field(strict=True, ge=1, le=100)
    column: int = Field(strict=True, ge=1, le=100)
    kind: Literal["seat", "aisle", "unused"]


class Layout(BaseModel):
    model_config = ConfigDict(extra="forbid")
    rows: int = Field(strict=True, ge=0, le=100)
    columns: int = Field(strict=True, ge=0, le=100)
    positions: list[Position] = Field(default_factory=list, max_length=1000)


class RoomUpdate(RoomInput):
    layout: Layout | None = None


class DeviceInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    computerCode: str = Field(min_length=1, max_length=80)
    serialNumber: str = Field(min_length=1, max_length=120)
    ipAddress: str = Field(min_length=1, max_length=15)
    macAddress: str = Field(min_length=1, max_length=17)
    seatId: UUID | None
    status: Status


ROOMS = """
SELECT p.id AS "physicalRoomId", p.room_code AS "roomCode", p.status AS "physicalStatus",
       f.id AS "floorId", f.floor_number AS "floorNumber", f.status AS "floorStatus",
       r.id, r.status, r.rows,r.columns,r.layout_status AS "layoutStatus",
       r.layout_version AS "layoutVersion",r.version
FROM securelab.physical_room p JOIN securelab.floor f ON f.id=p.floor_id
LEFT JOIN securelab.exam_room r ON r.physical_room_id=p.id
WHERE f.floor_number=4
"""
DEVICES = """
SELECT id,computer_code AS "computerCode",serial_number AS "serialNumber",seat_id AS "seatId",
       status,host(ip_address) AS "ipAddress",upper(mac_address::text) AS "macAddress",
       managed,version
FROM securelab.computer_device
"""


def room(connection, id):
    row = select_one(connection, ROOMS + " AND r.id=:id", id=id)
    if not row:
        raise AcademicError(404, "ROOM_NOT_FOUND")
    return row


def device(connection, id):
    row = select_one(connection, DEVICES + " WHERE id=:id", id=id)
    if not row:
        raise AcademicError(404, "DEVICE_NOT_FOUND")
    return row


def available_rooms(connection):
    counts = dict(
        connection.execute(
            text("""
            SELECT exam_room_id,count(*) FROM securelab.administrative_ready_seats GROUP BY 1
        """)
        ).all()
    )
    return [
        {**row, "readyCapacity": counts.get(row["id"], 0)}
        for row in connection.execute(text(ROOMS + " ORDER BY p.room_code")).mappings()
    ]


def seats(connection, id):
    args = {"id": id}
    assigned = connection.execute(
        text("""
        SELECT s.id,s.row_no AS row,s.column_no AS col,s.seat_code AS "seatCode",
            EXISTS(SELECT FROM securelab.administrative_ready_seats a
                   WHERE a.seat_id=s.id) AS ready
        FROM securelab.seat s WHERE s.exam_room_id=:id AND s.retired_at IS NULL
        ORDER BY s.row_no,s.column_no
    """),
        args,
    ).mappings()
    gaps = connection.execute(
        text("""
        SELECT row_no AS row,column_no AS col,kind FROM securelab.room_unused_position
        WHERE exam_room_id=:id ORDER BY row_no,column_no
    """),
        args,
    ).mappings()
    return {
        "seats": [dict(row) for row in assigned],
        "unusedPositions": [dict(row) for row in gaps],
    }


def room_referenced(connection, id):
    return connection.scalar(text("SELECT to_regclass('securelab.exam') IS NOT NULL")) and (
        connection.scalar(
            text("SELECT EXISTS(SELECT FROM securelab.exam WHERE exam_room_id=:id)"), {"id": id}
        )
    )


def seat_label(row, column):
    letters = ""
    while row:
        row, choice = divmod(row - 1, 26)
        letters = chr(65 + choice) + letters
    return f"{letters}{column:02d}"


def save_room(connection, payload, current=None):
    existing = select_one(connection, ROOMS + " AND p.id=:id", id=payload.physicalRoomId)
    if not existing:
        raise AcademicError(404, "ROOM_NOT_FOUND")
    id = current["id"] if current else uuid4()
    args = {"id": id, "physical": payload.physicalRoomId, "status": payload.status}
    changing = not current or current["physicalRoomId"] != payload.physicalRoomId
    if changing and (existing["physicalStatus"] != "active" or existing["floorStatus"] != "active"):
        raise AcademicError(409, "INACTIVE_PHYSICAL_ROOM")
    if (
        current
        and changing
        and (
            current["layoutStatus"] == "configured"
            or room_referenced(connection, id)
            or connection.scalar(
                text("SELECT EXISTS(SELECT FROM securelab.seat WHERE exam_room_id=:id)"), {"id": id}
            )
        )
    ):
        raise AcademicError(409, "ROOM_REFERENCED")
    if current:
        connection.execute(
            text("""
            UPDATE securelab.exam_room SET physical_room_id=:physical,status=:status,
                version=version+1 WHERE id=:id
        """),
            args,
        )
    else:
        connection.execute(
            text("""
            INSERT INTO securelab.exam_room (id,physical_room_id,status,layout_status)
            VALUES (:id,:physical,:status,'unconfigured')
        """),
            args,
        )
    return id


def resize(connection, current, layout):
    rows, columns = layout.rows, layout.columns
    if (rows == 0) != (columns == 0) or rows * columns > 1000:
        raise AcademicError(422, "INVALID_ROOM_DIMENSIONS")
    if any(position.row > rows or position.column > columns for position in layout.positions):
        raise AcademicError(422, "INVALID_ROOM_POSITION")
    edits = {(position.row, position.column): position.kind for position in layout.positions}
    if len(edits) != len(layout.positions):
        raise AcademicError(422, "INVALID_ROOM_POSITION")
    if (
        current["status"] != "ready"
        or current["physicalStatus"] != "active"
        or current["floorStatus"] != "active"
    ):
        raise AcademicError(409, "INACTIVE_PHYSICAL_ROOM")

    id = current["id"]
    existing = seats(connection, id)
    seat_index = {(seat["row"], seat["col"]): seat["id"] for seat in existing["seats"]}
    gaps = {
        (position["row"], position["col"]): position["kind"]
        for position in existing["unusedPositions"]
    }
    removed = [
        seat
        for (row, col), seat in seat_index.items()
        if row > rows or col > columns or edits.get((row, col)) in ("aisle", "unused")
    ]
    if removed and connection.scalar(
        text("SELECT EXISTS(SELECT FROM securelab.computer_device WHERE seat_id=ANY(:ids))"),
        {"ids": removed},
    ):
        raise AcademicError(409, "SEAT_HAS_DEVICE")
    old_rows, old_columns = current["rows"] or 0, current["columns"] or 0
    if (removed or rows < old_rows or columns < old_columns) and room_referenced(connection, id):
        raise AcademicError(409, "ROOM_REFERENCED")

    if removed:
        connection.execute(
            text("UPDATE securelab.seat SET retired_at=clock_timestamp() WHERE id=ANY(:ids)"),
            {"ids": removed},
        )
    connection.execute(
        text("DELETE FROM securelab.room_unused_position WHERE exam_room_id=:id"), {"id": id}
    )
    added = []
    unused = []
    for row in range(1, rows + 1):
        for col in range(1, columns + 1):
            key = row, col
            kind = edits.get(key, gaps.get(key))
            position = {"room": id, "row": row, "col": col}
            if kind in ("aisle", "unused"):
                unused.append({**position, "kind": kind})
            elif key not in seat_index and (kind == "seat" or row > old_rows or col > old_columns):
                added.append({**position, "id": uuid4(), "code": seat_label(row, col)})
    if unused:
        connection.execute(
            text("""
            INSERT INTO securelab.room_unused_position (exam_room_id,row_no,column_no,kind)
            VALUES (:room,:row,:col,:kind)
        """),
            unused,
        )
    if added:
        connection.execute(
            text("""
            INSERT INTO securelab.seat (id,exam_room_id,row_no,column_no,seat_code)
            VALUES (:id,:room,:row,:col,:code)
            ON CONFLICT (exam_room_id,row_no,column_no) DO UPDATE SET retired_at=NULL
        """),
            added,
        )
    connection.execute(
        text("""
        UPDATE securelab.exam_room SET rows=:rows,columns=:columns,layout_status=:status,
            layout_version=layout_version+1 WHERE id=:id
    """),
        {
            "id": id,
            "rows": rows or None,
            "columns": columns or None,
            "status": "configured" if rows else "unconfigured",
        },
    )


def seat_room(connection, seat_id):
    return connection.scalar(
        text("SELECT exam_room_id FROM securelab.seat WHERE id=:id AND retired_at IS NULL"),
        {"id": seat_id},
    )


def save_device(connection, payload, current=None):
    code = payload.computerCode.strip()
    serial = payload.serialNumber.strip()
    mac = payload.macAddress.strip().replace("-", ":").upper()
    try:
        ip = str(IPv4Address(payload.ipAddress.strip()))
    except ValueError:
        raise AcademicError(422, "INVALID_DEVICE_ADDRESS") from None
    if not re.fullmatch(r"(?:[0-9A-F]{2}:){5}[0-9A-F]{2}", mac):
        raise AcademicError(422, "INVALID_DEVICE_ADDRESS")
    if not code or not serial:
        raise AcademicError(422, "INVALID_DEVICE_IDENTITY")
    if not current and not payload.seatId:
        raise AcademicError(422, "DEVICE_SEAT_REQUIRED")
    if payload.seatId and (not current or current["seatId"] != payload.seatId):
        target = room(connection, seat_room(connection, payload.seatId))
        if (
            target["status"] != "ready"
            or target["physicalStatus"] != "active"
            or target["floorStatus"] != "active"
            or target["layoutStatus"] != "configured"
        ):
            raise AcademicError(409, "INACTIVE_PHYSICAL_ROOM")
    if (
        current
        and current["seatId"]
        and (
            current["seatId"],
            current["computerCode"],
            current["serialNumber"],
            current["ipAddress"],
            current["macAddress"],
        )
        != (payload.seatId, code, serial, ip, mac)
        and room_referenced(connection, seat_room(connection, current["seatId"]))
    ):
        raise AcademicError(409, "DEVICE_REFERENCED")
    id = current["id"] if current else uuid4()
    args = {
        "id": id,
        "code": code,
        "serial": serial,
        "ip": ip,
        "mac": mac,
        "seat": payload.seatId,
        "status": payload.status,
    }
    if current:
        connection.execute(
            text("""
            UPDATE securelab.computer_device SET computer_code=:code,serial_number=:serial,
                ip_address=:ip,mac_address=:mac,seat_id=:seat,status=:status,version=version+1
            WHERE id=:id
        """),
            args,
        )
    else:
        connection.execute(
            text("""
            INSERT INTO securelab.computer_device
                (id,computer_code,serial_number,ip_address,mac_address,seat_id,status)
            VALUES (:id,:code,:serial,:ip,:mac,:seat,:status)
        """),
            args,
        )
    return id

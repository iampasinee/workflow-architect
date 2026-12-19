"""Add empty room and computer inventory under the approved physical references."""

from alembic import op

from app.wp23_target import require_disposable

revision = "0010_wp29_inventory"
down_revision = "0009_wp28_rosters"
branch_labels = None
depends_on = None


def upgrade():
    connection = op.get_bind()
    require_disposable(connection)
    connection.exec_driver_sql("""
        CREATE TABLE securelab.exam_room (
            id uuid PRIMARY KEY,
            physical_room_id uuid NOT NULL UNIQUE
                REFERENCES securelab.physical_room(id) ON DELETE RESTRICT,
            status text NOT NULL CHECK (status IN ('ready','maintenance','inactive')),
            layout_status text NOT NULL CHECK (layout_status IN ('unconfigured','configured')),
            rows integer,
            columns integer,
            layout_version bigint NOT NULL DEFAULT 1 CHECK (layout_version > 0),
            version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
            CONSTRAINT exam_room_envelope CHECK (
                (layout_status = 'unconfigured' AND rows IS NULL AND columns IS NULL) OR
                (layout_status = 'configured' AND rows IS NOT NULL AND columns IS NOT NULL
                    AND rows BETWEEN 1 AND 100 AND columns BETWEEN 1 AND 100
                    AND rows::bigint * columns::bigint <= 1000))
        );
        CREATE TABLE securelab.seat (
            id uuid PRIMARY KEY,
            exam_room_id uuid NOT NULL REFERENCES securelab.exam_room(id) ON DELETE RESTRICT,
            row_no integer NOT NULL CHECK (row_no BETWEEN 1 AND 100),
            column_no integer NOT NULL CHECK (column_no BETWEEN 1 AND 100),
            seat_code text NOT NULL CHECK (seat_code <> ''),
            retired_at timestamptz,
            UNIQUE(exam_room_id,row_no,column_no),
            UNIQUE(exam_room_id,seat_code),
            UNIQUE(id,exam_room_id)
        );
        CREATE TABLE securelab.room_unused_position (
            exam_room_id uuid NOT NULL REFERENCES securelab.exam_room(id) ON DELETE RESTRICT,
            row_no integer NOT NULL CHECK (row_no BETWEEN 1 AND 100),
            column_no integer NOT NULL CHECK (column_no BETWEEN 1 AND 100),
            kind text NOT NULL CHECK (kind IN ('aisle','unused')),
            PRIMARY KEY(exam_room_id,row_no,column_no)
        );
        CREATE TABLE securelab.computer_device (
            id uuid PRIMARY KEY,
            computer_code text NOT NULL CHECK (length(btrim(computer_code)) BETWEEN 1 AND 80),
            serial_number text NOT NULL CHECK (length(btrim(serial_number)) BETWEEN 1 AND 120),
            seat_id uuid UNIQUE REFERENCES securelab.seat(id) ON DELETE RESTRICT,
            status text NOT NULL CHECK (status IN ('ready','maintenance','inactive')),
            ip_address inet UNIQUE,
            mac_address macaddr UNIQUE,
            managed boolean NOT NULL DEFAULT false,
            version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
            CHECK (ip_address IS NULL OR (family(ip_address) = 4 AND masklen(ip_address) = 32)),
            CHECK (NOT managed OR (ip_address IS NOT NULL AND mac_address IS NOT NULL))
        );
        CREATE UNIQUE INDEX uq_computer_code ON securelab.computer_device
            (lower(btrim(computer_code)));
        CREATE UNIQUE INDEX uq_computer_serial ON securelab.computer_device
            (lower(btrim(serial_number)));
        CREATE INDEX ix_computer_status ON securelab.computer_device(status);
    """)
    connection.exec_driver_sql("""
        CREATE VIEW securelab.administrative_ready_seats WITH (security_invoker=true) AS
            SELECT s.id AS seat_id,s.exam_room_id,d.id AS device_id
            FROM securelab.seat s JOIN securelab.computer_device d ON d.seat_id=s.id
            JOIN securelab.exam_room r ON r.id=s.exam_room_id
            JOIN securelab.physical_room p ON p.id=r.physical_room_id
            JOIN securelab.floor f ON f.id=p.floor_id
            WHERE s.retired_at IS NULL AND s.row_no<=r.rows AND s.column_no<=r.columns
                AND d.status='ready' AND d.ip_address IS NOT NULL AND d.mac_address IS NOT NULL
                AND r.status='ready' AND r.layout_status='configured'
                AND p.status='active' AND f.status='active';
        GRANT SELECT ON securelab.administrative_ready_seats TO securelab_runtime;
        GRANT SELECT ON securelab.floor, securelab.physical_room TO securelab_runtime;
        GRANT SELECT ON securelab.exam_room,securelab.seat,securelab.room_unused_position,
            securelab.computer_device TO securelab_runtime;
        GRANT INSERT ON securelab.exam_room,securelab.seat,securelab.room_unused_position
            TO securelab_runtime;
        GRANT INSERT (id,computer_code,serial_number,seat_id,status,ip_address,mac_address)
            ON securelab.computer_device TO securelab_runtime;
        GRANT UPDATE (physical_room_id,status,layout_status,rows,columns,layout_version,version)
            ON securelab.exam_room TO securelab_runtime;
        GRANT UPDATE (retired_at) ON securelab.seat TO securelab_runtime;
        GRANT UPDATE (computer_code,serial_number,seat_id,status,ip_address,mac_address,version)
            ON securelab.computer_device TO securelab_runtime;
        GRANT DELETE ON securelab.exam_room,securelab.seat,securelab.room_unused_position,
            securelab.computer_device TO securelab_runtime;
    """)


def downgrade():
    connection = op.get_bind()
    require_disposable(connection)
    connection.exec_driver_sql("""
        DROP VIEW securelab.administrative_ready_seats;
        DROP TABLE securelab.computer_device,securelab.room_unused_position,securelab.seat,
            securelab.exam_room;
        REVOKE SELECT ON securelab.floor, securelab.physical_room FROM securelab_runtime;
    """)

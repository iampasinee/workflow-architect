"""Add examination scheduling and immutable policy storage to the candidate."""

from alembic import op

from app.wp23_target import require_disposable

revision = "0012_wp30_exam_schedule"
down_revision = "0011_wp30_exam_drafts"
branch_labels = None
depends_on = None


def upgrade():
    connection = op.get_bind()
    require_disposable(connection)
    connection.exec_driver_sql("""
        CREATE TABLE securelab.exam_node (
            id uuid PRIMARY KEY,
            kind text NOT NULL CHECK (kind IN ('central','local')),
            name text NOT NULL,
            status text NOT NULL,
            credential_key_ref text,
            credential_expires_at timestamptz
        );
        CREATE TABLE securelab.exam (
            id uuid PRIMARY KEY,
            section_id uuid NOT NULL REFERENCES securelab.section(id),
            exam_room_id uuid NOT NULL REFERENCES securelab.exam_room(id),
            authority_node_id uuid NOT NULL REFERENCES securelab.exam_node(id),
            authority_epoch bigint NOT NULL DEFAULT 1 CHECK (authority_epoch > 0),
            starts_at timestamptz NOT NULL,
            ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
            schedule_tz text NOT NULL,
            state text NOT NULL,
            mode text NOT NULL CHECK (mode IN ('online','offline')),
            exam_type text NOT NULL CHECK (exam_type IN ('midterm','final','lab','quiz','other')),
            title_suffix text,
            question_count integer NOT NULL CHECK (question_count > 0),
            version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
            timing_version bigint NOT NULL DEFAULT 1 CHECK (timing_version > 0),
            UNIQUE (id, exam_room_id)
        );
        CREATE INDEX ix_exam_section_starts ON securelab.exam(section_id, starts_at);
        CREATE INDEX ix_exam_authority_starts ON securelab.exam(authority_node_id, starts_at);
        CREATE INDEX ix_exam_room ON securelab.exam(exam_room_id);
        ALTER TABLE securelab.exam_draft ADD COLUMN editing_exam_id uuid
            REFERENCES securelab.exam(id);
        CREATE TABLE securelab.exam_policy_version (
            id uuid PRIMARY KEY,
            exam_id uuid NOT NULL REFERENCES securelab.exam(id),
            version_no integer NOT NULL CHECK (version_no > 0),
            schema_version smallint NOT NULL CHECK (schema_version > 0),
            policy jsonb NOT NULL CHECK (jsonb_typeof(policy) = 'object'),
            created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
            UNIQUE (id, exam_id),
            UNIQUE (exam_id, version_no)
        );
        CREATE TABLE securelab.room_reservation (
            exam_id uuid PRIMARY KEY,
            exam_room_id uuid NOT NULL,
            reserved_time tstzrange NOT NULL,
            row_span int4range NOT NULL,
            columns integer NOT NULL CHECK (columns > 0),
            released_at timestamptz,
            FOREIGN KEY (exam_id, exam_room_id) REFERENCES securelab.exam(id, exam_room_id),
            CHECK (NOT isempty(reserved_time) AND lower_inc(reserved_time)
                AND NOT upper_inc(reserved_time) AND NOT upper_inf(reserved_time)),
            CHECK (NOT isempty(row_span) AND lower(row_span) >= 1 AND NOT upper_inf(row_span)
                AND NOT lower_inf(row_span))
        );
        CREATE INDEX ix_room_reservation_active ON securelab.room_reservation(exam_room_id)
            WHERE released_at IS NULL;
        GRANT SELECT ON securelab.exam_node, securelab.exam, securelab.exam_policy_version,
            securelab.room_reservation TO securelab_runtime;
    """)


def downgrade():
    connection = op.get_bind()
    require_disposable(connection)
    connection.exec_driver_sql("""
        ALTER TABLE securelab.exam_draft DROP COLUMN editing_exam_id;
        DROP TABLE securelab.room_reservation, securelab.exam_policy_version,
            securelab.exam, securelab.exam_node;
    """)

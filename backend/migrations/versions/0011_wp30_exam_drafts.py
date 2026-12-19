"""Persist private Teacher wizard drafts before enabling examination publication."""

from alembic import op

from app.wp23_target import require_disposable

revision = "0011_wp30_exam_drafts"
down_revision = "0010_wp29_inventory"
branch_labels = None
depends_on = None


def upgrade():
    connection = op.get_bind()
    require_disposable(connection)
    connection.exec_driver_sql("""
        CREATE TABLE securelab.exam_draft (
            id uuid PRIMARY KEY,
            teacher_id uuid NOT NULL REFERENCES securelab.teacher_profile(id) ON DELETE RESTRICT,
            payload jsonb NOT NULL CHECK (jsonb_typeof(payload)='object'),
            schema_version smallint NOT NULL CHECK (schema_version=1),
            version bigint NOT NULL DEFAULT 1 CHECK (version>0),
            updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
        );
        CREATE INDEX ix_exam_draft_teacher_updated
            ON securelab.exam_draft (teacher_id,updated_at DESC,id DESC);
        GRANT SELECT,INSERT,DELETE ON securelab.exam_draft TO securelab_runtime;
        GRANT UPDATE (payload,version,updated_at) ON securelab.exam_draft TO securelab_runtime;
    """)


def downgrade():
    connection = op.get_bind()
    require_disposable(connection)
    connection.exec_driver_sql(
        "DELETE FROM securelab.idempotency_record WHERE operation='exam_draft_create'"
    )
    connection.exec_driver_sql("DROP TABLE securelab.exam_draft")

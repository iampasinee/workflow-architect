"""Add historical Class Group counters and scoped Class Groups."""

from alembic import op

from app.config import MigrationSettings
from app.wp23_target import require_disposable

revision = "0004_wp25"
down_revision = "0003_wp24"
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    settings = MigrationSettings()
    if settings.environment == "wp23-test":
        require_disposable(bind)
    elif not settings.wp25_application_migration_approved:
        raise RuntimeError("WP25 application migration requires explicit rollout authorization.")

    bind.exec_driver_sql("""
        CREATE TABLE securelab.class_group_counter (
            major_id uuid NOT NULL REFERENCES securelab.major(id) ON DELETE RESTRICT,
            admission_year smallint NOT NULL CHECK (admission_year BETWEEN 2500 AND 2999),
            last_sequence bigint NOT NULL CHECK (last_sequence >= 0),
            PRIMARY KEY (major_id, admission_year)
        )
    """)
    bind.exec_driver_sql("""
        CREATE TABLE securelab.class_group (
            id uuid PRIMARY KEY,
            major_id uuid NOT NULL,
            admission_year smallint NOT NULL,
            sequence bigint NOT NULL CHECK (sequence > 0),
            code text NOT NULL CHECK (code ~ '^[A-Z0-9-]{1,30}$'),
            name text CHECK (char_length(name) BETWEEN 1 AND 150),
            status text NOT NULL CHECK (status IN ('active', 'inactive')),
            version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
            FOREIGN KEY (major_id, admission_year)
                REFERENCES securelab.class_group_counter(major_id, admission_year)
                ON DELETE RESTRICT,
            UNIQUE (major_id, admission_year, sequence),
            UNIQUE (major_id, admission_year, code),
            UNIQUE (id, major_id, admission_year)
        )
    """)
    bind.exec_driver_sql("""
        GRANT SELECT, INSERT, DELETE ON securelab.faculty, securelab.department,
            securelab.major, securelab.class_group TO securelab_runtime
    """)
    for table, columns in (
        ("faculty", "code, name, status, version"),
        ("department", "faculty_id, code, name, status, version"),
        ("major", "department_id, code, name, status, version"),
        ("class_group", "major_id, admission_year, sequence, code, name, status, version"),
        ("class_group_counter", "last_sequence"),
    ):
        bind.exec_driver_sql(f"GRANT UPDATE ({columns}) ON securelab.{table} TO securelab_runtime")
    bind.exec_driver_sql("""
        GRANT SELECT, INSERT ON securelab.class_group_counter, securelab.idempotency_record
        TO securelab_runtime
    """)


def downgrade():
    bind = op.get_bind()
    require_disposable(bind)
    bind.exec_driver_sql("""
        REVOKE SELECT, INSERT, DELETE ON securelab.faculty, securelab.department, securelab.major
        FROM securelab_runtime
    """)
    for table, columns in (
        ("faculty", "code, name, status, version"),
        ("department", "faculty_id, code, name, status, version"),
        ("major", "department_id, code, name, status, version"),
    ):
        bind.exec_driver_sql(
            f"REVOKE UPDATE ({columns}) ON securelab.{table} FROM securelab_runtime"
        )
    bind.exec_driver_sql(
        "REVOKE SELECT, INSERT ON securelab.idempotency_record FROM securelab_runtime"
    )
    bind.exec_driver_sql("""
        DELETE FROM securelab.idempotency_record
        WHERE operation IN ('academic-create:faculties', 'academic-create:departments',
                            'academic-create:majors', 'academic-create:class-groups',
                            'academic-structure')
    """)
    op.drop_table("class_group", schema="securelab")
    op.drop_table("class_group_counter", schema="securelab")

"""Add the Student/Teacher Master and import preview foundations."""

from alembic import op

from app.config import MigrationSettings
from app.wp23_target import require_disposable

revision = "0005_wp26_masters"
down_revision = "0004_wp25"
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    settings = MigrationSettings()
    if settings.environment == "wp23-test":
        require_disposable(bind)
    elif not settings.wp26_application_migration_approved:
        raise RuntimeError("WP26 application migration requires rollout authorization.")

    bind.exec_driver_sql("""
        CREATE TABLE securelab.student_profile (
            id uuid PRIMARY KEY,
            account_id uuid UNIQUE,
            account_role text NOT NULL DEFAULT 'student' CHECK (account_role = 'student'),
            student_code text NOT NULL UNIQUE CHECK (student_code ~ '^[0-9]{10,15}$'),
            full_name text NOT NULL CHECK (btrim(full_name) <> ''),
            major_id uuid NOT NULL REFERENCES securelab.major(id) ON DELETE RESTRICT,
            admission_year smallint NOT NULL CHECK (admission_year BETWEEN 2500 AND 2999),
            class_group_id uuid,
            email_normalized text NOT NULL UNIQUE
                CHECK (email_normalized = 's' || student_code || '@email.kmutnb.ac.th'),
            status text NOT NULL CHECK (status IN ('active', 'suspended', 'graduated_inactive')),
            version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
            UNIQUE (id, account_id),
            FOREIGN KEY (account_id, account_role)
                REFERENCES securelab.account(id, role) ON DELETE RESTRICT,
            FOREIGN KEY (class_group_id, major_id, admission_year)
                REFERENCES securelab.class_group(id, major_id, admission_year) ON DELETE RESTRICT
        )
    """)
    bind.exec_driver_sql("""
        CREATE INDEX ix_student_profile_cohort
        ON securelab.student_profile (major_id, admission_year, class_group_id)
    """)
    bind.exec_driver_sql("""
        CREATE INDEX ix_student_profile_class_group ON securelab.student_profile (class_group_id)
    """)
    bind.exec_driver_sql("""
        CREATE TABLE securelab.teacher_profile (
            id uuid PRIMARY KEY,
            account_id uuid UNIQUE,
            account_role text NOT NULL DEFAULT 'teacher' CHECK (account_role = 'teacher'),
            teacher_code text NOT NULL CHECK (btrim(teacher_code) = teacher_code
                                               AND teacher_code <> ''),
            full_name text NOT NULL CHECK (btrim(full_name) <> ''),
            faculty_id uuid REFERENCES securelab.faculty(id) ON DELETE RESTRICT,
            department_id uuid CHECK (department_id IS NULL OR faculty_id IS NOT NULL),
            email_normalized text NOT NULL UNIQUE CHECK (
                email_normalized = lower(btrim(email_normalized))
                AND email_normalized ~ '^[^@[:space:]]+@itm[.]kmutnb[.]ac[.]th$'
            ),
            status text NOT NULL CHECK (status IN ('active', 'suspended', 'graduated_inactive')),
            version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
            FOREIGN KEY (account_id, account_role)
                REFERENCES securelab.account(id, role) ON DELETE RESTRICT,
            FOREIGN KEY (department_id, faculty_id)
                REFERENCES securelab.department(id, faculty_id) ON DELETE RESTRICT
        )
    """)
    bind.exec_driver_sql("""
        CREATE UNIQUE INDEX uq_teacher_profile_code_ci
        ON securelab.teacher_profile (lower(teacher_code))
    """)
    bind.exec_driver_sql("""
        CREATE INDEX ix_teacher_profile_faculty ON securelab.teacher_profile (faculty_id)
    """)
    bind.exec_driver_sql("""
        CREATE INDEX ix_teacher_profile_department
        ON securelab.teacher_profile (department_id, faculty_id)
    """)
    bind.exec_driver_sql("""
        CREATE TABLE securelab.import_batch (
            id uuid PRIMARY KEY,
            actor_account_id uuid NOT NULL REFERENCES securelab.account(id) ON DELETE RESTRICT,
            kind text NOT NULL CHECK (kind = 'student_master'),
            input_digest bytea NOT NULL CHECK (octet_length(input_digest) = 32),
            normalized_rows jsonb NOT NULL CHECK (jsonb_typeof(normalized_rows) = 'array'),
            dependency_versions jsonb NOT NULL CHECK (jsonb_typeof(dependency_versions) = 'object'),
            state text NOT NULL CHECK (state IN ('previewed', 'committed', 'rejected', 'expired')),
            expires_at timestamptz NOT NULL,
            committed_at timestamptz,
            CHECK ((state = 'committed') = (committed_at IS NOT NULL)),
            CHECK (committed_at IS NULL OR committed_at < expires_at)
        )
    """)
    bind.exec_driver_sql("""
        CREATE INDEX ix_import_batch_actor_expiry
        ON securelab.import_batch (actor_account_id, expires_at)
    """)
    bind.exec_driver_sql("""
        REVOKE ALL ON securelab.student_profile, securelab.teacher_profile,
            securelab.import_batch FROM PUBLIC, securelab_runtime
    """)
    bind.exec_driver_sql("""
        GRANT SELECT, INSERT, DELETE ON securelab.student_profile, securelab.teacher_profile
        TO securelab_runtime
    """)
    bind.exec_driver_sql("""
        GRANT UPDATE (student_code, full_name, email_normalized, major_id, admission_year,
                      class_group_id, status, version)
        ON securelab.student_profile TO securelab_runtime
    """)
    bind.exec_driver_sql("""
        GRANT UPDATE (teacher_code, full_name, email_normalized, faculty_id, department_id,
                      status, version)
        ON securelab.teacher_profile TO securelab_runtime
    """)


def downgrade():
    require_disposable(op.get_bind())
    for name in ("import_batch", "teacher_profile", "student_profile"):
        op.drop_table(name, schema="securelab")

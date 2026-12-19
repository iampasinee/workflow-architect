"""Add canonical Course, Course Period and Section identities."""

from alembic import op

from app.wp23_target import require_disposable

revision = "0007_wp27_catalog"
down_revision = "0006_wp26_lifecycle"
branch_labels = None
depends_on = None


def upgrade():
    connection = op.get_bind()
    require_disposable(connection)
    connection.exec_driver_sql("""
        ALTER TABLE securelab.import_batch DROP CONSTRAINT import_batch_kind_check,
            ADD CONSTRAINT import_batch_kind_check
                CHECK (kind IN ('student_master', 'course_catalog'))
    """)
    connection.exec_driver_sql("""
        CREATE TABLE securelab.course (
            id uuid PRIMARY KEY,
            faculty_id uuid NOT NULL REFERENCES securelab.faculty(id) ON DELETE RESTRICT,
            department_id uuid,
            code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9-]{1,20}$'),
            name text NOT NULL CHECK (name = btrim(name) AND length(name) BETWEEN 1 AND 200),
            status text NOT NULL CHECK (status IN ('active', 'inactive')),
            version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
            FOREIGN KEY (department_id, faculty_id)
                REFERENCES securelab.department(id, faculty_id) ON DELETE RESTRICT
        )
    """)
    connection.exec_driver_sql("""
        CREATE INDEX ix_course_faculty_department ON securelab.course(faculty_id, department_id)
    """)
    connection.exec_driver_sql("""
        CREATE TABLE securelab.course_period (
            id uuid PRIMARY KEY,
            course_id uuid NOT NULL REFERENCES securelab.course(id) ON DELETE RESTRICT,
            academic_year smallint NOT NULL CHECK (academic_year BETWEEN 2500 AND 2999),
            semester text NOT NULL CHECK (semester IN ('1', '2', 'summer')),
            explicit_plan boolean NOT NULL DEFAULT false,
            UNIQUE (course_id, academic_year, semester)
        )
    """)
    connection.exec_driver_sql("""
        CREATE TABLE securelab.section (
            id uuid PRIMARY KEY,
            period_id uuid NOT NULL REFERENCES securelab.course_period(id) ON DELETE RESTRICT,
            section_number integer NOT NULL CHECK (section_number > 0),
            status text NOT NULL CHECK (status IN ('active', 'inactive')),
            roster_status text NOT NULL DEFAULT 'pending'
                CHECK (roster_status IN ('pending', 'configured')),
            version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
            UNIQUE (period_id, section_number)
        )
    """)
    connection.exec_driver_sql("""
        GRANT SELECT ON securelab.course, securelab.course_period, securelab.section
        TO securelab_runtime
    """)
    connection.exec_driver_sql("""
        GRANT INSERT, DELETE ON securelab.course, securelab.course_period TO securelab_runtime
    """)
    connection.exec_driver_sql("""
        GRANT UPDATE (faculty_id, department_id, code, name, status, version)
        ON securelab.course TO securelab_runtime
    """)
    connection.exec_driver_sql("""
        GRANT UPDATE (explicit_plan) ON securelab.course_period TO securelab_runtime
    """)


def downgrade():
    connection = op.get_bind()
    require_disposable(connection)
    connection.exec_driver_sql("DELETE FROM securelab.import_batch WHERE kind = 'course_catalog'")
    connection.exec_driver_sql("""
        ALTER TABLE securelab.import_batch DROP CONSTRAINT import_batch_kind_check,
            ADD CONSTRAINT import_batch_kind_check CHECK (kind = 'student_master')
    """)
    for table in ("section", "course_period", "course"):
        connection.exec_driver_sql(f"DROP TABLE securelab.{table}")

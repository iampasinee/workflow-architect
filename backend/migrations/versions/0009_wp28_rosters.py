"""Add canonical Section roster configuration and membership projection."""

from alembic import op

from app.wp23_target import require_disposable

revision = "0009_wp28_rosters"
down_revision = "0008_wp28_section_assignments"
branch_labels = None
depends_on = None


def upgrade():
    connection = op.get_bind()
    require_disposable(connection)
    connection.exec_driver_sql("""
        ALTER TABLE securelab.import_batch DROP CONSTRAINT import_batch_kind_check,
            ADD CONSTRAINT import_batch_kind_check CHECK
                (kind IN ('student_master', 'course_catalog', 'teaching_plan', 'section_roster'));
        CREATE TABLE securelab.section_cohort (
            id uuid PRIMARY KEY,
            section_id uuid NOT NULL REFERENCES securelab.section(id) ON DELETE RESTRICT,
            major_id uuid NOT NULL REFERENCES securelab.major(id) ON DELETE RESTRICT,
            admission_year smallint NOT NULL CHECK (admission_year BETWEEN 2500 AND 2999),
            UNIQUE (section_id, major_id, admission_year),
            UNIQUE (id, major_id, admission_year)
        );
        CREATE INDEX ix_section_cohort_scope
            ON securelab.section_cohort (major_id, admission_year);
        CREATE TABLE securelab.section_cohort_group (
            cohort_id uuid NOT NULL,
            class_group_id uuid NOT NULL,
            major_id uuid NOT NULL,
            admission_year smallint NOT NULL,
            PRIMARY KEY(cohort_id,class_group_id),
            FOREIGN KEY(cohort_id,major_id,admission_year)
                REFERENCES securelab.section_cohort(id,major_id,admission_year) ON DELETE RESTRICT,
            FOREIGN KEY(class_group_id,major_id,admission_year)
                REFERENCES securelab.class_group(id,major_id,admission_year) ON DELETE RESTRICT
        );
        CREATE INDEX ix_section_cohort_group_reference
            ON securelab.section_cohort_group (class_group_id,major_id,admission_year);
        CREATE TABLE securelab.section_roster_exception (
            section_id uuid NOT NULL REFERENCES securelab.section(id) ON DELETE RESTRICT,
            student_id uuid NOT NULL REFERENCES securelab.student_profile(id) ON DELETE RESTRICT,
            effect text NOT NULL CHECK (effect IN ('include','exclude')),
            PRIMARY KEY(section_id,student_id)
        );
        CREATE INDEX ix_section_roster_exception_student
            ON securelab.section_roster_exception(student_id,section_id);
    """)
    connection.exec_driver_sql("""
        CREATE VIEW securelab.section_base_members WITH (security_invoker=true) AS
        SELECT c.section_id,s.id AS student_id
        FROM securelab.section_cohort c JOIN securelab.student_profile s
            ON s.major_id=c.major_id AND s.admission_year=c.admission_year
        WHERE NOT EXISTS (SELECT FROM securelab.section_cohort_group g WHERE g.cohort_id=c.id)
           OR EXISTS (SELECT FROM securelab.section_cohort_group g
                      WHERE g.cohort_id=c.id AND g.class_group_id=s.class_group_id);

        CREATE VIEW securelab.section_effective_members WITH (security_invoker=true) AS
        SELECT r.section_id,r.student_id
        FROM (
            SELECT section_id,student_id FROM securelab.section_base_members
            UNION SELECT section_id,student_id FROM securelab.section_roster_exception
                  WHERE effect='include'
        ) r JOIN securelab.section s ON s.id=r.section_id AND s.roster_status='configured'
        WHERE NOT EXISTS (SELECT FROM securelab.section_roster_exception e
                          WHERE e.section_id=r.section_id AND e.student_id=r.student_id
                            AND e.effect='exclude');
    """)
    connection.exec_driver_sql("""
        GRANT SELECT, INSERT, DELETE ON securelab.section_cohort, securelab.section_cohort_group,
            securelab.section_roster_exception TO securelab_runtime;
        GRANT SELECT ON securelab.section_base_members,securelab.section_effective_members
            TO securelab_runtime;
        GRANT DELETE ON securelab.section_teacher,securelab.section TO securelab_runtime;
        GRANT UPDATE (period_id, section_number, status, roster_status, version)
            ON securelab.section TO securelab_runtime;
    """)


def downgrade():
    connection = op.get_bind()
    require_disposable(connection)
    connection.exec_driver_sql("""
        DELETE FROM securelab.import_batch WHERE kind='section_roster';
        ALTER TABLE securelab.import_batch DROP CONSTRAINT import_batch_kind_check,
            ADD CONSTRAINT import_batch_kind_check CHECK
                (kind IN ('student_master', 'course_catalog', 'teaching_plan'));
        DROP VIEW securelab.section_effective_members,securelab.section_base_members;
        DROP TABLE securelab.section_cohort_group,securelab.section_roster_exception,
            securelab.section_cohort;
        REVOKE DELETE ON securelab.section_teacher,securelab.section FROM securelab_runtime;
        REVOKE UPDATE (period_id,section_number,status,roster_status,version) ON securelab.section
            FROM securelab_runtime;
    """)

"""Add canonical Section instructors before enabling the real wizard."""

from alembic import op

from app.wp23_target import require_disposable

revision = "0008_wp28_section_assignments"
down_revision = "0007_wp27_catalog"
branch_labels = None
depends_on = None


def upgrade():
    connection = op.get_bind()
    require_disposable(connection)
    # Historical Sections require explicit assignments before this revision can be enabled.
    if connection.exec_driver_sql("""
        SELECT EXISTS(SELECT FROM securelab.section WHERE status='active')
    """).scalar():
        raise RuntimeError("Verify instructor assignments before enabling Section writes.")
    connection.exec_driver_sql("""
        ALTER TABLE securelab.import_batch DROP CONSTRAINT import_batch_kind_check,
            ADD CONSTRAINT import_batch_kind_check
                CHECK (kind IN ('student_master', 'course_catalog', 'teaching_plan'))
    """)
    connection.exec_driver_sql("""
        CREATE TABLE securelab.section_teacher (
            section_id uuid NOT NULL REFERENCES securelab.section(id) ON DELETE RESTRICT,
            teacher_id uuid NOT NULL REFERENCES securelab.teacher_profile(id) ON DELETE RESTRICT,
            kind text NOT NULL CHECK (kind IN ('primary','co')),
            PRIMARY KEY(section_id, teacher_id)
        )
    """)
    connection.exec_driver_sql("""
        CREATE UNIQUE INDEX uq_section_teacher_primary ON securelab.section_teacher(section_id)
        WHERE kind='primary'
    """)
    connection.exec_driver_sql("""
        CREATE INDEX ix_section_teacher_scope ON securelab.section_teacher(teacher_id, section_id)
    """)
    connection.exec_driver_sql("""
        CREATE FUNCTION securelab.check_section_primary() RETURNS trigger LANGUAGE plpgsql AS $$
        DECLARE target uuid;
        BEGIN
            IF TG_TABLE_NAME = 'section' THEN
                target := NEW.id;
            ELSIF TG_OP = 'DELETE' THEN
                target := OLD.section_id;
            ELSE
                target := NEW.section_id;
            END IF;
            IF EXISTS (SELECT FROM securelab.section WHERE id=target AND status='active')
                AND NOT EXISTS (SELECT FROM securelab.section_teacher
                                WHERE section_id=target AND kind='primary') THEN
                RAISE EXCEPTION 'Primary instructor required for active Section'
                    USING ERRCODE='23514';
            END IF;
            RETURN NULL;
        END
        $$
    """)
    connection.exec_driver_sql("""
        CREATE CONSTRAINT TRIGGER section_primary_required
        AFTER INSERT OR UPDATE OF status ON securelab.section DEFERRABLE INITIALLY DEFERRED
        FOR EACH ROW EXECUTE FUNCTION securelab.check_section_primary()
    """)
    connection.exec_driver_sql("""
        CREATE CONSTRAINT TRIGGER section_teacher_primary_required
        AFTER INSERT OR DELETE ON securelab.section_teacher DEFERRABLE INITIALLY DEFERRED
        FOR EACH ROW EXECUTE FUNCTION securelab.check_section_primary()
    """)
    connection.exec_driver_sql("""
        GRANT SELECT, INSERT ON securelab.section_teacher TO securelab_runtime;
        GRANT INSERT ON securelab.section TO securelab_runtime
    """)


def downgrade():
    connection = op.get_bind()
    require_disposable(connection)
    connection.exec_driver_sql("DELETE FROM securelab.import_batch WHERE kind = 'teaching_plan'")
    connection.exec_driver_sql("""
        ALTER TABLE securelab.import_batch DROP CONSTRAINT import_batch_kind_check,
            ADD CONSTRAINT import_batch_kind_check
                CHECK (kind IN ('student_master', 'course_catalog'))
    """)
    connection.exec_driver_sql("REVOKE INSERT ON securelab.section FROM securelab_runtime")
    connection.exec_driver_sql("DROP TRIGGER section_primary_required ON securelab.section")
    connection.exec_driver_sql("DROP TABLE securelab.section_teacher")
    connection.exec_driver_sql("DROP FUNCTION securelab.check_section_primary()")

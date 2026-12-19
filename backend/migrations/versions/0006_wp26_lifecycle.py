"""Authorize supervised role provisioning and bounded Master import."""

from alembic import op

from app.config import MigrationSettings
from app.wp23_target import require_disposable

revision = "0006_wp26_lifecycle"
down_revision = "0005_wp26_masters"
branch_labels = None
depends_on = None


_OLD_ACTIVATION = """
CREATE OR REPLACE FUNCTION securelab.wp24_runtime_activation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF current_user = 'securelab_runtime' AND (
        OLD.role <> 'admin' OR OLD.status <> 'provisioned' OR NEW.status <> 'active'
        OR NOT EXISTS (SELECT FROM securelab.admin_profile WHERE account_id = OLD.id)
        OR NOT EXISTS (SELECT FROM securelab.account_activation
                       WHERE account_id = OLD.id AND consumed_at IS NOT NULL)
    ) THEN
        RAISE EXCEPTION 'Account transition denied' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END
$$
"""


def upgrade():
    connection = op.get_bind()
    settings = MigrationSettings()
    if settings.environment == "wp23-test":
        require_disposable(connection)
    elif not settings.wp26_application_migration_approved:
        raise RuntimeError("WP26 application migration requires rollout authorization.")
    connection.exec_driver_sql("""
        CREATE VIEW securelab.wp26_eligible_account WITH (security_invoker = true) AS
        SELECT a.id, a.role FROM securelab.account a
        JOIN securelab.admin_profile p ON p.account_id = a.id AND a.role = 'admin'
        UNION ALL
        SELECT a.id, a.role FROM securelab.account a
        JOIN securelab.student_profile p ON p.account_id = a.id AND a.role = 'student'
        JOIN securelab.major m ON m.id = p.major_id AND m.status = 'active'
        JOIN securelab.department d ON d.id = m.department_id AND d.status = 'active'
        JOIN securelab.faculty f ON f.id = d.faculty_id AND f.status = 'active'
        LEFT JOIN securelab.class_group g ON g.id = p.class_group_id
        WHERE p.email_normalized = a.email_normalized AND p.status = 'active'
            AND (p.class_group_id IS NULL OR g.status = 'active')
        UNION ALL
        SELECT a.id, a.role FROM securelab.account a
        JOIN securelab.teacher_profile p ON p.account_id = a.id AND a.role = 'teacher'
        LEFT JOIN securelab.faculty f ON f.id = p.faculty_id
        LEFT JOIN securelab.department d ON d.id = p.department_id
        WHERE p.email_normalized = a.email_normalized AND p.status = 'active'
            AND (p.faculty_id IS NULL OR f.status = 'active')
            AND (p.department_id IS NULL OR d.status = 'active')
    """)
    connection.exec_driver_sql("""
        CREATE OR REPLACE FUNCTION securelab.wp24_runtime_activation() RETURNS trigger
        LANGUAGE plpgsql AS $$
        DECLARE has_password boolean;
        BEGIN
            IF current_user <> 'securelab_runtime' THEN
                RETURN NEW;
            END IF;
            IF TG_OP = 'INSERT' THEN
                IF NEW.status = 'provisioned' AND NEW.version = 1 THEN RETURN NEW; END IF;
            ELSE
                SELECT EXISTS(SELECT FROM securelab.password_credential
                    WHERE account_id = OLD.id) INTO has_password;
                IF NEW.status = OLD.status
                    OR (OLD.status IN ('active','provisioned','suspended')
                        AND NEW.status IN ('suspended','archived'))
                    OR (OLD.status IN ('provisioned','suspended') AND NEW.status = 'active'
                        AND has_password
                        AND EXISTS (SELECT FROM securelab.wp26_eligible_account
                            WHERE id = OLD.id)
                        AND EXISTS (SELECT FROM securelab.account_activation
                            WHERE account_id = OLD.id AND consumed_at IS NOT NULL))
                    OR (OLD.status = 'suspended' AND NEW.status = 'provisioned'
                        AND NOT has_password) THEN
                    RETURN NEW;
                END IF;
            END IF;
            RAISE EXCEPTION 'Account transition denied' USING ERRCODE = '42501';
        END
        $$
    """)
    connection.exec_driver_sql("""
        CREATE TRIGGER wp26_runtime_insert BEFORE INSERT ON securelab.account
        FOR EACH ROW EXECUTE FUNCTION securelab.wp24_runtime_activation()
    """)
    for statement in (
        "GRANT SELECT ON securelab.wp26_eligible_account TO securelab_runtime",
        "GRANT INSERT, DELETE ON securelab.account, securelab.admin_profile TO securelab_runtime",
        "GRANT UPDATE (version) ON securelab.account TO securelab_runtime",
        "GRANT UPDATE (admin_code, full_name, can_provision) "
        "ON securelab.admin_profile TO securelab_runtime",
        "GRANT UPDATE (account_id) ON securelab.student_profile, securelab.teacher_profile "
        "TO securelab_runtime",
        "GRANT INSERT, UPDATE (revoked_at) ON securelab.account_activation TO securelab_runtime",
        "GRANT UPDATE (revoked_at) ON securelab.password_recovery TO securelab_runtime",
        "GRANT SELECT, INSERT, UPDATE (normalized_rows, dependency_versions, state, committed_at) "
        "ON securelab.import_batch TO securelab_runtime",
    ):
        connection.exec_driver_sql(statement)


def downgrade():
    connection = op.get_bind()
    require_disposable(connection)
    connection.exec_driver_sql("DROP TRIGGER wp26_runtime_insert ON securelab.account")
    connection.exec_driver_sql(_OLD_ACTIVATION)
    connection.exec_driver_sql("DROP VIEW securelab.wp26_eligible_account")
    for statement in (
        "REVOKE INSERT, DELETE ON securelab.account, securelab.admin_profile "
        "FROM securelab_runtime",
        "REVOKE UPDATE (version) ON securelab.account FROM securelab_runtime",
        "REVOKE UPDATE (admin_code, full_name, can_provision) ON securelab.admin_profile "
        "FROM securelab_runtime",
        "REVOKE UPDATE (account_id) ON securelab.student_profile, securelab.teacher_profile "
        "FROM securelab_runtime",
        "REVOKE INSERT, UPDATE (revoked_at) ON securelab.account_activation FROM securelab_runtime",
        "REVOKE UPDATE (revoked_at) ON securelab.password_recovery FROM securelab_runtime",
        "REVOKE ALL ON securelab.import_batch FROM securelab_runtime",
    ):
        connection.exec_driver_sql(statement)

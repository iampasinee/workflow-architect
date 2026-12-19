"""Add the WP24 authentication tables without changing the WP23 identity keys."""

from alembic import op

from app.config import MigrationSettings
from app.wp23_target import require_disposable

revision = "0003_wp24"
down_revision = "0002_wp23"
branch_labels = None
depends_on = None

_SESSION = """
CREATE TABLE securelab.account_session (
    id uuid PRIMARY KEY,
    account_id uuid NOT NULL REFERENCES securelab.account(id) ON DELETE RESTRICT,
    token_hash bytea NOT NULL UNIQUE CHECK (octet_length(token_hash) = 32),
    issued_at timestamptz NOT NULL,
    last_seen_at timestamptz NOT NULL,
    idle_expires_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    UNIQUE (id, account_id),
    CHECK (issued_at <= last_seen_at AND last_seen_at < idle_expires_at
        AND idle_expires_at <= expires_at),
    CHECK (revoked_at IS NULL OR revoked_at >= issued_at)
)
"""

_TOKEN = """
CREATE TABLE securelab.{name} (
    id uuid PRIMARY KEY,
    account_id uuid NOT NULL REFERENCES securelab.account(id) ON DELETE RESTRICT,
    issued_by uuid NOT NULL REFERENCES securelab.account(id) ON DELETE RESTRICT,
    token_digest bytea NOT NULL UNIQUE CHECK (octet_length(token_digest) = 32),
    issued_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL CHECK (expires_at > issued_at),
    consumed_at timestamptz,
    revoked_at timestamptz,
    CHECK (consumed_at IS NULL OR (consumed_at >= issued_at AND consumed_at < expires_at)),
    CHECK (revoked_at IS NULL OR revoked_at >= issued_at),
    CHECK (consumed_at IS NULL OR revoked_at IS NULL)
)
"""

_RATE_BUCKET = """
CREATE TABLE securelab.auth_rate_bucket (
    bucket_key bytea NOT NULL CHECK (octet_length(bucket_key) = 32),
    window_start timestamptz NOT NULL,
    failures integer NOT NULL CHECK (failures >= 0),
    expires_at timestamptz NOT NULL CHECK (expires_at > window_start),
    PRIMARY KEY (bucket_key, window_start)
)
"""

_IDEMPOTENCY = """
CREATE TABLE securelab.idempotency_record (
    principal_scope text NOT NULL,
    operation text NOT NULL,
    key text NOT NULL,
    request_digest bytea NOT NULL CHECK (octet_length(request_digest) = 32),
    result_ref text NOT NULL,
    finalized_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL CHECK (expires_at > finalized_at),
    PRIMARY KEY (principal_scope, operation, key)
)
"""

_TABLES = (
    "account_session",
    "account_activation",
    "password_recovery",
    "auth_rate_bucket",
    "idempotency_record",
)


def upgrade() -> None:
    settings = MigrationSettings()
    bind = op.get_bind()
    if settings.environment == "wp23-test":
        require_disposable(bind)
    elif not settings.wp24_application_migration_approved:
        raise RuntimeError("WP24 application migration requires explicit rollout authorization.")
    bind.exec_driver_sql(_SESSION)
    bind.exec_driver_sql(
        "CREATE INDEX ix_account_session_account_expiry "
        "ON securelab.account_session (account_id, expires_at)"
    )
    for name in ("account_activation", "password_recovery"):
        bind.exec_driver_sql(_TOKEN.format(name=name))
        bind.exec_driver_sql(
            f"CREATE UNIQUE INDEX uq_{name}_outstanding ON securelab.{name} (account_id) "
            "WHERE consumed_at IS NULL AND revoked_at IS NULL"
        )
        bind.exec_driver_sql(f"CREATE INDEX ix_{name}_issuer ON securelab.{name} (issued_by)")
    bind.exec_driver_sql(_RATE_BUCKET)
    bind.exec_driver_sql(_IDEMPOTENCY)
    for name in _TABLES[1:]:
        bind.exec_driver_sql(f"CREATE INDEX ix_{name}_expiry ON securelab.{name} (expires_at)")
    for name in _TABLES:
        bind.exec_driver_sql(f"REVOKE ALL ON securelab.{name} FROM PUBLIC, securelab_runtime")

    bind.exec_driver_sql(
        "ALTER TABLE securelab.password_credential "
        "ADD COLUMN must_change_password boolean NOT NULL DEFAULT false"
    )
    # The marker is the canonical identity. Do not infer which credential to restrict by email.
    result = bind.exec_driver_sql("""
        UPDATE securelab.password_credential AS credential
        SET must_change_password = true
        FROM securelab.bootstrap_installation AS marker
        WHERE marker.singleton = 1 AND marker.admin_account_id = credential.account_id
    """)
    if settings.environment == "wp23-app" and result.rowcount != 1:
        raise RuntimeError("The approved application must have exactly one WP23 credential.")

    for statement in (
        "GRANT SELECT ON securelab.account, securelab.admin_profile, "
        "securelab.bootstrap_installation, securelab.password_credential TO securelab_runtime",
        "GRANT SELECT (chain_seq, event_digest), INSERT ON securelab.audit_event "
        "TO securelab_runtime",
        "GRANT SELECT, INSERT ON securelab.account_session TO securelab_runtime",
        "GRANT UPDATE (last_seen_at, idle_expires_at, revoked_at) "
        "ON securelab.account_session TO securelab_runtime",
        "GRANT SELECT, INSERT, UPDATE (failures), DELETE ON securelab.auth_rate_bucket "
        "TO securelab_runtime",
        "GRANT SELECT, UPDATE (consumed_at) ON securelab.account_activation, "
        "securelab.password_recovery TO securelab_runtime",
        "GRANT INSERT, UPDATE (password_hash, changed_at, must_change_password) "
        "ON securelab.password_credential TO securelab_runtime",
        "GRANT UPDATE (status) ON securelab.account TO securelab_runtime",
    ):
        bind.exec_driver_sql(statement)
    bind.exec_driver_sql("""
        CREATE FUNCTION securelab.wp24_runtime_activation() RETURNS trigger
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
    """)
    bind.exec_driver_sql("""
        CREATE TRIGGER wp24_runtime_activation BEFORE UPDATE OF status ON securelab.account
        FOR EACH ROW EXECUTE FUNCTION securelab.wp24_runtime_activation()
    """)


def downgrade() -> None:
    require_disposable(op.get_bind())
    bind = op.get_bind()
    bind.exec_driver_sql("DROP TRIGGER wp24_runtime_activation ON securelab.account")
    bind.exec_driver_sql("DROP FUNCTION securelab.wp24_runtime_activation()")
    bind.exec_driver_sql(
        "REVOKE SELECT ON securelab.account, securelab.admin_profile, "
        "securelab.bootstrap_installation FROM securelab_runtime"
    )
    bind.exec_driver_sql("REVOKE UPDATE (status) ON securelab.account FROM securelab_runtime")
    bind.exec_driver_sql(
        "REVOKE SELECT, INSERT ON securelab.password_credential FROM securelab_runtime"
    )
    bind.exec_driver_sql(
        "REVOKE UPDATE (password_hash, changed_at, must_change_password) "
        "ON securelab.password_credential FROM securelab_runtime"
    )
    bind.exec_driver_sql(
        "REVOKE SELECT (chain_seq, event_digest), INSERT ON securelab.audit_event "
        "FROM securelab_runtime"
    )
    op.drop_column("password_credential", "must_change_password", schema="securelab")
    for name in reversed(_TABLES):
        op.drop_table(name, schema="securelab")

# ruff: noqa: E501 -- Frozen PostgreSQL DDL.
"""Create the ten WP23 tables and database integrity guards."""

from alembic import op

from app.wp23_target import require_disposable

revision = "0002_wp23"
down_revision = "0001_foundation"
branch_labels = None
depends_on = None

# Snapshot of the WP23 schema. Future metadata changes must not edit this revision.
_SCHEMA = (
    """CREATE TABLE securelab.account (
	id UUID NOT NULL,
	role TEXT NOT NULL,
	email_normalized TEXT NOT NULL,
	status TEXT NOT NULL,
	version BIGINT DEFAULT '1' NOT NULL,
	created_at TIMESTAMP WITH TIME ZONE NOT NULL,
	CONSTRAINT pk_account PRIMARY KEY (id),
	CONSTRAINT uq_account_id_role UNIQUE (id, role),
	CONSTRAINT ck_account_role CHECK (role IN ('student','teacher','admin')),
	CONSTRAINT ck_account_status CHECK (status IN ('provisioned','active','suspended','archived')),
	CONSTRAINT ck_account_email CHECK (email_normalized = lower(btrim(email_normalized)) AND ((role = 'student' AND email_normalized ~ '^s[0-9]{10,15}@email[.]kmutnb[.]ac[.]th$') OR (role IN ('teacher','admin') AND email_normalized ~ '^[^@[:space:]]+@itm[.]kmutnb[.]ac[.]th$'))),
	CONSTRAINT ck_account_version CHECK (version > 0),
	CONSTRAINT uq_account_email_normalized UNIQUE (email_normalized)
)""",
    """CREATE TABLE securelab.faculty (
	id UUID NOT NULL,
	code TEXT NOT NULL,
	name TEXT NOT NULL,
	status TEXT NOT NULL,
	version BIGINT DEFAULT '1' NOT NULL,
	CONSTRAINT pk_faculty PRIMARY KEY (id),
	CONSTRAINT ck_faculty_lifecycle CHECK (status IN ('active','inactive') AND version > 0),
	CONSTRAINT uq_faculty_code UNIQUE (code)
)""",
    """CREATE TABLE securelab.floor (
	id UUID NOT NULL,
	floor_number INTEGER NOT NULL,
	status TEXT NOT NULL,
	CONSTRAINT pk_floor PRIMARY KEY (id),
	CONSTRAINT ck_floor_floor CHECK (floor_number > 0 AND status IN ('active','inactive')),
	CONSTRAINT uq_floor_floor_number UNIQUE (floor_number)
)""",
    """CREATE TABLE securelab.admin_profile (
	id UUID NOT NULL,
	account_id UUID NOT NULL,
	account_role TEXT NOT NULL,
	admin_code TEXT NOT NULL,
	full_name TEXT NOT NULL,
	provisioned_at TIMESTAMP WITH TIME ZONE NOT NULL,
	can_provision BOOLEAN DEFAULT false NOT NULL,
	CONSTRAINT pk_admin_profile PRIMARY KEY (id),
	CONSTRAINT fk_admin_profile_account_id_account_role_account FOREIGN KEY(account_id, account_role) REFERENCES securelab.account (id, role) ON DELETE RESTRICT,
	CONSTRAINT ck_admin_profile_role CHECK (account_role = 'admin'),
	CONSTRAINT ck_admin_profile_identity CHECK (btrim(full_name) <> '' AND btrim(admin_code) = admin_code AND admin_code <> ''),
	CONSTRAINT uq_admin_profile_account_id UNIQUE (account_id),
	CONSTRAINT uq_admin_profile_admin_code UNIQUE (admin_code)
)""",
    """CREATE TABLE securelab.audit_event (
	id UUID NOT NULL,
	actor_account_id UUID,
	actor_role TEXT,
	principal_ref TEXT,
	occurred_at TIMESTAMP WITH TIME ZONE NOT NULL,
	target_kind TEXT NOT NULL,
	target_ref TEXT NOT NULL,
	command TEXT NOT NULL,
	result TEXT NOT NULL,
	reason_code TEXT,
	evidence JSONB NOT NULL,
	provenance TEXT NOT NULL,
	correlation_id UUID NOT NULL,
	exam_id UUID,
	attempt_id UUID,
	admission_id UUID,
	chain_seq BIGINT NOT NULL,
	previous_digest BYTEA NOT NULL,
	event_digest BYTEA NOT NULL,
	canonical_version SMALLINT NOT NULL,
	CONSTRAINT pk_audit_event PRIMARY KEY (id),
	CONSTRAINT ck_audit_event_wp23_exam_context CHECK (exam_id IS NULL),
	CONSTRAINT ck_audit_event_wp23_attempt_context CHECK (attempt_id IS NULL),
	CONSTRAINT ck_audit_event_wp23_admission_context CHECK (admission_id IS NULL),
	CONSTRAINT ck_audit_event_result CHECK (result IN ('success','denied','failure')),
	CONSTRAINT ck_audit_event_evidence CHECK (jsonb_typeof(evidence) = 'object'),
	CONSTRAINT ck_audit_event_chain CHECK (chain_seq > 0 AND canonical_version = 1 AND octet_length(previous_digest) = 32 AND octet_length(event_digest) = 32),
	CONSTRAINT fk_audit_event_actor_account_id_account FOREIGN KEY(actor_account_id) REFERENCES securelab.account (id) ON DELETE RESTRICT,
	CONSTRAINT uq_audit_event_chain_seq UNIQUE (chain_seq),
	CONSTRAINT uq_audit_event_event_digest UNIQUE (event_digest)
)""",
    """CREATE INDEX ix_audit_event_actor_account_id ON securelab.audit_event (actor_account_id)""",
    """CREATE INDEX ix_audit_event_correlation_id ON securelab.audit_event (correlation_id)""",
    """CREATE INDEX ix_audit_event_exam_occurred_id ON securelab.audit_event (exam_id, occurred_at, id)""",
    """CREATE TABLE securelab.bootstrap_installation (
	singleton SMALLSERIAL NOT NULL,
	admin_account_id UUID NOT NULL,
	created_at TIMESTAMP WITH TIME ZONE NOT NULL,
	CONSTRAINT pk_bootstrap_installation PRIMARY KEY (singleton),
	CONSTRAINT ck_bootstrap_installation_singleton CHECK (singleton = 1),
	CONSTRAINT uq_bootstrap_installation_admin_account_id UNIQUE (admin_account_id),
	CONSTRAINT fk_bootstrap_installation_admin_account_id_account FOREIGN KEY(admin_account_id) REFERENCES securelab.account (id) ON DELETE RESTRICT
)""",
    """CREATE TABLE securelab.department (
	id UUID NOT NULL,
	faculty_id UUID NOT NULL,
	code TEXT NOT NULL,
	name TEXT NOT NULL,
	status TEXT NOT NULL,
	version BIGINT DEFAULT '1' NOT NULL,
	CONSTRAINT pk_department PRIMARY KEY (id),
	CONSTRAINT uq_department_faculty_id_code UNIQUE (faculty_id, code),
	CONSTRAINT uq_department_id_faculty_id UNIQUE (id, faculty_id),
	CONSTRAINT ck_department_lifecycle CHECK (status IN ('active','inactive') AND version > 0),
	CONSTRAINT fk_department_faculty_id_faculty FOREIGN KEY(faculty_id) REFERENCES securelab.faculty (id) ON DELETE RESTRICT
)""",
    """CREATE TABLE securelab.password_credential (
	account_id UUID NOT NULL,
	password_hash TEXT NOT NULL,
	changed_at TIMESTAMP WITH TIME ZONE NOT NULL,
	CONSTRAINT pk_password_credential PRIMARY KEY (account_id),
	CONSTRAINT ck_password_credential_argon2id CHECK (left(password_hash, 10) = '$argon2id$'),
	CONSTRAINT fk_password_credential_account_id_account FOREIGN KEY(account_id) REFERENCES securelab.account (id) ON DELETE RESTRICT
)""",
    """CREATE TABLE securelab.physical_room (
	id UUID NOT NULL,
	floor_id UUID NOT NULL,
	room_code TEXT NOT NULL,
	status TEXT NOT NULL,
	CONSTRAINT pk_physical_room PRIMARY KEY (id),
	CONSTRAINT uq_physical_room_floor_id_room_code UNIQUE (floor_id, room_code),
	CONSTRAINT ck_physical_room_status CHECK (status IN ('active','inactive')),
	CONSTRAINT fk_physical_room_floor_id_floor FOREIGN KEY(floor_id) REFERENCES securelab.floor (id) ON DELETE RESTRICT
)""",
    """CREATE TABLE securelab.major (
	id UUID NOT NULL,
	department_id UUID NOT NULL,
	code TEXT NOT NULL,
	name TEXT NOT NULL,
	status TEXT NOT NULL,
	version BIGINT DEFAULT '1' NOT NULL,
	CONSTRAINT pk_major PRIMARY KEY (id),
	CONSTRAINT uq_major_department_id_code UNIQUE (department_id, code),
	CONSTRAINT ck_major_lifecycle CHECK (status IN ('active','inactive') AND version > 0),
	CONSTRAINT fk_major_department_id_department FOREIGN KEY(department_id) REFERENCES securelab.department (id) ON DELETE RESTRICT
)""",
)
_TABLES = ('account', 'faculty', 'floor', 'admin_profile', 'audit_event', 'bootstrap_installation', 'department', 'password_credential', 'physical_room', 'major')

_GUARDS = (
    '''
    CREATE FUNCTION securelab.wp23_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
        RAISE EXCEPTION 'Record is append-only' USING ERRCODE = '55000';
    END
    $$
    ''',
    '''
    CREATE TRIGGER audit_event_append_only BEFORE UPDATE OR DELETE OR TRUNCATE
    ON securelab.audit_event FOR EACH STATEMENT EXECUTE FUNCTION securelab.wp23_immutable()
    ''',
    '''
    CREATE TRIGGER bootstrap_marker_immutable BEFORE UPDATE OR DELETE OR TRUNCATE
    ON securelab.bootstrap_installation FOR EACH STATEMENT
    EXECUTE FUNCTION securelab.wp23_immutable()
    ''',
    '''
    CREATE FUNCTION securelab.wp23_account_role() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
        IF OLD.role IS DISTINCT FROM NEW.role THEN
            RAISE EXCEPTION 'Account role is immutable' USING ERRCODE = '23514';
        END IF;
        RETURN NEW;
    END
    $$
    ''',
    '''
    CREATE TRIGGER account_role_immutable BEFORE UPDATE OF role ON securelab.account
    FOR EACH ROW EXECUTE FUNCTION securelab.wp23_account_role()
    ''',
    '''
    CREATE FUNCTION securelab.wp23_lock_identity() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
        PERFORM pg_advisory_xact_lock(23002491);
        RETURN NULL;
    END
    $$
    ''',
    '''
    CREATE FUNCTION securelab.wp23_provisioning_admin() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
        IF EXISTS (SELECT FROM securelab.bootstrap_installation)
           AND NOT EXISTS (
               SELECT FROM securelab.account a
               JOIN securelab.admin_profile p ON p.account_id = a.id
               JOIN securelab.password_credential c ON c.account_id = a.id
               WHERE a.role = 'admin' AND a.status = 'active' AND p.can_provision
           ) THEN
            RAISE EXCEPTION 'An active provisioning administrator is required'
                USING ERRCODE = '23514';
        END IF;
        IF TG_TABLE_NAME = 'bootstrap_installation' AND NOT EXISTS (
               SELECT FROM securelab.account a
               JOIN securelab.admin_profile p ON p.account_id = a.id
               JOIN securelab.password_credential c ON c.account_id = a.id
               JOIN securelab.bootstrap_installation b ON b.admin_account_id = a.id
               WHERE a.role = 'admin' AND a.status = 'active' AND p.can_provision
        ) THEN
            RAISE EXCEPTION 'Bootstrap marker requires a commissioned Admin'
                USING ERRCODE = '23514';
        END IF;
        RETURN NULL;
    END
    $$
    ''',
)


def upgrade() -> None:
    bind = op.get_bind()
    for statement in (*_SCHEMA, *_GUARDS):
        bind.exec_driver_sql(statement)
    for table in ("account", "admin_profile", "password_credential", "bootstrap_installation"):
        bind.exec_driver_sql(f'''
            CREATE TRIGGER wp23_identity_lock BEFORE INSERT OR UPDATE OR DELETE
            ON securelab.{table} FOR EACH STATEMENT
            EXECUTE FUNCTION securelab.wp23_lock_identity()
        ''')
        bind.exec_driver_sql(f'''
            CREATE CONSTRAINT TRIGGER wp23_provisioning_admin
            AFTER INSERT OR UPDATE OR DELETE ON securelab.{table}
            DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
            EXECUTE FUNCTION securelab.wp23_provisioning_admin()
        ''')
        if table != "bootstrap_installation":
            bind.exec_driver_sql(f'''
                CREATE TRIGGER wp23_identity_no_truncate BEFORE TRUNCATE
                ON securelab.{table} FOR EACH STATEMENT
                EXECUTE FUNCTION securelab.wp23_immutable()
            ''')
    for table in _TABLES:
        bind.exec_driver_sql(f"REVOKE ALL ON securelab.{table} FROM PUBLIC, securelab_runtime")


def downgrade() -> None:
    bind = op.get_bind()
    require_disposable(bind)
    for table in reversed(_TABLES):
        op.drop_table(table, schema="securelab")
    for function in ("wp23_provisioning_admin", "wp23_lock_identity",
                     "wp23_account_role", "wp23_immutable"):
        bind.exec_driver_sql(f"DROP FUNCTION securelab.{function}()")

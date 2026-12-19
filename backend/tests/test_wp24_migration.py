from pathlib import Path
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import inspect, select, text
from sqlalchemy.exc import DBAPIError

from app.config import SCHEMA, WP23_REVISION
from app.wp23_audit import verify_chain
from app.wp23_initialization import HASHER, bootstrap, seed_references
from app.wp23_models import account, audit_event, bootstrap_installation, password_credential

CONFIG = Path(__file__).parents[1] / "alembic.ini"
REVISION = "0003_wp24"
ADDITIONAL = {
    "account_session",
    "account_activation",
    "password_recovery",
    "auth_rate_bucket",
    "idempotency_record",
}
PASSWORD = "synthetic-wp24-test-password-9"


def audit_rows(connection):
    return (
        connection.execute(select(audit_event).order_by(audit_event.c.chain_seq)).mappings().all()
    )


@pytest.mark.postgres
def test_wp24_additive_migration_preserves_commissioned_identity(owner_engine, runtime_db):
    config = Config(CONFIG)
    with owner_engine.begin() as conn:
        assert (
            conn.scalar(text("SELECT version_num FROM securelab.alembic_version")) == WP23_REVISION
        )
        seed_references(conn, academic=True, rooms=True, correlation_id=uuid4())
        assert bootstrap(
            conn,
            email="synthetic-wp24@itm.kmutnb.ac.th",
            admin_code="TEST-WP24",
            full_name="Synthetic WP24 Admin",
            password=PASSWORD,
            correlation_id=uuid4(),
        )
        admin_id = conn.scalar(select(account.c.id))
        original_hash = conn.scalar(select(password_credential.c.password_hash))
        original_events = audit_rows(conn)
        original_tables = set(inspect(conn).get_table_names(schema=SCHEMA))
    try:
        command.upgrade(config, REVISION)
        with owner_engine.connect() as conn:
            assert (
                conn.scalar(text("SELECT version_num FROM securelab.alembic_version")) == REVISION
            )
            assert set(inspect(conn).get_table_names(schema=SCHEMA)) == original_tables | ADDITIONAL
            assert len(original_tables - {"alembic_version"}) == 10
            assert conn.scalar(select(bootstrap_installation.c.admin_account_id)) == admin_id
            assert conn.scalar(select(account.c.id)) == admin_id
            persisted = conn.scalar(select(password_credential.c.password_hash))
            assert persisted == original_hash and HASHER.verify(persisted, PASSWORD)
            assert (
                conn.scalar(text("SELECT must_change_password FROM securelab.password_credential"))
                is True
            )
            assert audit_rows(conn) == original_events and verify_chain(original_events)
            for name in ("account_activation", "password_recovery"):
                assert any(
                    row["unique"] and row["dialect_options"].get("postgresql_where")
                    for row in inspect(conn).get_indexes(name, schema=SCHEMA)
                )
        with pytest.raises(DBAPIError) as denied, runtime_db.engine.connect() as conn:
            conn.exec_driver_sql("DELETE FROM securelab.password_recovery")
        assert denied.value.orig.sqlstate == "42501"

        command.downgrade(config, WP23_REVISION)
        with owner_engine.connect() as conn:
            assert set(inspect(conn).get_table_names(schema=SCHEMA)) == original_tables
            assert conn.scalar(select(password_credential.c.password_hash)) == original_hash
        command.upgrade(config, REVISION)
        with owner_engine.connect() as conn:
            assert (
                conn.scalar(text("SELECT must_change_password FROM securelab.password_credential"))
                is True
            )
    finally:
        command.downgrade(config, "0001_foundation")
        command.upgrade(config, WP23_REVISION)

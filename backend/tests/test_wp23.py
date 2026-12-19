from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from types import SimpleNamespace
from unittest.mock import Mock
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from conftest import assert_disposable_test_settings
from sqlalchemy import CheckConstraint, UniqueConstraint, func, inspect, select, text
from sqlalchemy.exc import DBAPIError

from app import wp23_initialization as initialization
from app.config import (
    MIGRATION_ROLE,
    SCHEMA,
    WP23_APP_DB,
    WP23_REVISION,
    WP23_TEST_DB,
    MigrationSettings,
)
from app.wp23_audit import verify_chain
from app.wp23_models import (
    account,
    admin_profile,
    audit_event,
    bootstrap_installation,
    faculty,
    metadata,
    password_credential,
)
from app.wp23_target import require_disposable, require_operator_target

SYNTHETIC_PASSWORD = "synthetic-fixture-password-24"


def bootstrap(connection, suffix="one"):
    return initialization.bootstrap(
        connection,
        email=f"fixture-{suffix}@itm.kmutnb.ac.th",
        admin_code=f"TEST-{suffix}",
        full_name="Synthetic fixture",
        password=SYNTHETIC_PASSWORD,
        correlation_id=uuid4(),
    )


def events(connection):
    return (
        connection.execute(select(audit_event).order_by(audit_event.c.chain_seq)).mappings().all()
    )


def count(connection, table):
    return connection.scalar(select(func.count()).select_from(table))


@pytest.mark.parametrize(
    "profile,database",
    [
        ("wp23-app", WP23_APP_DB),
        ("development", "securelab_wp21_development"),
        ("test", "securelab_wp21_test"),
        ("wp23-test", WP23_APP_DB),
    ],
)
def test_disposable_rejects_other_targets(profile, database):
    target = SimpleNamespace(
        environment=profile,
        database_name=database,
        database_host="127.0.0.1",
        database_port=25434,
    )
    with pytest.raises(ValueError, match="approved WP23"):
        assert_disposable_test_settings(target)
    connection = Mock()
    connection.execute.return_value.one.return_value = (database, MIGRATION_ROLE, True)
    with pytest.raises(RuntimeError, match="exact disposable"):
        require_disposable(connection)


def test_operator_rejects_disposable_and_arbitrary_destination(tmp_path):
    target = SimpleNamespace(environment="wp23-test", database_name=WP23_TEST_DB)
    with pytest.raises((ValueError, RuntimeError)):
        require_operator_target(target)
    secret = tmp_path / "migration.password"
    secret.write_text("synthetic-only-password", encoding="ascii")
    with pytest.raises(ValueError, match="exact approved"):
        MigrationSettings(
            environment="wp23-app",
            database_host="127.0.0.1",
            database_port=25434,
            migration_password_file=secret,
        )


@pytest.mark.postgres
def test_wp23_schema_and_runtime_least_privilege(owner_engine, runtime_db):
    with owner_engine.connect() as connection:
        schema = inspect(connection)
        expected = {table.name for table in metadata.sorted_tables}
        assert (
            set(schema.get_table_names(schema="securelab")) - {"alembic_version"}
            == expected
            == {
                "account",
                "admin_profile",
                "password_credential",
                "bootstrap_installation",
                "audit_event",
                "faculty",
                "department",
                "major",
                "floor",
                "physical_room",
            }
        )
        for table in metadata.sorted_tables:
            assert {col["name"] for col in schema.get_columns(table.name, schema="securelab")} == (
                set(table.c.keys())
            )
            assert schema.get_pk_constraint(table.name, schema="securelab")[
                "constrained_columns"
            ] == [column.name for column in table.primary_key.columns]
            assert {fk["name"] for fk in schema.get_foreign_keys(table.name, schema=SCHEMA)} == {
                str(fk.name) for fk in table.foreign_key_constraints
            }
            assert {
                check["name"] for check in schema.get_check_constraints(table.name, schema=SCHEMA)
            } == {
                str(check.name) for check in table.constraints if isinstance(check, CheckConstraint)
            }
            assert {
                tuple(item["column_names"])
                for item in schema.get_unique_constraints(table.name, schema=SCHEMA)
            } == {
                tuple(column.name for column in item.columns)
                for item in table.constraints
                if isinstance(item, UniqueConstraint)
            }
            assert {
                item["name"]
                for item in schema.get_indexes(table.name, schema=SCHEMA)
                if not item.get("duplicates_constraint")
            } == {index.name for index in table.indexes}
        assert (
            connection.exec_driver_sql(
                f"SELECT version_num FROM {SCHEMA}.alembic_version"
            ).scalar_one()
            == WP23_REVISION
        )
    for table in expected:
        with pytest.raises(DBAPIError) as error, runtime_db.engine.begin() as connection:
            connection.execute(text(f"SELECT 1 FROM securelab.{table}"))
        assert error.value.orig.sqlstate == "42501"


@pytest.mark.postgres
def test_reference_seed_idempotent_conflict_and_audit_chain(owner_engine):
    with owner_engine.connect() as connection, connection.begin() as transaction:
        assert initialization.seed_references(
            connection,
            academic=True,
            rooms=True,
            correlation_id=uuid4(),
        ) == {"faculty": 1, "department": 1, "major": 5, "floor": 1, "physical_room": 7}
        assert all(
            value == 0
            for value in initialization.seed_references(
                connection,
                academic=True,
                rooms=True,
                correlation_id=uuid4(),
            ).values()
        )
        chain = events(connection)
        assert len(chain) == 2 and verify_chain(chain)
        assert not verify_chain(reversed(chain))
        assert not verify_chain([dict(chain[0], evidence={"inserted": 99}), chain[1]])
        with pytest.raises(DBAPIError), connection.begin_nested():
            connection.execute(audit_event.update().values(result="altered"))
        with pytest.raises(DBAPIError), connection.begin_nested():
            connection.execute(audit_event.delete())
        connection.execute(faculty.update().values(name="fixture conflict"))
        with pytest.raises(RuntimeError, match="Reference conflict"):
            initialization.seed_references(
                connection, academic=True, rooms=True, correlation_id=uuid4()
            )
        assert connection.scalar(select(faculty.c.name)) == "fixture conflict"
        assert count(connection, account) == 0
        transaction.rollback()


@pytest.mark.postgres
def test_bootstrap_failure_rolls_back_all_database_writes(owner_engine, monkeypatch):
    def fail(*args, **kwargs):
        raise RuntimeError("synthetic audit write failure")

    monkeypatch.setattr(initialization, "append_event", fail)
    with (
        pytest.raises(RuntimeError, match="synthetic audit write failure"),
        owner_engine.begin() as conn,
    ):
        bootstrap(conn)
    with owner_engine.connect() as conn:
        assert all(
            count(conn, table) == 0
            for table in (
                account,
                admin_profile,
                password_credential,
                bootstrap_installation,
                audit_event,
            )
        )


@pytest.fixture
def reset_wp23():
    yield
    config = Config("alembic.ini")
    command.downgrade(config, "0001_foundation")
    command.upgrade(config, WP23_REVISION)


@pytest.mark.postgres
def test_concurrent_bootstrap_singleton_password_and_provisioning(owner_engine, reset_wp23):
    gate = Barrier(2)

    def attempt(suffix):
        with owner_engine.begin() as conn:
            gate.wait(timeout=5)
            return bootstrap(conn, suffix)

    with ThreadPoolExecutor(max_workers=2) as threads:
        assert sorted(threads.map(attempt, ["one", "two"])) == [False, True]
    with owner_engine.connect() as conn:
        assert conn.execute(select(account.c.role, account.c.status)).one() == ("admin", "active")
        assert conn.scalar(select(admin_profile.c.can_provision)) is True
        credential = conn.scalar(select(password_credential.c.password_hash))
        assert credential.startswith("$argon2id$")
        assert initialization.HASHER.verify(credential, SYNTHETIC_PASSWORD)
        assert conn.scalar(select(bootstrap_installation.c.admin_account_id)) == conn.scalar(
            select(account.c.id)
        )
        chain = events(conn)
        assert len(chain) == 1 and verify_chain(chain)
        assert SYNTHETIC_PASSWORD not in str(chain)
    with owner_engine.begin() as conn:
        assert bootstrap(conn, "two") is False
        assert conn.scalar(select(password_credential.c.password_hash)) == credential
    with pytest.raises(DBAPIError), owner_engine.begin() as conn:
        conn.execute(admin_profile.update().values(can_provision=False))


def test_cli_rejects_noninteractive_input_before_reading_credentials(monkeypatch, capsys):
    import sys

    from app import wp23_cli

    engine = Mock()
    engine.connect.return_value = connection = Mock()
    connection.__enter__ = Mock(return_value=connection)
    connection.__exit__ = Mock(return_value=False)
    connection.scalar.return_value = None
    settings = SimpleNamespace(
        environment="wp23-app",
        database_name=WP23_APP_DB,
        database_url=Mock(),
    )
    monkeypatch.setattr(sys, "argv", ["wp23_cli", "bootstrap"])
    monkeypatch.setattr(sys.stdin, "isatty", lambda: False)
    monkeypatch.setattr(wp23_cli, "MigrationSettings", lambda: settings)
    monkeypatch.setattr(wp23_cli, "create_engine", lambda *args, **kwargs: engine)
    monkeypatch.setattr(wp23_cli, "check", Mock())
    monkeypatch.setattr(wp23_cli, "getpass", prompt := Mock())
    assert wp23_cli.main() == 1
    prompt.assert_not_called()
    engine.begin.assert_not_called()
    captured = capsys.readouterr()
    assert not captured.out and "Correlation:" in captured.err

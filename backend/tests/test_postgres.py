from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi import Request
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError, IntegrityError

from app.config import WP23_TEST_DB
from app.db import get_session
from app.main import create_app

pytestmark = pytest.mark.postgres


@pytest.fixture
def fixture_tables(owner_engine):
    suffix = uuid4().hex[:12]
    parent = f"wp21_test_fixture.parent_{suffix}"
    child = f"wp21_test_fixture.child_{suffix}"
    with owner_engine.begin() as connection:
        connection.execute(text(f"CREATE TABLE {parent} (id integer PRIMARY KEY)"))
        connection.execute(
            text(
                f"CREATE TABLE {child} (id integer PRIMARY KEY, "
                f"parent_id integer NOT NULL REFERENCES {parent}(id))"
            )
        )
        connection.execute(text("GRANT USAGE ON SCHEMA wp21_test_fixture TO securelab_runtime"))
        connection.execute(text(f"GRANT SELECT, INSERT ON {parent}, {child} TO securelab_runtime"))
    try:
        yield parent, child
    finally:
        with owner_engine.begin() as connection:
            connection.execute(text(f"DROP TABLE {child}, {parent}"))
            connection.execute(
                text("REVOKE USAGE ON SCHEMA wp21_test_fixture FROM securelab_runtime")
            )


def test_real_database_role_settings_and_health(test_settings, runtime_db):
    with runtime_db.engine.connect() as connection:
        assert connection.execute(text("SELECT CURRENT_DATABASE(), CURRENT_USER")).one() == (
            WP23_TEST_DB,
            "securelab_runtime",
        )
        assert int(connection.execute(text("SHOW server_version_num")).scalar_one()) // 10000 == 17
        for setting, expected in {
            "TimeZone": "UTC",
            "transaction_isolation": "read committed",
            "synchronous_commit": "on",
            "fsync": "on",
        }.items():
            assert connection.exec_driver_sql(f"SHOW {setting}").scalar_one() == expected
    with TestClient(create_app(test_settings), base_url="http://localhost") as client:
        assert client.get("/health/live").json() == {"status": "ok"}
        assert client.get("/health/ready").json() == {"status": "ready"}


def test_request_session_scope_rolls_back_uncommitted_changes(runtime_db, fixture_tables):
    parent, _ = fixture_tables
    request = Request(
        {
            "type": "http",
            "app": SimpleNamespace(
                state=SimpleNamespace(database=runtime_db),
            ),
        }
    )
    dependency = get_session(request)
    session = next(dependency)
    session.execute(text(f"INSERT INTO {parent} VALUES (1)"))
    assert runtime_db.engine.pool.checkedout() == 1
    dependency.close()
    assert runtime_db.engine.pool.checkedout() == 0
    with runtime_db.session() as next_session:
        assert next_session.execute(text(f"SELECT COUNT(*) FROM {parent}")).scalar_one() == 0


def test_explicit_commit_rollback_and_independent_visibility(runtime_db, fixture_tables):
    parent, _ = fixture_tables
    with runtime_db.session.begin() as writer, runtime_db.session() as reader:
        writer.execute(text(f"INSERT INTO {parent} VALUES (10)"))
        assert reader.execute(text(f"SELECT COUNT(*) FROM {parent}")).scalar_one() == 0
    with runtime_db.session() as reader:
        assert reader.execute(text(f"SELECT id FROM {parent}")).scalars().all() == [10]
    with (
        pytest.raises(RuntimeError, match="simulate rollback"),
        runtime_db.session.begin() as writer,
    ):
        writer.execute(text(f"INSERT INTO {parent} VALUES (20)"))
        raise RuntimeError("simulate rollback")
    with runtime_db.session() as reader:
        assert reader.execute(text(f"SELECT id FROM {parent}")).scalars().all() == [10]
    for _ in range(12):
        with runtime_db.session() as session:
            assert session.execute(text("SELECT 1")).scalar_one() == 1
        assert runtime_db.engine.pool.checkedout() == 0


@pytest.mark.parametrize("violation", ["unique", "foreign_key"])
def test_postgresql_integrity_failure_and_transaction_recovery(
    runtime_db, fixture_tables, violation
):
    parent, child = fixture_tables
    with runtime_db.engine.begin() as connection:
        connection.execute(text(f"INSERT INTO {parent} VALUES (1)"))
    statement, sqlstate = (
        (f"INSERT INTO {parent} VALUES (1)", "23505")
        if violation == "unique"
        else (f"INSERT INTO {child} VALUES (1, 999)", "23503")
    )
    with runtime_db.engine.connect() as connection:
        with pytest.raises(IntegrityError) as error:
            connection.exec_driver_sql(statement)
        assert error.value.orig.sqlstate == sqlstate
        with pytest.raises(DBAPIError) as aborted:
            connection.exec_driver_sql("SELECT 1")
        assert aborted.value.orig.sqlstate == "25P02"
        connection.rollback()
        assert connection.exec_driver_sql("SELECT 1").scalar_one() == 1


def test_postgres_conflicting_locks_are_isolated(runtime_db):
    with runtime_db.engine.begin() as first, runtime_db.engine.begin() as second:
        assert first.exec_driver_sql("SELECT pg_try_advisory_xact_lock(219021)").scalar_one()
        assert not second.exec_driver_sql("SELECT pg_try_advisory_xact_lock(219021)").scalar_one()
    with runtime_db.engine.begin() as subsequent:
        assert subsequent.exec_driver_sql("SELECT pg_try_advisory_xact_lock(219021)").scalar_one()

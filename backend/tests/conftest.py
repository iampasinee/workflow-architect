import os
from pathlib import Path

import pytest
from sqlalchemy import create_engine
from sqlalchemy.pool import NullPool

from app.config import WP23_TEST_DB, MigrationSettings, Settings
from app.db import Database
from app.wp23_target import verify_target


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    password = tmp_path / "synthetic.password"
    password.write_text("synthetic-test-credential-only\n", encoding="ascii")
    return Settings(
        environment="test",
        database_host="127.0.0.1",
        database_port=15432,
        runtime_password_file=password,
    )


@pytest.fixture(scope="session")
def test_settings() -> Settings:
    if os.environ.get("SECURELAB_WP21_RUN_DB_TESTS") != "1":
        pytest.skip("Set SECURELAB_WP21_RUN_DB_TESTS=1 for the isolated WP21 test cluster.")
    configured = Settings()
    assert_disposable_test_settings(configured)
    return configured


def assert_disposable_test_settings(configured):
    if (
        configured.environment != "wp23-test" or configured.database_name != WP23_TEST_DB
        or configured.database_host != "127.0.0.1" or configured.database_port != 25434
    ):
        raise ValueError("Integration tests require the approved WP23 loopback test target.")


@pytest.fixture(scope="session")
def owner_engine(test_settings):
    migration = MigrationSettings()
    if (
        migration.environment != "wp23-test"
        or migration.database_host != test_settings.database_host
        or migration.database_port != test_settings.database_port
    ):
        pytest.fail("The migrator must target the same dedicated test database.")
    engine = create_engine(
        migration.database_url(),
        poolclass=NullPool,
        connect_args={"connect_timeout": 2, "options": "-c statement_timeout=5000"},
        hide_parameters=True,
    )
    try:
        with engine.connect() as connection:
            verify_target(connection, migration, test_only=True)
        yield engine
    finally:
        engine.dispose()


@pytest.fixture
def runtime_db(test_settings, owner_engine):
    database = Database(test_settings)
    try:
        yield database
    finally:
        database.engine.dispose()

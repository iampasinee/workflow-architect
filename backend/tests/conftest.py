import os
from pathlib import Path

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.pool import NullPool

from app.config import MigrationSettings, Settings
from app.db import Database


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
    if configured.environment != "test" or configured.database_host != "127.0.0.1":
        pytest.fail("Integration tests require the dedicated test database on loopback.")
    return configured


@pytest.fixture(scope="session")
def owner_engine(test_settings):
    migration = MigrationSettings()
    if (
        migration.environment != "test"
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
            db, user, fixture_schema = connection.execute(
                text(
                    "SELECT CURRENT_DATABASE(), CURRENT_USER, "
                    "to_regnamespace('wp21_test_fixture') IS NOT NULL"
                )
            ).one()
        if (db, user, fixture_schema) != ("securelab_wp21_test", "securelab_migrator", True):
            pytest.fail("Expected the test-only schema and unprivileged migration role.")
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

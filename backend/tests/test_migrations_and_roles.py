from pathlib import Path
from shutil import copytree

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError, IntegrityError

from app.config import WP23_REVISION
from app.wp23_models import metadata

pytestmark = pytest.mark.postgres
BACKEND = Path(__file__).parents[1]


def current(owner_engine):
    with owner_engine.connect() as connection:
        return connection.execute(
            text("SELECT version_num FROM securelab.alembic_version")
        ).scalar()


def test_migrate_upgrade_downgrade_again_and_no_domain_tables(owner_engine):
    config = Config(BACKEND / "alembic.ini")
    assert current(owner_engine) == WP23_REVISION
    command.upgrade(config, WP23_REVISION)
    assert current(owner_engine) == WP23_REVISION
    command.downgrade(config, "0001_foundation")
    assert current(owner_engine) == "0001_foundation"
    with owner_engine.connect() as connection:
        assert connection.execute(text("""
            SELECT tablename FROM pg_tables WHERE schemaname = 'securelab'
        """)).scalars().all() == ["alembic_version"]
    command.downgrade(config, "base")
    try:
        assert current(owner_engine) is None
    finally:
        command.upgrade(config, WP23_REVISION)
    assert current(owner_engine) == WP23_REVISION
    with owner_engine.connect() as connection:
        names = (
            connection.execute(
                text("SELECT tablename FROM pg_tables WHERE schemaname = 'securelab'")
            )
            .scalars()
            .all()
        )
    assert set(names) == {"alembic_version", *(table.name for table in metadata.tables.values())}


def test_failed_migration_rolls_back_version_and_transactional_ddl(owner_engine, tmp_path):
    entry = tmp_path / "migrations"
    copytree(BACKEND / "migrations", entry, ignore=lambda _path, _names: ["__pycache__"])
    (entry / "versions" / "0002_deliberate_failure.py").write_text(
        """from alembic import op
revision = '0002_deliberate_failure'
down_revision = '0002_wp23'
def upgrade():
    op.execute('CREATE TABLE wp21_test_fixture.failed_migration_probe (id integer PRIMARY KEY)')
    op.execute('INSERT INTO wp21_test_fixture.failed_migration_probe VALUES (1), (1)')
def downgrade():
    pass
""",
        encoding="utf-8",
    )
    config = Config(BACKEND / "alembic.ini")
    config.set_main_option("script_location", str(entry))
    with pytest.raises(IntegrityError) as failed:
        command.upgrade(config, "0002_deliberate_failure")
    assert failed.value.orig.sqlstate == "23505"
    assert current(owner_engine) == WP23_REVISION
    with owner_engine.connect() as connection:
        assert (
            connection.execute(
                text("SELECT to_regclass('wp21_test_fixture.failed_migration_probe')")
            ).scalar_one()
            is None
        )


def test_runtime_role_least_privilege_and_owner_authorized(owner_engine, runtime_db):
    with runtime_db.engine.connect() as connection:
        record = connection.exec_driver_sql(
            "SELECT rolsuper, rolcreaterole, rolcreatedb, rolbypassrls, "
            "rolreplication, pg_has_role(current_user, 'securelab_migrator', 'MEMBER'), "
            "has_schema_privilege(current_user, 'securelab', 'CREATE'), "
            "has_database_privilege(current_user, current_database(), 'TEMP'), "
            "has_database_privilege(current_user, 'postgres', 'CONNECT') "
            "FROM pg_roles WHERE rolname = current_user"
        ).one()
        assert record == (False,) * 9
    with owner_engine.connect() as connection:
        assert connection.exec_driver_sql(
            "SELECT has_schema_privilege(current_user, 'securelab', 'CREATE'), rolsuper "
            "FROM pg_roles WHERE rolname = current_user"
        ).one() == (True, False)


@pytest.mark.parametrize(
    "statement",
    [
        "CREATE TABLE securelab.denied (id int)",
        "CREATE TABLE public.denied (id int)",
        "CREATE TEMP TABLE denied (id int)",
        "ALTER ROLE securelab_migrator SET lock_timeout = '1s'",
        "SET ROLE securelab_migrator",
        "SELECT * FROM securelab.alembic_version",
    ],
)
def test_runtime_permission_checks_are_real_db_denials(runtime_db, statement):
    # Context rollback prevents a test mutation if the expected denial ever regresses.
    with runtime_db.engine.connect() as connection, pytest.raises(DBAPIError) as denied:
        connection.exec_driver_sql(statement)
    assert denied.value.orig.sqlstate == "42501"

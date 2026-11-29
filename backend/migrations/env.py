from alembic import context
from sqlalchemy import create_engine, text
from sqlalchemy.pool import NullPool

from app.config import MIGRATION_ROLE, SCHEMA, MigrationSettings
from app.db import metadata


def include_name(name, object_type, _parent_names):
    return object_type != "schema" or name == SCHEMA


def migrate_online() -> None:
    settings = MigrationSettings()
    engine = create_engine(
        settings.database_url(),
        poolclass=NullPool,
        hide_parameters=True,
        connect_args={
            "connect_timeout": 2,
            "application_name": "securelab_wp21_migrator",
            "options": "-c timezone=UTC -c statement_timeout=15000 -c lock_timeout=3000",
        },
    )
    try:
        with engine.connect() as connection:
            user, database = connection.execute(
                text("SELECT CURRENT_USER, CURRENT_DATABASE()")
            ).one()
            connection.rollback()
            if user != MIGRATION_ROLE or database != settings.database_name:
                raise RuntimeError("Expected the dedicated WP21 migrator and database.")
            context.configure(
                connection=connection,
                target_metadata=metadata,
                include_schemas=True,
                include_name=include_name,
                version_table_schema=SCHEMA,
                transactional_ddl=True,
                transaction_per_migration=True,
            )
            with context.begin_transaction():
                context.run_migrations()
    finally:
        engine.dispose()


if context.is_offline_mode():
    raise RuntimeError("WP21 migrations require an explicit live development/test connection.")
migrate_online()

from sqlalchemy import text

from app.config import MIGRATION_ROLE, WP23_APP_DB, WP23_DATABASES, WP23_TEST_DB


def verify_target(connection, settings, *, test_only=False):
    """Require the approved database, role, and server-side fixture boundary."""
    expected = WP23_DATABASES.get(settings.environment)
    if expected is None or (test_only and expected != WP23_TEST_DB):
        raise RuntimeError("An approved WP23 target is required.")
    identity = connection.execute(text("""
        SELECT current_database(), current_user,
               to_regnamespace('wp21_test_fixture') IS NOT NULL
    """)).one()
    if tuple(identity) != (expected, MIGRATION_ROLE, expected == WP23_TEST_DB):
        raise RuntimeError("Database identity or fixture boundary mismatches the approved target.")


def require_disposable(connection):
    identity = connection.execute(text("""
        SELECT current_database(), current_user,
               to_regnamespace('wp21_test_fixture') IS NOT NULL
    """)).one()
    if tuple(identity) != (WP23_TEST_DB, MIGRATION_ROLE, True):
        raise RuntimeError("This operation requires the exact disposable WP23 database.")


def require_operator_target(settings):
    if settings.environment != "wp23-app" or settings.database_name != WP23_APP_DB:
        raise RuntimeError("Operator commissioning requires the approved clean application.")

#!/bin/sh
set -eu
case "$POSTGRES_DB" in
  securelab_wp21_development|securelab_wp21_test) ;;
  securelab_v6_clean_24bc91e7) [ "${SECURELAB_DB_TARGET:-}" = wp23-app ] || exit 1 ;;
  securelab_v6_test_wp23_24bc91e7) [ "${SECURELAB_DB_TARGET:-}" = wp23-test ] || exit 1 ;;
  *) printf '%s\n' 'Unexpected WP21 database name' >&2; exit 1 ;;
esac

WP21_RUNTIME_PASSWORD="$(cat /run/secrets/wp21_runtime_password)"
WP21_MIGRATION_PASSWORD="$(cat /run/secrets/wp21_migration_password)"
for value in "$WP21_RUNTIME_PASSWORD" "$WP21_MIGRATION_PASSWORD"; do
  case "$value" in
    *[!a-f0-9]*|'') printf '%s\n' 'Invalid WP21 development secret file' >&2; exit 1 ;;
  esac
  if [ "${#value}" -ne 64 ]; then
    printf '%s\n' 'Expected a 64-character generated development secret' >&2
    exit 1
  fi
done
if [ "$WP21_RUNTIME_PASSWORD" = "$WP21_MIGRATION_PASSWORD" ]; then
  printf '%s\n' 'WP21 runtime and migration passwords must differ' >&2
  exit 1
fi
export WP21_RUNTIME_PASSWORD WP21_MIGRATION_PASSWORD

psql --no-psqlrc -q --set=ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
\getenv runtime_secret WP21_RUNTIME_PASSWORD
\getenv migration_secret WP21_MIGRATION_PASSWORD
BEGIN;
SET LOCAL log_min_error_statement = 'panic';
SET LOCAL log_statement = 'none';
CREATE ROLE securelab_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT
  NOREPLICATION NOBYPASSRLS PASSWORD :'runtime_secret';
CREATE ROLE securelab_migrator LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT
  NOREPLICATION NOBYPASSRLS PASSWORD :'migration_secret';
SELECT current_database() AS dbname,
       current_database() IN ('securelab_wp21_test', 'securelab_v6_test_wp23_24bc91e7') AS is_test \gset
REVOKE ALL ON DATABASE :"dbname" FROM PUBLIC;
REVOKE CONNECT ON DATABASE postgres, template1 FROM PUBLIC;
GRANT CONNECT ON DATABASE :"dbname" TO securelab_runtime, securelab_migrator;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
CREATE SCHEMA securelab AUTHORIZATION securelab_migrator;
GRANT USAGE ON SCHEMA securelab TO securelab_runtime;
\if :is_test
CREATE SCHEMA wp21_test_fixture AUTHORIZATION securelab_migrator;
\endif
COMMIT;
SQL
unset WP21_RUNTIME_PASSWORD WP21_MIGRATION_PASSWORD

"""Provision an approved WP24 ticket from a protected operator handoff."""

import argparse
import re
import sys
from uuid import UUID, uuid4

from sqlalchemy import create_engine, text

from app.config import MigrationSettings
from app.wp23_target import require_operator_target, verify_target
from app.wp24_auth import issue_ticket

AUTH_COMPATIBLE_REVISIONS = {"0003_wp24", "0004_wp25", "0006_wp26_lifecycle"}


def issue(connection, settings, args, token, correlation):
    verify_target(connection, settings)
    revision = connection.scalar(text("SELECT version_num FROM securelab.alembic_version"))
    if revision not in AUTH_COMPATIBLE_REVISIONS:
        raise RuntimeError("The current revision has not been qualified for issuing credentials.")
    if re.fullmatch(r"[A-Za-z0-9_-]{43}", token) is None:
        raise ValueError("Invalid protected credential.")
    if args.kind == "bootstrap-recovery":
        if args.account is not None or args.issuer is not None:
            raise ValueError("Bootstrap recovery uses the marker identity.")
        admin = connection.scalar(
            text(
                "SELECT admin_account_id FROM securelab.bootstrap_installation WHERE singleton = 1"
            )
        )
        if admin is None:
            raise ValueError("No commissioned Bootstrap Admin.")
        issue_ticket(
            connection,
            kind="recovery",
            account_id=admin,
            issuer=admin,
            credential=token,
            correlation=correlation,
            lifecycle=revision == "0006_wp26_lifecycle",
            local=True,
        )
    else:
        if args.account is None or args.issuer is None:
            raise ValueError("Record the supervised target and issuer IDs.")
        issue_ticket(
            connection,
            kind=args.kind,
            account_id=args.account,
            issuer=args.issuer,
            credential=token,
            correlation=correlation,
            lifecycle=revision == "0006_wp26_lifecycle",
        )


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("kind", choices=("activation", "recovery", "bootstrap-recovery"))
    parser.add_argument("--account", type=UUID)
    parser.add_argument("--issuer", type=UUID)
    args = parser.parse_args()
    correlation = uuid4()
    try:
        settings = MigrationSettings()
        require_operator_target(settings)
        if sys.stdin.isatty():
            raise ValueError("Use stdin from the protected credential handoff.")
        token = sys.stdin.readline(128).strip()
        engine = create_engine(settings.database_url(), hide_parameters=True)
        try:
            with engine.begin() as connection:
                issue(connection, settings, args, token, correlation)
        finally:
            engine.dispose()
        print(f"Ticket committed. Correlation: {correlation}")
        return 0
    except (Exception, KeyboardInterrupt):
        print(f"Ticket issuance failed. Correlation: {correlation}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())

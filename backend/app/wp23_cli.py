"""WP23 operator commands. No command argument accepts a password."""
import argparse
import json
import sys
from getpass import getpass
from uuid import uuid4
from warnings import catch_warnings, simplefilter

from sqlalchemy import create_engine, select, text

from app.config import WP23_REVISION, MigrationSettings
from app.wp23_audit import verify_chain
from app.wp23_initialization import bootstrap, seed_references, validate_identity
from app.wp23_models import audit_event, bootstrap_installation
from app.wp23_target import require_operator_target, verify_target
from app.wp231_commission import commission, commissioning_state, read_handoff


def check(connection, settings):
    verify_target(connection, settings)
    heads = connection.execute(text("SELECT version_num FROM securelab.alembic_version")).scalars()
    if list(heads) != [WP23_REVISION]:
        raise RuntimeError("WP23 schema revision is not commissioned.")


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("check")
    sub.add_parser("verify-audit")
    sub.add_parser("bootstrap")
    sub.add_parser("commissioning-status")
    sub.add_parser("bootstrap-automated")
    seed = sub.add_parser("seed", allow_abbrev=False)
    seed.add_argument("--academic", action="store_true")
    seed.add_argument("--rooms", action="store_true")
    args = parser.parse_args()
    correlation = uuid4()
    try:
        settings = MigrationSettings()
        require_operator_target(settings)
        engine = create_engine(settings.database_url(), hide_parameters=True)
        try:
            if args.command in ("commissioning-status", "bootstrap-automated"):
                with engine.begin() as connection:
                    check(connection, settings)
                    if args.command == "commissioning-status":
                        result = commissioning_state(connection)
                    else:
                        if sys.stdin.isatty():
                            raise RuntimeError("Use the protected host commissioning script.")
                        result = commission(connection, read_handoff(sys.stdin), correlation)
                print(json.dumps(result))
                return 0
            with engine.connect() as connection:
                check(connection, settings)
                marker = connection.scalar(select(bootstrap_installation.c.singleton))
                if args.command == "check":
                    print(json.dumps({"database": settings.database_name, "revision": WP23_REVISION,
                                      "bootstrapped": marker is not None}))
                    return 0
                if args.command == "verify-audit":
                    rows = connection.execute(
                        select(audit_event).order_by(audit_event.c.chain_seq)
                    ).mappings()
                    if not verify_chain(rows):
                        raise RuntimeError("Audit verification failed.")
                    print("Audit chain verified against local genesis.")
                    return 0
            if args.command == "bootstrap":
                if marker:
                    print("Already initialized; credentials unchanged.")
                    return 0
                if not sys.stdin.isatty():
                    raise RuntimeError("Bootstrap requires an interactive terminal.")
                email = input("Institutional email: ")
                code = input("Admin Code: ")
                name = input("Full name: ")
                validate_identity(email, code, name)
                with catch_warnings():
                    # getpass can otherwise fall back to input with echo.
                    simplefilter("error")
                    password = getpass("SecureLab password: ")
                    confirmation = getpass("Confirm password: ")
                if password != confirmation:
                    raise ValueError("Passwords must match.")
                with engine.begin() as connection:
                    check(connection, settings)
                    created = bootstrap(connection, email=email, admin_code=code, full_name=name,
                                        password=password, correlation_id=correlation)
                print(f"Bootstrap committed. Correlation: {correlation}" if created
                      else "Already initialized; credentials unchanged.")
                return 0
            if not (args.academic or args.rooms):
                parser.error("seed requires --academic, --rooms, or both")
            with engine.begin() as connection:
                check(connection, settings)
                counts = seed_references(connection, academic=args.academic, rooms=args.rooms,
                                         correlation_id=correlation)
            print(json.dumps({"inserted": counts, "correlationId": str(correlation)}))
            return 0
        finally:
            engine.dispose()
    except (Exception, KeyboardInterrupt):
        # The database or terminal error may contain operator-provided text.
        print(f"WP23 operator command failed. Correlation: {correlation}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())

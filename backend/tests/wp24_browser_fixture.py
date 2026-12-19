"""Provision and exercise a WP24 fixture only in the approved disposable cluster."""

import argparse
import json
from hashlib import sha256
from pathlib import Path
from uuid import uuid4

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, select, text

from app.config import WP23_REVISION, MigrationSettings
from app.wp23_audit import verify_chain
from app.wp23_initialization import bootstrap, seed_references
from app.wp23_models import audit_event
from app.wp23_target import verify_target

FIXTURE_EMAIL = "synthetic-browser@itm.kmutnb.ac.th"
FIXTURE_PASSWORD = "WP24 browser fixture 316"


def verify_masters(connection, revision):
    rows = connection.execute(
        text("""
        SELECT p.id, p.account_id, a.role, a.status,
               p.email_normalized = a.email_normalized AS canonical_email
        FROM securelab.student_profile p JOIN securelab.account a ON a.id=p.account_id
        UNION ALL
        SELECT p.id, p.account_id, a.role, a.status,
               p.email_normalized = a.email_normalized AS canonical_email
        FROM securelab.teacher_profile p JOIN securelab.account a ON a.id=p.account_id
        ORDER BY role, id
    """)
    ).all()
    assert [(row.role, row.status, row.canonical_email) for row in rows] == [
        ("student", "active", True),
        ("teacher", "active", True),
    ]
    audit = (
        connection.execute(select(audit_event).order_by(audit_event.c.chain_seq)).mappings().all()
    )
    assert len(audit) > 1 and verify_chain(audit)
    table_count = connection.scalar(
        text("""
        SELECT count(*) FROM information_schema.tables
        WHERE table_schema='securelab' AND table_type='BASE TABLE'
            AND table_name<>'alembic_version'
    """)
    )
    print(
        json.dumps(
            {
                "revision": revision,
                "tables_excluding_alembic": table_count,
                "linked_roles": [row.role for row in rows],
                "relationship_fingerprint": sha256(str(rows).encode()).hexdigest(),
                "audit_verified": True,
                "audit_records": len(audit),
            }
        )
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("operation", choices=("prepare", "expire", "verify", "cleanup"))
    phase = parser.add_mutually_exclusive_group()
    phase.add_argument("--academic", action="store_true")
    phase.add_argument("--lifecycle", action="store_true")
    phase.add_argument("--catalog", action="store_true")
    phase.add_argument("--sections", action="store_true")
    phase.add_argument("--rosters", action="store_true")
    phase.add_argument("--inventory", action="store_true")
    phase.add_argument("--drafts", action="store_true")
    arguments = parser.parse_args()
    operation = arguments.operation
    expected_revision = "0004_wp25" if arguments.academic else "0003_wp24"
    if arguments.lifecycle:
        expected_revision = "0006_wp26_lifecycle"
    if arguments.catalog:
        expected_revision = "0007_wp27_catalog"
    if arguments.sections:
        expected_revision = "0008_wp28_section_assignments"
    if arguments.rosters:
        expected_revision = "0009_wp28_rosters"
    if arguments.inventory:
        expected_revision = "0010_wp29_inventory"
    if arguments.drafts:
        expected_revision = "0011_wp30_exam_drafts"
    settings = MigrationSettings()
    if (
        settings.environment != "wp23-test"
        or settings.database_host != "127.0.0.1"
        or settings.database_port != 25434
    ):
        raise RuntimeError("Browser fixtures require the approved disposable loopback database.")
    engine = create_engine(settings.database_url(), hide_parameters=True)
    config = Config(Path(__file__).parents[1] / "alembic.ini")
    try:
        with engine.begin() as conn:
            verify_target(conn, settings, test_only=True)
            revision = conn.scalar(text("SELECT version_num FROM securelab.alembic_version"))
            if operation == "prepare":
                if revision != WP23_REVISION:
                    raise RuntimeError("Expected an empty WP23 test baseline.")
                if (
                    arguments.academic
                    or arguments.lifecycle
                    or arguments.catalog
                    or arguments.sections
                    or arguments.rosters
                    or arguments.inventory
                    or arguments.drafts
                ):
                    seed_references(conn, academic=True, rooms=True, correlation_id=uuid4())
                assert bootstrap(
                    conn,
                    email=FIXTURE_EMAIL,
                    admin_code="BROWSER-WP24",
                    full_name="Synthetic Browser Admin",
                    password=FIXTURE_PASSWORD,
                    correlation_id=uuid4(),
                )
            else:
                if revision != expected_revision:
                    raise RuntimeError("Unexpected isolated browser fixture revision.")
                if (
                    arguments.lifecycle
                    or arguments.rosters
                    or arguments.inventory
                    or arguments.drafts
                ):
                    assert (
                        conn.scalar(
                            text("""
                        SELECT count(*) FROM securelab.bootstrap_installation b
                        JOIN securelab.account a ON a.id=b.admin_account_id
                        WHERE a.email_normalized=:email
                    """),
                            {"email": FIXTURE_EMAIL},
                        )
                        == 1
                    )
                else:
                    assert conn.scalar(text("SELECT count(*) FROM securelab.account")) == 1
                    assert conn.scalar(text("SELECT email_normalized FROM securelab.account")) == (
                        FIXTURE_EMAIL
                    )
                if operation == "expire":
                    conn.exec_driver_sql("""
                        UPDATE securelab.account_session
                        SET issued_at = now() - interval '1 hour',
                            last_seen_at = now() - interval '1 hour',
                            idle_expires_at = now() - interval '1 second'
                        WHERE revoked_at IS NULL
                    """)
                if operation == "verify" and arguments.lifecycle:
                    verify_masters(conn, revision)
        if operation == "prepare":
            command.upgrade(config, expected_revision)
        if operation == "cleanup":
            command.downgrade(config, "0001_foundation")
            command.upgrade(config, WP23_REVISION)
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()

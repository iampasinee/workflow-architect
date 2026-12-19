import io
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Barrier
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import select

from app import wp23_initialization
from app.config import WP23_REVISION
from app.wp23_models import audit_event
from app.wp231_commission import commission, commissioning_state, read_handoff

ROOT = Path(__file__).parents[1]
PAYLOAD = {
    "email": "synthetic-commission@itm.kmutnb.ac.th",
    "password": "Synthetic-commission-fixture-24",
}


@pytest.fixture
def commissioned_fixture(owner_engine):
    with owner_engine.begin() as conn:
        wp23_initialization.seed_references(conn, academic=True, rooms=True, correlation_id=uuid4())
    yield owner_engine
    config = Config(ROOT / "alembic.ini")
    command.downgrade(config, "0001_foundation")
    command.upgrade(config, WP23_REVISION)


@pytest.mark.parametrize(
    "payload",
    [
        '{"email":"admin","password":"synthetic","admin_code":"wrong"}',
        '{"email":1,"password":"synthetic"}',
        "[]",
    ],
)
def test_rejects_invalid_handoff_shape(payload):
    with pytest.raises(ValueError, match="Invalid handoff"):
        read_handoff(io.StringIO(payload))


@pytest.mark.postgres
def test_automation_retry_and_existing_credential_preservation(commissioned_fixture):
    with commissioned_fixture.begin() as conn:
        assert commissioning_state(conn)["bootstrapped"] is False
        existing_chain = conn.scalars(
            select(audit_event.c.event_digest).order_by(audit_event.c.chain_seq)
        ).all()
        with pytest.raises(ValueError, match="institutional email"):
            commission(conn, {**PAYLOAD, "email": "admin"}, uuid4())
        result = commission(conn, PAYLOAD, uuid4())
        assert result["status"] == "COMMISSIONED" and result["handoff_matches"]
        assert result["counts"]["account"] == 1
        assert result["counts"]["audit_event"] == len(existing_chain) + 1
        assert PAYLOAD["password"] not in str(result)
    with commissioned_fixture.begin() as conn:
        retry = commission(conn, PAYLOAD, uuid4())
        assert retry["status"] == "ALREADY_INITIALIZED" and retry["handoff_matches"]
        assert not commission(conn, {**PAYLOAD, "password": "Other-synthetic-fixture-12"}, uuid4())[
            "handoff_matches"
        ]
        assert (
            conn.scalars(
                select(audit_event.c.event_digest).order_by(audit_event.c.chain_seq)
            ).all()[:-1]
            == existing_chain
        )


@pytest.mark.postgres
def test_automation_concurrent_and_atomic(commissioned_fixture, monkeypatch):
    base = wp23_initialization.append_event

    def failed_append(*args, **kwargs):
        raise RuntimeError("synthetic append failure")

    monkeypatch.setattr(wp23_initialization, "append_event", failed_append)
    with (
        pytest.raises(RuntimeError, match="synthetic append failure"),
        commissioned_fixture.begin() as conn,
    ):
        commission(conn, PAYLOAD, uuid4())
    monkeypatch.setattr(wp23_initialization, "append_event", base)
    with commissioned_fixture.begin() as conn:
        assert commissioning_state(conn)["counts"]["account"] == 0
        assert commissioning_state(conn)["counts"]["audit_event"] == 2

    ready = Barrier(2)

    def attempt():
        with commissioned_fixture.begin() as conn:
            ready.wait(timeout=5)
            return commission(conn, PAYLOAD, uuid4())

    with ThreadPoolExecutor(max_workers=2) as executor:
        first, second = executor.submit(attempt), executor.submit(attempt)
        results = [first.result(), second.result()]
    assert {result["status"] for result in results} == {"COMMISSIONED", "ALREADY_INITIALIZED"}
    assert all(result["handoff_matches"] and result["counts"]["account"] == 1 for result in results)


@pytest.mark.skipif(sys.platform != "win32", reason="NTFS handoff is Windows operator tooling")
def test_windows_handoff_acl_randomness_exclusivity_and_failure(tmp_path):
    env = {
        "WP231_TOOL": str(ROOT / "scripts" / "wp23_handoff.ps1"),
        "WP231_TEST_DIR": str(tmp_path),
    }
    script = r"""
$ErrorActionPreference = 'Stop'
. $env:WP231_TOOL
$dir = Join-Path $env:WP231_TEST_DIR 'private'
$mail = 'synthetic-handoff@itm.kmutnb.ac.th'
$a = Get-Wp23Handoff -Directory $dir -Email $mail
$b = Get-Wp23Handoff -Directory $dir -Email $mail
if ($a.Payload -cne $b.Payload) { throw 'Handoff was replaced' }
$secret = ($a.Payload | ConvertFrom-Json).password
if ($secret.Length -lt 24 -or $secret -notmatch '[A-Za-z]' -or $secret -notmatch '[0-9]') {
  throw 'Password failed policy'
}
if ((New-Wp23TemporaryPassword) -ceq $secret) { throw 'Password repeated' }
$wrong = $false
try {
  $null = Get-Wp23Handoff -Directory $dir -Email 'other@itm.kmutnb.ac.th'
} catch { $wrong = $true }
if (!$wrong) { throw 'Different identity was not rejected' }
$broken = Join-Path $env:WP231_TEST_DIR 'missing-parent/private'
$rejected = $false
try {
  $null = Get-Wp23Handoff -Directory $broken -Email $mail -ExistingOnly
  New-Item -ItemType File -Path (Join-Path $env:WP231_TEST_DIR 'occupied') | Out-Null
  $null = Get-Wp23Handoff -Directory (Join-Path $env:WP231_TEST_DIR 'occupied') -Email $mail
} catch { $rejected = $true }
if (!$rejected) { throw 'A failed preparation was not rejected' }
Write-Output 'Protected handoff verified'
"""
    import os

    result = subprocess.run(
        ["powershell.exe", "-NoProfile", "-Command", script],
        env={**os.environ, **env},
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stderr
    assert result.stdout.strip() == "Protected handoff verified"

import json
import os
import re
import subprocess
from pathlib import Path
from time import monotonic
from uuid import uuid4

import httpx
import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

pytestmark = [pytest.mark.postgres, pytest.mark.runtime]
BACKEND = Path(__file__).parents[1]


def docker(*args: str, timeout: int = 120) -> str:
    result = subprocess.run(
        ["docker", *args],
        cwd=BACKEND,
        capture_output=True,
        text=True,
        timeout=timeout,
        check=False,
    )
    assert result.returncode == 0, result.stdout + result.stderr
    return result.stdout.strip()


@pytest.fixture(scope="module")
def stack(test_settings, owner_engine):
    if os.environ.get("SECURELAB_WP21_RUN_RUNTIME_TESTS") != "1":
        pytest.skip("The isolated Compose lifecycle harness is opt-in.")
    project = os.environ["SECURELAB_WP21_TEST_PROJECT"]
    assert re.fullmatch(r"securelab-wp21-qual-[a-f0-9]{8}", project)
    env_file = Path(os.environ["SECURELAB_WP21_TEST_ENV_FILE"]).resolve(strict=True)
    prefix = [
        "compose",
        "--project-name",
        project,
        "--env-file",
        str(env_file),
        "-f",
        "compose.yaml",
        "-f",
        "compose.test.yaml",
    ]
    services = json.loads(docker(*prefix, "config", "--format", "json"))["services"]
    assert services["db"]["environment"]["POSTGRES_DB"] == "securelab_wp21_test"
    assert services["db"]["ports"][0]["host_ip"] == "127.0.0.1"
    assert int(services["db"]["ports"][0]["published"]) == test_settings.database_port
    assert services["api"]["ports"][0]["host_ip"] == "127.0.0.1"
    port = services["api"]["ports"][0]["published"]
    assert services["api"]["environment"]["SECURELAB_ENVIRONMENT"] == "test"

    def compose(*args: str) -> str:
        return docker(*prefix, *args)

    for name in ("db", "api"):
        container = compose("ps", "-q", name)
        assert container
        label = '{{index .Config.Labels "com.docker.compose.project"}}'
        assert docker("inspect", "--format", label, container) == project
    with httpx.Client(base_url=f"http://127.0.0.1:{port}", timeout=6, trust_env=False) as client:
        assert client.get("/health/ready").status_code == 200
        yield compose, client


def test_restart_database_recovery_and_connection_loss(stack, runtime_db):
    compose, client = stack
    with runtime_db.engine.connect() as connection:
        assert connection.exec_driver_sql("SELECT 1").scalar_one() == 1
        try:
            compose("stop", "db")
            begin = monotonic()
            failed = client.get("/health/ready")
            elapsed = monotonic() - begin
            assert failed.status_code == 503 and elapsed < 4
            assert failed.json()["code"] == "DEPENDENCY_UNAVAILABLE"
            assert client.get("/health/live").status_code == 200
            with pytest.raises(DBAPIError):
                connection.exec_driver_sql("SELECT 1")
            print(f"PostgreSQL stopped: readiness 503 in {elapsed:.3f}s; liveness 200")
        finally:
            compose("up", "-d", "--no-deps", "--wait", "--wait-timeout", "45", "db")
    assert client.get("/health/ready").status_code == 200
    with runtime_db.engine.connect() as fresh:
        assert fresh.exec_driver_sql("SELECT 1").scalar_one() == 1


def test_named_volume_persists_across_recreation(stack, owner_engine):
    compose, client = stack
    name = "wp21_test_fixture.persistence_" + uuid4().hex[:12]
    container = compose("ps", "-q", "db")
    mount = (
        '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql/data"}}{{.Name}}{{end}}{{end}}'
    )
    volume = docker("inspect", "--format", mount, container)
    assert volume.startswith("securelab-wp21-qual-") and volume.endswith("_pgdata")
    with owner_engine.begin() as connection:
        connection.exec_driver_sql(f"CREATE TABLE {name} (value integer NOT NULL)")
        connection.exec_driver_sql(f"INSERT INTO {name} VALUES (21)")
    try:
        compose("up", "-d", "--no-deps", "--force-recreate", "--wait", "--wait-timeout", "45", "db")
        recreated = compose("ps", "-q", "db")
        assert recreated != container
        assert docker("inspect", "--format", mount, recreated) == volume
        with owner_engine.connect() as connection:
            assert connection.exec_driver_sql(f"SELECT value FROM {name}").scalar_one() == 21
        assert client.get("/health/ready").status_code == 200
        print(f"Named volume {volume}: synthetic row present after database container recreation")
    finally:
        with owner_engine.begin() as connection:
            connection.execute(text(f"DROP TABLE {name}"))


def test_compose_api_graceful_shutdown_and_structured_logs(stack):
    compose, client = stack
    container = compose("ps", "-q", "api")
    response = client.get("/health/live")
    request_id = response.headers["x-request-id"]
    assert response.status_code == 200
    logs = compose("logs", "--no-color", "--no-log-prefix", "api").splitlines()
    record = next(json.loads(line) for line in logs if line.startswith("{") and request_id in line)
    assert record["route"] == "/health/live" and record["status"] == 200
    assert record["level"] == "INFO" and record["duration_ms"] >= 0
    assert docker("inspect", "--format", "{{.Config.User}}", container) == "10001:10001"
    try:
        compose("stop", "api")
        assert "Application shutdown complete" in compose("logs", "--no-color", "api")
        assert docker("inspect", "--format", "{{.State.ExitCode}}", container) in {"0", "143"}
        print("API graceful shutdown confirmed in Uvicorn logs")
    finally:
        compose("up", "-d", "--no-deps", "--wait", "--wait-timeout", "45", "api")
    assert client.get("/health/ready").status_code == 200

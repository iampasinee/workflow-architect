import json
import logging
from pathlib import Path
from threading import Event
from uuid import UUID

import psycopg
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.api import FUTURE_API_PREFIX
from app.config import MIGRATION_ROLE, RUNTIME_ROLE, MigrationSettings, Settings
from app.db import Database, ReadinessProbe
from app.main import create_app


def test_factory_openapi_only_implemented_routes_and_docs_opt_in(settings, monkeypatch):
    def unexpected_connect(*args, **kwargs):
        raise AssertionError("startup and liveness must not connect to PostgreSQL")

    monkeypatch.setattr(psycopg, "connect", unexpected_connect)
    app = create_app(settings)
    assert FUTURE_API_PREFIX == "/api/v1"
    assert set(app.openapi()["paths"]) == {"/health/live", "/health/ready"}
    assert app.debug is False
    with TestClient(app, base_url="http://localhost") as client:
        assert client.get("/health/live").json() == {"status": "ok"}
        assert client.get("/openapi.json").status_code == 404
        assert client.get("/docs").status_code == 404
        assert client.get("/api/v1/exams").status_code == 404
    with TestClient(
        create_app(settings.model_copy(update={"expose_docs": True})), base_url="http://localhost"
    ) as client:
        assert client.get("/openapi.json").status_code == 200


def test_settings_and_role_separation(settings, tmp_path: Path):
    migration_file = tmp_path / "migrator.password"
    migration_file.write_text("another-synthetic-secret-only\n", encoding="ascii")
    migration = MigrationSettings(environment="test", migration_password_file=migration_file)
    assert settings.database_url().username == RUNTIME_ROLE
    assert migration.database_url().username == MIGRATION_ROLE
    assert settings.database_url().drivername == "postgresql+psycopg"
    assert settings.database_url().database == "securelab_wp21_test"
    assert settings.database_url().password != migration.database_url().password
    assert settings.database_url().password not in repr(settings)
    assert migration.database_url().password not in repr(migration.database_url())


def test_missing_setting_and_missing_secret_file(monkeypatch, tmp_path):
    monkeypatch.delenv("SECURELAB_RUNTIME_PASSWORD_FILE", raising=False)
    with pytest.raises(ValidationError, match="runtime_password_file"):
        Settings(environment="test")
    with pytest.raises(ValidationError, match="cannot be read"):
        Settings(environment="test", runtime_password_file=tmp_path / "missing")


@pytest.mark.parametrize(
    "override",
    [
        {"environment": "production"},
        {"database_host": "outside.example"},
        {"database_host": "sqlite:///tmp.db"},
        {"database_port": 0},
        {"database_port": 65536},
    ],
)
def test_settings_reject_invalid_profile_destination_or_port(settings, override):
    values = {
        "environment": "test",
        "runtime_password_file": settings.runtime_password_file,
    } | override
    with pytest.raises(ValidationError):
        Settings(**values)


def test_validation_errors_redact_input_contents(tmp_path):
    password = tmp_path / "bad.password"
    payload = "synthetic\nshould-not-appear"
    password.write_text(payload, encoding="ascii")
    with pytest.raises(ValidationError, match="dedicated single-line secret") as error:
        Settings(environment="test", runtime_password_file=password)
    assert str(password) not in str(error.value)
    assert payload not in str(error.value)


@pytest.mark.parametrize("available", [True, False])
def test_liveness_and_readiness_contracts(settings, monkeypatch, available):
    monkeypatch.setattr(Database, "available", lambda self: available)
    with TestClient(create_app(settings), base_url="http://127.0.0.1") as client:
        assert client.get("/health/live").status_code == 200
        response = client.get("/health/ready")
    if available:
        assert response.status_code == 200
        assert response.json() == {"status": "ready"}
    else:
        assert response.status_code == 503
        assert response.headers["content-type"] == "application/problem+json"
        assert response.json()["code"] == "DEPENDENCY_UNAVAILABLE"
        assert response.json()["correlationId"] == response.headers["x-request-id"]


def test_correlation_safe_error_and_structured_log(settings, caplog):
    app = create_app(settings)

    @app.get("/test-failure/{value}")
    def simulated_failure(value: str):
        raise RuntimeError(f"synthetic-secret={value}")

    with (
        caplog.at_level(logging.INFO, logger="securelab.foundation"),
        TestClient(app, base_url="http://localhost") as client,
    ):
        response = client.get(
            "/test-failure/private-path?token=private-query",
            headers={
                "Cookie": "session=private-cookie",
                "X-Request-ID": "untrusted-id",
            },
        )
    assert response.status_code == 500
    request_id = response.headers["x-request-id"]
    assert str(UUID(request_id)) == request_id
    assert response.json() == {
        "code": "INTERNAL_ERROR",
        "message": "An unexpected error occurred.",
        "correlationId": request_id,
    }
    event = json.loads(caplog.records[-1].message)
    assert event["status"] == 500 and event["error_type"] == "RuntimeError"
    assert event["method"] == "GET" and event["route"] == "/test-failure/{value}"
    assert event["request_id"] == request_id and event["duration_ms"] >= 0
    assert event["level"] == "ERROR" and event["timestamp"].endswith("+00:00")
    evidence = response.text + caplog.text
    for secret in ("private-path", "private-query", "private-cookie", "untrusted-id", "Traceback"):
        assert secret not in evidence


def test_host_body_and_cors_bounds(settings):
    with TestClient(create_app(settings), base_url="http://localhost") as client:
        assert client.get("/health/live", headers={"Host": "outside.example"}).status_code == 400
        response = client.post("/health/live", content=b"unexpected")
        assert response.status_code == 413 and response.json()["code"] == "BODY_NOT_ALLOWED"
        response = client.get("/health/live", headers={"Origin": "https://outside.example"})
        assert "access-control-allow-origin" not in response.headers
        assert response.headers["cache-control"] == "no-store"
        assert response.headers["x-content-type-options"] == "nosniff"


def test_http_readiness_timeout_keeps_one_probe_in_flight(settings, monkeypatch):
    entered = Event()
    release = Event()
    calls = []

    def blocked(self):
        calls.append(1)
        entered.set()
        return release.wait(2)

    monkeypatch.setattr(Database, "available", blocked)
    monkeypatch.setattr(ReadinessProbe, "timeout_seconds", 0.03)
    with TestClient(create_app(settings), base_url="http://localhost") as client:
        try:
            assert client.get("/health/ready").status_code == 503
            assert entered.wait(1)
            assert client.get("/health/ready").status_code == 503
            assert client.get("/health/live").status_code == 200
            assert len(calls) == 1
        finally:
            release.set()

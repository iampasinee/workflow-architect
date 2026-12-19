from pathlib import Path
from typing import Literal, Self
from urllib.parse import urlsplit

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL

Environment = Literal["development", "test", "wp23-app", "wp23-test"]
WP23_APP_DB = "securelab_v6_clean_24bc91e7"
WP23_TEST_DB = "securelab_v6_test_wp23_24bc91e7"
WP23_DATABASES = {"wp23-app": WP23_APP_DB, "wp23-test": WP23_TEST_DB}
WP23_REVISION = "0002_wp23"
WP23_TEST_PROJECT = "securelab-wp23-test-24bc91e7"
RUNTIME_ROLE = "securelab_runtime"
MIGRATION_ROLE = "securelab_migrator"
SCHEMA = "securelab"


def _read_secret(path: Path) -> SecretStr:
    try:
        with path.open(encoding="utf-8") as stream:
            value = stream.read(257).rstrip("\r\n")
    except (OSError, UnicodeError):
        raise ValueError("The database password file cannot be read.") from None
    if not 24 <= len(value) <= 256 or any(ch.isspace() for ch in value):
        raise ValueError("The database password file must contain a dedicated single-line secret.")
    return SecretStr(value)


class DatabaseSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="SECURELAB_",
        hide_input_in_errors=True,
        extra="forbid",
    )

    environment: Environment
    database_host: Literal["db", "127.0.0.1", "localhost"] = "db"
    database_port: int = Field(default=5432, ge=1, le=65535)

    @property
    def database_name(self) -> str:
        return WP23_DATABASES.get(self.environment, f"securelab_wp21_{self.environment}")

    @model_validator(mode="after")
    def validate_wp23_destination(self) -> Self:
        if self.environment in WP23_DATABASES:
            destination = (self.database_host, self.database_port)
            if destination == ("db", 5432):
                return self
            if self.environment == "wp23-test" and destination == ("127.0.0.1", 25434):
                return self
            raise ValueError("WP23 requires the exact approved database endpoint.")
        return self

    def _url(self, role: str, secret: SecretStr) -> URL:
        return URL.create(
            "postgresql+psycopg",
            username=role,
            password=secret.get_secret_value(),
            host=self.database_host,
            port=self.database_port,
            database=self.database_name,
        )


class Settings(DatabaseSettings):
    runtime_password_file: Path = Field(repr=False)
    expose_docs: bool = False
    auth_origin: str | None = None
    auth_key_file: Path | None = Field(default=None, repr=False)
    masters_enabled: bool = False
    lifecycle_enabled: bool = False
    catalog_enabled: bool = False
    section_assignments_enabled: bool = False
    rosters_enabled: bool = False
    inventory_enabled: bool = False
    exam_drafts_enabled: bool = False
    _password: SecretStr
    _auth_key: bytes | None = None

    @model_validator(mode="after")
    def validate_auth_scope(self) -> Self:
        if self.exam_drafts_enabled and not (self.rosters_enabled and self.inventory_enabled):
            raise ValueError("Exam drafts require Section rosters and Room inventory.")
        if self.inventory_enabled and not self.lifecycle_enabled:
            raise ValueError("Room inventory requires Account Lifecycle.")
        if self.rosters_enabled and not self.section_assignments_enabled:
            raise ValueError("Section rosters require Section assignments.")
        if self.section_assignments_enabled and not self.catalog_enabled:
            raise ValueError("Section assignments require Course Catalog.")
        if self.catalog_enabled and not self.lifecycle_enabled:
            raise ValueError("Course Catalog requires Account Lifecycle.")
        if self.lifecycle_enabled and not self.masters_enabled:
            raise ValueError("Account lifecycle requires Master Management.")
        if self.auth_origin is None and self.auth_key_file is None:
            if self.masters_enabled:
                raise ValueError("Master Management requires real authentication.")
            return self
        if self.auth_origin is None or self.auth_key_file is None:
            raise ValueError("Origin and separate cookie key are required for WP24.")
        origin = urlsplit(self.auth_origin)
        if (
            self.environment not in WP23_DATABASES
            or origin.hostname not in ("localhost", "127.0.0.1")
            or origin.scheme not in ("http", "https")
            or origin.path or origin.query or origin.fragment or origin.username is not None
            or self.auth_origin != f"{origin.scheme}://{origin.netloc}"
        ):
            raise ValueError("WP24 requires an approved local application origin.")
        secret = _read_secret(self.auth_key_file).get_secret_value()
        try:
            self._auth_key = bytes.fromhex(secret)
        except ValueError:
            raise ValueError("Invalid authentication key.") from None
        if len(self._auth_key) != 32:
            raise ValueError("Invalid authentication key length.")
        return self

    @property
    def auth_key(self) -> bytes:
        if self._auth_key is None:
            raise RuntimeError("WP24 authentication is disabled.")
        return self._auth_key


    @model_validator(mode="after")
    def validate_password_file(self) -> Self:
        self._password = _read_secret(self.runtime_password_file)
        return self

    def database_url(self) -> URL:
        return self._url(RUNTIME_ROLE, self._password)


class MigrationSettings(DatabaseSettings):
    wp24_application_migration_approved: bool = False
    wp25_application_migration_approved: bool = False
    wp26_application_migration_approved: bool = False
    migration_password_file: Path = Field(repr=False)
    _password: SecretStr

    @model_validator(mode="after")
    def validate_password_file(self) -> Self:
        self._password = _read_secret(self.migration_password_file)
        return self

    def database_url(self) -> URL:
        return self._url(MIGRATION_ROLE, self._password)

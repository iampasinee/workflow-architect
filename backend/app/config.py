from pathlib import Path
from typing import Literal, Self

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
    _password: SecretStr

    @model_validator(mode="after")
    def validate_password_file(self) -> Self:
        self._password = _read_secret(self.runtime_password_file)
        return self

    def database_url(self) -> URL:
        return self._url(RUNTIME_ROLE, self._password)


class MigrationSettings(DatabaseSettings):
    migration_password_file: Path = Field(repr=False)
    _password: SecretStr

    @model_validator(mode="after")
    def validate_password_file(self) -> Self:
        self._password = _read_secret(self.migration_password_file)
        return self

    def database_url(self) -> URL:
        return self._url(MIGRATION_ROLE, self._password)

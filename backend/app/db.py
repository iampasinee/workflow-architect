import asyncio
from collections.abc import Iterator
from contextlib import asynccontextmanager

from fastapi import Request
from sqlalchemy import MetaData, create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.config import RUNTIME_ROLE, SCHEMA, Settings

metadata = MetaData(
    schema=SCHEMA,
    naming_convention={
        "pk": "pk_%(table_name)s",
        "fk": "fk_%(table_name)s_%(column_0_N_name)s_%(referred_table_name)s",
        "uq": "uq_%(table_name)s_%(column_0_N_name)s",
        "ix": "ix_%(table_name)s_%(column_0_N_name)s",
        "ck": "ck_%(table_name)s_%(constraint_name)s",
    },
)


class Database:
    def __init__(self, settings: Settings) -> None:
        self.expected_name = settings.database_name
        self.engine = create_engine(
            settings.database_url(),
            pool_size=4,
            max_overflow=0,
            pool_timeout=1,
            pool_pre_ping=True,
            pool_recycle=300,
            isolation_level="READ COMMITTED",
            hide_parameters=True,
            connect_args={
                "connect_timeout": 2,
                "application_name": "securelab_wp21_api",
                "options": "-c timezone=UTC -c statement_timeout=800 -c lock_timeout=500",
                "keepalives_idle": 2,
                "keepalives_interval": 1,
                "keepalives_count": 2,
                "tcp_user_timeout": 3000,
            },
        )
        self.session = sessionmaker(bind=self.engine, expire_on_commit=False, autoflush=False)

    def available(self) -> bool:
        try:
            with self.engine.connect() as connection:
                user, database = connection.execute(
                    text("SELECT CURRENT_USER, CURRENT_DATABASE()")
                ).one()
            return user == RUNTIME_ROLE and database == self.expected_name
        except SQLAlchemyError:
            return False


def get_session(request: Request) -> Iterator[Session]:
    """Scope only. The calling service owns its explicit transaction."""
    with request.app.state.database.session() as session:
        yield session


class ReadinessProbe:
    """Bound the HTTP wait and allow only one in-flight database probe per process."""

    timeout_seconds = 3.0

    def __init__(self, database: Database) -> None:
        self.database = database
        self.pending: asyncio.Task[bool] | None = None

    async def check(self) -> bool:
        if self.pending is None or self.pending.done():
            self.pending = asyncio.create_task(asyncio.to_thread(self.database.available))
        try:
            return await asyncio.wait_for(asyncio.shield(self.pending), self.timeout_seconds)
        except TimeoutError:
            return False

    async def close(self) -> None:
        try:
            if self.pending is not None and not self.pending.done():
                await asyncio.wait_for(asyncio.shield(self.pending), self.timeout_seconds)
        except TimeoutError:
            pass
        finally:
            await asyncio.to_thread(self.database.engine.dispose)


@asynccontextmanager
async def database_lifespan(app):
    database = Database(app.state.settings)
    app.state.database = database
    app.state.readiness = ReadinessProbe(database)
    try:
        yield
    finally:
        await app.state.readiness.close()

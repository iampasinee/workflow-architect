from fastapi import FastAPI, Request
from starlette.exceptions import HTTPException
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.api import api_v1, router
from app.config import Settings
from app.db import database_lifespan
from app.observability import RequestContext, configure_logging, problem


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings if settings is not None else Settings()
    configure_logging()
    app = FastAPI(
        title="SecureLab Foundation",
        version="0.1.0",
        lifespan=database_lifespan,
        debug=False,
        docs_url="/docs" if settings.expose_docs else None,
        redoc_url=None,
        openapi_url="/openapi.json" if settings.expose_docs else None,
    )
    app.state.settings = settings
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])
    app.add_middleware(RequestContext)
    app.include_router(router)
    app.include_router(api_v1)

    @app.exception_handler(HTTPException)
    async def http_error(request: Request, error: HTTPException):
        messages = {
            404: ("NOT_FOUND", "The requested resource was not found."),
            405: ("METHOD_NOT_ALLOWED", "The method is not allowed."),
        }
        code, message = messages.get(error.status_code, ("HTTP_ERROR", "Request rejected."))
        response = problem(request, error.status_code, code, message)
        if error.status_code == 405 and error.headers and "Allow" in error.headers:
            response.headers["Allow"] = error.headers["Allow"]
        return response

    return app

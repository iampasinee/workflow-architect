from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.api import api_v1, router
from app.config import Settings
from app.db import database_lifespan
from app.observability import RequestContext, configure_logging, problem
from app.wp24_routes import router as auth_router
from app.wp25_routes import router as academic_router
from app.wp26_account_routes import router as accounts_router
from app.wp26_import_routes import router as imports_router
from app.wp26_routes import router as masters_router
from app.wp27_catalog import router as catalog_router
from app.wp27_import import router as catalog_import_router
from app.wp28_roster_routes import router as roster_router
from app.wp28_sections import router as section_router
from app.wp28_teaching_import import router as teaching_import_router
from app.wp29_inventory_routes import router as inventory_router
from app.wp30_drafts import router as drafts_router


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
    app.add_middleware(
        RequestContext, allow_auth_json=settings.auth_origin is not None,
        allow_master_json=settings.masters_enabled,
        allow_lifecycle=settings.lifecycle_enabled,
        allow_catalog=settings.catalog_enabled,
        allow_section_assignments=settings.section_assignments_enabled,
        allow_rosters=settings.rosters_enabled,
        allow_inventory=settings.inventory_enabled,
        allow_exam_drafts=settings.exam_drafts_enabled,
    )
    app.include_router(router)
    app.include_router(api_v1)
    if settings.auth_origin is not None:
        app.include_router(auth_router)
        app.include_router(academic_router)
        if settings.masters_enabled:
            app.include_router(masters_router)
        if settings.lifecycle_enabled:
            app.include_router(accounts_router)
            app.include_router(imports_router)
        if settings.catalog_enabled:
            app.include_router(catalog_router)
            app.include_router(catalog_import_router)
        if settings.section_assignments_enabled:
            app.include_router(section_router)
            app.include_router(teaching_import_router)
        if settings.rosters_enabled:
            app.include_router(roster_router)
        if settings.inventory_enabled:
            app.include_router(inventory_router)
        if settings.exam_drafts_enabled:
            app.include_router(drafts_router)

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, _error: RequestValidationError):
        return problem(request, 422, "INVALID_REQUEST", "The request could not be validated.")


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

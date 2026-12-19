import json
import logging
import re
from datetime import UTC, datetime
from time import perf_counter
from uuid import uuid4

from pydantic import BaseModel
from starlette.datastructures import Headers, MutableHeaders
from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

logger = logging.getLogger("securelab.foundation")


class Problem(BaseModel):
    code: str
    message: str
    correlationId: str


def configure_logging() -> None:
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("%(message)s"))
        logger.addHandler(handler)
    logger.setLevel(logging.INFO)


def problem(request: Request, status: int, code: str, message: str) -> JSONResponse:
    request.state.error_code = code
    return JSONResponse(
        Problem(code=code, message=message, correlationId=request.state.request_id).model_dump(),
        status_code=status,
        media_type="application/problem+json",
    )


class RequestContext:
    json_paths = {
        "/api/v1/auth/login",
        "/api/v1/auth/password/change",
        "/api/v1/auth/activate",
        "/api/v1/auth/password/reset",
        "/api/v1/academic-structures",
    }
    academic_json = re.compile(
        r"/api/v1/academic/(?:faculties|departments|majors|class-groups)(?:/[0-9a-fA-F-]{36})?"
    )

    def __init__(
        self,
        app: ASGIApp,
        allow_auth_json: bool = False,
        allow_master_json: bool = False,
        allow_lifecycle: bool = False,
        allow_catalog: bool = False,
        allow_section_assignments: bool = False,
        allow_rosters: bool = False,
        allow_inventory: bool = False,
        allow_exam_drafts: bool = False,
    ) -> None:
        self.app = app
        self.allow_auth_json = allow_auth_json
        self.allow_master_json = allow_master_json
        self.allow_lifecycle = allow_lifecycle
        self.allow_catalog = allow_catalog
        self.allow_section_assignments = allow_section_assignments
        self.allow_rosters = allow_rosters
        self.allow_inventory = allow_inventory
        self.allow_exam_drafts = allow_exam_drafts

    def body_error(self, scope: Scope, headers: Headers) -> tuple[int, str, str] | None:
        length = headers.get("content-length", "0")
        if not headers.get("transfer-encoding") and length == "0":
            return None
        method, path = scope["method"], scope["path"]
        json_allowed = (method == "POST" and path in self.json_paths) or (
            method in ("POST", "PUT") and self.academic_json.fullmatch(path)
        )
        if self.allow_master_json:
            json_allowed = json_allowed or (
                method == "POST"
                and path in ("/api/v1/students", "/api/v1/teachers")
                or method == "PUT"
                and re.fullmatch(
                    r"/api/v1/(?:(?:students|teachers)/[0-9a-fA-F-]{36}(?:/status)?"
                    r"|academic/class-groups/[0-9a-fA-F-]{36}/members)",
                    path,
                )
            )
        if self.allow_lifecycle:
            json_allowed = json_allowed or (
                method == "POST"
                and path
                in (
                    "/api/v1/accounts",
                    "/api/v1/admins",
                    "/api/v1/students/imports/commit",
                )
                or method == "PUT"
                and re.fullmatch(
                    r"/api/v1/(?:admins/[0-9a-fA-F-]{36}(?:/status)?"
                    r"|accounts/[0-9a-fA-F-]{36}/status)",
                    path,
                )
            )
        multipart = (
            self.allow_lifecycle and method == "POST" and path == "/api/v1/students/imports/preview"
        )
        if self.allow_catalog:
            json_allowed = json_allowed or (
                method == "POST"
                and path in ("/api/v1/courses", "/api/v1/catalog/imports/commit")
                or method == "PUT"
                and re.fullmatch(r"/api/v1/courses/[0-9a-fA-F-]{36}(?:/teaching-plans)?", path)
            )
            multipart = multipart or (
                method == "POST" and path == "/api/v1/catalog/imports/preview"
            )
        section_batch = (
            self.allow_section_assignments and method == "POST" and path == "/api/v1/sections/batch"
        )
        if self.allow_section_assignments and method == "POST":
            multipart = multipart or path == "/api/v1/teaching/imports/preview"
            json_allowed = json_allowed or path == "/api/v1/teaching/imports/commit"
        if self.allow_rosters and method == "POST":
            roster_import = re.fullmatch(
                r"/api/v1/sections/[0-9a-fA-F-]{36}/roster/imports/(preview|commit)", path
            )
            if roster_import:
                multipart = multipart or roster_import[1] == "preview"
                json_allowed = json_allowed or roster_import[1] == "commit"
        roster_write = self.allow_rosters and (
            method == "PUT"
            and re.fullmatch(
                r"/api/v1/sections/[0-9a-fA-F-]{36}(?:/status|/roster/configuration)?", path
            )
            or method == "POST"
            and re.fullmatch(r"/api/v1/sections/[0-9a-fA-F-]{36}/roster/(?:batch|moves)", path)
        )
        inventory_write = self.allow_inventory and (
            method == "POST"
            and path in ("/api/v1/rooms", "/api/v1/devices")
            or method == "PUT"
            and re.fullmatch(r"/api/v1/(?:rooms|devices)/[0-9a-fA-F-]{36}", path)
        )
        draft_write = self.allow_exam_drafts and (
            method == "POST"
            and path == "/api/v1/exam-drafts"
            or method == "PUT"
            and re.fullmatch(r"/api/v1/exam-drafts/[0-9a-fA-F-]{36}", path)
        )
        large_json = section_batch or roster_write or inventory_write or draft_write
        if not self.allow_auth_json or not (json_allowed or multipart or large_json):
            return (413, "BODY_NOT_ALLOWED", "This service accepts no body here.")
        if headers.get("transfer-encoding") or not length.isascii() or not length.isdecimal():
            return (413, "BODY_NOT_ALLOWED", "Send a bounded request.")
        limit = 10 * 1024 * 1024 + 8192 if multipart else (512 * 1024 if large_json else 8192)
        if len(length) > 8 or int(length) > limit:
            return (413, "BODY_NOT_ALLOWED", "The request is too large.")
        media = "multipart/form-data" if multipart else "application/json"
        if headers.get("content-type", "").split(";", 1)[0].lower() != media:
            return (415, "UNSUPPORTED_MEDIA_TYPE", "The request content type is not supported.")
        return None

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        request = Request(scope)
        request.state.request_id = str(uuid4())
        request_id = request.state.request_id
        started_at = perf_counter()
        status = 500
        started = False

        async def send_response(message: Message) -> None:
            nonlocal status, started
            if message["type"] == "http.response.start":
                status = message["status"]
                started = True
                headers = MutableHeaders(scope=message)
                headers["X-Request-ID"] = request_id
                headers["Cache-Control"] = "no-store"
                headers["X-Content-Type-Options"] = "nosniff"
            await send(message)

        try:
            headers = Headers(scope=scope)
            if error := self.body_error(scope, headers):
                response = problem(request, *error)
                await response(scope, receive, send_response)
            else:
                await self.app(scope, receive, send_response)
        except Exception as error:
            request.state.error_type = type(error).__name__
            request.state.error_code = "INTERNAL_ERROR"
            if started:
                # WP21 endpoints are buffered. If a later send fails, let the server close it.
                raise
            response = problem(request, 500, "INTERNAL_ERROR", "An unexpected error occurred.")
            await response(scope, receive, send_response)
        finally:
            route = getattr(scope.get("route"), "path", "unmatched")
            event = {
                "timestamp": datetime.now(UTC).isoformat(),
                "level": "ERROR" if status >= 500 else "INFO",
                "event": "request_completed",
                "request_id": request_id,
                "method": request.method,
                "route": route,
                "status": status,
                "duration_ms": round((perf_counter() - started_at) * 1000, 2),
            }
            for field in ("error_code", "error_type"):
                if value := getattr(request.state, field, None):
                    event[field] = value
            logger.log(logging.ERROR if status >= 500 else logging.INFO, json.dumps(event))

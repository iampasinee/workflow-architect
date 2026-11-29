import json
import logging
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
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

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
            # All WP21 routes are bodyless. Reject transfers before reading or logging a body.
            if headers.get("transfer-encoding") or headers.get("content-length", "0") != "0":
                response = problem(
                    request, 413, "BODY_NOT_ALLOWED", "This service accepts no body."
                )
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

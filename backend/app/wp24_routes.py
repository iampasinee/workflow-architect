"""Same-origin WP24 routes. The session cookie is the only authentication transport."""

from uuid import UUID

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.exc import SQLAlchemyError
from starlette.responses import JSONResponse, Response

from app import wp24_auth as auth
from app.observability import problem
from app.wp24_auth import ABSOLUTE

router = APIRouter(prefix="/api/v1", tags=["Authentication"])
MESSAGES = {
    "INVALID_CREDENTIALS": "The supplied credentials could not be verified.",
    "AUTH_REQUIRED": "Authentication is required.",
    "SESSION_ALREADY_ACTIVE": "A valid session already exists.",
    "PASSWORD_CHANGE_REQUIRED": "A password change is required.",
    "PASSWORD_REUSE": "Select a different password.",
    "INVALID_PASSWORD": "The password does not meet the required policy.",
    "AUTH_RATE_LIMITED": "Try again later.",
    "ORIGIN_DENIED": "Request origin is not allowed.",
    "CSRF_DENIED": "The request could not be verified.",
    "ISSUANCE_DENIED": "The account is not eligible for credential issuance.",
}


class Payload(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Login(Payload):
    email: str = Field(max_length=254)
    password: str = Field(max_length=256, repr=False)


class PasswordChange(Payload):
    currentPassword: str = Field(max_length=256, repr=False)
    newPassword: str = Field(max_length=256, repr=False)


class Consume(Payload):
    token: str = Field(min_length=43, max_length=43, repr=False)
    newPassword: str = Field(max_length=256, repr=False)


def transact(request, operation):
    try:
        with request.app.state.database.engine.begin() as connection:
            try:
                return operation(connection)
            except auth.Rejected as error:
                # Rejections intentionally commit audit/rate counters, never partial credentials.
                return problem(request, error.status, error.code, MESSAGES[error.code])
    except SQLAlchemyError:
        return problem(request, 503, "DEPENDENCY_UNAVAILABLE", "Authentication is unavailable.")


def cookie_name(request):
    if request.app.state.settings.auth_origin.startswith("https://"):
        return "__Host-securelab"
    return "securelab-local-session"


def token_from(request):
    return request.cookies.get(cookie_name(request), "")


def csrf_key(request):
    return request.app.state.settings.auth_key


def write_guard(request):
    if (
        request.headers.getlist("origin") != [request.app.state.settings.auth_origin]
        or request.headers.get("x-securelab-request") != "1"
    ):
        raise auth.Rejected(403, "ORIGIN_DENIED")


def apply_cookie(request, response, token):
    options = {
        "httponly": True,
        "secure": cookie_name(request).startswith("__Host-"),
        "samesite": "lax",
        "path": "/",
    }
    if token:
        response.set_cookie(
            cookie_name(request), token, max_age=int(ABSOLUTE.total_seconds()), **options
        )
    else:
        response.delete_cookie(cookie_name(request), **options)


def session_result(request, token, row):
    return {
        "role": row["role"],
        "passwordChangeRequired": row["must_change_password"],
        "csrfToken": auth.csrf_for(csrf_key(request), token),
        **(
            {"accountManagementAvailable": True}
            if request.app.state.settings.lifecycle_enabled
            else {}
        ),
        **({"courseCatalogAvailable": True} if request.app.state.settings.catalog_enabled else {}),
        **(
            {"sectionAssignmentsAvailable": True}
            if request.app.state.settings.section_assignments_enabled
            else {}
        ),
        **({"rostersAvailable": True} if request.app.state.settings.rosters_enabled else {}),
        **({"examDraftsAvailable": True} if request.app.state.settings.exam_drafts_enabled else {}),
        **({"inventoryAvailable": True} if request.app.state.settings.inventory_enabled else {}),
    }


def correlation(request):
    return UUID(request.state.request_id)


def client_source(request):
    return request.client.host if request.client else "local"


def guarded_session(connection, request):
    write_guard(request)
    token = token_from(request)
    identity = resolve_session(connection, request, touch=False)
    auth.require_csrf(csrf_key(request), token, request.headers.get("x-csrf-token"))
    return identity


def resolve_session(connection, request, *, touch=True):
    return auth.session(
        connection,
        token_from(request),
        touch=touch,
        lifecycle=request.app.state.settings.lifecycle_enabled,
    )


@router.post("/auth/login")
def login(request: Request, payload: Login):
    def operation(connection):
        write_guard(request)
        token, identity = auth.login(
            connection,
            email=payload.email,
            password=payload.password,
            source=client_source(request),
            key=csrf_key(request),
            correlation=correlation(request),
            lifecycle=request.app.state.settings.lifecycle_enabled,
        )
        response = JSONResponse(session_result(request, token, identity))
        apply_cookie(request, response, token)
        return response

    return transact(request, operation)


@router.get("/auth/session")
def current_session(request: Request):
    def operation(connection):
        token = token_from(request)
        return session_result(request, token, resolve_session(connection, request))

    return transact(request, operation)


@router.post("/auth/logout", status_code=204)
def logout(request: Request):
    def operation(connection):
        identity = guarded_session(connection, request)
        auth.logout(connection, identity, correlation(request))
        response = Response(status_code=204)
        apply_cookie(request, response, None)
        return response

    return transact(request, operation)


@router.post("/auth/password/change", status_code=204)
def change_password(request: Request, payload: PasswordChange):
    def operation(connection):
        identity = guarded_session(connection, request)
        token = auth.change_password(
            connection, identity, payload.currentPassword, payload.newPassword, correlation(request)
        )
        response = Response(status_code=204)
        apply_cookie(request, response, token)
        return response

    return transact(request, operation)


@router.get("/me/profile")
def profile(request: Request):
    def operation(connection):
        identity = resolve_session(connection, request)
        if identity["role"] != "admin":
            from app.wp26_accounts import self_profile

            auth.require_password_changed(connection, identity, correlation(request))
            return self_profile(connection, identity)
        details = auth.admin_profile(connection, identity, correlation(request))
        return {
            "email": identity["email_normalized"],
            "role": identity["role"],
            "status": identity["status"],
            "adminCode": details["admin_code"],
            "fullName": details["full_name"],
            "canProvision": details["can_provision"],
        }

    return transact(request, operation)


def consume(request, kind, payload):
    def operation(connection):
        write_guard(request)
        auth.consume_ticket(
            connection,
            kind=kind,
            token=payload.token,
            new=payload.newPassword,
            source=client_source(request),
            key=csrf_key(request),
            correlation=correlation(request),
            lifecycle=request.app.state.settings.lifecycle_enabled,
        )
        response = Response(status_code=204)
        apply_cookie(request, response, None)
        return response

    return transact(request, operation)


@router.post("/auth/activate", status_code=204)
def activate(request: Request, payload: Consume):
    return consume(request, "activation", payload)


@router.post("/auth/password/reset", status_code=204)
def reset_password(request: Request, payload: Consume):
    return consume(request, "recovery", payload)

"""Same-origin endpoints for supervised WP26 account management."""

from secrets import token_urlsafe
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, Request
from sqlalchemy import text
from starlette.responses import Response

from app import wp24_auth as auth
from app import wp26_accounts as accounts
from app.wp24_routes import correlation
from app.wp25_academic import AcademicError, require_version
from app.wp25_routes import admin_operation, expected_version, idempotent, item_response
from app.wp26_routes import public_record

router = APIRouter(prefix="/api/v1", tags=["Account lifecycle"])


@router.get("/admins")
def admins(request: Request, q: Annotated[str, Query(max_length=150)] = ""):
    def operation(connection, _):
        rows = connection.execute(
            text("""
            SELECT p.id, p.account_id AS "accountId", p.admin_code AS code,
                   p.full_name AS "fullName", p.can_provision AS "canProvision", a.version,
                   a.email_normalized AS email, a.status, b.singleton IS NOT NULL AS bootstrap
            FROM securelab.admin_profile p JOIN securelab.account a ON a.id = p.account_id
            LEFT JOIN securelab.bootstrap_installation b ON b.admin_account_id = a.id
            WHERE strpos(lower(concat_ws(' ', p.admin_code,p.full_name,a.email_normalized)), :q) > 0
            ORDER BY p.admin_code, p.id
        """),
            {"q": q.strip().lower()},
        ).mappings()
        return {"items": [public_record(row) for row in rows]}

    return admin_operation(request, operation)


@router.post("/accounts")
def provision(request: Request, payload: accounts.Provision):
    def operation(connection, actor):
        accounts.require_provisioner(connection, actor)

        def execute():
            row = accounts.provision(connection, payload)
            auth.audit(
                connection,
                "account_provision",
                correlation(request),
                account_id=row["id"],
                actor=actor,
            )
            return {"id": str(row["id"])}

        result = idempotent(connection, request, actor, "account-bind", payload, execute)
        return item_response(accounts.dto(accounts.account(connection, UUID(result["id"]))))

    return admin_operation(request, operation, write=True)


@router.get("/accounts/{id}")
def account(request: Request, id: UUID):
    def operation(connection, actor):
        accounts.require_provisioner(connection, actor)
        return item_response(accounts.dto(accounts.account(connection, id)))

    return admin_operation(request, operation)


@router.put("/accounts/{id}/status")
def account_status(request: Request, id: UUID, payload: accounts.Lifecycle):
    def operation(connection, actor):
        accounts.require_provisioner(connection, actor)
        row = accounts.account(connection, id)
        require_version(row, expected_version(request))
        if not payload.reason.strip():
            raise AcademicError(422, "STATUS_REASON_REQUIRED")
        return item_response(
            accounts.dto(
                accounts.set_status(
                    connection,
                    row,
                    payload.status,
                    correlation(request),
                    actor,
                )
            )
        )

    return admin_operation(request, operation, write=True)


@router.post("/accounts/{id}/activation")
def issue_activation(request: Request, id: UUID):
    def operation(connection, actor):
        accounts.require_provisioner(connection, actor)
        credential = token_urlsafe(32)
        expires = auth.issue_ticket(
            connection,
            kind="activation",
            account_id=id,
            issuer=actor,
            credential=credential,
            correlation=correlation(request),
            lifecycle=True,
        )
        return {"credential": credential, "expiresAt": expires.isoformat()}

    return admin_operation(request, operation, write=True)


@router.delete("/accounts/{id}/activation", status_code=204, response_class=Response)
def revoke_activation(request: Request, id: UUID):
    def operation(connection, actor):
        accounts.require_provisioner(connection, actor)
        accounts.account(connection, id)
        accounts.revoke_tickets(connection, id, auth.clock(connection), activation_only=True)
        auth.audit(
            connection, "activation_revocation", correlation(request), account_id=id, actor=actor
        )
        return Response(status_code=204)

    return admin_operation(request, operation, write=True)


def admin_command(request, payload=None, id=None, delete=False):
    def operation(connection, actor):
        accounts.require_provisioner(connection, actor)
        if id is None:

            def execute():
                result = accounts.save_admin(connection, payload)
                auth.audit(
                    connection,
                    "account_provision",
                    correlation(request),
                    account_id=result["accountId"],
                    actor=actor,
                )
                return {"id": str(result["id"])}

            result = idempotent(connection, request, actor, "admin-create", payload, execute)
            return item_response(
                public_record(accounts.admin_details(connection, UUID(result["id"]))), 201
            )
        expected = expected_version(request)
        if delete:
            account_id = accounts.remove_admin(connection, id, expected)
            auth.audit(
                connection, "admin_remove", correlation(request), account_id=account_id, actor=actor
            )
            return Response(status_code=204)
        result = accounts.save_admin(connection, payload, id, expected)
        auth.audit(
            connection,
            "admin_update",
            correlation(request),
            account_id=result["accountId"],
            actor=actor,
        )
        return item_response(public_record(result))

    return admin_operation(request, operation, write=True)


@router.post("/admins", status_code=201)
def create_admin(request: Request, payload: accounts.AdminInput):
    return admin_command(request, payload)


@router.put("/admins/{id}")
def edit_admin(request: Request, id: UUID, payload: accounts.AdminInput):
    return admin_command(request, payload, id)


@router.delete("/admins/{id}", status_code=204, response_class=Response)
def delete_admin(request: Request, id: UUID):
    return admin_command(request, id=id, delete=True)


@router.put("/admins/{id}/status")
def admin_status(request: Request, id: UUID, payload: accounts.Lifecycle):
    def operation(connection, actor):
        accounts.require_provisioner(connection, actor)
        admin = accounts.admin_details(connection, id)
        require_version(admin, expected_version(request))
        if not payload.reason.strip():
            raise AcademicError(422, "STATUS_REASON_REQUIRED")
        accounts.set_status(
            connection,
            accounts.account(connection, admin["accountId"]),
            payload.status,
            correlation(request),
            actor,
        )
        return item_response(public_record(accounts.admin_details(connection, id)))

    return admin_operation(request, operation, write=True)

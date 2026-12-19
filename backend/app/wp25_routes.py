"""Admin Academic endpoints using the WP24 cookie and request guards."""

import json
import re
from datetime import timedelta
from hashlib import sha256
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, Request
from sqlalchemy import func, or_, select, text
from sqlalchemy.exc import IntegrityError
from starlette.responses import JSONResponse, Response

from app import wp24_auth as auth
from app import wp25_academic as academic
from app.observability import problem
from app.wp23_audit import append_record
from app.wp24_routes import correlation, guarded_session, resolve_session, transact

router = APIRouter(prefix="/api/v1", tags=["Academic"])


def admin_operation(request, action, *, write=False):
    def operation(connection):
        identity = (
            guarded_session(connection, request) if write else resolve_session(connection, request)
        )
        if identity["role"] != "admin" or not auth.admin_profile(
            connection, identity, correlation(request)
        ):
            return problem(request, 403, "ROLE_DENIED", "Administrator access is required.")
        try:
            if write:
                # A failed multi-record command must roll back allocations and attempted writes.
                with connection.begin_nested():
                    return action(connection, identity["id"])
            return action(connection, identity["id"])
        except IntegrityError as failure:
            error = academic.integrity_error(failure)
            if error is None:
                raise
            return problem(
                request,
                error.status_code,
                error.code,
                "Academic constraint rejected the operation.",
            )
        except academic.AcademicError as error:
            return problem(request, error.status_code, error.code, "Academic command rejected.")

    return transact(request, operation)


def audit(connection, request, actor, command, kind, target, evidence=None):
    append_record(
        connection,
        command=command,
        target_kind=kind,
        target_ref=str(target),
        correlation_id=correlation(request),
        actor_account_id=actor,
        actor_role="admin",
        principal_ref="wp25_academic",
        result="success",
        evidence=evidence or {},
    )


def idempotent(connection, request, actor, operation, payload, execute):
    key = request.headers.get("idempotency-key")
    if not key or not re.fullmatch(r"[A-Za-z0-9_.:-]{1,128}", key):
        raise academic.AcademicError(422, "IDEMPOTENCY_KEY_REQUIRED")
    scope = {"principal_scope": str(actor), "operation": operation, "key": key}
    fingerprint = sha256(payload.model_dump_json().encode()).digest()
    now = auth.clock(connection)
    existing = auth.select_one(
        connection,
        """
        SELECT request_digest, result_ref, expires_at FROM securelab.idempotency_record
        WHERE principal_scope = :principal_scope AND operation = :operation AND key = :key
    """,
        **scope,
    )
    if existing:
        if existing["expires_at"] <= now or existing["request_digest"] != fingerprint:
            raise academic.AcademicError(409, "IDEMPOTENCY_CONFLICT")
        return json.loads(existing["result_ref"])
    result = execute()
    connection.execute(
        text("""
        INSERT INTO securelab.idempotency_record
            (principal_scope, operation, key, request_digest, result_ref, finalized_at, expires_at)
        VALUES (:principal_scope, :operation, :key, :digest, :result, :now, :expiry)
    """),
        {
            **scope,
            "digest": fingerprint,
            "result": json.dumps(result),
            "now": now,
            "expiry": now + timedelta(hours=24),
        },
    )
    return result


def expected_version(request):
    version = request.headers.get("if-match", "")
    if not re.fullmatch(r'"[1-9][0-9]{0,17}"', version):
        raise academic.AcademicError(422, "VERSION_REQUIRED")
    return int(version[1:-1])


def item_response(item, status=200):
    return JSONResponse(item, status_code=status, headers={"ETag": f'"{item["version"]}"'})


@router.get("/academic-settings")
def academic_settings(request: Request):
    return admin_operation(
        request, lambda connection, _: academic.academic_period(auth.clock(connection))
    )


@router.get("/academic-settings/class-group-counters")
def list_counters(request: Request):
    def operation(connection, _):
        rows = connection.execute(select(academic.counter)).mappings()
        return {
            "items": [
                {
                    "majorId": str(row["major_id"]),
                    "admissionYear": row["admission_year"],
                    "lastSequence": row["last_sequence"],
                }
                for row in rows
            ]
        }

    return admin_operation(request, operation)


@router.get("/academic/{kind}")
def list_academic(
    request: Request,
    kind: academic.Kind,
    cursor: UUID | None = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
    q: Annotated[str | None, Query(max_length=150)] = None,
):
    table = academic.TABLES[kind]

    def operation(connection, _):
        query = select(table)
        if q and q.strip():
            query = query.where(
                or_(
                    table.c.name.icontains(q.strip(), autoescape=True),
                    table.c.code.icontains(q.strip(), autoescape=True),
                )
            )
        total = connection.scalar(select(func.count()).select_from(table))
        count = (
            connection.scalar(select(func.count()).select_from(query.subquery())) if q else total
        )
        if cursor:
            query = query.where(table.c.id > cursor)
        rows = connection.execute(query.order_by(table.c.id).limit(limit + 1)).mappings().all()
        page = {
            "items": [academic.dto(table, row) for row in rows[:limit]],
            "authorizedCount": total,
            "resultCount": count,
        }
        if len(rows) > limit:
            page["nextCursor"] = str(rows[limit - 1]["id"])
        return page

    return admin_operation(request, operation)


@router.post("/academic/{kind}", status_code=201)
def create_academic(request: Request, kind: academic.Kind, payload: academic.Input):
    def operation(connection, actor):
        def execute():
            item = academic.save(connection, academic.TABLES[kind], payload)
            audit(connection, request, actor, "academic_create", kind, item["id"])
            return item

        return item_response(
            idempotent(connection, request, actor, f"academic-create:{kind}", payload, execute), 201
        )

    return admin_operation(request, operation, write=True)


@router.put("/academic/{kind}/{record_id}")
def update_academic(
    request: Request, kind: academic.Kind, record_id: UUID, payload: academic.Input
):
    def operation(connection, actor):
        item = academic.save(
            connection, academic.TABLES[kind], payload, record_id, expected_version(request)
        )
        audit(
            connection,
            request,
            actor,
            "academic_update",
            kind,
            record_id,
            {"version": item["version"]},
        )
        return item_response(item)

    return admin_operation(request, operation, write=True)


@router.delete("/academic/{kind}/{record_id}", status_code=204, response_class=Response)
def delete_academic(request: Request, kind: academic.Kind, record_id: UUID):
    def operation(connection, actor):
        academic.remove(connection, academic.TABLES[kind], record_id, expected_version(request))
        audit(connection, request, actor, "academic_delete", kind, record_id)
        return Response(status_code=204)

    return admin_operation(request, operation, write=True)


@router.post("/academic-structures", status_code=201)
def create_academic_structure(request: Request, draft: academic.Structure):
    def operation(connection, actor):
        def execute():
            result = academic.save_structure(connection, draft)
            audit(
                connection,
                request,
                actor,
                "academic_structure_create",
                "majors",
                result["major"]["id"],
                {"admissionYear": result["admissionYear"], "groupCount": len(result["groupCodes"])},
            )
            return result

        return JSONResponse(
            idempotent(connection, request, actor, "academic-structure", draft, execute),
            status_code=201,
        )

    return admin_operation(request, operation, write=True)

"""Same-origin import preview and commit using the original roster workflow."""

from fastapi import APIRouter, Request
from pydantic import ValidationError
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import UploadFile
from starlette.exceptions import HTTPException
from starlette.responses import JSONResponse

from app import wp26_import as roster
from app.observability import problem
from app.wp23_audit import append_record
from app.wp24_routes import correlation
from app.wp25_academic import AcademicError
from app.wp25_routes import admin_operation

router = APIRouter(prefix="/api/v1/students/imports", tags=["Student imports"])


@router.post("/preview")
async def preview(request: Request):
    denied = await run_in_threadpool(admin_operation, request, lambda _c, _a: None, write=True)
    if denied is not None:
        return denied
    try:
        async with request.form(max_files=1, max_fields=3, max_part_size=2048) as form:
            if len(form.multi_items()) != len(form) or set(form) - {
                "file",
                "majorId",
                "admissionYear",
                "classGroupId",
            }:
                return problem(request, 422, "INVALID_REQUEST", "Invalid import fields.")
            scope = roster.Scope.model_validate({key: form[key] for key in form if key != "file"})
            upload = form.get("file")
            if not isinstance(upload, UploadFile) or not upload.filename:
                return problem(request, 422, "INVALID_REQUEST", "Upload one roster file.")
            data = await upload.read(roster.FILE_LIMIT + 1)
            table = await run_in_threadpool(roster.read, data, upload.filename)
    except (ValidationError, HTTPException, ValueError):
        return problem(request, 422, "INVALID_REQUEST", "Invalid import fields.")
    except AcademicError as failure:
        return problem(request, failure.status_code, failure.code, "The roster could not be read.")

    return await run_in_threadpool(
        admin_operation,
        request,
        lambda connection, actor: roster.preview(
            connection, actor, scope, table, roster.digest_file(data)
        ),
        write=True,
    )


@router.post("/commit", status_code=201)
def commit(request: Request, payload: roster.Commit):
    def operation(connection, actor):
        result, written = roster.commit(connection, actor, payload)
        if written:
            append_record(
                connection,
                command="student_master_import",
                correlation_id=correlation(request),
                target_kind="import_batch",
                target_ref=str(payload.reviewToken),
                actor_account_id=actor,
                actor_role="admin",
                principal_ref="wp26_masters",
                result="success",
                evidence={"count": result["count"]},
            )
        return JSONResponse(result, status_code=201)

    return admin_operation(request, operation, write=True)

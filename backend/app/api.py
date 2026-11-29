from typing import Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel

from app.observability import Problem, problem

router = APIRouter(prefix="/health", tags=["Foundation health"])
FUTURE_API_PREFIX = "/api/v1"
api_v1 = APIRouter(prefix=FUTURE_API_PREFIX)


class Liveness(BaseModel):
    status: Literal["ok"]


class Readiness(BaseModel):
    status: Literal["ready"]


@router.get("/live", response_model=Liveness)
async def live() -> Liveness:
    return Liveness(status="ok")


@router.get(
    "/ready",
    response_model=Readiness,
    responses={
        503: {
            "description": "The configured database is unavailable.",
            "content": {"application/problem+json": {"schema": Problem.model_json_schema()}},
        },
    },
)
async def ready(request: Request):
    if await request.app.state.readiness.check():
        return Readiness(status="ready")
    return problem(request, 503, "DEPENDENCY_UNAVAILABLE", "The service is not ready.")

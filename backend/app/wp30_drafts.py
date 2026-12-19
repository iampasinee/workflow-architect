"""Store private wizard drafts without creating an exam, reservation or participant record."""

from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Query, Request, Response
from pydantic import BaseModel, ConfigDict, Field, JsonValue, TypeAdapter, model_validator
from sqlalchemy import text

from app import wp28_rosters as rosters
from app.wp23_audit import append_record
from app.wp24_auth import select_one
from app.wp24_routes import correlation
from app.wp25_academic import AcademicError, require_version
from app.wp25_routes import expected_version, idempotent, item_response
from app.wp26_routes import public_record
from app.wp28_roster_routes import scoped_operation, scoped_section

router = APIRouter(prefix="/api/v1/exam-drafts", tags=["Examination drafts"])

TextField = Annotated[str, Field(max_length=2048)]
Extension = Annotated[str, Field(pattern=r"^\.[a-z0-9]{1,20}$")]


class Layout(BaseModel):
    model_config = ConfigDict(extra="forbid")
    firstRow: int = Field(strict=True, ge=1, le=100)
    rows: int = Field(strict=True, ge=1, le=100)
    columns: int = Field(strict=True, ge=1, le=100)


class ExactFileCount(BaseModel):
    model_config = ConfigDict(extra="forbid")
    mode: Literal["exact"]
    count: int = Field(strict=True, ge=1, le=9007199254740991)


class ExactQuestionPolicy(BaseModel):
    model_config = ConfigDict(extra="forbid")
    questionNumber: int = Field(strict=True, ge=1)
    fileCount: ExactFileCount
    extensionMode: Literal["inherit_global", "custom_allow_list"] | None = None
    allowedExtensions: list[Extension] = Field(default_factory=list)

    def effective_extensions(self, global_extensions: set[str] | None) -> set[str] | None:
        mode = self.extensionMode or "custom_allow_list"
        if mode == "inherit_global":
            return global_extensions
        custom = set(self.allowedExtensions)
        if not custom:
            raise ValueError("Custom question extensions are required.")
        if global_extensions is not None and not custom <= global_extensions:
            raise ValueError("Custom question extensions must be in the global allowlist.")
        return custom


exact_questions = TypeAdapter(list[ExactQuestionPolicy])


class DraftState(BaseModel):
    """Partial inputs from the wizard. Publication must validate the complete policy separately."""

    model_config = ConfigDict(extra="forbid")
    sectionId: UUID | Literal[""] | None = None
    courseId: UUID | Literal[""] | None = None
    sectionNo: str = Field(default="", max_length=12)
    roomId: UUID | Literal[""] | None = None
    examName: str = Field(default="", max_length=160)
    examType: Literal["midterm", "final", "lab", "quiz", "other"] | None = None
    examDate: str = Field(default="", pattern=r"^(\d{4}-\d{2}-\d{2})?$")
    startTime: str = Field(default="", pattern=r"^((?:[01]\d|2[0-3]):[0-5]\d)?$")
    endTime: str = Field(default="", pattern=r"^((?:[01]\d|2[0-3]):[0-5]\d)?$")
    format: Literal["online", "offline"] | None = None
    participantMode: Literal["all", "manual", "import"] | None = None
    importedStudentIds: list[UUID] = Field(default_factory=list, max_length=2500)
    layout: Layout | None = None
    questionCount: int | None = Field(default=None, strict=True, ge=0, le=500)
    questionRequirements: list[dict[str, JsonValue]] = Field(default_factory=list, max_length=500)
    extensionMode: Literal["allow_all", "allow_list"] | None = None
    questionPolicyEnabled: bool | None = None
    acceptedExtensions: list[Extension] = Field(default_factory=list)
    maxSizeMb: float | None = Field(default=None, ge=0)
    filenamePattern: TextField = ""
    requiredFileCount: int | None = Field(default=None, strict=True, ge=0, le=2500)
    instructions: str = Field(default="", max_length=16000)
    rules: list[dict[str, JsonValue]] = Field(default_factory=list, max_length=100)
    policy: dict[str, JsonValue] = Field(default_factory=dict, max_length=12)

    @model_validator(mode="after")
    def validate_file_policy(self):
        if self.extensionMode is None:
            if self.questionPolicyEnabled is not None:
                raise ValueError("A question policy toggle requires an explicit extension mode.")
            return self
        if len(set(self.acceptedExtensions)) != len(self.acceptedExtensions):
            raise ValueError("Duplicate global extensions.")
        if self.maxSizeMb is not None and self.maxSizeMb > 500:
            raise ValueError("Maximum file size exceeds the supported limit.")
        rows = exact_questions.validate_python(self.questionRequirements)
        if any(
            row.extensionMode is None and "allowedExtensions" not in row.model_fields_set
            for row in rows
        ):
            raise ValueError("Question extensions require a mode or a historical allowlist.")
        numbers = {row.questionNumber for row in rows}
        if len(numbers) != len(rows) or (numbers and max(numbers) > (self.questionCount or 0)):
            raise ValueError("Duplicate or out-of-range question number.")
        if any(len(set(row.allowedExtensions)) != len(row.allowedExtensions) for row in rows):
            raise ValueError("Duplicate question extensions.")
        return self

    def effective_final_file_policy(self) -> dict[int, set[str] | None]:
        """Validate a complete WP30 file policy within the snapshot being finalized."""
        if self.extensionMode is None:
            raise ValueError("A finalized WP30 policy requires an explicit global mode.")
        if not self.questionCount or self.maxSizeMb is None or not 1 <= self.maxSizeMb <= 500:
            raise ValueError("Question count and maximum file size are required.")
        global_extensions = (
            None if self.extensionMode == "allow_all" else set(self.acceptedExtensions)
        )
        if global_extensions == set():
            raise ValueError("Global allowlist must not be empty.")
        if not self.questionPolicyEnabled:
            return dict.fromkeys(range(1, self.questionCount + 1), global_extensions)
        rows = exact_questions.validate_python(self.questionRequirements)
        if len(rows) != self.questionCount:
            raise ValueError("All questions require a file policy.")
        return {row.questionNumber: row.effective_extensions(global_extensions) for row in rows}


class DraftInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    state: DraftState


DRAFT = """
SELECT id,teacher_id AS "teacherId",payload AS state,schema_version AS "schemaVersion",
       version,updated_at AS "updatedAt"
FROM securelab.exam_draft
"""


def owner(teacher_id):
    if teacher_id is None:
        raise AcademicError(403, "ROLE_DENIED")
    return teacher_id


def draft(connection, id, teacher_id, *, lock=False):
    result = select_one(
        connection,
        DRAFT + " WHERE id=:id AND teacher_id=:teacher" + (" FOR UPDATE" if lock else ""),
        id=id,
        teacher=teacher_id,
    )
    if result is None:
        raise AcademicError(404, "EXAM_DRAFT_NOT_FOUND")
    return result


def public_draft(row):
    return {**public_record(row), "updatedAt": row["updatedAt"].isoformat()}


def audit(connection, request, actor, command, target):
    append_record(
        connection,
        command=command,
        target_kind="exam_draft",
        target_ref=str(target),
        correlation_id=correlation(request),
        actor_account_id=actor["id"],
        actor_role=actor["role"],
        principal_ref="wp30_exam_drafts",
        result="success",
        evidence={},
    )


def validate_links(connection, state, teacher):
    if state.sectionId:
        section = scoped_section(connection, state.sectionId, teacher)
        rosters.require_active(section)
        if state.courseId and state.courseId != section["course_id"]:
            raise AcademicError(422, "EXAM_DRAFT_SECTION_MISMATCH")
        if state.importedStudentIds and (
            not set(state.importedStudentIds) <= rosters.membership(connection, state.sectionId)
            or not set(state.importedStudentIds)
            <= rosters.active_students(connection, state.importedStudentIds)
        ):
            raise AcademicError(422, "EXAM_DRAFT_ROSTER_MISMATCH")
    elif state.importedStudentIds:
        raise AcademicError(422, "EXAM_DRAFT_SECTION_REQUIRED")
    elif state.courseId and not connection.scalar(
        text("""
        SELECT EXISTS (
            SELECT FROM securelab.section_teacher t
            JOIN securelab.section s ON s.id=t.section_id AND s.status='active'
            JOIN securelab.course_period p ON p.id=s.period_id
            JOIN securelab.course c ON c.id=p.course_id AND c.status='active'
            WHERE c.id=:course AND t.teacher_id=:teacher)
    """),
        {"course": state.courseId, "teacher": teacher},
    ):
        raise AcademicError(404, "SECTION_NOT_FOUND")
    if state.roomId and not connection.scalar(
        text("SELECT EXISTS(SELECT FROM securelab.exam_room WHERE id=:id)"),
        {"id": state.roomId},
    ):
        raise AcademicError(422, "ROOM_NOT_FOUND")


@router.get("")
def list_drafts(
    request: Request,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    afterId: UUID | None = None,
):
    def operation(connection, _actor, teacher):
        owner(teacher)
        args = {"teacher": teacher, "limit": limit + 1}
        query = DRAFT + " WHERE teacher_id=:teacher"
        if afterId:
            args.update(id=afterId, after=draft(connection, afterId, teacher)["updatedAt"])
            query += " AND (updated_at,id)<(:after,:id)"
        query += " ORDER BY updated_at DESC,id DESC LIMIT :limit"
        rows = connection.execute(text(query), args).mappings().all()
        return {
            "items": [public_draft(row) for row in rows[:limit]],
            "nextId": str(rows[limit - 1]["id"]) if len(rows) > limit else None,
        }

    return scoped_operation(request, operation)


@router.post("", status_code=201)
def create_draft(request: Request, payload: DraftInput):
    def operation(connection, actor, teacher):
        owner(teacher)

        def execute():
            validate_links(connection, payload.state, teacher)
            id = uuid4()
            connection.execute(
                text("""
                INSERT INTO securelab.exam_draft (id,teacher_id,payload,schema_version)
                VALUES (:id,:teacher,CAST(:payload AS jsonb),1)
            """),
                {"id": id, "teacher": teacher, "payload": payload.state.model_dump_json()},
            )
            audit(connection, request, actor, "exam_draft_create", id)
            return {"id": str(id)}

        item = idempotent(connection, request, actor["id"], "exam_draft_create", payload, execute)
        return item_response(public_draft(draft(connection, UUID(item["id"]), teacher)), 201)

    return scoped_operation(request, operation, write=True)


@router.get("/{id}")
def get_draft(request: Request, id: UUID):
    def operation(connection, _actor, teacher):
        return item_response(public_draft(draft(connection, id, owner(teacher))))

    return scoped_operation(request, operation)


@router.get("/{id}/file-policy-preview")
def preview_file_policy(request: Request, id: UUID):
    """Resolve the saved draft version before promotion creates any exam records."""

    def operation(connection, _actor, teacher):
        item = draft(connection, id, owner(teacher))
        require_version(item, expected_version(request))
        try:
            state = DraftState.model_validate(item["state"])
            extensions = state.effective_final_file_policy()
        except ValueError as error:
            raise AcademicError(422, "EXAM_DRAFT_FILE_POLICY_INVALID") from error
        counts = (
            {
                row.questionNumber: row.fileCount.count
                for row in exact_questions.validate_python(state.questionRequirements)
            }
            if state.questionPolicyEnabled
            else {}
        )
        return item_response(
            {
                "id": str(id),
                "version": item["version"],
                "maxSizeMb": state.maxSizeMb,
                "questions": [
                    {
                        "questionNumber": number,
                        "exactCount": counts.get(number),
                        "extensionMode": "allow_all" if allowed is None else "allow_list",
                        "allowedExtensions": sorted(allowed) if allowed is not None else [],
                    }
                    for number, allowed in sorted(extensions.items())
                ],
            }
        )

    return scoped_operation(request, operation)


@router.put("/{id}")
def update_draft(request: Request, id: UUID, payload: DraftInput):
    def operation(connection, actor, teacher):
        require_version(draft(connection, id, owner(teacher), lock=True), expected_version(request))
        validate_links(connection, payload.state, teacher)
        connection.execute(
            text("""
            UPDATE securelab.exam_draft SET payload=CAST(:payload AS jsonb),version=version+1,
                updated_at=clock_timestamp() WHERE id=:id
        """),
            {"id": id, "payload": payload.state.model_dump_json()},
        )
        audit(connection, request, actor, "exam_draft_update", id)
        return item_response(public_draft(draft(connection, id, teacher)))

    return scoped_operation(request, operation, write=True)


@router.delete("/{id}")
def delete_draft(request: Request, id: UUID):
    def operation(connection, actor, teacher):
        require_version(draft(connection, id, owner(teacher), lock=True), expected_version(request))
        connection.execute(text("DELETE FROM securelab.exam_draft WHERE id=:id"), {"id": id})
        audit(connection, request, actor, "exam_draft_delete", id)
        return Response(status_code=204)

    return scoped_operation(request, operation, write=True)

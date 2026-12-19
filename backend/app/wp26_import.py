"""Bounded text-table roster parsing and atomic preview/commit."""

import csv
import re
import warnings
from hashlib import sha256
from io import BytesIO, StringIO
from pathlib import PurePath
from uuid import UUID
from zipfile import BadZipFile, ZipFile

from defusedxml.common import DefusedXmlException
from openpyxl import load_workbook
from openpyxl.utils.exceptions import InvalidFileException
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from pypdf import PdfReader
from pypdf.errors import PdfReadError
from sqlalchemy import text

from app import wp26_masters as masters
from app.import_batches import finalize_review, get_review, store_preview
from app.wp23_models import department, faculty, major
from app.wp25_academic import AcademicError, get, group

FILE_LIMIT = 10 * 1024 * 1024
ROW_LIMIT = 2500
PDF_COLUMNS = ["student_id", "email", "full_name"]
COLUMNS = {
    "studentCode": {"studentcode", "studentid", "เลขประจำตัวนักศึกษา", "รหัสนักศึกษา"},
    "email": {"email", "อีเมล", "อีเมล์"},
    "fullName": {"fullname", "ชื่อสกุล", "ชื่อนามสกุล"},
    "admissionYear": {"admissionyear", "ปีที่เข้าศึกษา"},
}


class Scope(BaseModel):
    model_config = ConfigDict(extra="forbid")
    majorId: UUID
    admissionYear: int = Field(ge=2500, le=2999)
    classGroupId: UUID | None = None


class Commit(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reviewToken: UUID = Field(repr=False)
    digest: str = Field(pattern=r"^[a-f0-9]{64}$")


def bounded(rows):
    items = []
    for row in rows:
        values = ["" if value is None else str(value) for value in row]
        if any(value.strip() for value in values):
            if len(values) > 24 or any(len(value) > 512 for value in values):
                raise AcademicError(422, "INVALID_IMPORT_TABLE")
            items.append(values)
        if len(items) > ROW_LIMIT + 1:
            raise AcademicError(422, "IMPORT_LIMIT_EXCEEDED")
    return items


def spreadsheet(data, *, preserve_types=False):
    with ZipFile(BytesIO(data)) as archive:
        files = archive.infolist()
        if len(files) > 256 or sum(file.file_size for file in files) > 32 * 1024 * 1024:
            raise AcademicError(422, "IMPORT_LIMIT_EXCEEDED")
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", UserWarning)
        book = load_workbook(BytesIO(data), read_only=True, data_only=False, keep_links=False)
    try:
        sheet = book.worksheets[0]
        # Dimension metadata can under-report cells. Use the streamed content instead.
        sheet.reset_dimensions()
        rows = []
        for row in sheet.iter_rows(max_col=25):
            if any(cell.data_type in ("f", "e") for cell in row):
                raise AcademicError(422, "INVALID_IMPORT_TABLE")
            cells = []
            for cell in row:
                value = cell.value
                if type(value) is int and re.fullmatch(r"0{1,20}", cell.number_format or ""):
                    value = str(value).zfill(len(cell.number_format))
                cells.append(value)
            if cells[-1] is not None:
                raise AcademicError(422, "INVALID_IMPORT_TABLE")
            rows.append(cells[:-1])
            if len(rows) > ROW_LIMIT + 1:
                raise AcademicError(422, "IMPORT_LIMIT_EXCEEDED")
        normalized = bounded(rows)
        if preserve_types:
            filled = []
            for row in rows:
                end = next((i for i in range(len(row) - 1, -1, -1) if row[i] is not None), None)
                if end is not None:
                    filled.append(row[: end + 1])
            return filled
        return normalized
    finally:
        book.close()


def pdf_table(data):
    reader = PdfReader(BytesIO(data), strict=True)
    if reader.is_encrypted:
        raise AcademicError(422, "INVALID_IMPORT_TABLE")
    rows = [PDF_COLUMNS]
    for index, page in enumerate(reader.pages):
        if index >= 50:
            raise AcademicError(422, "IMPORT_LIMIT_EXCEEDED")
        content = page.get_contents()
        if content is not None and len(content.get_data()) > 2 * 1024 * 1024:
            raise AcademicError(422, "IMPORT_LIMIT_EXCEEDED")
        previous = len(rows)
        for line in page.extract_text(extraction_mode="layout").splitlines():
            line = line.strip()
            if not re.match(r"^\d+(?:\s|$)|^\d{4}", line) and "@" not in line:
                continue
            match = re.fullmatch(r"(?:\d+\s+)?([0-9-]{10,20})\s+(\S+@\S+)\s+(.+)", line)
            if not match:
                raise AcademicError(422, "INVALID_IMPORT_TABLE")
            rows.append(list(match.groups()))
            if len(rows) > ROW_LIMIT + 1:
                raise AcademicError(422, "IMPORT_LIMIT_EXCEEDED")
        if previous == len(rows):
            raise AcademicError(422, "PDF_TEXT_TABLE_REQUIRED")
    if len(rows) == 1:
        raise AcademicError(422, "PDF_TEXT_TABLE_REQUIRED")
    return bounded(rows)


def read(data, filename, *, code_only=False):
    if not data or len(data) > FILE_LIMIT:
        raise AcademicError(413, "IMPORT_FILE_SIZE")
    suffix = PurePath(filename).suffix.lower()
    if code_only and suffix != ".csv":
        raise AcademicError(415, "IMPORT_FORMAT_UNSUPPORTED")
    try:
        if suffix == ".csv":
            decoded = data.decode("utf-8-sig")
            if "\0" in decoded:
                raise AcademicError(422, "INVALID_IMPORT_TABLE")
            table = bounded(csv.reader(StringIO(decoded, newline=""), strict=True))
        elif suffix == ".xlsx":
            table = spreadsheet(data)
        elif suffix == ".pdf":
            table = pdf_table(data)
        else:
            raise AcademicError(415, "IMPORT_FORMAT_UNSUPPORTED")
    except (
        UnicodeError,
        csv.Error,
        BadZipFile,
        InvalidFileException,
        DefusedXmlException,
        PdfReadError,
        ValueError,
        KeyError,
        IndexError,
        TypeError,
        OSError,
        RecursionError,
    ):
        raise AcademicError(422, "INVALID_IMPORT_TABLE") from None
    if len(table) < 2:
        raise AcademicError(422, "EMPTY_IMPORT")
    header = [re.sub(r"[\s_-]", "", cell.lower()) for cell in table[0]]
    mapping = {
        field: next((i for i, value in enumerate(header) if value in aliases), None)
        for field, aliases in COLUMNS.items()
    }
    if (
        mapping["email"] is None
        and mapping["studentCode"] == 1
        and mapping["fullName"] == 3
        and not header[2]
    ):
        mapping["email"] = 2
    required = ("studentCode",) if code_only else ("studentCode", "email", "fullName")
    if any(mapping[field] is None for field in required):
        raise AcademicError(422, "IMPORT_HEADERS_REQUIRED")
    return [
        {
            "line": i,
            **{
                field: row[index].strip() if index is not None and index < len(row) else ""
                for field, index in mapping.items()
            },
        }
        for i, row in enumerate(table[1:], 2)
    ]


def inspect_scope(connection, scope):
    masters.student_scope(connection, scope, None)
    program = get(connection, major, scope.majorId)
    branch = get(connection, department, program["department_id"])
    school = get(connection, faculty, branch["faculty_id"])
    cohort = get(connection, group, scope.classGroupId)
    return [row["version"] for row in (school, branch, program, cohort) if row]


def review(connection, scope, rows, *, reuse_existing_outside_scope=False):
    structure = inspect_scope(connection, scope)
    normalized = [
        {
            **row,
            "studentCode": row["studentCode"].replace("-", ""),
            "email": row["email"].lower(),
            "fullName": " ".join(row["fullName"].split()),
        }
        for row in rows
    ]
    codes = {row["studentCode"] for row in normalized}
    emails = {row["email"] for row in normalized}
    existing = (
        connection.execute(
            text("""
        SELECT id, student_code, full_name, email_normalized, admission_year, major_id,
               class_group_id, account_id, version
        FROM securelab.student_profile
        WHERE student_code = ANY(:codes) OR email_normalized = ANY(:emails)
    """),
            {"codes": list(codes), "emails": list(emails)},
        )
        .mappings()
        .all()
    )
    accounts = (
        connection.execute(
            text("""
        SELECT id, email_normalized, version FROM securelab.account
        WHERE email_normalized = ANY(:emails)
    """),
            {"emails": list(emails)},
        )
        .mappings()
        .all()
    )
    by_code = {row["student_code"]: row for row in existing}
    by_email = {row["email_normalized"]: row for row in accounts}
    variants = {}
    email_codes = {}
    for row in normalized:
        variants.setdefault(row["studentCode"], set()).add(
            (
                row["email"],
                row["fullName"],
                row["admissionYear"] or str(scope.admissionYear),
            )
        )
        email_codes.setdefault(row["email"], set()).add(row["studentCode"])
    result, new_students, seen = [], [], set()
    for row in normalized:
        code, email = row["studentCode"], row["email"]
        record = by_code.get(code)
        account = by_email.get(email)
        status = "NEW_VALID"
        if (
            (code and len(variants[code]) > 1)
            or (email and len(email_codes[email]) > 1)
            or (
                record
                and (record["email_normalized"] != email or record["full_name"] != row["fullName"])
            )
            or (account and (not record or record["account_id"] != account["id"]))
        ):
            status = "IDENTITY_CONFLICT"
        elif code and code in seen:
            status = "DUPLICATE_IN_FILE"
        else:
            try:
                payload = masters.StudentInput(
                    code=code,
                    email=email,
                    fullName=row["fullName"],
                    **scope.model_dump(),
                )
            except ValidationError:
                status = "INVALID_ROW"
            if (
                not re.fullmatch(r"[0-9]{10,15}", code)
                or email != f"s{code}@email.kmutnb.ac.th"
                or len(row["fullName"].split()) < 2
            ):
                status = "INVALID_ROW"
            if status != "INVALID_ROW":
                expected_year = record["admission_year"] if record else 2500 + int(code[:2])
                compare_year = (
                    expected_year
                    if record and reuse_existing_outside_scope
                    else (scope.admissionYear)
                )
                if expected_year != compare_year or (
                    row["admissionYear"] and row["admissionYear"] != str(compare_year)
                ):
                    status = "ADMISSION_YEAR_CONFLICT"
                elif record:
                    status = (
                        "EXISTING_MATCH"
                        if (
                            reuse_existing_outside_scope
                            or (
                                record["major_id"] == scope.majorId
                                and (
                                    not scope.classGroupId
                                    or record["class_group_id"] == scope.classGroupId
                                )
                            )
                        )
                        else "IDENTITY_CONFLICT"
                    )
                else:
                    new_students.append(payload)
        seen.add(code)
        result.append(
            {
                **row,
                "status": status,
                "errorCode": None
                if status
                in (
                    "NEW_VALID",
                    "EXISTING_MATCH",
                    "DUPLICATE_IN_FILE",
                )
                else status,
            }
        )
    fingerprint = {
        "scope": scope.model_dump(mode="json"),
        "structure": structure,
        "students": sorted([str(row["id"]), row["version"]] for row in existing),
        "accounts": sorted([str(row["id"]), row["version"]] for row in accounts),
    }
    return result, new_students, fingerprint


def preview(connection, actor, scope, rows, digest):
    result, _, fingerprint = review(connection, scope, rows)
    valid = not any(row["errorCode"] for row in result)
    return {
        **store_preview(connection, actor, "student_master", rows, fingerprint, digest, valid),
        "rows": result,
    }


def commit(connection, actor, payload):
    batch = get_review(connection, actor, "student_master", payload)
    saved = batch["dependency_versions"]
    if batch["state"] == "committed":
        return saved, False
    try:
        review_rows, new_students, current = review(
            connection,
            Scope(**saved["scope"]),
            batch["normalized_rows"],
        )
    except AcademicError:
        raise AcademicError(409, "STALE_IMPORT_PREVIEW") from None
    if current != saved or any(row["errorCode"] for row in review_rows):
        raise AcademicError(409, "STALE_IMPORT_PREVIEW")
    ids = [str(masters.save(connection, "student", person)) for person in new_students]
    result = {"createdIds": ids, "count": len(ids)}
    finalize_review(connection, payload.reviewToken, result)
    return result, True


def digest_file(data):
    return sha256(data).digest()

"""Review and commit Section roster batches against the same membership as individual writes."""

import re

from sqlalchemy import text

from app import wp26_import as files
from app import wp26_masters as masters
from app import wp28_rosters as rosters
from app.import_batches import finalize_review, get_review, store_preview
from app.wp25_academic import AcademicError

KIND = "section_roster"


def lookup(connection, rows):
    codes = {row["studentCode"].replace("-", "") for row in rows}
    return {
        row["student_code"]: row
        for row in connection.execute(
            text("""
            SELECT id,student_code,email_normalized,full_name,status,admission_year,version
            FROM securelab.student_profile WHERE student_code=ANY(:codes)
        """),
            {"codes": list(codes)},
        ).mappings()
    }


def existing_review(rows, directory, *, teacher_only):
    normalized = [
        {
            **row,
            "studentCode": row["studentCode"].replace("-", ""),
            "email": row["email"].lower(),
            "fullName": " ".join(row["fullName"].split()),
        }
        for row in rows
    ]
    variants, seen = {}, set()
    for row in normalized:
        variants.setdefault(row["studentCode"], set()).add(
            (row["email"], row["fullName"], row["admissionYear"])
        )
    for row in normalized:
        code = row["studentCode"]
        student = directory.get(code)
        error, status = None, "EXISTING_MATCH"
        if not re.fullmatch(r"[0-9]{10,15}", code):
            error = "INVALID_ROW"
        elif not teacher_only and (not row["email"] or len(row["fullName"].split()) < 2):
            error = "INVALID_ROW"
        elif (
            len(variants[code]) > 1
            or (row["email"] and row["email"] != f"s{code}@email.kmutnb.ac.th")
            or student
            and (
                row["fullName"]
                and row["fullName"] != student["full_name"]
                or row["admissionYear"]
                and row["admissionYear"] != str(student["admission_year"])
            )
        ):
            error = "IDENTITY_CONFLICT"
        elif code in seen:
            status = "DUPLICATE_IN_FILE"
        elif not student:
            error = "STUDENT_NOT_FOUND" if teacher_only else "IMPORT_ACADEMIC_SCOPE_REQUIRED"
        seen.add(code)
        yield {**row, "status": error or status, "errorCode": error}


def prospective_conflict(connection, section, scope):
    return connection.scalar(
        text("""
        SELECT EXISTS (
            SELECT FROM securelab.section_cohort c
            JOIN securelab.section s ON s.id=c.section_id
            WHERE s.period_id=:period AND s.id<>:section AND s.roster_status='configured'
              AND c.major_id=:major AND c.admission_year=:year AND (
                  NOT EXISTS(SELECT FROM securelab.section_cohort_group g WHERE g.cohort_id=c.id)
                  OR EXISTS(SELECT FROM securelab.section_cohort_group g
                            WHERE g.cohort_id=c.id AND g.class_group_id=:group)))
    """),
        {
            "period": section["period_id"],
            "section": section["id"],
            "major": scope.majorId,
            "year": scope.admissionYear,
            "group": scope.classGroupId,
        },
    )


def review(connection, section, rows, scope, *, teacher_only):
    rosters.require_active(section)
    directory = lookup(connection, rows)
    if scope is None:
        preview = list(existing_review(rows, directory, teacher_only=teacher_only))
        new_students, academic_snapshot = [], None
    else:
        preview, new_students, academic_snapshot = files.review(
            connection, scope, rows, reuse_existing_outside_scope=True
        )
    members = rosters.membership(connection, section["id"])
    effects = rosters.overrides(connection, section["id"])
    conflicts = rosters.conflicting_students(
        connection, section, {row["id"] for row in directory.values()}
    )
    new_conflict = bool(new_students) and prospective_conflict(connection, section, scope)
    additions = []
    for row in preview:
        if row["errorCode"] or row["status"] == "DUPLICATE_IN_FILE":
            continue
        student = directory.get(row["studentCode"])
        if student is None:
            row["status"] = "SECTION_MEMBERSHIP_CONFLICT" if new_conflict else "NEW_VALID"
            row["errorCode"] = "SECTION_MEMBERSHIP_CONFLICT" if new_conflict else None
            continue
        student_id = student["id"]
        if not teacher_only and effects.get(student_id) == "exclude":
            row["errorCode"] = "SECTION_MEMBER_EXCLUDED"
        elif student_id in conflicts:
            row["errorCode"] = "SECTION_MEMBERSHIP_CONFLICT"
        elif student_id in members:
            row["status"] = "EXISTING_MEMBERSHIP"
        elif student["status"] != "active":
            row["errorCode"] = "INVALID_ROSTER_STUDENT"
        else:
            row["status"] = "ELIGIBLE"
            additions.append(student_id)
        if row["errorCode"]:
            row["status"] = row["errorCode"]

    snapshot = {
        "sectionId": str(section["id"]),
        "version": section["version"],
        "academic": academic_snapshot,
        "teacherOnly": teacher_only,
        "students": sorted([str(row["id"]), row["version"]] for row in directory.values()),
        "rowStates": [row["status"] for row in preview],
    }
    return preview, new_students, additions, snapshot


def preview(connection, actor, section, rows, scope, digest, *, teacher_only):
    result, _, _, snapshot = review(connection, section, rows, scope, teacher_only=teacher_only)
    valid = not any(row["errorCode"] for row in result)
    return {
        **store_preview(connection, actor, KIND, rows, snapshot, digest, valid),
        "rows": result,
    }


def commit(connection, actor, section, payload, *, teacher_only):
    batch = get_review(connection, actor, KIND, payload)
    saved = batch["dependency_versions"]
    if saved["sectionId"] != str(section["id"]):
        raise AcademicError(409, "IMPORT_REVIEW_REQUIRED")
    if batch["state"] == "committed":
        return {"created": saved["created"], "enrolled": saved["enrolled"]}, False
    if saved["teacherOnly"] != teacher_only:
        raise AcademicError(409, "IMPORT_REVIEW_REQUIRED")
    scope = files.Scope(**saved["academic"]["scope"]) if saved["academic"] is not None else None
    try:
        rows, new_students, additions, current = review(
            connection, section, batch["normalized_rows"], scope, teacher_only=teacher_only
        )
    except AcademicError:
        raise AcademicError(409, "STALE_IMPORT_PREVIEW") from None
    if current != saved or any(row["errorCode"] for row in rows):
        raise AcademicError(409, "STALE_IMPORT_PREVIEW")

    created = [masters.save(connection, "student", person) for person in new_students]
    rosters.require_no_conflicts(connection, section, created)
    members = rosters.membership(connection, section["id"])
    wanted = [*additions, *(student for student in created if student not in members)]
    if wanted:
        rosters.change_members(connection, section, wanted, adding=True)
    elif created:
        rosters.bump(connection, section["id"])
    result = {"created": len(created), "enrolled": len(created) + len(additions)}
    finalize_review(connection, payload.reviewToken, {**result, "sectionId": str(section["id"])})
    return result, True

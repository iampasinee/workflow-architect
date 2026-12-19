import re
from uuid import NAMESPACE_URL, uuid4, uuid5

from argon2 import PasswordHasher
from argon2.profiles import RFC_9106_LOW_MEMORY
from sqlalchemy import and_, func, or_, select

from app.wp23_audit import append_event, lock_writes
from app.wp23_models import (
    account,
    admin_profile,
    bootstrap_installation,
    department,
    faculty,
    floor,
    major,
    password_credential,
    physical_room,
)

HASHER = PasswordHasher.from_parameters(RFC_9106_LOW_MEMORY)
IT_NAME = "สาขาวิชาเทคโนโลยีสารสนเทศ"
NETWORK_NAME = "สาขาวิชาวิศวกรรมสารสนเทศและเครือข่าย"
ROOM_CODES = ("B4-01A", "B4-01B", "B4-08", "B4-09", "B4-11", "B4-13", "B4-16")


def validate_password(password):
    if (
        not 8 <= len(password.encode("utf-16-le")) // 2 <= 256
        or password != password.strip()
        or not re.search(r"[A-Za-z]", password)
        or not re.search(r"[0-9]", password)
    ):
        raise ValueError("Use 8 to 256 characters, a letter, a digit and no outer whitespace.")


def validate_identity(email, admin_code, full_name):
    email = email.strip().lower()
    admin_code = admin_code.strip()
    full_name = full_name.strip()
    if (
        len(email) > 254
        or re.fullmatch(r"[^@\s]+@itm\.kmutnb\.ac\.th", email) is None
        or not 1 <= len(admin_code) <= 80
        or not 1 <= len(full_name) <= 200
        or any(ord(char) < 32 for char in email + admin_code + full_name)
    ):
        raise ValueError("Enter a valid institutional email, Admin Code and full name.")
    return email, admin_code, full_name


def bootstrap(connection, *, email, admin_code, full_name, password, correlation_id):
    email, admin_code, full_name = validate_identity(email, admin_code, full_name)
    validate_password(password)
    lock_writes(connection)
    if connection.scalar(select(bootstrap_installation.c.singleton)) is not None:
        return False
    if connection.scalar(select(account.c.id).limit(1)) is not None:
        raise RuntimeError("Database already has account records and no bootstrap marker.")
    identifier = uuid4()
    now = connection.scalar(select(func.clock_timestamp()))
    connection.execute(
        account.insert().values(
            id=identifier,
            email_normalized=email,
            role="admin",
            status="active",
            created_at=now,
        )
    )
    connection.execute(
        admin_profile.insert().values(
            id=uuid4(),
            account_id=identifier,
            account_role="admin",
            admin_code=admin_code,
            full_name=full_name,
            provisioned_at=now,
            can_provision=True,
        )
    )
    connection.execute(
        password_credential.insert().values(
            account_id=identifier,
            password_hash=HASHER.hash(password),
            changed_at=now,
        )
    )
    connection.execute(
        bootstrap_installation.insert().values(
            singleton=1,
            admin_account_id=identifier,
            created_at=now,
        )
    )
    append_event(
        connection,
        command="bootstrap_admin",
        target_ref=identifier,
        correlation_id=correlation_id,
    )
    return True


def reference_id(alias):
    return uuid5(NAMESPACE_URL, f"https://securelab.invalid/wp23/reference/v1/{alias}")


def reference_row(connection, table, alias, natural, *, verify_only=False, **details):
    expected = {"id": reference_id(alias), **natural, **details, "status": "active"}
    existing = (
        connection.execute(
            select(table).where(
                or_(
                    table.c.id == expected["id"],
                    and_(*(table.c[key] == value for key, value in natural.items())),
                )
            )
        )
        .mappings()
        .all()
    )
    if existing:
        if len(existing) != 1 or any(existing[0][key] != value for key, value in expected.items()):
            raise RuntimeError(f"Reference conflict in {table.name}; no records were overwritten.")
        return 0
    if verify_only:
        raise RuntimeError(f"Approved reference missing in {table.name}.")
    connection.execute(table.insert().values(expected))
    return 1


def seed_references(connection, *, academic, rooms, correlation_id, verify_only=False):
    lock_writes(connection)
    counts = {}
    if academic:
        faculty_id = reference_id("faculty-001")
        department_id = reference_id("department_it")
        counts["faculty"] = reference_row(
            connection,
            faculty,
            "faculty-001",
            {"code": "faculty-001"},
            name="คณะเทคโนโลยีและการจัดการอุตสาหกรรม",
            verify_only=verify_only,
        )
        counts["department"] = reference_row(
            connection,
            department,
            "department_it",
            {"faculty_id": faculty_id, "code": "IT"},
            name="ภาควิชาเทคโนโลยีสารสนเทศ",
            verify_only=verify_only,
        )
        counts["major"] = sum(
            reference_row(
                connection,
                major,
                alias,
                {"department_id": department_id, "code": code},
                name=name,
                verify_only=verify_only,
            )
            for alias, code, name in (
                ("prog_002", "IT", IT_NAME),
                ("program_iti", "ITI", IT_NAME),
                ("program_ine", "INE", NETWORK_NAME),
                ("program_inet", "INET", NETWORK_NAME),
                ("program_itt", "ITT", IT_NAME),
            )
        )
        if total := counts["faculty"] + counts["department"] + counts["major"]:
            append_event(
                connection,
                command="seed_academic",
                target_ref="academic/v1",
                correlation_id=correlation_id,
                count=total,
            )
    if rooms:
        counts["floor"] = reference_row(
            connection,
            floor,
            "floor_fixed_4",
            {"floor_number": 4},
            verify_only=verify_only,
        )
        counts["physical_room"] = sum(
            reference_row(
                connection,
                physical_room,
                f"floor_fixed_4/{code}",
                {"floor_id": reference_id("floor_fixed_4"), "room_code": code},
                verify_only=verify_only,
            )
            for code in ROOM_CODES
        )
        if total := counts["floor"] + counts["physical_room"]:
            append_event(
                connection,
                command="seed_physical_rooms",
                target_ref="floor-4/v1",
                correlation_id=correlation_id,
                count=total,
            )
    return counts

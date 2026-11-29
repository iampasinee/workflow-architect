# SecureLab Backend — WP21 Foundation

WP21 เป็น FastAPI development/test foundation ภายใน repository นี้. Frontend คง V4.1 fingerprint, ใช้ Mock AppContext และ browser persistence เดิม. Business API ของ [V4.1](../docs/architecture/openapi.yaml) เป็น target design ส่วน OpenAPI ที่สร้างจากแอปประกอบด้วย health operations ที่ใช้งานจริงเท่านั้น.

## Stack และโครงสร้าง

Python 3.12.13, FastAPI 0.165.0, Uvicorn 0.55.0, PostgreSQL 17.12, SQLAlchemy 2.0.58, Psycopg 3.3.9 binary, Pydantic 2.14.4 / Settings 2.16.3 และ Alembic 1.20.1. การทดสอบใช้ pytest 9.2.0, HTTPX 0.28.1 และ Ruff 0.17.6. `pyproject.toml` เป็น manifest และ `uv.lock` เป็น lock เดียว. Container pins ทั้ง tag และ OCI digest.
[Python support](https://devguide.python.org/versions/) · [PostgreSQL support](https://www.postgresql.org/support/versioning/) · [Psycopg binary distribution](https://www.psycopg.org/psycopg3/docs/basic/install.html) · [uv locked install](https://docs.astral.sh/uv/concepts/projects/sync/)

|ตำแหน่ง|หน้าที่|
|---|---|
|`app/main.py`, `app/api.py`|factory, health router และ `/api/v1` namespace ที่ยังไม่มี domain routes|
|`app/config.py`, `app/db.py`|typed development/test settings, SQLAlchemy engine, session factory, connection-scoped dependency และ health probe|
|`app/observability.py`|problem response, request identifier และ structured log|
|`migrations/`, `alembic.ini`|marker migration และ version table ใน schema `securelab`|
|`docker/init/`, `compose*.yaml`|bootstrap roles, private DB service, one-shot migrator, loopback API และ test-only loopback DB override|
|`tests/`|settings/API, destructive tests เฉพาะ isolated test DB, PostgreSQL/roles/migrations และ lifecycle tests ที่เลือกเปิดได้|

## Run development

รันจาก repository root. Docker Desktop ใช้ Linux engine. พอร์ตเริ่มต้น API คือ 18080 และฐาน development ไม่มี published port.

```powershell
uv python install 3.12.13
uv sync --project backend --locked
uv run --project backend --locked python backend/scripts/create_dev_secrets.py backend/.secrets
docker compose -f backend/compose.yaml config --quiet
docker compose -f backend/compose.yaml build api
docker compose -f backend/compose.yaml up -d --no-build --wait api
Invoke-RestMethod http://127.0.0.1:18080/health/live
Invoke-RestMethod http://127.0.0.1:18080/health/ready
docker compose -f backend/compose.yaml run --rm --no-deps migrate alembic current
docker compose -f backend/compose.yaml logs --no-color api migrate
docker compose -f backend/compose.yaml down
```

คำสั่ง `up` ใช้ migration service หนึ่งตัวก่อน API. การรัน migration ด้วยตนเองใช้ `docker compose -f backend/compose.yaml run --rm --no-deps migrate alembic upgrade head` เมื่อ DB healthy และไม่มี migrator ตัวอื่น. `down` เก็บ named volume และ secret files เดิม. เมื่อ restart ใช้คำสั่ง `up` ชุดเดิม ตรวจ health และ revision อีกครั้ง. Role bootstrap รันครั้งแรกของ volume เท่านั้น. อย่าเปลี่ยนเฉพาะไฟล์ secret เพื่อ rotate password ของ volume ที่มีอยู่. การหมุนเวียน secret ต้องจัดการ DB role, file และ restart ตาม maintenance procedure. ขณะ DB unavailable readiness เป็น 503 และ liveness ยังคง 200 หาก process ทำงาน.

## Settings, security และ transaction

- `SECURELAB_ENVIRONMENT` ต้องเป็น `development` หรือ `test`. DB name และ role derive จาก scope นี้. `SECURELAB_DATABASE_HOST` รับ `db`, `localhost` หรือ `127.0.0.1`. Port ตรวจ range. API ต้องมี `SECURELAB_RUNTIME_PASSWORD_FILE`. Migrator ต้องมี `SECURELAB_MIGRATION_PASSWORD_FILE`. `.env.example` ระบุ path และไม่มี secret. Settings ไม่โหลด dotenv อัตโนมัติ.
- Compose รับ `WP21_PROFILE`, `WP21_API_PORT`, `WP21_SECRETS_DIR` และ `WP21_EXPOSE_DOCS`. ใช้ไฟล์ password เฉพาะ role, นอก build context/image และ ignored ใน Git. API ไม่ mount bootstrap/migration secret. จำกัดสิทธิ์โฟลเดอร์บน host. File-backed Compose secrets ต้องอ่านได้เฉพาะ workload ที่ได้รับอนุญาต. ใน Linux ที่ bind mount รักษา UID/GID ของไฟล์ ให้ผู้ดูแลเครื่องทดสอบกำหนด ACL ที่เหมาะสมให้ PostgreSQL user และ UID 10001 อ่านไฟล์ของตนได้. อย่าขยายสิทธิ์ไฟล์แบบเปิดกว้างเพื่อแก้ startup.
- `GET /health/live` ใช้ process เท่านั้นและคืน `{"status":"ok"}`. `GET /health/ready` เช็ก PostgreSQL ผ่าน configured runtime role/database และคืน `{"status":"ready"}` หรือ 503 ด้วย `code`, `message`, `correlationId` ใน `application/problem+json`. Correlation ID สร้างที่ Server และส่งด้วย `X-Request-ID`. Log เก็บ route template, method, status, duration และ error class ที่ปลอดภัย.
- จำกัด Host เป็น localhost/127.0.0.1, API bind localhost ที่ host, ไม่มี CORS ข้าม origin, ไม่รับ request body ที่ WP21 ไม่ใช้, debug off, trusted proxy headers off. Docs ปิดเป็นค่าเริ่มต้น เปิดเฉพาะ local เมื่อกำหนด `WP21_EXPOSE_DOCS=true`. Runtime mount read-only + tmpfs, drop capabilities และ UID 10001. PostgreSQL อยู่บน private network สำหรับ development. `compose.test.yaml` เปิด DB loopback เฉพาะ integration tests.
- DB ใช้ synchronous SQLAlchemy/Psycopg, Read Committed, UTC, pool 4 + overflow 0, pool wait 1 s, connect timeout 2 s, statement timeout 800 ms/lock timeout 500 ms. Readiness ส่ง blocking I/O ไป thread, เพดาน HTTP wait 3 s และจำกัดหนึ่ง probe ที่อยู่ระหว่างทำงานต่อ process. Pool ปิดใน lifespan shutdown. Foundation ไม่มี query ตอน import และไม่มี global Session. `get_session` ปิด scoped Session ให้ caller. Future service ใช้ `with session.begin():` หรือ `sessionmaker.begin()` เพื่อกำหนดเจ้าของ commit/rollback. Repository helper ห้าม commit แยก. อย่าให้ async route เรียก blocking Session โดยตรง.
- Bootstrap role จัด namespace และ grants เฉพาะตอน init. Migrator เป็นเจ้าของ schema `securelab` แต่ไม่ใช่ superuser. Runtime มี CONNECT/USAGE เท่าที่ใช้ ไม่มี CREATE/TEMP, CREATEROLE, CREATEDB, replication, bypass RLS, migration role membership หรือสิทธิ์แก้ version table. จำกัด PUBLIC ใน DB เป้าหมายและตัด CONNECT ไป default postgres/template1 สำหรับ non-owner roles ใน isolated cluster. การใช้ Append-only Audit ในอนาคตต้องมี grants และ tests ของตนเอง.
- รักษา `fsync=on` และ `synchronous_commit=on`. Volume persistence ที่ทดสอบครอบคลุม controlled container recreation เท่านั้น. Backup, recovery from host loss และ production clock/durability เป็นงานตรวจแยก.

## Verification

```powershell
uv run --project backend --locked ruff check backend
uv run --project backend --locked ruff format --check backend
Push-Location backend
uv run --locked pytest -m "not postgres"
Pop-Location
```

Full suite ต้องใช้ test DB จริง. สร้าง Compose project ชื่อ `securelab-wp21-qual-<8 hex>` แยกจาก dev และสร้าง secrets อีกชุด. กำหนดใน Compose env file `WP21_PROFILE=test`, `WP21_SECRETS_DIR`, `WP21_API_PORT=18081` และ `WP21_TEST_DB_PORT=15432`. ใช้ทั้ง `-f backend/compose.yaml -f backend/compose.test.yaml` พร้อม `-p` และ `--env-file` สำหรับ config/build/up/down ของ project นั้น. ใน shell ทดสอบให้ตั้ง:

|Environment variable|ค่า|
|---|---|
|`SECURELAB_WP21_RUN_DB_TESTS`|1|
|`SECURELAB_ENVIRONMENT`|test|
|`SECURELAB_DATABASE_HOST`, `SECURELAB_DATABASE_PORT`|127.0.0.1, 15432 หรือ loopback port ที่เลือก|
|`SECURELAB_RUNTIME_PASSWORD_FILE`, `SECURELAB_MIGRATION_PASSWORD_FILE`|ไฟล์ runtime/migration ของ test cluster|
|`SECURELAB_WP21_RUN_RUNTIME_TESTS`|1 เฉพาะเมื่อต้องการทดสอบ restart และ container recreation|
|`SECURELAB_WP21_TEST_PROJECT`, `SECURELAB_WP21_TEST_ENV_FILE`|ชื่อ project Test และ absolute path ของ Compose test env file|

รัน `uv run --locked pytest -q -s` จาก `backend/`. Fixture ยืนยัน DB/role และ test-only schema ก่อนเขียน. Lifecycle harness ตรวจ project label, ports และ test environment ก่อน stop/recreate เฉพาะบริการของ test stack. Schema `wp21_test_fixture` มีเฉพาะ test bootstrap, synthetic tables อยู่ใน fixture และ cleanup ท้ายการทดสอบ. Alembic revision 0001 มีแค่ version marker, failure fixture แยกจาก migration production history.

## Boundaries และหลักฐาน

BP01–BP11/BP06A คงตาม V4.1. WP21 ไม่มี examination workflow หรือการ execute upload. Main migration ไม่มี domain table. OIDC/credential, Attempt, Revision, audit runtime, file provenance, Offline authority, Agent, Face Verification และ Code Judge อยู่ใน work packages ที่ยังไม่อนุมัติ. [สถานะการ implement](../docs/architecture/24_WP21_IMPLEMENTATION_STATUS.md) · [รายงานและผลตรวจ](../SECURELAB_WP21_BACKEND_FOUNDATION_REPORT.md)

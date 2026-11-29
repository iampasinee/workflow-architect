# SecureLab WP21 — Backend Foundation Report

## 1. Executive Summary

WP21 ผ่านการตรวจทางเทคนิคในสภาพแวดล้อม development/test แล้ว. FastAPI, PostgreSQL จริง, DB roles, Alembic และ Compose พร้อมตรวจรับ. ผ่าน Backend 32/32 และ frontend 238/238 พร้อม Chromium 33/33 สองรอบ. พร้อมให้เจ้าของพิจารณา WP22 review เมื่อรับรอง WP21; การอนุญาต implement จบที่ WP21.

## 2. Approved Implementation Scope

V5 อนุมัติการสร้างและทดสอบ Foundation แบบจำกัดตาม V4.1. Scope เป็น health, settings, SQLAlchemy/Psycopg, migration/roles, Compose, test infrastructure และหลักฐาน runtime. ฟังก์ชันข้อสอบและ production deployment ยังคง design/deferred.

## 3. Initial Repository Baseline

เริ่มที่ HEAD `b37a28f44793c3ca899ca30634d02e5dc68f625e` พร้อม changes V2–V4.1 เดิม. Snapshot รายไฟล์ใน `status-before.txt`. Frontend fingerprint ตรง V4.1. Windows 10 Home Single Language, C: free ~140.7 GB, D: ~43.5 GB ขณะสำรวจ, Docker client/engine 29.8.0, Compose 5.5.1, Node 24.18.0, npm 11.16.0. Client เดิมเชื่อม `dockerDesktopLinuxEngine` ไม่ได้เพราะ daemon ยังไม่เริ่ม. `docker desktop start --detach` กู้ daemon ได้. Container `securelab-system-worker-1` ของ project อื่นยังรันอยู่. พอร์ต 18080, 15432 และ 43121 ไม่มี listener ที่ตรวจพบก่อนเริ่มและ test API bind 18081 สำเร็จ.

## 4. Technology Compatibility and Version Decisions

ใช้ CPython **3.12.13**, PostgreSQL **17.12**, FastAPI **0.165.0**, Uvicorn **0.55.0**, SQLAlchemy **2.0.58**, Psycopg binary **3.3.9**, Pydantic **2.14.4**, pydantic-settings **2.16.3**, Alembic **1.20.1**, pytest **9.2.0**, HTTPX **0.28.1**, Ruff **0.17.6**. ตรวจ PyPI metadata และ support docs แล้วเลือก patch SQLAlchemy 2.0 และ HTTPX 0.28 ที่ติดตั้ง/ทดสอบจริง. `uv 0.11.27` resolve 35 lock entries, export pinned dependency graphs เพื่อ audit, Windows fresh sync และ Linux runtime install ผ่าน. [Python support](https://devguide.python.org/versions/) · [PostgreSQL 17 support](https://www.postgresql.org/support/versioning/) · [SQLAlchemy Psycopg](https://docs.sqlalchemy.org/en/20/dialects/postgresql.html) · [uv locking](https://docs.astral.sh/uv/concepts/projects/sync/)

## 5. Repository Structure

เพิ่ม `backend/` แยกจาก `src/` และ `e2e/`. App factory/config/db/observability, Alembic migrations, Docker/Compose, scoped secret generator, pytest fixtures/tests, lock และ guides อยู่ใน subtree เดียว. [Backend README](backend/README.md)

## 6. FastAPI Architecture

Factory `app.main:create_app`, lifespan เริ่ม engine แบบ lazy และ dispose เมื่อ shutdown, router `/health` กับ namespace `/api/v1` สำหรับอนาคต. ใช้ Uvicorn worker เดียวใน local development. ASGI request context กำหนด UUID, problem response และ structured log.

## 7. Implemented Endpoints

GET `/health/live` → 200/status ok โดยไม่ query ฐาน. GET `/health/ready` → 200/status ready หรือ 503/DEPENDENCY_UNAVAILABLE ผ่าน real configured role/database. Runtime OpenAPI มีสอง operations และ validate สำเร็จ; business contract [V4.1](docs/architecture/openapi.yaml) แยกเดิม. Docs opt-in เท่านั้น.

## 8. Configuration

Settings บังคับ scope development/test, private host/loopback, int port, role-specific password file. Reject production profile และ arbitrary host. ไม่มีการอ่าน dotenv อัตโนมัติ. Docker secrets เป็นไฟล์แยก role ถูก ignore จาก Git/build. หลีกเลี่ยงข้อมูลลับใน error, log, OpenAPI และ report.

## 9. Database Access Model

เลือก sync SQLAlchemy 2.0+Psycopg เพราะ transaction boundaries ของ WP21 ตรงไปตรงมาและไม่ต้องเพิ่ม async driver/pool. Readiness ส่ง query ไป isolated in-flight thread, จำกัด HTTP wait 3 s และ probe หนึ่งตัวต่อ process. Connection 2 s, pool 1 s/4 connections no overflow, server statement 800 ms. `get_session` เป็น scoped lifecycle, service owns commit/rollback, ไม่มี query ตอน import.

## 10. PostgreSQL Infrastructure

PostgreSQL 17.12 image pinned digest, named persistent volume, private DB network, loopback DB publish เฉพาะ test override. ตรวจ runtime TimeZone=UTC, READ COMMITTED, fsync=on และ synchronous_commit=on. Future authoritative instants ต้องใช้ timezone-aware type และ clock qualifications แยก.

## 11. Database Role Separation

Bootstrap `securelab_bootstrap` init cluster only. `securelab_migrator` non-superuser owns schema. `securelab_runtime` narrow role, no membership/DDL/temp/createrole/createdb/bypass RLS/replication. ถอน PUBLIC grants ของ dedicated DB/schema และ postgres/template1 connect. Test-only schema อยู่เฉพาะ test DB. API mount runtime secret เท่านั้น.

## 12. Alembic Foundation

Explicit one-shot migrate ใช้ connection settings และ credential แยก, validates current DB/user before upgrade. `0001_foundation` เป็น marker, มีเฉพาะ securelab.alembic_version ใน schema. ไม่มี domain/test tables ใน migration history. ไม่มี app worker auto-migrate. Tests downgrade/re-upgrade และ isolated failing migration rollback.

## 13. Docker Compose Architecture

ใช้ Dockerfile non-root 10001:10001, read-only rootfs/tmpfs, cap-drop/no-new-privileges, health checks และ private DB network. Images pin Python 3.12.13-slim-bookworm, postgres:17.12-bookworm และ uv 0.11.27 พร้อม digests ใน source. สอง project ใช้คนละ volume และ secret directories. No unrelated container mutations.

## 14. Runtime Verification

ทั้ง dev/test เริ่ม PostgreSQL, one-shot migrator exit 0 และ API healthy. `docker compose @test build api` final exit 0 ใน 11.58 s. Dev `127.0.0.1:18080` liveness/readiness 200. Test API 18081 และ test DB 15432 bind loopback. ตรวจ actual mounts ว่า API เห็นเฉพาะ runtime secret. หยุด test stack หลังผ่านเพื่อปิด test port และเก็บ volume; dev stack ยังรันบน loopback.

## 15. Database Transaction Evidence

Synthetic fixtures ใน isolated `wp21_test_fixture`; independent reader ไม่เห็น uncommitted row, อ่านหลัง commit ได้, explicit rollback เก็บ row เดิม, pool checkout กลับ 0. Unique 23505, FK 23503 ทำ transaction aborted 25P02 จน rollback; session ต่อมา query ได้. ทดสอบ deterministic advisory lock ด้วยสอง DB connections.

## 16. Failure Handling Evidence

Stop test PostgreSQL แล้ว readiness 503 ใน **3.016 s**, liveness 200 และ established connection query ล้มเหลวตามจริง. Restart แล้ว readiness 200 และ query ใหม่ผ่าน. Force-recreate เปลี่ยน container ID ขณะ named volume เดิมและ synthetic row ยังคงอยู่. Stop/start API พบ Uvicorn Application shutdown complete. Host-only test delay ใช้ thread flags ไม่พึ่ง long wait.

## 17. Backend Unit Test Results

Settings/API **14/14** รวม missing/invalid config, roles/redaction, routes/docs gate, safe 500 correlation/log, Host/body/CORS และ single in-flight readiness timeout. เป็น API-level test บน TestClient และแยกจาก smoke Uvicorn.

## 18. Backend Integration Test Results

PostgreSQL lifecycle/transactions **6/6**, runtime Compose **3/3**, roles/migrations **9/9**. รวม suite **32 passed, 0 failed, 0 skipped** ใน 24.33 s. FastAPI/Starlette TestClient ออก deprecation warning เรื่อง HTTPX adapter. คง HTTPX ตาม scope และบันทึกเป็น test tooling debt.

## 19. Database Permission Test Results

ตรวจ catalog flags และ deny จริง SQLSTATE 42501 สำหรับ CREATE TABLE ใน securelab/public, CREATE TEMP TABLE, ALTER ROLE migrator, SET ROLE migrator และอ่าน alembic_version. Migrator CREATE schema objects ได้และยังเป็น non-superuser. ไม่อ้าง database grants สำหรับ domain tables ที่ยังไม่มี.

## 20. Migration Test Results

Fresh Compose upgrades exit 0. ตรวจ expected revision 0001, rerun สม่ำเสมอ, downgrade-to-base/re-upgrade ใน test DB. Failure fixture insert duplicate บังคับ rollback version และ DDL table. ไม่มี domain migrations เพื่อ qualify ใน WP21.

## 21. Dependency Security Assessment

isolated `pip-audit 2.10.1` PyPI advisory service scan export runtime และ dev แบบ fully pinned + hashes แล้ว exit 0. ตรวจเพิ่ม installed graph 23 packages ใน Linux container ด้วย pip-audit บน Python 3.12.13, exit 0 ใน 3.73 s. ไม่มี known findings ที่รายงานในรอบนี้. ความครอบคลุมเป็น Python package advisories; OS/base-image/production security ยังไม่ทดสอบ. npm audits แยกด้านล่าง.

## 22. Frontend Preservation Evidence

V3/V4.1 methodology hash ก่อนและหลัง `C61C0EF734B39B3E337CF6F5440E78E28875F98BDA1E270C7D05412766E51AAC`. ไม่มีแก้ frontend source, dependencies, tests หรือ config. Prototype ยังใช้ historical 10 s และ mock state เดิม. Backend fingerprint จากไฟล์ backend ที่ไม่ ignored (เว้น README) `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF`.

## 23. Frontend Regression Results

TypeScript และ scoped strict persistence ผ่าน. Domain 238/238 ใน 20 scripts. Chromium 33/33 สองรอบต่อเนื่อง 4 workers, retries 0, ไม่มี skips, command times 71.12 s และ 56.84 s. Build 7.25 s ข้อเตือน chunk >500 kB เดิม. npm audits 0. ตารางคำสั่งครบในท้ายรายงาน.

## 24. Files Changed

เพิ่ม backend/** แบบไม่รวม generated secrets/cache; สร้าง [Implementation status](docs/architecture/24_WP21_IMPLEMENTATION_STATUS.md), เพิ่มลิงก์ใน architecture overview, progress และรายงานฉบับนี้. Historical reports, target openapi.yaml และ source V4.1 คงเดิม. ไม่ commit/push.

## 25. Remaining Risks and Limitations

WP21 local service ไม่มี production identity, TLS/proxy trust/policy, Backup/restore หรือ rate limits ระดับ domain. Readiness ceiling จำกัด HTTP wait และ single in-flight thread; adapter อาศัย driver/network timeout เพื่อคืน resource. ไฟล์ Compose secrets ต้องใช้ host ACL เหมาะสม. Windows resource/security qualification ครอบคลุม dedicated local instance; base OS advisories และ power-loss durability remain NOT_RUN.

## 26. Deferred Architecture Decisions

Production/SecureLab identity, DB domain constraints, file version/retention, Device/Agent/Face, offline credential and authority, actual data migration, storage adapter rollout, future role audit ต้องพิจารณาแยก. รักษา BP01–BP11 และ BP06A ตาม V4.1.

## 27. Future BP06A Qualification Requirements

WP21 ยืนยันพื้นฐาน real PostgreSQL locks/synchronous commit แต่ยังไม่พิสูจน์ T14/T15/T11. Future tests ต้อง inject DB ACK loss/crash after commit, authoritative clock discontinuity, storage fsync/seal and immutable proof, old-binding recovery และ retry ไม่ขยับ C. วัด commit/staging latency และ false rejects ใกล้ D/C. รักษา scheduled A≤D, B≤C=D+120 s และ reopening exclusive ไม่มีเพิ่ม. [Policy](docs/architecture/18_DEADLINE_UPLOAD_COMPLETION_POLICY.md)

## 28. WP22 Prerequisites

ให้เจ้าของตรวจรับ WP21 scope/evidence และออก authorization แยกก่อน WP22. Review identity provider tenant/subject and approval for password/recovery, directory/academic data handling, development DB bootstrap ownership และ test fixtures. ใช้ baseline migrations/roles ที่ยืนยันจริงเป็นฐาน review.

## 29. Final Acceptance Recommendation

แนะนำ technical acceptance ของ **WP21 development/test Foundation**. `READY_FOR_WP22_REVIEW=YES`, `WP22_IMPLEMENTATION_AUTHORIZED=NO`. Owner final acceptance และ production/runtime features ที่ defer คง NOT_RUN ตาม scope.

## คำสั่งและหลักฐานที่ทำซ้ำได้

รันจาก root ยกเว้น Pytest ใช้ `backend/`. Dev/Test project `securelab-wp21-dev-b886a28c` / `securelab-wp21-qual-b886a28c` โดยใช้ temp env files และ generated secret files. ในตาราง `@dev` คือ args `-p securelab-wp21-dev-b886a28c --env-file <evidence>/dev.env -f backend/compose.yaml`, `@test` ใช้ qual + test.env และเพิ่ม `-f backend/compose.test.yaml`. วิธีสร้าง env และ secrets ใน [Backend README](backend/README.md). Raw logs ที่ `C:/Users/pasinee/AppData/Local/Temp/securelab-wp21-b886a28cd0b843e5bf79d44664b46d74`. เวลาที่ไม่ได้จับแสดง —.

|คำสั่ง Backend และ runtime|Exit|เวลา|ผล|
|---|---:|---:|---|
| `uv lock --project backend --default-index https://pypi.org/simple` และ `uv lock --project backend --check` | 0 | — | PyPI lock verified |
| `uv sync --project backend --locked --link-mode copy` (new temp venv) | 0 | 15.84s | fresh install from lock |
| `uv run --project backend --locked ruff check backend` และ `ruff format --check backend` ผ่าน project | 0 | — | lint/format pass |
| `docker compose @dev config --quiet` และ `docker compose @test config --quiet` | 0 | — | validate definitions |
| `docker compose @test build api` | 0 | 11.58s | locked runtime image, final build |
| `docker compose @test up -d --no-build --wait --wait-timeout 90 api` | 0 | — | db healthy, migrate exit 0, API healthy |
| `uv run --locked pytest -q -s --durations=6` with scoped PostgreSQL + runtime flags | 0 | 24.33s Pytest | 32 pass, no skips |
| `docker compose @dev up -d --no-build --wait --wait-timeout 60 api` | 0 | — | latest dev API healthy, readiness + liveness 200 |
| `docker compose @test stop` | 0 | — | stopped only disposable stack after evidence |
| `python -m openapi_spec_validator <evidence>/runtime-openapi.json` (isolated V4.1 tooling) | 0 | — | actual factory schema OK |
| `uv export --project backend --locked [--no-dev] --no-emit-project --format requirements-txt --output-file <runtime-or-dev>` | 0 | — | export lock for analysis only |
| `uvx --isolated --from pip-audit==2.10.1 pip-audit --disable-pip --require-hashes --vulnerability-service pypi -r <runtime-or-dev>` | 0 | — | both artifacts no known findings |
| `uvx --isolated --python 3.12.13 --from pip-audit==2.10.1 pip-audit --disable-pip --no-deps --vulnerability-service pypi -r <container-installed.txt>` | 0 | 3.73s | 23 actual runtime packages no findings |

การแก้ไขระหว่างตรวจพบ Ruff E501 และ formatting ใน source/tests แรกก่อน freeze แก้เฉพาะ backend แล้ว lint/format และ Pytest recertify. การตรวจ dev volume ผ่าน PowerShell native arguments ส่งเครื่องหมาย quote ของ Go template ไม่ครบ. อ่าน JSON Mounts แบบเจาะจงยืนยัน distinct supplied volume ได้. การสำรวจ package ใน container แรกพบ quoting ของ `python -c` ผ่าน PowerShell; ใช้ stdin `python -` ใน container จึงได้ 23 packages และ audit ผ่าน. ส่วน Docker daemon เริ่มครั้งแรกตามหลักฐานใน §3. ไม่เปลี่ยน test frontend เพื่อให้ผ่าน.

## Frontend cumulative commands

|คำสั่ง|Exit|Elapsed|ผล|
|---|---:|---:|---|
| `npm.cmd run lint` | 0 | 14.76s | ผ่าน |
| `npm.cmd run check:persistence` | 0 | 1.63s | ผ่าน |
| `npm.cmd run test:academic` | 0 | 0.92s | ℹ tests 26 |
| `npm.cmd run test:auth` | 0 | 1.14s | ℹ tests 23 |
| `npm.cmd run test:courses` | 0 | 1.02s | ℹ tests 46 |
| `npm.cmd run test:monitoring` | 0 | 1.36s | ℹ tests 13 |
| `npm.cmd run test:exam-status` | 0 | 0.83s | ℹ tests 5 |
| `npm.cmd run test:demo-time` | 0 | 0.85s | ℹ tests 5 |
| `npm.cmd run test:student-demo` | 0 | 0.94s | ℹ tests 4 |
| `npm.cmd run test:file-preview` | 0 | 1.13s | ℹ tests 11 |
| `npm.cmd run test:archive-preview` | 0 | 2.92s | ℹ tests 9 |
| `npm.cmd run test:final-confirmation` | 0 | 1.14s | ℹ tests 2 |
| `npm.cmd run test:prepared-files` | 0 | 1.2s | ℹ tests 3 |
| `npm.cmd run test:student-navigation` | 0 | 1.07s | ℹ tests 3 |
| `npm.cmd run test:exam-wizard` | 0 | 1.17s | ℹ tests 18 |
| `npm.cmd run test:exam-management` | 0 | 0.91s | ℹ tests 12 |
| `npm.cmd run test:exam-detail` | 0 | 1.26s | ℹ tests 6 |
| `npm.cmd run test:exam-roster` | 0 | 0.93s | ℹ tests 5 |
| `npm.cmd run test:rooms` | 0 | 1.02s | ℹ tests 28 |
| `npm.cmd run test:exam-commands` | 0 | 0.89s | ℹ tests 8 |
| `npm.cmd run test:audit` | 0 | 0.8s | ℹ tests 2 |
| `npm.cmd run test:persistence` | 0 | 0.86s | ℹ tests 9 |
| `npm.cmd run test:e2e (รอบ 1)` | 0 | 71.12s | 33 passed (1.2m) |
| `npm.cmd run test:e2e (รอบ 2)` | 0 | 56.84s | 33 passed (55.6s) |
| `npm.cmd run build` | 0 | 7.25s | ผ่าน |
| `npm.cmd audit` | 0 | 12.92s | found 0 vulnerabilities |
| `npm.cmd audit --omit=dev` | 0 | 1.92s | found 0 vulnerabilities |
| `git diff --check` | 0 | 0.07s | ผ่าน |

## Mandatory completion gates

|Gate|Status|Scope|
|---|---|---|
| WP21A_ENVIRONMENT_QUALIFIED | YES | Windows host, Docker Linux engine, isolated names/ports, Python and baseline ตรวจแล้ว |
| WP21B_DEPENDENCY_COMPATIBILITY_VERIFIED | YES | CPython 3.12.13, PostgreSQL 17.12, locked install ทั้ง Windows และ Linux container |
| WP21C_FASTAPI_FOUNDATION_IMPLEMENTED | YES | factory/lifespan/health/structured Problem |
| WP21D_POSTGRESQL_FOUNDATION_IMPLEMENTED | YES | private DB, pool/scoped SQLAlchemy Sessions |
| WP21E_ALEMBIC_FOUNDATION_IMPLEMENTED | YES | one-shot migrator and version marker |
| WP21F_CONFIGURATION_SECURITY_BASELINE_COMPLETED | YES | typed fixtures, no secret literal, host/body/logging boundaries |
| WP21G_DOCKER_RUNTIME_VERIFIED | YES | build/start DB/migrator/API, restart, recreate and named volume |
| WP21H_BACKEND_TEST_INFRASTRUCTURE_VERIFIED | YES | 32/32 ได้แก่ unit/API, real DB roles/migration และ lifecycle |
| WP21I_CUMULATIVE_REGRESSION_COMPLETED | YES | backend + frontend final commands ผ่าน |
| FASTAPI_APPLICATION_STARTS | YES | Uvicorn actual API container, dev and test |
| LIVENESS_ENDPOINT_VERIFIED | YES | 200 on normal DB and DB stop |
| READINESS_ENDPOINT_VERIFIED | YES | 200 before/after restart, safe 503 during stop within 3.016 s |
| REAL_POSTGRESQL_CONNECTION_VERIFIED | YES | PostgreSQL 17 runtime role SELECT and configured database identity |
| DATABASE_SESSION_LIFECYCLE_VERIFIED | YES | scoped rollback/close, repeated checkout/checkin, disposal |
| TRANSACTION_COMMIT_VERIFIED | YES | committed synthetic row visible to independent Session |
| TRANSACTION_ROLLBACK_VERIFIED | YES | transaction exception and failed migration DDL discarded |
| DATABASE_FAILURE_RECOVERY_VERIFIED | YES | active socket fails during stop, readiness and query recover |
| MIGRATION_EXECUTION_VERIFIED | YES | fresh marker, repeated upgrade, down/up, transactional failure |
| RUNTIME_ROLE_LEAST_PRIVILEGE_VERIFIED | YES | real SQLSTATE 42501 DDL/role/admin attempts and metadata grants |
| DATABASE_VOLUME_PERSISTENCE_VERIFIED | YES | synthetic row survived force-recreate on same dedicated name |
| DEVELOPMENT_SERVICE_ISOLATION_VERIFIED | YES | distinct dev/test, private dev DB, loopback test-only DB |
| SECRET_HANDLING_VERIFIED | YES | temporary generated files, role separation, log/error redaction tests |
| SAFE_ERROR_RESPONSES_VERIFIED | YES | API-level injected error, no stack/secret, schema and correlation |
| STRUCTURED_LOGGING_VERIFIED | YES | JSON with correlation and no raw path/request secrets |
| BACKEND_DEPENDENCY_AUDIT_REVIEWED | YES | pip-audit lock runtime/dev and 23 installed runtime packages ได้ 0 ในรอบนี้ |
| FULL_BACKEND_TEST_SUITE_PASSED | YES | 32 pass, 0 failed/skipped |
| UPLOAD_EXECUTION_BOUNDARY_PRESERVED | YES | health-only app refuses incoming message bodies; V4.1 never-execute policy |
| APPROVED_BUSINESS_POLICIES_PRESERVED | YES | target docs/frontend unchanged for BP01–BP11 |
| BP06A_POLICY_PRESERVED | YES | V4.1 120-second candidate preserved; no runtime use |
| FRONTEND_FINGERPRINT_UNCHANGED | YES | C61C0EF734B39B3E337CF6F5440E78E28875F98BDA1E270C7D05412766E51AAC |
| FRONTEND_DOMAIN_REGRESSION_PASSED | YES | 238/238 in 20 scripts |
| TWO_CONSECUTIVE_FRONTEND_E2E_RUNS_PASSED | YES | 33/33 twice, 4 workers, retries 0, identical fingerprint |
| TYPESCRIPT_PASSED | YES | lint and check:persistence |
| FRONTEND_BUILD_PASSED | YES | Vite build exit 0, chunk warning |
| FRONTEND_DEPENDENCY_AUDIT_REVIEWED | YES | npm audit full and omit=dev exit 0 |
| WHITESPACE_VALIDATION_PASSED | YES | git diff --check plus new file checks and Ruff |
| WP21_BACKEND_FOUNDATION_COMPLETED | YES | all controlled technical gates verified |
| WP21_TECHNICAL_ACCEPTANCE_RECOMMENDED | YES | development/test Foundation provided for owner review |
| OWNER_WP21_FINAL_ACCEPTANCE | NOT_RUN | รอการตรวจรับโดยเจ้าของ |
| READY_FOR_WP22_REVIEW | YES | scope and prerequisites documented only |
| WP22_IMPLEMENTATION_AUTHORIZED | NO | V5 authorization stops at WP21 |
| DOMAIN_DATABASE_CONSTRAINTS_VERIFIED | NOT_RUN | only synthetic Foundation constraints |
| BP06A_RUNTIME_VERIFIED | NOT_RUN | T11/T14/T15 exam workflow deferred |
| FILE_PROVENANCE_ENFORCEMENT_VERIFIED | NOT_RUN | no trusted provenance/Agent implementation |
| OFFLINE_AUTHORITY_RUNTIME_VERIFIED | NOT_RUN | no Offline lifecycle implementation |
| ACTUAL_USER_DATA_VERIFIED | NOT_RUN | synthetic data only |
| PRODUCTION_SECURITY_VERIFIED | NOT_RUN | controlled local settings and deny checks only |
| PRODUCTION_DEPLOYMENT_READY | NO | development/test Foundation only |

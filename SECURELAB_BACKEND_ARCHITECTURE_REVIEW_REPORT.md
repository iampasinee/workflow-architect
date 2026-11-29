# SecureLab — Backend Architecture Review V3

**สถานะส่งตรวจสถาปัตยกรรม PROPOSED.** WP12–WP18 กำหนดแบบระบบและเงื่อนไขตรวจรับไว้ครบตามขอบเขต Architecture Review ข้อเสนอใช้ FastAPI Modular Monolith กับ PostgreSQL และ File Storage adapter แบบ private, รองรับ central online และ local authoritative node สำหรับ Offline ระบบพร้อมให้เจ้าของตรวจแบบ การอนุมัติ Backend implementation ยังต้องรอเจ้าของตัดสินนโยบายสำคัญ

## หลักฐานตั้งต้น

Repository อยู่ที่ HEAD `b37a28f44793c3ca899ca30634d02e5dc68f625e` พร้อม working tree V2 เดิม Fingerprint ก่อนทำ V3 ตรงกับรายงาน V2 คือ `C61C0EF734B39B3E337CF6F5440E78E28875F98BDA1E270C7D05412766E51AAC` ตัวเลข V2 ที่รัน Chromium ผ่านสองรอบเป็นหลักฐานทางประวัติศาสตร์ V3 รันชุดเต็มใหม่หนึ่งรอบบน fingerprint เดียวกัน

ใช้ AGENTS.md และนโยบายที่ได้รับอนุมัติเป็นข้อกำหนด ใช้ README, baseline audit, V1/V2 และ actual types/services/consumers เป็นหลักฐานพฤติกรรม ตรวจ AppContext, academicState, courseState, sectionIdentity, roomState/fixedRoomCatalog, authState, examWizard, examCommand/examStatus/examTiming, rosterImport, stagedUploadStorage, auditState และ browserPersistence ในจุดตัดสิน domain และตรวจผู้ใช้ API ทั้งสามบทบาทจากหน้าจอที่เกี่ยวข้อง

## เอกสารส่งมอบ

|WP|Design candidates|ขอบเขตที่ตรวจ|
|---|---|---|
|WP12|[Requirements](docs/architecture/01_REQUIREMENTS_TRACEABILITY.md) · [Domain](docs/architecture/02_DOMAIN_ARCHITECTURE.md)|separate approved rules, mock evidence, candidate behavior and unresolved decisions|
|WP13|[PostgreSQL](docs/architecture/03_POSTGRESQL_DATA_MODEL.md) · [ERD](docs/architecture/04_DATABASE_ERD.md) · [Dictionary](docs/architecture/05_DATA_DICTIONARY.md) · [Transactions](docs/architecture/06_TRANSACTION_CONCURRENCY_MATRIX.md)|canonical IDs, composite references, overlap/seat constraints, historical protection and lock ordering|
|WP14|[Backend modules](docs/architecture/07_BACKEND_MODULES.md) · [API contracts](docs/architecture/08_API_CONTRACTS.md) · [OpenAPI](docs/architecture/openapi.yaml)|read/write DTOs, endpoint ownership/preconditions, idempotency and incremental frontend integration|
|WP15|[Authorization](docs/architecture/09_AUTHORIZATION_MATRIX.md) · [Security](docs/architecture/10_SECURITY_ARCHITECTURE.md)|OIDC, account versus attempt, F14, deadline boundaries, threat/control/test mapping|
|WP16|[File and submission](docs/architecture/11_FILE_SUBMISSION_ARCHITECTURE.md)|sealed versions, manifest revisions, cross-store failure recovery, export and audit integrity|
|WP17|[Online/Offline](docs/architecture/12_ONLINE_OFFLINE_ARCHITECTURE.md) · [Agent](docs/architecture/13_AGENT_INTEGRATION_BOUNDARIES.md)|single writer, pre-provisioned LAN, epoch fencing, file provenance, biometric boundary|
|WP18|[Migration](docs/architecture/14_MIGRATION_STRATEGY.md) · [Testing](docs/architecture/15_TESTING_STRATEGY.md) · [ADR](docs/architecture/16_ARCHITECTURE_DECISIONS.md) · [Roadmap](docs/architecture/17_IMPLEMENTATION_ROADMAP.md)|quarantine, validation, rollback, test layers, decisions and gates|

เริ่มอ่านแบบระบบได้จาก [Architecture Overview](docs/architecture/00_ARCHITECTURE_OVERVIEW.md) ผล V3 เป็น architecture documents และ OpenAPI candidate เงื่อนไข schema, migrations, runtime behavior และ security controls ในเอกสารเป็นข้อเสนอที่ต้องทดสอบหลังได้รับอนุญาตให้ implement

## ประเด็นตัดสินใจสำหรับเจ้าของ

1. **การลงทะเบียนและ credential** เลือกว่าระบบจริงยังต้องใช้รหัสผ่าน SecureLab เพิ่มจาก Google OIDC หรือไม่ อนุมัติเส้นทาง recovery และ in-person/no-camera alternative ก่อนเปิดใช้งาน (ADR-13/15)
2. **Attempt และการย้ายเครื่อง** เลือกว่าจะ resume attempt เดิมด้วย proof ใด ปฏิเสธ duplicate sessions หรืออนุญาต supervised takeover และใช้หลักฐาน rebind แบบใดเมื่อเครื่องเสีย (ADR-04/09)
3. **เกณฑ์รับข้อมูลใกล้หมดเวลา** ยืนยันว่าการรับ stream เริ่มที่ server observation หรือ durable admission และกำหนด ordering ตรง grace end เมื่อสัญญาณขาด ยึด inclusive scheduled deadline, exclusive reopening และ 10 วินาทีสำหรับ in-flight scheduled staging ตามกฎเดิม (ADR-06)
4. **Revisions และการสอบซ้อนพื้นที่** ระบุสิทธิ์แก้ไฟล์เมื่อ reopen ว่า revision ไหน current/graded/export-visible และเลือกวิธีกันช่วง extension ทับการจองห้องแถวเดิม (ADR-05/16)
5. **Offline authority และความต่อเนื่อง** อนุมัติวิธีออก local credentials, ขอบเขต revocation ที่ offline, วิธี fence/restore local node และทางเลือกเมื่อ LAN หยุด (ADR-10)
6. **การเก็บหลักฐาน** กำหนดอายุและสิทธิ์ของไฟล์ revisions, audit/violation, legacy quarantine และ biometric consent/retention ก่อนนำข้อมูลจริงเข้า พร้อมรับรอง strategy mapping/rollback (ADR-11/12/14)

ข้อเสนอ stack, UUID mapping, transaction strategy และ cross-store finalize ยังต้องอนุมัติแยกตาม ADR การอนุมัตินโยบายใดรายการเดียวไม่ถือว่าอนุมัติแบบระบบทั้งหมด

## Cross-validation และผลรัน

- Node ตรวจ JSON-compatible YAML 1.2 candidate โดย parse document และ resolve local refs 1,051 จุด ตรวจ 87 operation IDs, 68 paths, 73 schemas, path parameters, response declaration, และ match operation/TX กับเอกสาร API ตรวจความถูกต้องเชิงโครงสร้างและ consistency ตาม subset ที่ใช้ Full OpenAPI schema validator และ request contract execution ยังไม่ได้รัน
- ตรวจ Mermaid ERD ทั้ง 7 blocks ตามรูปแบบ syntax ที่ใช้ ตรวจชื่อ entities, keys และ cardinality markers ตรวจ 76 declared FK ของ 49 tables เทียบ type และ target key กับ dictionary แล้วตรวจ ERD edges แบบอัตโนมัติ ไม่ได้ render Mermaid ด้วย engine เฉพาะเพราะไม่มีใน workspace และไม่มีการติดตั้ง dependency เพิ่ม ตรวจหลักการ constraint และ owner invariant ด้วย architecture review
- ตรวจ relative links และ trailing whitespace ของเอกสารใหม่ด้วย Node และรัน `git diff --check` ผ่าน เทียบ working tree กับ snapshot ก่อนเริ่ม พบเฉพาะ 21 architecture files ที่เพิ่มจากสถานะ V2 Fingerprint ของ frontend, tests, package/lock และ config ยังตรงกับก่อนเริ่ม
- ตรวจ API guards/TX กับ authentication, room claim, roster snapshot และ scope ข้อสอบ จากนั้นตรวจ submission lifecycle ว่าการยืนยัน bytes, accepted receipt, audit, revision retention และ local-node authority อ้างถึงเงื่อนไขเดียวกัน
- Frontend baseline ที่รันใหม่ใช้ Chromium 4 workers, retries 0 บน dedicated origin: 238/238 domain และ 33/33 E2E หนึ่งรอบ ไม่มี fail/skip Build เตือนขนาด chunk ตามเดิม ตรวจผ่านทั้ง TypeScript ปกติและ scoped strict check

|คำสั่ง|Exit|เวลารวม|ผล|
|---|---:|---:|---|
| `npm.cmd run lint` | 0 | 13.16s | ผ่าน |
| `npm.cmd run check:persistence` | 0 | 1.65s | ผ่าน |
| `npm.cmd run test:academic` | 0 | 0.9s | ℹ tests 26 |
| `npm.cmd run test:auth` | 0 | 1.23s | ℹ tests 23 |
| `npm.cmd run test:courses` | 0 | 1s | ℹ tests 46 |
| `npm.cmd run test:monitoring` | 0 | 1.2s | ℹ tests 13 |
| `npm.cmd run test:exam-status` | 0 | 0.83s | ℹ tests 5 |
| `npm.cmd run test:demo-time` | 0 | 0.93s | ℹ tests 5 |
| `npm.cmd run test:student-demo` | 0 | 0.83s | ℹ tests 4 |
| `npm.cmd run test:file-preview` | 0 | 1.13s | ℹ tests 11 |
| `npm.cmd run test:archive-preview` | 0 | 2.88s | ℹ tests 9 |
| `npm.cmd run test:final-confirmation` | 0 | 1.07s | ℹ tests 2 |
| `npm.cmd run test:prepared-files` | 0 | 1.12s | ℹ tests 3 |
| `npm.cmd run test:student-navigation` | 0 | 1.19s | ℹ tests 3 |
| `npm.cmd run test:exam-wizard` | 0 | 0.85s | ℹ tests 18 |
| `npm.cmd run test:exam-management` | 0 | 0.87s | ℹ tests 12 |
| `npm.cmd run test:exam-detail` | 0 | 1.25s | ℹ tests 6 |
| `npm.cmd run test:exam-roster` | 0 | 0.93s | ℹ tests 5 |
| `npm.cmd run test:rooms` | 0 | 0.91s | ℹ tests 28 |
| `npm.cmd run test:exam-commands` | 0 | 0.87s | ℹ tests 8 |
| `npm.cmd run test:audit` | 0 | 0.8s | ℹ tests 2 |
| `npm.cmd run test:persistence` | 0 | 0.87s | ℹ tests 9 |
| `npm.cmd run test:e2e` | 0 | 74.28s | 33 passed (1.2m) |
| `npm.cmd run build` | 0 | 7.92s | ผ่าน |
| `npm.cmd audit` | 0 | 12.97s | found 0 vulnerabilities |
| `npm.cmd audit --omit=dev` | 0 | 1.77s | found 0 vulnerabilities |
| `git diff --check` | 0 | — | ผ่าน |

ผลแกะรอย CLI อยู่ใน `%TEMP%/securelab-v3-verification` เช็ก frontend และเอกสารเท่านั้น PostgreSQL constraints, storage reconciliation, server auth, Agent, offline failure drill, Mermaid rendering และ production security เป็นงานตรวจในขั้นถัดไปหลังอนุมัติ

## Mandatory final gates

|Gate|Status|Scope|
|---|---|---|
| WP12_DOMAIN_ARCHITECTURE_COMPLETED | YES | R01–R18, ownership and dependencies |
| WP13_POSTGRESQL_DESIGN_COMPLETED | YES | proposed 49 tables, keys, constraints, ERD and TX |
| WP14_API_CONTRACT_DESIGN_COMPLETED | YES | candidate REST, 87 operations, frontend mappings |
| WP15_SECURITY_ARCHITECTURE_COMPLETED | YES | role/ownership, OIDC, trust, threat and timing design |
| WP16_SUBMISSION_ARCHITECTURE_COMPLETED | YES | sealed immutable versions, receipts, failure and export design |
| WP17_ONLINE_OFFLINE_ARCHITECTURE_COMPLETED | YES | LAN authority, Agent/face and failure boundaries documented |
| WP18_IMPLEMENTATION_ROADMAP_COMPLETED | YES | staged packages, ADR register, migration and test plan |
| REQUIREMENTS_TRACEABILITY_VERIFIED | YES | design matrix checked against governing docs and actual role/source flows |
| ERD_RELATIONSHIPS_VERIFIED | YES | 49 entity declarations and 76 FK references checked against data types, unique/PK targets and diagram edges |
| TRANSACTION_BOUNDARIES_DOCUMENTED | YES | T01–T13 and cross-store failure strategy |
| AUTHORIZATION_MATRIX_COMPLETED | YES | Student/Teacher/Admin and future Agent/local node scope |
| FILE_EXECUTION_BOUNDARY_PRESERVED | YES | design maintains never-execute storage/upload/preview and separate future Judge boundary |
| TIMING_POLICY_PRESERVED | YES | approved time behavior traced; transport and recovery remain pending |
| OFFLINE_REQUIREMENTS_PRESERVED | YES | design uses pre-provisioned authoritative LAN without WAN during exam |
| LEGACY_MIGRATION_RISKS_DOCUMENTED | YES | unresolved references, ambiguous timing, evidence gaps and rollback |
| CROSS_DOCUMENT_CONSISTENCY_VERIFIED | YES | design cross-review and automated refs, FK, contract, links and whitespace checks |
| OPENAPI_SYNTAX_VALIDATED | YES | JSON-compatible YAML parsed, path parameters, operations and internal refs checked. Full external schema validation NOT_RUN |
| ARCHITECTURE_DECISIONS_APPROVED | NO | approved existing rules retained; proposed and policy decisions pending |
| ACTUAL_USER_DATA_VERIFIED | NOT_RUN | repository, existing tests and controlled fixtures only |
| PRODUCTION_SECURITY_VERIFIED | NOT_RUN | architecture review only |
| OWNER_ARCHITECTURE_ACCEPTANCE | NOT_RUN | pending owner review |
| READY_FOR_BACKEND_IMPLEMENTATION | NO | essential policies and architecture approval pending |

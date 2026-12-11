# SecureLab V6 · Backend Architecture Reconciliation Report

9 ธันวาคม 2569 · Architecture candidate พร้อม Owner Review · Backend implementation ON_HOLD · WP22 ยังไม่เริ่ม

## ข้อสรุป

V6 เสนอให้ต่อยอด FastAPI/PostgreSQL 17 ของ WP21 ด้วยฐานใหม่ที่เริ่มจากข้อมูลปฏิบัติการว่าง แยก Student/Teacher Master จาก Account และให้ Admin ผู้มีสิทธิ์เปิดใช้งานบัญชีผ่านหลักฐานใช้ครั้งเดียว รูปแบบอ้างอิงคณะและห้องชั้น 4 เป็นข้อเสนอที่รอเจ้าของยืนยัน ห้องที่ยังไม่สำรวจมีความจุพร้อมสอบ 0. Real mode ใช้ session ของ server และแสดงสถานะ API ไม่พร้อมอย่างชัดเจน

BP06A คง Server Durable Admission, C=D+120 วินาทีแบบ inclusive และ retry ภายใต้ C เดิม ส่วน reopening ไม่มี grace. การเก็บข้อมูลแบบ durable กับ SHA-256 พิสูจน์เวลารับและ byte integrity ได้ตามหลักฐานที่ออกแบบไว้ แต่ BP05 file-origin assurance ยังต้องอาศัยกลไกที่เชื่อถือได้ การรับคำตอบของรอบจริงแบบ graded จึงยังมี release gate D06 โดยไม่มีการแทน evidence ด้วย mock หรือ claim ของ browser. ข้อเสนอ owner decisions รวมในทะเบียน D01–D12. [Owner register](SECURELAB_V6_OWNER_DECISION_REGISTER.md) · [Submission design](docs/architecture/v6/14_FILE_SUBMISSION_AND_STORAGE.md).

## หลักฐานที่ตรวจ

- AGENTS, README และ package.json ใช้ตรวจ workflow, test commands และ boundary เรื่อง non-execution. ตรวจ source จาก App/router และ Mock Auth จนถึง Master, Academic Calendar, Course/Section/Roster, Room/Seat/Timing, Attempt, storage/preview, audit และ persistence. อ้างอิง implementation และผลกระทบ FE-01/02 ใน reconciliation. [หลักฐาน Domain](docs/architecture/v6/02_FRONTEND_BACKEND_DOMAIN_RECONCILIATION.md).
- เปรียบเทียบ actual candidate files ใน docs/architecture กับ V3 report, V4.1 approved register, readiness, server enforcement, WP21 closure และ FE-02.6. V3 รายงาน 49 tables/76 FKs/87 operations. มีหลักฐานตัวเลข V3 แต่ไม่พบ snapshot data dictionary หรือ OpenAPI V3 แบบรายรายการแยกใน repository นี้. History ของ path เหล่านี้ชี้ไปที่ candidate ที่มี V4.1 แล้ว จึง trace ทุกแถวจริง V4.1 ที่พบ (66 tables/116 FK, 106 operations) และระบุ historical V3 gate เป็น NOT_RUN. [V3 report](SECURELAB_BACKEND_ARCHITECTURE_REVIEW_REPORT.md) · [V4.1 policies](docs/architecture/16_ARCHITECTURE_DECISIONS.md) · [Change matrix](docs/architecture/v6/06_ENTITY_CHANGE_MATRIX.md).
- WP21 inventory จาก backend/compose.yaml, pyproject.toml, uv.lock, Alembic env/revision, app config/API/db และ bootstrap script. Compose services db, migrate, api ใช้ Postgres 17.12 pinned และ service image เดิม. Role แยก bootstrap, securelab_migrator และ securelab_runtime. API เปิด health live/ready และ reserve /api/v1. Alembic 0001 เป็น marker และมี securelab.alembic_version ตามหลักฐานเดิม. Historical tests 32/32. Closure ยืนยัน dev volume securelab-wp21-dev-b886a28c_pgdata คงอยู่. V6 ตรวจโดยไม่ start services หรืออ่าน actual DB/storage. [WP21 Foundation](SECURELAB_WP21_BACKEND_FOUNDATION_REPORT.md) · [Closure](SECURELAB_WP21_CLOSURE_REPORT.md).
- FE-02.6 historical 33/33, Cross-role 20/20, 279 Domain, 113 E2E สองรอบ และ technical acceptance recommended. V6 rerun 279/279 และ 113/113 หนึ่งรอบ เจตนารักษา baseline แยกจากระบบ Backend ที่ยังไม่ได้ implement. Cross-role ทั้ง 20 มีแผน API/TX/tests ต่อ scenario; backend scenarios เป็นแผนทดสอบในอนาคต. [FE-02.6 report](SECURELAB_FE02_6_MENU_SIMPLIFICATION_AND_TEACHER_PROFILE_REPORT.md) · [Scenario map](docs/architecture/v6/19_TESTING_AND_ACCEPTANCE_STRATEGY.md).

## แบบเสนอและการส่งมอบ

| Artifact | Coverage |
| --- | --- |
| [Driver และ architecture index](docs/architecture/v6/00_ARCHITECTURE_OVERVIEW.md) | All 22 numbered design deliverables |
| [Requirements](docs/architecture/v6/01_REQUIREMENTS_TRACEABILITY.md) | R01–R18 historical พร้อม V6 requirements และ approval classifications |
| [Model](docs/architecture/v6/03_POSTGRESQL_DATA_MODEL.md) / [ERD](docs/architecture/v6/04_DATABASE_ERD.md) / [Dictionary](docs/architecture/v6/05_DATA_DICTIONARY.md) | 62 initial/103 FK + 13 deferred/28 FK = 75 tables/131 FK; infrastructure marker แยก |
| [Entity Attribute Summary](SECURELAB_V6_ENTITY_ATTRIBUTE_SUMMARY.md) | Attributes, PK, FK, phase และความสัมพันธ์สำหรับเอกสารโครงงาน |
| [API candidate](docs/architecture/v6/openapi.yaml) / [API contracts](docs/architecture/v6/10_API_CONTRACTS.md) | 113 operations; 106 historical operations มี disposition ครบ; endpoint ที่ deferred ไม่ถูก advertise เป็น active paths |
| [Initialization](docs/architecture/v6/07_INITIAL_DATA_AND_BOOTSTRAP_POLICY.md) / [Real Account](docs/architecture/v6/08_REAL_ACCOUNT_AUTHENTICATION_ARCHITECTURE.md) | First Admin CLI design และ data isolation; exact university domains; Argon2id + opaque session; consent/Agent status honesty |
| [Roadmap](docs/architecture/v6/21_IMPLEMENTATION_ROADMAP.md) | WP22–WP37, vertical integration และ future WP38–WP41 |
| [Progress](SECURELAB_AUTONOMOUS_V6_PROGRESS.md) / [Owner Decisions](SECURELAB_V6_OWNER_DECISION_REGISTER.md) | Approval gates และลำดับตัดสินใจที่แยกจาก runtime |

## Validation

| Validation | Command / environment | Actual result |
| --- | --- | --- |
| Domain | `npm.cmd run test:academic` | 30/30 · exit 0 |
| Domain | `npm.cmd run test:auth` | 23/23 · exit 0 |
| Domain | `npm.cmd run test:courses` | 63/63 · exit 0 |
| Domain | `npm.cmd run test:monitoring` | 13/13 · exit 0 |
| Domain | `npm.cmd run test:exam-status` | 5/5 · exit 0 |
| Domain | `npm.cmd run test:demo-time` | 5/5 · exit 0 |
| Domain | `npm.cmd run test:student-demo` | 4/4 · exit 0 |
| Domain | `npm.cmd run test:file-preview` | 11/11 · exit 0 |
| Domain | `npm.cmd run test:archive-preview` | 9/9 · exit 0 |
| Domain | `npm.cmd run test:final-confirmation` | 2/2 · exit 0 |
| Domain | `npm.cmd run test:prepared-files` | 3/3 · exit 0 |
| Domain | `npm.cmd run test:student-navigation` | 3/3 · exit 0 |
| Domain | `npm.cmd run test:exam-wizard` | 25/25 · exit 0 |
| Domain | `npm.cmd run test:exam-management` | 13/13 · exit 0 |
| Domain | `npm.cmd run test:exam-detail` | 6/6 · exit 0 |
| Domain | `npm.cmd run test:exam-roster` | 10/10 · exit 0 |
| Domain | `npm.cmd run test:rooms` | 30/30 · exit 0 |
| Domain | `npm.cmd run test:exam-commands` | 9/9 · exit 0 |
| Domain | `npm.cmd run test:audit` | 2/2 · exit 0 |
| Domain | `npm.cmd run test:persistence` | 13/13 · exit 0 |
| TypeScript / strict persistence / build | `npm.cmd run lint` → `npm.cmd run check:persistence` → `npm.cmd run build` | Exit 0 ทุกคำสั่ง · Vite เตือน chunk >500 kB |
| Chromium isolated | `npm.cmd run test:e2e -- --workers=4 --reporter=list,json --output <temp>/e2e-output` | 113/113 · 339.2 s · fail/skip/flaky/retry 0 · exit 0 |
| Full OpenAPI | `uv tool run --from openapi-spec-validator==0.9.0 openapi-spec-validator --validation-errors all docs/architecture/v6/openapi.yaml` | OK · exit 0 |
| Cross-document / JSON Schema examples | `uv run --with openapi-spec-validator==0.9.0 python docs/architecture/v6/validation/verify-v6.py` | 75 entities · 131 FK · 113 operations · 1,378 refs · 21 requirements · 20 cross-role cases · 15 schema assertions · exit 0 |
| Mermaid engine | `node <temp>/render-mermaid.cjs <temp>/mermaid-tool/node_modules/mermaid/dist <temp>/diagrams` | Mermaid 12.4.0, Chromium 159.0.8154.6 · SVG 8/8 · exit 0 |
| Whitespace | `git diff --check` | exit 0 · Git working-tree LF/CRLF warnings if applicable |

Frontend fingerprint ก่อนและหลัง `E4B4FB6DCA20D7596CB8423F7D5BBF65B68D74EB031FB1EE8F8DE1B80111278C`. Backend fingerprint ก่อนและหลัง `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF`. ใช้ fingerprint method เดิมจาก FE-02.6/WP21. No runtime source changes; existing architecture files retained. Node อาจเตือน NO_COLOR/FORCE_COLOR ใน Playwright. Renderer ชี้ที่ isolated documented Mermaid install หลัง path cache เดิมไม่มีไฟล์ module ที่ต้องใช้. ใช้ localhost loopback สำหรับ render, no external browser context access. Format OpenAPI เป็น JSON-compatible YAML 1.2. Contract validation เป็น structural/spec และ schema examples. ไม่มี HTTP candidate route runtime หรือ BP06A runtime ให้ทดสอบใน V6. Full production security tests, actual data inventory และ isolated live WP21 requalification ยังไม่รัน. [Machine-readable verification](docs/architecture/v6/validation/evidence.json).

## Completion Gates

| Gate | ผล |
| --- | --- |
| `FE026_BASELINE_VERIFIED` | YES |
| `WP21_FOUNDATION_INVENTORIED` | YES |
| `CURRENT_FRONTEND_DOMAIN_INVENTORY_COMPLETED` | YES |
| `HISTORICAL_49_TABLES_REVIEWED` | NOT_RUN · ยืนยันตัวเลข V3 จาก historical report ได้ แต่ snapshot รายตาราง V3 ไม่มีใน checkout; ตรวจ V4.1 ครบ 66 |
| `DATABASE_ARCHITECTURE_RECONCILED` | YES |
| `REVISED_ERD_COMPLETED` | YES |
| `REVISED_DATA_DICTIONARY_COMPLETED` | YES |
| `ENTITY_ATTRIBUTE_SUMMARY_COMPLETED` | YES |
| `REAL_ACCOUNT_ARCHITECTURE_DEFINED` | YES |
| `BOOTSTRAP_ADMIN_POLICY_DEFINED` | YES |
| `ACCOUNT_ACTIVATION_POLICY_DEFINED` | YES |
| `INITIAL_DATA_POLICY_DEFINED` | YES |
| `MOCK_DATA_RETIREMENT_PLAN_DEFINED` | YES |
| `TEST_FIXTURE_ISOLATION_DEFINED` | YES |
| `GOOGLE_OIDC_DEFERRED_WITHOUT_REQUIREMENT_LOSS` | YES |
| `FACE_VERIFICATION_DEFERRED_WITHOUT_FAKE_SUCCESS` | YES |
| `EXAM_AGENT_DEFERRED_WITHOUT_REQUIREMENT_LOSS` | YES |
| `APPROVED_TIMING_POLICIES_PRESERVED` | YES |
| `BP06A_IMPLEMENTATION_DEPENDENCIES_IDENTIFIED` | YES |
| `FILE_NONEXECUTION_PRESERVED` | YES |
| `AUTHORIZATION_MATRIX_COMPLETED` | YES |
| `TRANSACTION_CONCURRENCY_MATRIX_COMPLETED` | YES |
| `API_CONTRACTS_RECONCILED` | YES |
| `FULL_OPENAPI_VALIDATION_PASSED` | YES |
| `MERMAID_RENDERING_VERIFIED` | YES |
| `CROSS_DOCUMENT_CONSISTENCY_VERIFIED` | YES |
| `IMPLEMENTATION_ROADMAP_COMPLETED` | YES |
| `OWNER_DECISION_REGISTER_COMPLETED` | YES |
| `FRONTEND_RUNTIME_SOURCE_UNCHANGED` | YES |
| `BACKEND_RUNTIME_SOURCE_UNCHANGED` | YES |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES |
| `NO_ACTUAL_DATA_DELETED` | YES |
| `READY_FOR_OWNER_ARCHITECTURE_REVIEW` | YES |
| `OWNER_V6_ARCHITECTURE_ACCEPTANCE` | NOT_RUN · รอเจ้าของตรวจรับ |
| `READY_FOR_BACKEND_IMPLEMENTATION` | NO · approval และ material decisions ยังเปิด |

งานถัดไปอยู่ที่ Owner Review. ต้องยืนยัน D01 และ architecture acceptance ก่อนเริ่ม WP22; ก่อนเปิดใช้จริงต้องปิด applicable decisions ใน roadmap. กระบวนการนี้ไม่ได้สั่ง apply migration, สร้าง credentials, ลบข้อมูล, deploy, commit หรือ push.

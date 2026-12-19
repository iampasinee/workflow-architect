# SecureLab WP24 · Closure Report

Owner ตรวจรับ WP23/WP23.1 อนุมัติ WP24 และยืนยัน D04, D05 และ rate limit. Implement real email/password, first-use restriction, session lifecycle, handoff-compatible recovery/activation infrastructure และ real-mode Frontend. WP25 ยังไม่อนุมัติ.

## Actual runtime

App ใช้ Docker context desktop-linux, project securelab-wp23-app-24bc91e7, DB securelab_v6_clean_24bc91e7, loopback API 28083 และ volume เดิม. Applied 0003_wp24 หลัง disposable verification. App มี 15 domain tables, Account เดิมหนึ่งรายการ, WP23 reference data 15 รายการ และ audit เดิม 3 events. Pre/post comparison ยืนยัน Account ID, Admin Profile, Bootstrap Installation, credential hash, reference UUIDs และ audit digests คงเดิม. Auth tables ทั้ง 5 ยังไม่มี records. First-use flag มีค่า true. Readiness 200 และ anonymous session ได้ AUTH_REQUIRED/401.

สำรองฐาน PostgreSQL ไว้ใน protected Windows profile และตรวจ archive catalog ก่อน migration. ไม่มีการทดสอบ login ด้วยรหัสของเจ้าของ และยังไม่มีการเปลี่ยนรหัสจริง. ผล Chromium ใช้ synthetic fixtures แยกจาก app.

## Acceptance

| AC | Result | Evidence |
| --- | --- | --- |
| AC-01 | PASS | WP23.1 baseline fingerprint และ current application snapshot |
| AC-02 | PASS | Existing app project, database และ named volume |
| AC-03 | PASS | Historical volumes และ two approved projects |
| AC-04 | PASS | Disposable migration, guarded downgrade/re-upgrade, exact revision และ preservation |
| AC-05 | PASS | 5 approved auth tables และ first-use column |
| AC-06 | PASS | Account ID, Admin Profile และ bootstrap marker read-back |
| AC-07 | PASS | Credential comparison before/after migration ไม่เปลี่ยน hash |
| AC-08 | PASS | Synthetic password login ผ่านบน PostgreSQL และ Chromium |
| AC-09 | PASS | Generic incorrect credential rejection |
| AC-10 | PASS | Inactive account rejection |
| AC-11 | PASS | Canonical normalized institutional identity และ role domain constraints |
| AC-12 | PASS | Mandatory first-use flag และ restricted session บน PostgreSQL/Chromium |
| AC-13 | PASS | Direct protected profile request ได้ 403 ก่อน password change |
| AC-14 | PASS | Actual synthetic password change ตรวจ Argon2id |
| AC-15 | PASS | Opaque cookie และ 32-byte server-side digest |
| AC-16 | PASS | HttpOnly ตรวจจาก Chromium |
| AC-17 | PASS | Loopback HTTP กับ HTTPS cookie settings ระบุแยก |
| AC-18 | PASS | Invalid CSRF ถูกปฏิเสธใน integration |
| AC-19 | PASS | Exact Origin guard ปฏิเสธ foreign/null origins |
| AC-20 | PASS | Idle และ absolute expiry ตรวจจาก server clock |
| AC-21 | PASS | Logout revoke และ replay cookie ได้ 401 |
| AC-22 | PASS | Concurrent login ได้ผล 200 และ 409 |
| AC-23 | PASS | Rotate session หลัง first-use change และ reject session เก่า |
| AC-24 | PASS | Issue/reissue/consume/replay, wrong role และ concurrent consumption |
| AC-25 | PASS | Supervised and local Bootstrap recovery service, replay, expiry, revocation |
| AC-26 | PASS | Rate-limit counters, expiration และ activation attempt ceiling |
| AC-27 | PASS | Local genesis, old digest comparison และ chain validity |
| AC-28 | PASS | Structured failures, response redaction และ no credential evidence |
| AC-29 | PASS | Runtime denial ต่อ role mutation, audit rewrite และ privileged DDL boundary |
| AC-30 | PASS | Actual FastAPI/PostgreSQL Chromium on disposable test |
| AC-31 | PASS | Chromium อ่าน canonical synthetic Admin profile |
| AC-32 | PASS | Reload restores valid session |
| AC-33 | PASS | API outage จริงไม่ activate Mock Login |
| AC-34 | PASS | Real mode ไม่ mount AppContext seeds และ browser stores ว่างในการทดสอบ |
| AC-35 | PASS | เมนู domain ที่ยังไม่มี API แสดงสถานะและไม่มี mutation |
| AC-36 | PASS | Explicit prototype mode และ test origin แยก |
| AC-37 | PASS | คง baseline 49 cases |
| AC-38 | PASS | สองรอบเต็มบน final source และ tests |
| AC-39 | PASS | Domain, lint, strict persistence, builds และ Chromium prototype |
| AC-40 | PASS | Dedicated real-mode browser scenario ผ่าน |
| AC-41 | PASS | 15 reference rows พร้อม canonical UUIDs คงเดิม |
| AC-42 | PASS | ใช้ additive migration และไม่มี uncontrolled operational writes |
| AC-43 | PASS | รายงานแยก actual owner login และ actual password change |
| AC-44 | PASS | Google OIDC, Face Verification และ Exam Agent ยัง deferred |
| AC-45 | PASS | WP25 ยังไม่เริ่ม |

## Completion gates

| Gate | Result |
| --- | --- |
| OWNER_WP23_ACCEPTANCE | YES |
| D04_APPLICABLE_ACTIVATION_POLICY_APPROVED | YES |
| D05_SESSION_AND_RECOVERY_POLICY_APPROVED | YES |
| WP24_AUTHORIZED | YES |
| WP24_STARTED | YES |
| WP24_MIGRATION_VERIFIED | YES · disposable PostgreSQL |
| EXISTING_ADMIN_IDENTITY_PRESERVED | YES |
| EXISTING_REFERENCE_DATA_PRESERVED | YES |
| REAL_PASSWORD_AUTHENTICATION_VERIFIED | YES · synthetic |
| FIRST_USE_PASSWORD_CHANGE_ENFORCED | YES · synthetic plus verified application flag |
| SERVER_SESSION_LIFECYCLE_VERIFIED | YES |
| DUPLICATE_LOGIN_POLICY_VERIFIED | YES |
| COOKIE_SECURITY_VERIFIED | YES · actual loopback cookie |
| CSRF_PROTECTION_VERIFIED | YES |
| AUTHORIZATION_VERIFIED | YES |
| ACTIVATION_INFRASTRUCTURE_VERIFIED | YES |
| RECOVERY_INFRASTRUCTURE_VERIFIED | YES |
| RATE_LIMITING_VERIFIED | YES |
| AUDIT_CHAIN_VERIFIED | YES |
| REAL_FRONTEND_AUTH_INTEGRATED | YES |
| MOCK_LOGIN_DISABLED_IN_REAL_MODE | YES |
| NO_SYNTHETIC_OPERATIONAL_DATA_IN_REAL_MODE | YES |
| TWO_CONSECUTIVE_BACKEND_RUNS_PASSED | YES |
| FRONTEND_REGRESSION_PASSED | YES |
| REAL_MODE_E2E_PASSED | YES |
| ACTUAL_APPLICATION_MIGRATED | YES |
| ACTUAL_OWNER_LOGIN_VERIFIED | NOT_RUN |
| ACTUAL_OWNER_PASSWORD_CHANGE_COMPLETED | NOT_RUN |
| WP24_TECHNICAL_ACCEPTANCE_RECOMMENDED | YES |
| OWNER_WP24_ACCEPTANCE | NOT_RUN |
| READY_FOR_WP25_OWNER_REVIEW | NO |
| WP25_AUTHORIZED | NO |
| WP25_STARTED | NO |

## Changed files and verification

- Backend เพิ่ม wp24_auth.py, wp24_routes.py, wp24_operator.py และ 0003_wp24. Config, middleware, DB readiness และ shared audit writer รองรับ auth mode. Compose overlay เพิ่ม auth key แยกใน secret directory ที่อนุมัติเดิม.
- Frontend เพิ่ม RealAuthApp และแยก AdminSidebarView สำหรับ reuse, bootstrap mode selection ใน main.tsx, real Vite proxy และ package scripts. Prototype AppContext/Mock source หลักและ data fixtures เดิมอยู่ครบ.
- Tests เพิ่ม test_wp24_auth.py, test_wp24_migration.py, guarded disposable browser fixture และ Playwright real-mode suite. Legacy WP23 tests ระบุ revision ที่ทดสอบตรงตัวเพื่อรักษาข้อกำหนดเดิม.
- Regression Backend 56 passed, 2 warnings in 43.92s และ 56 passed, 2 warnings in 44.02s; คง baseline 49 cases. Frontend domain 279/279, prototype Chromium 113 passed (4.9m), real-mode Chromium 1 passed (19.8s). TypeScript, strict persistence, production builds ทั้งสอง mode, Ruff และ git diff --check ผ่าน. รอบ prototype ครั้งแรกผ่าน 108/113 และพบ storage-read race จากการโหลด entry แบบ lazy. คืน synchronous entry ของ prototype ผ่าน build-time mode selection และรัน suite เดิมใหม่ครบ. Chromium ระหว่างรอบทวนถูกรบกวนจาก host suspend และทดสอบใหม่โดยใช้ checkout เดิม.
- Docker readiness anomaly ของ WP23.1 บันทึกไว้และไม่มีข้อสรุปสาเหตุ. Backend full suites และ Chromium runs แยกกัน. Retain test output โดยไม่รวม browser traces หรือ credentials.

ก่อน WP25 ให้เจ้าของเข้าสู่ระบบจริง เปลี่ยนรหัสผ่านชั่วคราว ตรวจ Admin Profile และรับรอง WP24. คู่มือระบุวิธีรับรหัสแบบ local-only. การอนุมัติ WP25 แยกตาม scope.

[Operator Login Guide](SECURELAB_WP24_OPERATOR_LOGIN_GUIDE.md) · [Policy Manifest](SECURELAB_WP24_AUTHENTICATION_POLICY_MANIFEST.md) · [Redacted evidence](docs/verification/wp24/).

## WP24.1 · Real Login runtime verification

12 ธันวาคม 2569 · ตรวจพบพอร์ต Vite 3001 ไม่มี listener ขณะที่ FastAPI และ PostgreSQL healthy. คืนบริการ และตรวจผ่าน Chromium ว่า anonymous session 401/AUTH_REQUIRED เปิดหน้า login ตามปกติ หลังเริ่มบริการและ reload. เพิ่ม startup helper และ targeted outage/recovery regression. Account ID, credential, first-use flag, references 15 รายการ และ audit chain เดิมผ่านการตรวจ. ผล owner login และ password change ยังเป็น NOT_RUN. WP25 ยังไม่เริ่ม. [สาเหตุและข้อจำกัดของหลักฐาน](SECURELAB_WP24_1_AUTH_CONNECTIVITY_DIAGNOSIS_REPORT.md) · [Runtime gates](SECURELAB_WP24_1_RUNTIME_VERIFICATION_REPORT.md).

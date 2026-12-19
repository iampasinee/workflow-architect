# SecureLab WP23.1 · Final Commissioning Report

11 ธันวาคม 2569 · Automated Bootstrap และ Final Commissioning สำเร็จบน securelab_v6_clean_24bc91e7. Owner อนุมัติ admin@itm.kmutnb.ac.th เป็น Admin คนแรก. PostgreSQL ยืนยันสถานะ Active, Admin Code ADM001, ชื่อ ผู้ดูแลระบบ SecureLab และ Can Provision = true. WP23.1 ปิดการตรวจทางเทคนิคแล้ว. Owner Acceptance และการอนุมัติ WP24 ยังแยกจากผลนี้.

## ฐานข้อมูลและ handoff

| Record | ก่อน Bootstrap | หลัง Bootstrap |
| --- | ---: | ---: |
| Account / Admin Profile / Password Credential / Bootstrap Installation | 0 ต่อรายการ | 1 ต่อรายการ |
| Faculty / Department / Major | 1 / 1 / 5 | 1 / 1 / 5 |
| Floor / Physical Room | 1 / 7 | 1 / 7 |
| AuditEvent | 2 | 3 |

Schema ยังอยู่ที่ 0002_wp23 และมี 10 domain tables. ตรวจ canonical references ครบ 15 รายการตาม D02/D03. App ไม่มี Student, Teacher, Course, Exam หรือ synthetic operational records. PostgreSQL ยืนยัน canonical Account, Admin Profile, Password Credential และ singleton marker ว่าอ้างบัญชีเดียวกัน. อ่านสถานะหลัง commit ได้ bootstrapped: true. Credential ใช้ Argon2id และตรวจรหัสผ่านจากไฟล์ handoff เทียบกับ credential ที่ commit แล้วผ่านโดยเปิดเผยเฉพาะผลตรวจ.

ตรวจ Audit Hash Chain ทั้งก่อนและหลัง. Seed audit เดิมสองรายการมี digest ตรงกับก่อน Bootstrap. Event ที่สามเป็น bootstrap_admin, correlation ID e5b6c97e-9466-4bed-9133-830cd4207ebd, อ้างถึง Account ที่สร้างจริงและผ่าน chain verification. การรันซ้ำคืน ALREADY_INITIALIZED, เก็บ credential และไฟล์เดิม และไม่เพิ่ม audit record.

ไฟล์ handoff อยู่ที่ %LOCALAPPDATA%\SecureLab-WP23-24bc91e7\initial-admin.json. ตรวจ NTFS owner/DACL ของ directory และไฟล์ผ่าน และยืนยันการเปิดอ่านจาก Windows user ปัจจุบันโดยไม่แสดงเนื้อหา. การตรวจ ACL แยกครั้งแรกติด execution policy ของ PowerShell หลัง DB commit จึงรันตัวตรวจใน process ที่ใช้ policy เฉพาะการตรวจและยืนยันผลซ้ำ. [คู่มือรับ credential](SECURELAB_WP23_1_CREDENTIAL_HANDOFF_GUIDE.md) · [Actual commissioning evidence](docs/verification/wp23_1/commissioning-outcome.json).

## Acceptance criteria

| AC | Result | หลักฐาน |
| --- | --- | --- |
| AC-01 | PASS | Exact app topology, existing volume, read-only identity และ verified images |
| AC-02 | PASS | Test loopback 25434, distinct network/volume, operator CLI ปฏิเสธ test profile |
| AC-03 | PASS | Storage metadata ของ WP21/WP22 ตรงกับก่อนเริ่ม |
| AC-04 | PASS | 10 tables, constraints, indexes และ triggers ตรงกับ WP23 |
| AC-05 | PASS | Migration marker 0002_wp23 |
| AC-06 | PASS | ตรวจจำนวนทั้งสิบตาราง |
| AC-07 | PASS | การตรวจแอปเป็น read-only. Resets ใช้เฉพาะ disposable test |
| AC-08 | PASS | Faculty/Department/Majors พร้อม exact identities |
| AC-09 | PASS | Floor 4 และ physical rooms 7 |
| AC-10 | PASS | verify-only เทียบ canonical seed; existing seed regression ยืนยัน idempotency |
| AC-11 | PASS | App มีเพียง approved references, first Admin และ system audit events |
| AC-12 | PASS | automation เรียก canonical bootstrap ใน PostgreSQL integration |
| AC-13 | PASS | Owner อนุมัติอีเมลเต็มและผลอ่านกลับตรงกัน |
| AC-14 | PASS | Windows CSPRNG 32 bytes และตรวจ password policy |
| AC-15 | PASS | ตรวจ actual NTFS owner/DACL และเปิดไฟล์แบบอ่านอย่างเดียวจาก Windows user ปัจจุบัน |
| AC-16 | PASS | Redacted evidence เก็บผล boolean และ audit metadata. ไฟล์ handoff อยู่ใน protected profile |
| AC-17 | PASS | PostgreSQL ยืนยัน Argon2id และตรวจ handoff กับ committed credential ผ่าน |
| AC-18 | PASS | Actual read-back ยืนยัน exactly one Active Admin |
| AC-19 | PASS | Account, Admin Profile, credential และ marker อ้างถึง Account เดียวกัน |
| AC-20 | PASS | Can Provision = true บน actual Admin Profile |
| AC-21 | PASS | Actual singleton หนึ่งรายการและ disposable PostgreSQL constraints ผ่าน |
| AC-22 | PASS | Application repeat คืน ALREADY_INITIALIZED และรักษา credential, handoff และ audit count |
| AC-23 | PASS | สอง concurrent transactions commit Admin ได้หนึ่งรายการ |
| AC-24 | PASS | Injected audit failure rollback ทั้ง bootstrap transaction |
| AC-25 | PASS | Actual bootstrap_admin event อ้างถึง Account ที่สร้างและมี correlation ID |
| AC-26 | PASS | Audit chain ก่อนและหลังผ่าน และ pre-bootstrap event fingerprint ตรงกัน |
| AC-27 | PASS | Post-commit read-back ยืนยัน complete chain จาก local genesis |
| AC-28 | PASS | Actual read-back bootstrapped: true |
| AC-29 | PASS | บันทึกขอบเขต Mock Auth, LocalStorage, IndexedDB และ retirement paths |
| AC-30 | PASS | คง 43 tests เดิม รวม WP22 32 รายการ |
| AC-31 | PASS | ผล suite เต็มสองรอบด้านล่าง |
| AC-32 | PASS | ผล FE-02.6 regression ด้านล่าง |
| AC-33 | PASS | OIDC, Face Verification และ Exam Agent ยัง deferred |
| AC-34 | PASS | WP24 ยังไม่เริ่ม |
| AC-35 | PASS | Actual handoff พร้อมและตรวจสิทธิ์เปิดอ่านจาก Windows user ปัจจุบันแล้ว |

## Completion gates

| Gate | Result |
| --- | --- |
| WP23_APPLICATION_TARGET_VERIFIED | YES |
| WP23_TEST_TARGET_ISOLATED | YES |
| EXISTING_WP21_VOLUME_PRESERVED | YES |
| EXISTING_WP22_VOLUME_PRESERVED | YES |
| EXISTING_SCHEMA_PRESERVED | YES |
| CLEAN_INITIAL_DATA_VERIFIED | YES |
| APPROVED_REFERENCE_DATA_PRESERVED | YES |
| NO_SYNTHETIC_OPERATIONAL_DATA | YES |
| NO_UNAUTHORIZED_DATA_DELETED | YES |
| AUTOMATED_BOOTSTRAP_VERIFIED | YES |
| AUTHORIZED_ADMIN_IDENTITY_VERIFIED | YES |
| SECURE_PASSWORD_GENERATION_VERIFIED | YES |
| PROTECTED_CREDENTIAL_HANDOFF_VERIFIED | YES |
| ARGON2ID_STORAGE_VERIFIED | YES |
| BOOTSTRAP_SINGLETON_VERIFIED | YES |
| BOOTSTRAP_ATOMICITY_VERIFIED | YES |
| BOOTSTRAP_CONCURRENCY_VERIFIED | YES |
| ACTUAL_BOOTSTRAP_ADMIN_COMMISSIONED | YES |
| ACTUAL_BOOTSTRAPPED_STATUS_TRUE | YES |
| AUDIT_CHAIN_INTEGRITY_VERIFIED | YES · current actual chain |
| TWO_CONSECUTIVE_BACKEND_RUNS_PASSED | YES |
| FRONTEND_REGRESSION_PASSED | YES |
| PROTOTYPE_DATA_BOUNDARIES_DOCUMENTED | YES |
| WP23_TECHNICAL_ACCEPTANCE_RECOMMENDED | YES |
| OWNER_WP23_ACCEPTANCE | YES · คำสั่ง WP24 |
| READY_FOR_WP24_OWNER_REVIEW | YES |
| WP24_AUTHORIZED | NO |
| WP24_STARTED | NO |

## Regression

- Backend ใช้ pytest -q -s --basetemp <approved test namespace> จาก Windows virtualenv ที่ lock ไว้ เปิด PostgreSQL และ lifecycle flags ทั้งชุด. มี 49 tests ต่อรอบ รวม 43 เดิมและ 6 ใหม่. รอบที่สองของการตรวจครั้งแรกได้ HTTP 503 จาก readiness หลัง PostgreSQL restart ใน test เดิมระหว่างรัน Chromium พร้อมกัน จึงรัน Backend แบบแยกหลัง Frontend จบ. เก็บทุกผลไว้ด้านล่าง.
- Frontend รัน 20 domain scripts ผ่าน npm.cmd run และรัน lint, check:persistence, build, test:e2e -- --workers=4 --reporter=list,json --output <isolated temp>. ใช้ isolated Playwright Chromium contexts. Production build มี bundle size warning. git diff --check ผ่าน.
- Docker test services หยุดแล้วและเก็บ volumes. App API ตอบ readiness 200 หลัง commissioning.

| Backend run | Passed | Failed | Errors | Skipped | Warnings | Exit | Duration / summary |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| wp231-run-1 | 49 | 0 | 0 | 0 | 1 | 0 | 49 passed, 1 warning in 118.45s (0:01:58) |
| wp231-run-2 | 48 | 1 | 0 | 0 | 1 | 1 | 1 failed, 48 passed, 1 warning in 350.97s (0:05:50) |
| wp231-recheck-1 | 49 | 0 | 0 | 0 | 1 | 0 | 49 passed, 1 warning in 37.41s |
| wp231-recheck-2 | 49 | 0 | 0 | 0 | 1 | 0 | 49 passed, 1 warning in 35.50s |

Frontend domain 279/279 · Chromium 113 passed (7.6m).

รอบ commissioning ใช้ source และ test baseline ที่ตรวจผ่านด้านล่างโดยไม่มี source change. ตรวจ operator image provenance ซ้ำก่อน commit.

- Frontend E4B4FB6DCA20D7596CB8423F7D5BBF65B68D74EB031FB1EE8F8DE1B80111278C
- Backend 822E65C13993BA6BFED6D315A5DE45E69BD1801AD218636F41D4246B295BA7C4
- Backend tests 8AF82447F626E44A3A3FD4506A997EC5E89CE66CE7F0F2BA1920D3CB413BF534

[หลักฐาน regression](docs/verification/wp23_1/regression.json) · [Volume preservation](docs/verification/wp23_1/volume-preservation.json).

[หลักฐาน](docs/verification/wp23_1/) · [Implementation](SECURELAB_WP23_1_AUTOMATED_BOOTSTRAP_REPORT.md) · [Inventory](SECURELAB_WP23_1_DATA_INVENTORY.md) · [WP24 readiness](SECURELAB_WP24_READINESS_SUMMARY.md).

## Owner Acceptance

คำสั่ง WP24 ระบุให้ถือว่า Owner รับรอง WP23/WP23.1 technical closure และอนุมัติ WP24. Acceptance gate สำหรับ WP23 คงสถานะ YES ตั้งแต่คำสั่งนี้. [WP24 policy and approvals](SECURELAB_WP24_AUTHENTICATION_POLICY_MANIFEST.md).

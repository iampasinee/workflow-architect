# SecureLab WP23 · Closure Report

10 ธันวาคม 2569 · สถานะ ณ รอบ WP23 เดิม. Implementation และการตรวจทางเทคนิคพร้อมส่งต่อให้เจ้าของทำ commissioning. ฐานข้อมูลแอปอยู่ที่ revision 0002_wp23 และมี reference records 15 รายการตาม D02/D03 พร้อม audit events 2 รายการ. บัญชี Admin จริงและ bootstrap marker ยังเป็น 0. เจ้าของรับรอง WP22 และอนุมัติ WP23 exact targets, D02, D03, D04 และ SHA-256 Audit Hash Chain. WP24 ยังรอการอนุมัติแยก.

## Acceptance gates และผลจาก WP23.1

| Gate | Result |
| --- | --- |
| OWNER_WP22_ACCEPTANCE | YES |
| WP23_ENVIRONMENT_TARGETS_APPROVED | YES |
| D02_REFERENCE_SEED_APPROVED | YES |
| D03_ROOM_REFERENCE_SEED_APPROVED | YES |
| D04_BOOTSTRAP_MECHANISM_APPROVED | YES |
| AUDIT_CHAIN_MECHANISM_APPROVED | YES |
| WP23_DOMAIN_MIGRATIONS_VERIFIED | YES |
| WP23_TEN_TABLE_SCHEMA_VERIFIED | YES |
| CLEAN_INITIAL_DATA_VERIFIED | YES |
| REFERENCE_SEED_IDEMPOTENCY_VERIFIED | YES |
| BOOTSTRAP_CLI_IMPLEMENTED | YES |
| BOOTSTRAP_ATOMICITY_VERIFIED | YES |
| BOOTSTRAP_CONCURRENCY_VERIFIED | YES |
| ARGON2ID_STORAGE_VERIFIED | YES |
| AUDIT_INTEGRITY_VERIFIED | YES |
| SYNTHETIC_BOOTSTRAP_TEST_PASSED | YES |
| ACTUAL_APPLICATION_DATABASE_INITIALIZED | YES |
| ACTUAL_BOOTSTRAP_ADMIN_COMMISSIONED | YES · WP23.1 final commissioning |
| EXISTING_BACKEND_REGRESSION_PASSED | YES |
| TWO_CONSECUTIVE_BACKEND_RUNS_PASSED | YES |
| FRONTEND_BASELINE_PRESERVED | YES |
| WP21_VOLUME_PRESERVED | YES |
| WP22_VOLUME_PRESERVED | YES |
| NO_ACTUAL_OPERATIONAL_DATA_DELETED | YES |
| WP23_TECHNICAL_ACCEPTANCE_RECOMMENDED | YES · WP23.1 final commissioning |
| OWNER_WP23_ACCEPTANCE | YES · คำสั่ง WP24 |
| READY_FOR_WP24_OWNER_REVIEW | YES · WP23.1 final commissioning |
| WP24_AUTHORIZED | NO |
| WP24_STARTED | NO |

## หลักฐาน AC-01–30

| Criteria | Result และหลักฐาน |
| --- | --- |
| AC-01–03 | PASS · Owner รับรอง WP22. ตรวจ Docker isolation, ports, runtime image และ volume metadata ก่อนและหลัง. |
| AC-04–07 | PASS · Additive revision และ 10 tables ตาม V6.1. ตรวจ constraints, indexes, downgrade/re-upgrade และ intentional failed migration rollback บน test เท่านั้น. |
| AC-08–11 | PASS · Seed D02/D03 ตรง manifest, repeat insert 0, ตรวจ conflict ใน transaction และไม่มี demo operational records ใน app. |
| AC-12–13 | PASS · CLI จำกัด app target และ migration DB identity, ปฏิเสธ non-interactive prompt และ Linux PTY probe ยืนยัน password no-echo ทั้งสองช่อง. |
| AC-14–20 | PASS บน disposable PostgreSQL · Hash verification, canonical FK, singleton, race สอง connections, rollback, repeat hash เดิม และ bootstrap audit event. |
| AC-21–22 | PASS ในขอบเขต WP23 · Chain verification ตรวจ alteration และ reordering. Evidence เก็บ counts, state และ correlation IDs จาก seed เท่านั้น. รหัสผ่านและ credential hashes ไม่ปรากฏในหลักฐานที่บันทึก. |
| AC-23–24 | PASS · PostgreSQL ปฏิเสธ runtime role ใน 10 ตาราง, guard tests ครอบคลุม app, legacy targets และ wrong endpoint. Downgrade และ synthetic writes ใช้เฉพาะ test. |
| AC-25–27 | PASS · Credential reference, marker, seed และ chain อยู่ครบหลังสร้าง test DB container ใหม่. 43/43 สองรอบ รวม 32 tests จาก WP22. |
| AC-28 | PASS · Frontend domain 279/279, Chromium 113/113, lint, strict persistence และ build ผ่าน. Fingerprint ตรง baseline. |
| AC-29 | PASS เฉพาะการบันทึกสถานะ · CLI check บน app ได้ bootstrapped: false. Actual commissioning ยังไม่เกิดขึ้น. |
| AC-30 | PASS · WP21/WP22 volume metadata ตรงก่อนและหลัง ไม่มีการลบ operational data, import demo หรือแตะ user browser storage. |

## Regression และสภาพแวดล้อม

- Backend รัน pytest -q -s --basetemp <approved test namespace>/test/pytest-tmp/run-1 และ run-2 จาก backend ด้วย virtualenv ที่สร้างผ่าน uv sync --locked. ทั้งสองรอบเปิด PostgreSQL และ Compose lifecycle tests. รอบแรก 43 passed ใน 40.01s และรอบสอง 43 passed ใน 34.92s. ทั้งสองรอบมี TestClient httpx deprecation warning. ruff check backend ผ่าน.
- Frontend รัน npm.cmd run สำหรับ domain scripts ทั้ง 20 คำสั่งตาม [regression evidence](docs/verification/wp23/regression.json), lint, check:persistence, build และ test:e2e -- --workers=4 --reporter=list,json --output <WP23 temp>/frontend-e2e. Chromium ใช้ Playwright controlled contexts. Production build มี bundle-size warning. git diff --check ผ่าน.
- Frontend fingerprint ก่อนและหลัง E4B4FB6DCA20D7596CB8423F7D5BBF65B68D74EB031FB1EE8F8DE1B80111278C. Backend จาก 86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF เป็น 24A548E53AD8017AD6163E3902ED81F7D41587B324C4F407A8FD407331DF6743. Docker image provenance ตรวจ byte hashes ของ runtime source และตรวจ version ของ packages ใน image กับ uv.lock.
- การเริ่ม disposable test ครั้งแรกหยุดเมื่อ Linux รัน role-init script ที่มี CRLF. ปรับ line endings เป็น LF และตรวจ identity, volume, จำนวน application tables และ roles เดิมเป็นศูนย์ก่อนเรียก role initializer ซ้ำบน test เท่านั้น. เก็บ volume test เดิมไว้. เริ่ม clean app หลัง backend regression ผ่าน และ role initializer ทำงานตาม lifecycle ปกติ.
- หยุดเฉพาะ WP23 test API และ DB หลังจบทดสอบ เก็บ 2 WP23 volumes และเก็บ app services พร้อมให้ operator ทำ commissioning. WP21/WP22 volumes และ containers เดิมยังอยู่.

## Files และ dependency

- Schema, seed, audit, CLI และ target guards อยู่ใน backend/app/wp23_{models,initialization,audit,cli,target}.py.
- Runtime isolation และ Alembic อยู่ใน backend/compose.wp23.yaml, backend/app/config.py, backend/docker/init/10-roles.sh, backend/migrations/env.py และ backend/migrations/versions/0002_wp23.py.
- Test guard และ regressions อยู่ใน backend/tests/conftest.py, test_container_runtime.py, test_migrations_and_roles.py, test_postgres.py และ test_wp23.py.
- backend/pyproject.toml และ backend/uv.lock เพิ่ม argon2-cffi 25.1.0 พร้อม transitive bindings, cffi และ pycparser. ใช้ Argon2id RFC 9106 low-memory profile. [argon2-cffi API](https://argon2-cffi.readthedocs.io/en/25.1.0/api.html).
- ปรับรายงาน WP23, decision register, V6 progress และ implementation roadmap เพื่อบันทึกสถานะ. รายงาน WP22 เพิ่มคำรับรองภายหลังจากเจ้าของ.

## เงื่อนไขก่อน WP24

Owner หรือ authorized operator รันคำสั่ง bootstrap ใน [Operator Guide](SECURELAB_WP23_BOOTSTRAP_OPERATOR_GUIDE.md) แล้วตรวจ bootstrapped: true และ chain verification. ใช้ผลจริงประกอบการตรวจรับ WP23 และขออนุมัติ WP24 เป็นขั้นตอนแยก. V6.1 ยังแยก ordinary-user activation, credential delivery, production auth, Google OIDC, Face Verification, Exam Agent และ Offline Integration ไปตาม phase ที่เกี่ยวข้อง. BP05 และ BP06A คงเดิม. Audit chain มี local genesis และข้อจำกัดต่อ privileged rewrite ตาม Schema และ Bootstrap reports.

[Approved environment](SECURELAB_WP23_ENVIRONMENT_MANIFEST.md) · [Owner decisions](SECURELAB_WP23_INITIAL_DATA_DECISION_MANIFEST.md) · [Schema report](SECURELAB_WP23_DATABASE_SCHEMA_REPORT.md) · [Clean DB evidence](docs/verification/wp23/app-runtime.json) · [Isolation and fingerprints](docs/verification/wp23/isolation-and-fingerprints.json) · [Image provenance](docs/verification/wp23/image-provenance.json).

## WP23.1 commissioning follow-up

11 ธันวาคม 2569 · Owner อนุมัติ admin@itm.kmutnb.ac.th และ WP23.1 สร้าง Admin สำเร็จ. PostgreSQL ยืนยัน bootstrapped: true, Argon2id, protected handoff, canonical references 15 รายการ และ audit chain 3 events. Gate ที่เปลี่ยนตามผล WP23.1 ระบุไว้ในตาราง. คำสั่ง WP24 ระบุ Owner Acceptance ของ WP23 และอนุมัติเริ่ม WP24. [WP23.1 Final Commissioning Report](SECURELAB_WP23_1_FINAL_COMMISSIONING_REPORT.md).

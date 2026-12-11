# SecureLab WP22 · Foundation Requalification

## ผลก่อน execution

Owner ยอมรับ V6/V6.1 architecture candidate และอนุมัติ D01 ในหลักการตามคำขอ WP22 §1. การอนุมัติรันจริงรอยืนยัน targets. ตรวจ fingerprints ได้ตรง FE-02.6 E4B4FB6DCA20D7596CB8423F7D5BBF65B68D74EB031FB1EE8F8DE1B80111278C และ WP21 86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF. อ้างอิง FE-02.6 33/33, cross-role 20/20 และ V6 regression 279/279 Domain, 113/113 Chromium. V6.1 evidence ระบุ 75 ตาราง (62 initial/13 deferred), 131 FK, 117 API operations. ทั้งหมดเป็น candidate schema. Runtime ของ WP22 ยังไม่เริ่ม.

ตรวจ Compose, lock, role-init, SQLAlchemy Engine/session, FastAPI readiness และ Alembic environment. Bootstrap กำหนดฐานเฉพาะที่อนุญาต. Migrator ตรวจ current_user/current_database. Fixture ตรวจ env=test, loopback, DB name, migrator role และ wp21_test_fixture. Lifecycle harness ตรวจ project regex, Compose port และ container labels ก่อน stop/recreate. Revision 0001_foundation เป็น marker ไม่มี domain DDL.

Compose static dry run exit 0 ทั้ง quiet และ JSON. Target ports ว่างเมื่อสำรวจ. Engine API ไม่ตอบ จึงยังตรวจ Docker resources, mounts runtime และ actual volume เดิมไม่ได้. ไม่มีการเริ่ม services, สร้าง secret files, apply migration หรือเปลี่ยน runtime code. btree_gist จะตรวจ availability และ privileges หลังอนุมัติ โดยไม่มีการติดตั้ง. Readiness timing 3.016s และ Backend 32/32 เป็นผลย้อนหลัง WP21.

[Environment manifest](SECURELAB_WP22_ENVIRONMENT_MANIFEST.md) · [Preflight evidence](docs/verification/wp22/preflight.json) · [WP21 closure](SECURELAB_WP21_CLOSURE_REPORT.md)


## ผล requalification หลังอนุมัติ

Owner ยืนยัน V6/V6.1, D01 และ exact targets ในข้อความอนุมัติ WP22. Docker Engine 29.8.0 ตอบสนอง, Compose v5.5.1 ตรวจ inventory แล้วเป้าหมายว่างและพอร์ตว่าง. พบ volume เดิมก่อนเริ่ม. Compose config ผ่าน และ runtime dry-run แบบ --no-start ผ่านก่อน up. Dry-run ที่ใช้ --wait รายงานปัญหา simulated API healthcheck; ตรวจซ้ำแบบ no-start ด้วย secret refs ที่มีอยู่จึงผ่าน และการเริ่มจริง with --wait exit 0. ไม่มีการเริ่ม project อื่น.

ตรวจ image จาก OCI archive ที่ export ด้วย image ID sha256:e8e70790f9bb0cfcb6f9ce0712355b854149567f0a58bd078514c57b6d247edb. เปรียบเทียบ SHA-256 แบบ byte-for-byte ครบ 10 runtime/migration/config files ไม่มีความต่าง และ installed dependency versions ทั้ง 23 distributions อยู่ใน uv.lock. ตรวจ image ID ของ API และ migrator containers หลัง start. ไม่มีการ retag/rebuild. Role init script ใช้ read-only source ของ checkout.

### Runtime, permissions และ persistence

| รายการ | ผล |
| --- | --- |
| Runtime | PostgreSQL 17.12 (Debian 17.12-1.pgdg12+1), liveness HTTP 200 ok, readiness HTTP 200 ready, ทำงานปกติอีกครั้งหลัง restart |
| Role separation | Runtime/migrator ต่อ DB securelab_wp21_test. Runtime ไม่มี superuser/CREATEROLE/CREATEDB/BYPASSRLS/replication, database CREATE และ schema CREATE. Migrator สร้าง object ใน schema ที่เป็นเจ้าของได้ |
| Denial assertions | ทั้งสอง suite ยืนยัน SQLSTATE 42501 สำหรับ CREATE ใน securelab/public, temp table, ALTER/SET ROLE และอ่าน Alembic marker ด้วย runtime role |
| Migration | One-shot exit 0; alembic current → 0001_foundation (head). Upgrade ซ้ำและ downgrade/upgrade บน approved DB ผ่าน. Failure fixture ทำ rollback ทั้ง DDL และ marker. securelab มีเฉพาะ alembic_version และไม่มี synthetic fixture table ค้าง |
| Storage lifecycle | Synthetic record คงอยู่หลัง force-recreation ใน named volume เดิมของ WP22 และ test ลบเฉพาะตารางของตัวเองหลังตรวจ |
| Secrets and DSN | API mount เฉพาะ runtime password-file reference. Config rejection/redaction tests ผ่านและ integration fixture ตรวจ test DB/role/schema ก่อนเขียน. ใช้เพียง infrastructure credentials ที่สร้างเฉพาะ WP22 |
| btree_gist | Catalog มี version 1.7, trusted และยังไม่ติดตั้ง. Migrator/runtime ไม่มี CREATE ที่ระดับ database. การเปิด extension ต้องมีผู้ได้รับสิทธิ์หรือ approved grant ในเฟสภายหลัง |
| Isolation | Backend bind loopback ตาม Manifest. ตรวจ old volume metadata และ unrelated container IDs/status/timestamps ก่อน–หลังเท่ากัน. WP22 volume เก็บไว้และ target ports ปิดแล้ว |

### Regression

| Command | Result |
| --- | --- |
| uv run --locked pytest -q -s --basetemp <approved-temp>/pytest-tmp/run-1 | 32/32 · exit 0 · 30.6s รวม uv/launcher · outage readiness 503 ใน 3.000s; liveness 200 |
| uv run --locked pytest -q -s --basetemp <approved-temp>/pytest-tmp/run-2 | 32/32 · exit 0 · 30.1s รวม uv/launcher · outage readiness 503 ใน 3.000s; liveness 200 |
| Frontend domain scripts 20 ชุด | 279/279 · exit 0 |
| npm.cmd run lint, check:persistence, build | ทั้งสาม exit 0 |
| npm.cmd run test:e2e -- --workers=4 --reporter=list,json --output <approved-temp>/frontend-e2e-output | 113/113 · exit 0 · fail/skip/retry/flaky 0 |
| npm.cmd run test:e2e -- e2e/smoke.spec.ts e2e/teacherProfile.spec.ts e2e/persistence.spec.ts --workers=2 --reporter=list,json --output <approved-temp>/frontend-offline-output | 8/8 · exit 0 · ทดสอบหลัง API และ DB หยุดใน Chromium context แยก |

รอบ Backend ก่อนสองรอบสรุปพบ 17 passed/15 setup errors เนื่องจาก parent ของ pytest --basetemp ยังไม่มี. สร้าง parent เฉพาะ namespace ที่อนุมัติแล้วรันเต็มใหม่สองรอบ. การเรียก wrapper และ Docker inspect ครั้งแรกพบข้อจำกัด PowerShell script policy และการ quote template จึงใช้ ScriptBlock ใน shell ปัจจุบันและ parse Mounts JSON. ไม่แก้ runtime/test source. Backend มี TestClient deprecation warning เดิม. Frontend build เตือน chunk >500 kB และ Playwright มี NO_COLOR/FORCE_COLOR notices. ค่า outage เทียบ historical 3.016s ใช้เป็น observation.

เปลี่ยนเฉพาะ WP22 reports, Manifest, V6 progress, Decision Register และ evidence. ตรวจ fingerprint ก่อน/หลังทั้งสอง Backend runs และตอนปิดตรงกับ baseline. ไม่มีการเปลี่ยน Frontend หรือ Backend code, ลบข้อมูล, สร้าง real account หรือเริ่ม WP23.

[Closure gates](SECURELAB_WP22_CLOSURE_REPORT.md) · [Regression evidence](docs/verification/wp22/closure-evidence.json) · [Runtime catalog](docs/verification/wp22/runtime-catalog.json).

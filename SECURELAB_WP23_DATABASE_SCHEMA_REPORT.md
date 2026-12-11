# SecureLab WP23 · Database Schema Report

10 ธันวาคม 2569 · ตรวจ PostgreSQL 17.12 บน app และ disposable test ที่อนุมัติ. Alembic ใช้ 0001_foundation → 0002_wp23. ตรวจ upgrade, downgrade ถึง foundation และ re-upgrade บน test. ทดสอบ failure กลาง revision แยกเพื่อยืนยัน rollback ของ DDL และ revision marker. Schema securelab มี 10 domain tables และ Alembic marker หนึ่งตาราง.

| Table | PK | Constraints และ indexes ที่มีผล |
| --- | --- | --- |
| account | UUID id | normalized email unique, unique (id, role), role และ lifecycle allowlists, role-domain และ version checks, role immutable trigger |
| admin_profile | UUID id | unique account_id และ admin_code, composite FK (account_id, account_role) ไป Account, role=admin |
| password_credential | account_id | FK ไป Account, timestamptz changed_at, check คำนำหน้า Argon2id และ CLI สร้าง encoded hash |
| bootstrap_installation | singleton | CHECK singleton=1, admin_account_id unique และ FK ไป Account, immutable marker |
| audit_event | UUID id | nullable actor FK, UUID correlation, JSONB evidence, result allowlist, unique sequence และ digest, chain version/length checks, indexes สำหรับ actor, correlation และ (exam_id, occurred_at, id) |
| faculty | UUID id | unique code, lifecycle และ version checks |
| department | UUID id | Faculty FK, unique (faculty_id, code) และ (id, faculty_id), lifecycle และ version checks |
| major | UUID id | Department FK, unique (department_id, code), lifecycle และ version checks |
| floor | UUID id | unique floor_number, positive floor number และ lifecycle check |
| physical_room | UUID id | Floor FK, unique (floor_id, room_code), lifecycle check |

ตรวจชื่อคอลัมน์และ nullability ของตารางจริงตรงกับ V6.1 Data Dictionary ครบ 10 ตาราง. Backend integration ตรวจ PK, FK, UNIQUE, CHECK และ indexes เทียบกับ SQLAlchemy metadata. FK ใน WP23 ใช้ ON DELETE RESTRICT. Index ของ FK ที่จำเป็นใช้ index ที่มีคอลัมน์นำตรงกันจาก PK/UNIQUE หรือ dedicated index. เก็บรายการ constraints, indexes และ trigger definitions จาก PostgreSQL catalog ใน evidence.

Audit context exam_id, attempt_id และ admission_id เป็น nullable UUID พร้อม temporary NULL-only checks. FK มีกำหนดเพิ่มใน WP30, WP32 และ WP34 ตามลำดับ. WP23 ใช้ explicit system principal สำหรับ seed/bootstrap และเก็บ Account UUID ที่เป็นเป้าหมายของ Bootstrap. Database trigger บังคับ append-only สำหรับ audit และรักษา invariant ว่าหลัง bootstrap ต้องเหลือ active provisioning Admin ที่มี credential. Runtime DB role อ่านหรือเขียน 10 ตารางนี้ไม่ได้. Migrator เป็นเจ้าของ schema และเป็น DB role ของ local CLI.

รายละเอียด implementation ที่ต้องคำนึงถึงในการต่อยอด V6.1 คือ PostgreSQL สร้าง SMALLSERIAL สำหรับ singleton PK ตามการ compile ของ SQLAlchemy. CLI ระบุค่า 1 เสมอและฐานข้อมูลบังคับ CHECK singleton=1. Audit role, command, provenance และ evidence ที่ WP23 เขียนจริงถูกจำกัดผ่าน WP23 service. Policy สำหรับการเปิด writer ใหม่และการเชื่อม context เป็นงานของแพ็กเกจที่ได้รับมอบหมายใน V6.1.

[Data Dictionary](docs/architecture/v6/05_DATA_DICTIONARY.md) · [Dependency Matrix](SECURELAB_V6_1_MIGRATION_DEPENDENCY_MATRIX.md) · [Actual schema and triggers](docs/verification/wp23/app-runtime.json) · [Comparison](docs/verification/wp23/schema-comparison.json).

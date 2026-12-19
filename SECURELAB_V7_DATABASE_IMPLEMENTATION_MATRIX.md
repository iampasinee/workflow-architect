# SecureLab V7 · Database implementation matrix

| Revision | เจ้าของ schema และข้อมูล | ขอบเขต |
| --- | --- | --- |
| `0001_foundation` | Foundation marker และ guarded migration | WP21/22 |
| `0002_wp23` | account, admin_profile, password_credential, bootstrap_installation, audit_event, faculty, department, major, floor, physical_room | WP23 / WP23.1 · one Admin และ reference data 15 รายการ |
| `0003_wp24` | account_session, account_activation, password_recovery, auth_rate_bucket, idempotency_record และ first-use flag | WP24/24.1 |
| `0004_wp25` | class_group_counter, class_group และ runtime grants | WP25 · additive, scoped unique/foreign keys, persistent sequence |
| `0005_wp26_masters` | student_profile, teacher_profile, import_batch | เปิดใน local application ร่วมกับ `0006_wp26_lifecycle` |
| `0006_wp26_lifecycle` | `wp26_eligible_account` view, การเปลี่ยนสถานะ Account และ grants สำหรับ lifecycle | Application revision จริง 20 tables ไม่นับ Alembic |
| `0007_wp27_catalog` | `course`, `course_period`, `section` และรองรับ `course_catalog` import kind | Disposable candidate |
| `0008_wp28_section_assignments` | `section_teacher`, canonical primary/co และรองรับ `teaching_plan` import kind | Historical disposable checkpoint 24 tables จากการอ่าน PostgreSQL |
| `0009_wp28_rosters` | `section_cohort`, `section_cohort_group`, `section_roster_exception`, สอง membership views และ `section_roster` import kind | Disposable candidate · ใช้ FK เทียบ Major และ Admission Year ของ Class Group, เก็บ exclusion แยก และแยก pending จาก configured-empty |
| `0010_wp29_inventory` | `exam_room`, `seat`, `room_unused_position`, `computer_device` และ `administrative_ready_seats` | Disposable candidate · ห้องอ้างอิงเดิมทั้งเจ็ดห้อง คง stable Seat ID และใช้ read-only capacity projection สำหรับข้อมูลทะเบียน |
| `0011_wp30_exam_drafts` | `exam_draft` ที่อ้าง Teacher profile และเก็บ wizard state แบบมี schema version | Disposable · ก่อนเริ่ม Exam, reservations และ publication |
| WP30–WP35 | Exam, Attempt, stored bytes/receipts, export/retention | ดูสถานะใน Progress |

Migration `0004_wp25` ใช้ Foreign Key `(major_id, admission_year)` และคง counter หลังลบกลุ่ม การ Verify target ตรวจชื่อ DB, role และ fixture marker ก่อน execute Commit ของ Wizard และ Audit ใช้ transaction เดียวกัน

[WP25 migration](backend/migrations/versions/0004_wp25.py) · [WP26 migration](backend/migrations/versions/0005_wp26_masters.py) · [Migration dependency graph](SECURELAB_V6_1_MIGRATION_DEPENDENCY_MATRIX.md) · [V7 Progress](SECURELAB_AUTONOMOUS_V7_PROGRESS.md)


## WP30 · File Submission Policy

ร่าง WP30 ใช้ JSONB เดิมใน 0011_wp30_drafts การเปลี่ยน UI และ representation นี้ไม่มี migration เพิ่ม การสร้าง immutable Exam Policy Version และ Room Reservation ยังเป็นงานของ WP30 ก่อนเปิดเผยแพร่ [ผลตรวจสอบ](SECURELAB_WP30_FILE_POLICY_VERIFICATION.md)

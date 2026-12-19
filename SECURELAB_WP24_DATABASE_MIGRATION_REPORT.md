# SecureLab WP24 · Database Migration Report

Migration 0003_wp24 ต่อจาก 0002_wp23 แบบ additive. ใช้ PostgreSQL database และ named volume เดิม. Schema เพิ่ม account_session, account_activation, auth_rate_bucket, idempotency_record และ password_recovery. ข้อมูลเดิมอยู่ใน 10 ตาราง รวมแล้ว 15 domain tables และ Alembic marker.

must_change_password อยู่ใน password_credential. Backfill เฉพาะ Account ID ที่ canonical bootstrap marker อ้างอิง. ไม่ rewrite identity หรือ password hash. Session/token digests มี length checks. Token มี expiry, terminal-state และ one outstanding ticket constraints. Idempotency table เตรียมสำหรับ operation contracts ที่ต้อง replay ภายหลัง. WP24 auth replay ใช้ consume marker, revoke และ session transaction.

Disposable PostgreSQL ตรวจ upgrade, guarded downgrade/re-upgrade, unique partial indexes, runtime permissions และ preservation ของ account ID, credential และ audit events. App downgrade ยังปิดผ่าน disposable-only guard. ก่อน app migration สำรอง PostgreSQL custom archive ไว้ใน protected Windows directory และตรวจรายการ archive ผ่าน pg_restore --list. การ restore จริงยังไม่ได้รัน. Recovery ต้องใช้แผนแยกที่เจ้าของอนุมัติก่อน restore ไป target อื่น.

[Baseline](docs/verification/wp24/app-baseline.json) · [Backup evidence](docs/verification/wp24/protected-backup.json) · [Closure](SECURELAB_WP24_CLOSURE_REPORT.md).

## Actual application migration

ใช้ volume เดิมและปรับจาก 0002_wp23 เป็น 0003_wp24. Actual app มี 15 domain tables; Account ID, Admin Profile, credential hash และ bootstrap marker เปรียบเทียบก่อนและหลังแล้วตรงกัน. บันทึก audit เดิม 3 events และ Reference Data 15 รายการคงเดิม. First-use flag true. [หลักฐาน migration](docs/verification/wp24/application-migration.json).

# SecureLab WP21 — Progress checkpoint

## WP21A–B

ตรวจ HEAD b37a28f44793c3ca899ca30634d02e5dc68f625e และ frontend fingerprint C61C0EF734B39B3E337CF6F5440E78E28875F98BDA1E270C7D05412766E51AAC ตรง V4.1. รักษา working tree เดิม. Docker Linux engine เดิมยังไม่เริ่ม ใช้ `docker desktop start --detach` แล้วตรวจ daemon 29.8.0 / Compose 5.5.1 พบ container ของโปรเจกต์อื่นและเก็บไว้โดยไม่มีคำสั่ง mutate. Host Windows 10 Home Single Language, Node 24.18.0, npm 11.16.0. uv 0.11.27 ติดตั้ง CPython 3.12.13 และ resolve uv.lock จาก PyPI. PostgreSQL 17.12, FastAPI 0.165.0, SQLAlchemy 2.0.58 และ Psycopg 3.3.9 ตาม approved major family.

## WP21C–H checkpoint

Backend factory/health, synchronous scoped database sessions, migration baseline และ role-separated Compose พร้อมใช้งาน. สร้าง image และเริ่ม Compose stacks แยก dev/test ด้วย temporary secrets และ named volumes. Pytest รอบแรก 28/28 ผ่านกับ real PostgreSQL ครอบคลุม roles, commit/rollback, SQLSTATE, migration rollback. `pip-audit` runtime graph รอบแรก 0 findings. แก้ format ของไฟล์ Python ตาม Ruff; test-only fixture tables แยกจาก migration history.

ขั้นถัดไปทดสอบ stop/restart/recreate เฉพาะ WP21 test services, graceful shutdown, verified readiness loss/recovery, จากนั้น freeze source เพื่อรัน final backend และ frontend regression. หลักฐานอยู่ `C:/Users/pasinee/AppData/Local/Temp/securelab-wp21-b886a28cd0b843e5bf79d44664b46d74`.

## Final WP21I checkpoint

WP21A–I ผ่านใน development/test. Backend final fingerprint `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF`. Fresh `uv sync --locked`, lock check, Ruff, Compose config/build, runtime OpenAPI validation และ pytest 32/32 ผ่าน. PostgreSQL stop ให้ readiness 503 ใน 3.016 s, liveness 200; restart recover, controlled force-recreate รักษา synthetic row ใน volume เดิม. API shutdown complete. pip-audit runtime/dev/actual container ไม่มี known findings ในรอบนี้.

Frontend 238/238 และ Chromium 33/33 สองรอบ (71.12 s / 56.84 s) บน V4.1 fingerprint เดิม; lint, scoped strict, build, whitespace และ npm audits ผ่าน. Dev stack ยังพร้อมบน 127.0.0.1:18080; test stack หยุดและเก็บ named volume. ไม่มีการเปลี่ยน container ของ project อื่น.

พร้อม owner ตรวจรับ WP21 และ WP22 review. WP22 implementation ไม่ได้รับอนุญาต. Actual user data, domain constraints, BP06A runtime, File Provenance, Offline runtime และ production security คง NOT_RUN. ขั้นตอน คำสั่ง ผล และ gate อยู่ใน [Foundation report](SECURELAB_WP21_BACKEND_FOUNDATION_REPORT.md).

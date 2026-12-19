# SecureLab WP24.1 · Runtime Verification

12 ธันวาคม 2569 · Real Login พร้อมใช้งานในเครื่องที่ http://127.0.0.1:3001/. Backend liveness และ readiness ตอบ 200. ตรวจ Chromium ใน browser context ใหม่โดยไม่ใช้ credential ของเจ้าของ. Anonymous session ผ่าน proxy ตอบ 401/AUTH_REQUIRED ทั้งเปิดครั้งแรกและ reload. Login form แสดงตามปกติ.

## สภาพบริการและข้อมูล

- Docker Desktop context desktop-linux และ Engine 29.8.0. Compose project securelab-wp23-app-24bc91e7 ใช้ DB securelab_v6_clean_24bc91e7, private PostgreSQL db:5432 และ volume securelab-wp23-app-24bc91e7_pgdata. ยืนยัน API bind บน 127.0.0.1:28083 และ origin http://127.0.0.1:3001.
- App API และ PostgreSQL healthy ตลอดการตรวจ. ใช้ API image WP24 ที่มี image ID ตรงกับ WP24 provenance. Auth key mount อ่านได้โดยตรวจเฉพาะสิทธิ์อ่าน. Historical migration container แสดง exit code 0. Startup helper เปิด Vite กลับมาโดยใช้ DB และ API containers เดิม.
- อ่านฐานข้อมูลแบบ read-only ด้วย exact-target guard. Alembic 0003_wp24 และ domain tables 15. Admin Active, Code ADM001, Account ID/Bootstrap/Profile/Credential links ถูกต้อง. เปรียบเทียบก่อนและหลังแล้ว Account ID และ Argon2id credential เดิมตรงกัน. First-use flag ยังเป็น true.
- Reference records เดิมครบ 15 รายการ. Audit Hash Chain ผ่านทั้งก่อนและหลังและมี events 6 รายการเท่าเดิม. Metadata ของ volumes WP21, WP22, WP23 App และ WP23 Test ตรงกับหลักฐานก่อนหน้า.

## การทดสอบ

- Chromium connectivity regression ผ่านทั้งหน้า login จริง, reload, anonymous 401, isolated Vite upstream refusal, recovery และไม่มี mock fallback. ตรวจข้อความจาก Console และ HTTP status แยกจากกัน.
- รัน real-mode Chromium เดิมกับ synthetic account บน disposable PostgreSQL ซ้ำผ่าน 1/1 ใน 19.1 วินาที. ครอบคลุม incorrect credentials, first-use, logout, expiry, backend outage และการกัน Mock Login. คืน fixture baseline เฉพาะ test cluster และหยุด test containers หลังจบ.
- ใช้ผล full regression ของ WP24 ที่ source fingerprints ตรงกันสำหรับ Backend 56/56 สองรอบ, Frontend Domain 279/279 และ Prototype Chromium 113/113. รอบ WP24.1 เพิ่ม startup/verification tooling โดย runtime source ของ React และ FastAPI คงเดิม. git diff --check ผ่าน.

## Completion gates

| Gate | Result |
| --- | --- |
| ROOT_CAUSE_CONFIRMED | YES |
| BACKEND_LIVENESS_VERIFIED | YES |
| BACKEND_READINESS_VERIFIED | YES |
| FRONTEND_PROXY_VERIFIED | YES |
| ANONYMOUS_SESSION_HANDLED_CORRECTLY | YES |
| AUTH_CONNECTIVITY_ERROR_RESOLVED | YES |
| REAL_LOGIN_PAGE_AVAILABLE | YES |
| EXISTING_ADMIN_PRESERVED | YES |
| EXISTING_PASSWORD_CREDENTIAL_PRESERVED | YES |
| AUDIT_CHAIN_VERIFIED | YES |
| NO_MOCK_LOGIN_FALLBACK | YES |
| REGRESSION_PASSED | YES |
| READY_FOR_OWNER_LOGIN | YES |
| ACTUAL_OWNER_LOGIN_VERIFIED | NOT_RUN |
| ACTUAL_OWNER_PASSWORD_CHANGE_COMPLETED | NOT_RUN |
| WP25_STARTED | NO |

ROOT_CAUSE_CONFIRMED หมายถึงเหตุขัดข้องที่ตรวจพบในรอบนี้ คือ Vite ไม่มี listener. รายงาน diagnosis บันทึกข้อจำกัดของหลักฐานสำหรับข้อความที่เจ้าของเห็นก่อนเริ่มตรวจ. คำขอ login ที่เคยตอบ INVALID_CREDENTIALS ไม่ได้ยืนยันผล login หรือรหัสผ่านของเจ้าของ. ให้เจ้าของใช้ไฟล์ handoff เดิมผ่าน Windows profile ที่ได้รับอนุญาตและตั้งรหัสผ่านใหม่ด้วยตนเอง.

[รายงานสาเหตุ](SECURELAB_WP24_1_AUTH_CONNECTIVITY_DIAGNOSIS_REPORT.md) · [หลักฐาน database](docs/verification/wp24_1/database-after.json) · [Regression](docs/verification/wp24_1/regression.json) · [คู่มือเจ้าของบัญชี](SECURELAB_WP24_OPERATOR_LOGIN_GUIDE.md).

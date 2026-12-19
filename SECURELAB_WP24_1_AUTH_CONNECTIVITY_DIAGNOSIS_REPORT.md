# SecureLab WP24.1 · ผลวิเคราะห์การเชื่อมต่อ Real Authentication

12 ธันวาคม 2569

## ผลที่ยืนยัน

ตอนเริ่มตรวจ Windows ไม่มี process ฟังที่ 127.0.0.1:3001 จึงเปิดหน้าและเรียก proxy ไม่ได้ ในขณะเดียวกัน FastAPI บน 127.0.0.1:28083 ตอบ liveness และ readiness HTTP 200 และ anonymous session ตอบ HTTP 401 พร้อม code AUTH_REQUIRED. การเปิด Vite real mode กลับมาที่พอร์ตเดิมคืนเส้นทาง Browser → Vite → FastAPI → PostgreSQL.

สถานะ Network ของหน้าที่เจ้าของเห็นข้อความเชื่อมต่อไม่ได้ในเวลานั้นไม่มีให้ตรวจย้อนหลัง จึงยืนยันสาเหตุได้เฉพาะเหตุขัดข้องที่พบตอนเริ่มตรวจ. ยืนยันกลไกของข้อความแยกใน Chromium ด้วย Vite ชุดแยกที่ชี้ไปยังพอร์ตทดสอบที่ปิด. หน้าโหลด HTTP 200, Vite บันทึก ECONNREFUSED และส่ง HTTP 500 จาก proxy, หน้าแสดงข้อความเชื่อมต่อไม่ได้. เมื่อเปลี่ยน upstream กลับไปที่ Backend ที่อนุมัติและ reload หน้า, คำขอ session ตอบ 401/AUTH_REQUIRED และข้อความหายไป.

API log ยืนยันว่าคำขอ POST /auth/login สามครั้งก่อนเริ่มตรวจไปถึง FastAPI และตอบ 401/INVALID_CREDENTIALS. Code นี้เป็นผลการยืนยันตัวตนแบบทั่วไป จึงระบุไม่ได้ว่าข้อมูลช่องใดทำให้ไม่ผ่าน. ไม่มีหลักฐานการเข้าสู่ระบบของเจ้าของสำเร็จจากคำขอเหล่านั้น.

## HTTP ก่อนและหลัง

| Check | ก่อนแก้ | หลังแก้ |
| --- | --- | --- |
| FastAPI /health/live | 200 · ok · 11.0 ms | 200 · ok · 5.6 ms |
| FastAPI /health/ready | 200 · ready · 13.7 ms | 200 · ready · 10.0 ms |
| Vite / | Connection refused · ไม่มี HTTP status | 200 · 10.3 ms |
| Vite /api/v1/auth/session | Connection refused · ไม่มี HTTP status | 401 · AUTH_REQUIRED · 8.3 ms |

Chromium แบบ isolated ยืนยันหน้าและ reload จาก 127.0.0.1:3001 ตอบ 200. Browser ได้ JSON 401/AUTH_REQUIRED พร้อม request ID ตรงกับ correlation ID จาก FastAPI. หน้าแสดงแบบฟอร์มปกติและไม่มีข้อความเชื่อมต่อไม่ได้. Chromium Console แสดง resource status 401 ที่คาดไว้ และไม่พบ page exception. Real mode ไม่มี Workflow Demo.

## การแก้ไข

- เพิ่ม scripts/start-wp24-real.ps1 สำหรับตรวจ Compose target, existing containers, image, health และ session proxy. เรียก Vite real mode เมื่อไม่มี listener และใช้ process เดิมเมื่อผ่าน proxy check. การรันซ้ำยืนยัน listener PID เดิม.
- เพิ่ม scripts/check-wp24-connectivity.mjs สำหรับ Chromium ที่ตรวจ app แบบ anonymous และจำลอง proxy outage/recovery ใน Vite อีก process.
- คง Vite proxy, RealAuthApp, backend routes, session handling, origin, CSRF, rate limit, first-use policy และ prototype workflow ตาม WP24. สาเหตุที่ Vite process เดิมหยุดทำงานยังไม่มีหลักฐานเพียงพอ.

[HTTP evidence](docs/verification/wp24_1/transport-observations.json) · [Chromium Network evidence](docs/verification/wp24_1/chromium-connectivity.json) · [ผลตรวจ runtime](SECURELAB_WP24_1_RUNTIME_VERIFICATION_REPORT.md).

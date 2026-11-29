# SecureLab — WP21 Closure & Independent Frontend Development

ตรวจเมื่อ 28 พฤศจิกายน 2569 ตามเวลา Asia/Bangkok บน Windows PowerShell, Chromium และ Docker Compose ของเครื่องพัฒนา

## สรุปผล

Frontend ใช้ `npm run dev` ที่พอร์ต 3000 ได้ทั้งขณะปิด FastAPI อย่างเดียวและขณะปิด FastAPI กับ PostgreSQL พร้อมกัน ส่วน WP21 Backend ตอบ liveness และ readiness ได้ขณะ Frontend หยุดอยู่ ชุด Chromium เดิมผ่าน 33/33 เมื่อบริการ Backend ทั้งสองหยุดแล้ว ผลและ fingerprint ยืนยันว่า Frontend พัฒนาต่อได้อิสระ โดยพักงาน Backend หลัง WP21

การปิดงาน WP21 อ้างอิงผลตรวจ development/test เดิม ซึ่งผ่าน Backend 32/32 รวม PostgreSQL จริง, DB roles, Alembic และ lifecycle ของ Compose รายงานนี้ตรวจความเป็นอิสระของทั้งสองฝั่งซ้ำใน runtime ตามลำดับด้านล่าง [ผลตรวจ WP21 Backend Foundation](SECURELAB_WP21_BACKEND_FOUNDATION_REPORT.md#mandatory-completion-gates)

## การตรวจ runtime

| ลำดับ | สภาพแวดล้อมและคำสั่ง | ผลที่ยืนยันได้ |
| --- | --- | --- |
| 1. Backend ทำงานแยก | ตรวจว่าไม่มี listener ที่พอร์ต 3000 และ 43121 จากนั้นเรียก `Invoke-WebRequest -UseBasicParsing` สำหรับ health endpoints ของ WP21 ที่ `127.0.0.1:18080` | `GET /health/live` คืน HTTP 200 และ `{"status":"ok"}` ส่วน `GET /health/ready` คืน HTTP 200 และ `{"status":"ready"}` โดยใช้ PostgreSQL ของ WP21 |
| 2. ปิด FastAPI | `docker compose @dev stop api` แล้วตรวจ `docker compose @dev ps --all` | API เป็น `exited` และ PostgreSQL ยัง `running healthy` |
| 3. เปิด Frontend | `npm.cmd run dev` จาก repository root เป็นคำสั่ง npm ตาม `package.json` โดยใช้ launch script สำหรับ PowerShell เปิด Chromium ที่ `http://127.0.0.1:3000/` | Vite 6.4.6 พร้อมที่พอร์ต 3000 และ smoke ผ่านครบทั้งสามบทบาท พร้อม LocalStorage และ IndexedDB เมื่อปิด FastAPI |
| 4. ปิด PostgreSQL | `docker compose @dev stop db` แล้วตรวจสถานะ | `api`, `db` และ `migrate` เป็น `exited` โดย `migrate` จบอยู่ก่อนแล้ว |
| 5. ตรวจ Frontend เมื่อปิดทั้งคู่ | ใช้ Vite ที่พอร์ต 3000 และรัน smoke เดิม โดยสร้าง browser contexts ชุดใหม่ | ทั้งสามบทบาทและ persistence ผ่านซ้ำ ส่วนชุด Playwright เดิมผ่าน 33/33 บน origin แยก |
| 6. ตรวจสถานะปลายทาง | `docker compose @dev ps --all`, `docker volume inspect` และ `Get-NetTCPConnection` | บริการ WP21 หยุดครบและ named volume ยังอยู่ พอร์ต 18080 และ 43121 ไม่มี listener ส่วน Vite ที่ 3000 ตอบ HTTP 200 |

`@dev` คือ PowerShell argument array ที่ระบุ project `securelab-wp21-dev-b886a28c`, env file ของ dev project เดิม และ `-f backend/compose.yaml` คำสั่งหยุดระบุ service ของ project นี้โดยตรง

### ขอบเขตของ Chromium smoke

- **Student** เข้า Mock Login ด้วยบัญชีเดโม ตรวจว่ารหัสผ่านผิดถูกปฏิเสธ จากนั้นใช้รหัสผ่านที่ถูกต้องและเปิดหน้ากติกาการสอบ
- **Teacher** เข้า Mock Login ด้วยบัญชีเดโม เปิดหน้าจัดการสอบและ Wizard สร้างการสอบ
- **Admin** เข้าเส้นทาง demo persona ที่มีอยู่ เปิดหน้าจัดการรายวิชาและตอนเรียน และเห็นข้อมูล CS301
- **Browser persistence** อ่านรอบสอบสังเคราะห์จาก LocalStorage แล้วเทียบค่าเดิมหลัง reload ใน context เดียวกัน เขียนไฟล์สังเคราะห์ผ่าน staged upload service ใน IndexedDB แล้วตรวจว่าเนื้อหาไฟล์, upload ID, metadata และ sequence counter อ่านต่อได้หลัง reload
- **Network** บล็อกคำขอนอก origin ของ Vite และเส้นทาง `/api/` ใน smoke คำขอที่ถูกบล็อกมี Google Fonts และภาพเดโมจาก Unsplash เท่านั้น การตรวจ network ครั้งแรกตีความภาพ Unsplash เป็น dependency ที่ต้องตรวจเพิ่ม เมื่อจำแนกตาม browser resource type แล้ว smoke ทั้งสองสภาพแวดล้อมผ่าน โดยภาพและฟอนต์ยังถูกบล็อกเหมือนเดิม การอ่าน `src/`, `vite.config.ts`, `index.html` และ `package.json` ประกอบกับ runtime ไม่พบ dependency ที่บังคับให้ Frontend เรียก WP21 API

Chromium เปิด contexts แยกและปิดหลังตรวจเสร็จ ชุดทดสอบใช้ demo seed, ข้อมูล fixture และไฟล์สังเคราะห์ โดยไม่ได้เปิด profile หรืออ่านและเขียน browser storage จริงของผู้ใช้

## ผลชุดทดสอบ

รันเมื่อ FastAPI และ PostgreSQL ของ WP21 หยุดทั้งคู่

| คำสั่ง | ผล |
| --- | --- |
| `npm.cmd run lint` | ผ่าน TypeScript validation |
| `npm.cmd run check:persistence` | ผ่าน strict TypeScript สำหรับ browser persistence และ staged uploads |
| `npm.cmd run test:auth` | 23/23 ผ่าน รวม Mock Authentication, Registration, role gates และ forward migration |
| `npm.cmd run test:persistence` | 9/9 ผ่าน รวม redo journal, การคงข้อมูลต้นฉบับ และ stale writes |
| `npm.cmd run test:e2e` | 33/33 ผ่านใน 1.2 นาที ใช้ Chromium 4 workers, 0 retries, 0 skips และ Vite แยกที่ `127.0.0.1:43121` |
| `git diff --check` | ผ่าน มีคำเตือน normalization ของ LF/CRLF จาก Git บน Windows |

E2E ครอบคลุม Student เปิดตัวอย่าง เปลี่ยนชื่อ แทนที่ และส่งไฟล์ผ่าน UI, Teacher บันทึกร่างและสร้างรอบผ่าน Wizard, Admin จัดการและตรวจ guard ของ Course/Section, อ่าน roster XLSX/PDF และตรวจ recovery เมื่อ LocalStorage เขียนค้างหรือ IndexedDB transaction ถูก abort นอกจากนี้ตรวจว่า reset การแสดงผลยังเก็บข้อมูลสอบและร่างไว้ [ชุดทดสอบ](e2e/)

บันทึกคำสั่งระดับเครื่องอยู่ใน `%TEMP%\securelab-wp21-closure` ได้แก่ `backend-only.log`, `api-stop.log`, `db-stop.log`, `frontend-api-stopped.log`, `frontend-both-stopped.log`, `frontend-e2e.log` และ `final-runtime.log`

## การรักษาโค้ด ข้อมูล และเอกสาร

คำนวณ fingerprint ก่อนเริ่มและหลังตรวจ runtime ด้วยวิธีเดียวกับรายงาน WP21 โดยเรียง path แล้วรวม SHA-256 รายไฟล์กับ relative path ก่อนคำนวณ SHA-256 ของรายการ

| ขอบเขต | SHA-256 ก่อนและหลัง |
| --- | --- |
| Frontend ตามขอบเขต WP21 ได้แก่ `src/`, `e2e/`, `package.json`, `package-lock.json`, `playwright.config.ts`, `tsconfig.json`, `vite.config.ts`, `index.html` | `C61C0EF734B39B3E337CF6F5440E78E28875F98BDA1E270C7D05412766E51AAC` |
| Backend ตามขอบเขต WP21 ได้แก่ไฟล์ภายใต้ `backend/` ที่อยู่ในรายการ fingerprint เดิม ซึ่งไม่รวม Backend README และไฟล์ที่ ignore | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` |

fingerprint ทั้งสองตรงกัน และ Frontend ยังตรงกับค่าที่บันทึกใน WP21 Foundation Report คง Backend source, PostgreSQL configuration, Alembic, Compose, dependency lock, tests, เอกสารสถาปัตยกรรม และรายงานเดิมไว้ การเปลี่ยนในงานนี้อยู่ใน root README และรายงานฉบับนี้

หยุดเฉพาะ `api` และ `db` ของ dev project `securelab-wp21-dev-b886a28c` โดยใช้ `stop` ยืนยันว่า container ทั้งสามยังอยู่ และ named volume `securelab-wp21-dev-b886a28c_pgdata` ยังอยู่ Worker นอกขอบเขตชื่อ `securelab-system-worker-1` ยังรันด้วย container ID และ start timestamp เดิม Vite ที่เปิดด้วย `npm run dev` ยังคงพร้อมสำหรับพัฒนา Frontend ต่อ

README ระบุ `ExamSession.sectionId` เป็น canonical reference และอธิบายการ resolve ข้อมูล legacy `courseId + sectionNo` ภายใน Course เดียว โดยเก็บสถานะ `missing` หรือ `ambiguous` เมื่อ migration ระบุ Section ไม่ได้ อัปเดตคำสั่ง validation, LocalStorage redo journal, IndexedDB transaction completion และวิธีเริ่ม Frontend กับ Backend แยกกัน [README](README.md) · [Section resolver](src/services/sectionIdentity.ts) · [Browser persistence](src/services/browserPersistence.ts)

Frontend prototype ยังใช้ grace เดิม **10 วินาที** สำหรับไฟล์ที่กำลังอัปโหลดเมื่อหมดเวลา นโยบาย **BP06A** สำหรับ target Backend ใช้ durable admission ภายใน effective scheduled deadline และ durable staging ตาม locked manifest ภายใน **120 วินาทีหลัง deadline** ส่วน reopening grant ต้องเสร็จก่อนหมดอายุโดยไม่มีเวลาเพิ่ม ผลตรวจ WP21 ครอบคลุม health, migration และ foundation ของฐานข้อมูล การตรวจ runtime ของ BP06A และ production security อยู่ในสถานะ `NOT_RUN` [Frontend timeout implementation](src/components/student/ExamSessionView.tsx) · [นโยบาย BP06A](docs/architecture/18_DEADLINE_UPLOAD_COMPLETION_POLICY.md)

## สถานะการพัฒนา

| สถานะ | ผล |
| --- | --- |
| `WP21_BACKEND_FOUNDATION_COMPLETED` | **YES** |
| `FRONTEND_STANDALONE_OPERATION_VERIFIED` | **YES** |
| `FRONTEND_WITH_BACKEND_STOPPED_VERIFIED` | **YES** |
| `FRONTEND_WITH_POSTGRESQL_STOPPED_VERIFIED` | **YES** |
| `BACKEND_INDEPENDENT_OPERATION_VERIFIED` | **YES** |
| `FRONTEND_BACKEND_COUPLING_INTRODUCED` | **NO** |
| `BACKEND_FURTHER_IMPLEMENTATION` | **ON_HOLD** |
| `FRONTEND_DEVELOPMENT` | **ACTIVE** |
| `WP22_IMPLEMENTATION_AUTHORIZED` | **NO** |
| `FRONTEND_BACKEND_INTEGRATION_AUTHORIZED` | **NO** |
| `BP06A_RUNTIME_VERIFIED` | **NOT_RUN** |
| `PRODUCTION_SECURITY_VERIFIED` | **NOT_RUN** |

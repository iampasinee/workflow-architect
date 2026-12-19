# SecureLab V7 · API implementation matrix

API ใช้ same-origin `/api/v1` ผ่าน Vite และ identity จาก WP24 opaque cookie รายการด้านล่างแยก endpoint ที่มี implementation ออกจากงานตามสถาปัตยกรรม

| Work Package | API | สถานะ |
| --- | --- | --- |
| WP24 | `POST /auth/login`, `GET /auth/session`, `POST /auth/logout`, `POST /auth/password/change`, `GET /me/profile` | Real Admin verified |
| WP24 | `POST /auth/activate`, `POST /auth/password/reset` | WP24 Admin lifecycle scope และ supervised delivery จาก operator ตาม D04/D05 |
| WP25 | `GET /academic/{kind}` | Faculty, Department, Major, Class Group พร้อม search และ keyset pagination |
| WP25 | `POST /academic/{kind}` | Admin write พร้อม CSRF, scoped Idempotency-Key และ Audit |
| WP25 | `PUT /academic/{kind}/{id}`, `DELETE /academic/{kind}/{id}` | Admin write พร้อม If-Match, FK RESTRICT และ Audit |
| WP25 | `GET /academic-settings` | Bangkok calendar ทำงานจาก server clock ใน scope Admin |
| WP25 | `GET /academic-settings/class-group-counters` | ข้อมูลประกอบการ preview ลำดับของ Class Group |
| WP25 | `POST /academic-structures` | ทำงานเป็น transaction เดียวกับ Wizard เดิม สูงสุด 20 กลุ่ม |
| WP26 | `GET/POST /students`, `GET/PUT/DELETE /students/{id}`, `PUT /students/{id}/status` | Admin-only ผ่าน disposable PostgreSQL แล้ว เปิดใน local application |
| WP26 | `GET/POST /teachers`, `GET/PUT/DELETE /teachers/{id}`, `PUT /teachers/{id}/status` | Admin-only ให้ค้นหา แบ่งหน้า ตรวจสังกัดและเปลี่ยนสถานะบน disposable PostgreSQL |
| WP26 | `PUT /academic/class-groups/{id}/members` | เปิดใน local application ตรวจ cohort, การยืนยันย้ายกลุ่ม และ atomic mutation |
| WP26 | `POST /students/imports/preview`, `POST /students/imports/commit` | Multipart CSV/XLSX/PDF แบบตารางข้อความ ตรวจและยืนยันแบบ atomic ใช้ preview อายุ 15 นาทีและตรวจข้อมูลอ้างอิงซ้ำ |
| WP26 | `GET/POST /admins`, `PUT/DELETE /admins/{id}`, `PUT /admins/{id}/status` | Admin Directory คำสั่งจัดเตรียม เปลี่ยนสถานะ และลบต้องผ่าน provisioning policy |
| WP26 | `POST /accounts`, `GET /accounts/{id}`, `PUT /accounts/{id}/status`, `POST/DELETE /accounts/{id}/activation` | ผูก Master ID ตามบทบาทและใช้นโยบาย D04/D05 ส่งมอบข้อมูลเปิดใช้งานโดยผู้มีสิทธิ์ |
| WP26 | `POST /auth/activate`, `POST /auth/login`, `GET /auth/session`, `GET /me/profile`, `POST /auth/logout`, `POST /auth/password/change` | ใช้โมดูล WP24 ร่วมกันทั้งสามบทบาท มี real Master lookup เมื่อเปิด WP26 |
| WP27 | `GET/POST /courses`, `GET/PUT/DELETE /courses/{id}`, `PUT /courses/{id}/teaching-plans` | Candidate Admin-only ทดสอบกับ PostgreSQL และ Chromium ใน disposable environment |
| WP27 | `POST /catalog/imports/preview`, `POST /catalog/imports/commit` | Faculty-only CSV, review token และ atomic commit ตรวจ duplicate, conflict และ stale ใน disposable |
| WP27/WP28 | `POST /sections/batch`, `POST /teaching/imports/preview`, `POST /teaching/imports/commit` | Candidate ใน disposable ใช้ Primary/Co-Teacher จาก Master ID และสร้าง roster สถานะ pending |
| WP28 | `GET/PUT/DELETE /sections/{id}`, `PUT /sections/{id}/status` | Disposable · อ่านตาม Section scope และแก้โครงสร้างด้วย Admin กับ If-Match |
| WP28 | `GET /me/sections`, `GET /sections/{id}/roster`, `GET /sections/{id}/roster/candidates` | Disposable · ใช้ Primary/Co-Teacher สำหรับการเข้าถึง Section และค้นนักศึกษาตามคำค้นที่ระบุ |
| WP28 | `PUT /sections/{id}/roster/configuration`, `POST /sections/{id}/roster/batch`, `POST /sections/{id}/roster/moves` | Disposable · Cohort และ exceptions สำหรับ Admin, เพิ่ม/นำออกตามสิทธิ์, ย้ายแบบ atomic พร้อมตรวจ version ทั้งสอง Section |
| WP28 | `POST /sections/{id}/roster/imports/preview`, `POST /sections/{id}/roster/imports/commit` | Disposable · Admin CSV/XLSX/PDF แบบตารางข้อความ, Teacher CSV จาก Master เดิม, ตรวจ scope และ stale review ก่อนบันทึก |
| WP29 | `GET/POST /rooms`, `PUT/DELETE /rooms/{id}`, `GET /rooms/{id}/seats` | Disposable · Admin ตั้งห้องจาก fixed catalog และบันทึกผังแบบ versioned, Teacher อ่านห้องที่มีความจุตามทะเบียน |
| WP29 | `GET/POST /devices`, `PUT/DELETE /devices/{id}` | Disposable · Admin เท่านั้น บังคับ unique Computer Code, Serial, IPv4, MAC และ Seat พร้อม Audit |
| WP30 | `GET/POST /exam-drafts`, `PUT/DELETE /exam-drafts/{id}` | Disposable · ร่างส่วนตัวสำหรับ Teacher เจ้าของร่าง ตรวจ stable Section และ roster ก่อนบันทึก รองรับ If-Match และ Idempotency-Key |
| WP30 | `GET /exam-drafts/{id}/file-policy-preview` | Disposable · เจ้าของร่างส่ง If-Match แล้วรับ effective extensions และ exact count ของร่างเวอร์ชันนั้น ร่างไม่สมบูรณ์ได้ 422 เวอร์ชันเก่าได้ STALE_VERSION เป็นการอ่านเพื่อตรวจความพร้อมก่อน T06 |
| WP30–WP35 | Exam publication, reservations, attempt, storage, admission, export, retention | งานตาม dependency |

[API Contracts](docs/architecture/v6/10_API_CONTRACTS.md) · [WP26 routes](backend/app/wp26_routes.py) · [WP25 routes](backend/app/wp25_routes.py) · [WP24 routes](backend/app/wp24_routes.py)


## WP30 · File Submission Policy

API ร่างเดิมรองรับ extensionMode, questionPolicyEnabled และจำนวน exact ของแต่ละข้อผ่าน state พร้อม validation, authorization, ETag และ idempotency ใช้ capability จาก session สำหรับแสดง Wizard ฝั่ง Teacher ใน candidate [ผลตรวจสอบ](SECURELAB_WP30_FILE_POLICY_VERIFICATION.md)

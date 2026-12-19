# SecureLab V7 · Cross-role E2E

| การตรวจ | Scope | ผล |
| --- | --- | --- |
| First Admin commissioning | Owner database และ Audit | VERIFIED · Login, first-use password change และ session issuance |
| Admin Academic vertical slice | Chromium, disposable WP25 PostgreSQL และ Vite | VERIFIED · Faculty lifecycle, reload, Wizard และ no mock storage |
| Admin authentication regression | Chromium, disposable WP24 PostgreSQL | 1/1 · Login, first-use, profile, duplicate login, session revocation/expiry และ API outage |
| Admin → Teacher / Student | WP26 Master, supervised activation, real session และ logout | VERIFIED · Chrome fixture ทั้งสาม role บน `0006_wp26_lifecycle` |
| Admin Catalog | WP27 Catalog, Faculty-only CSV และ Teaching Plan | VERIFIED · Chromium บน `0007_wp27_catalog` ใน disposable environment |
| Admin เปิด Section | Wizard เดิม, เลือก Teacher จริง, Section pending และ Teaching Plan CSV | VERIFIED · Chromium บน `0008_wp28_section_assignments` · XLSX แบบรักษาเลขศูนย์นำหน้าทดสอบใน PostgreSQL integration |
| Admin → Teacher · Section roster | Admin เปลี่ยนหมายเลข Section และนำเข้า CSV, Teacher เห็นผลหลังเปิดด้วยบัญชีตนเอง, นำเข้า CSV จาก Master เดิม, ย้ายและนำออก, Admin เห็นผลหลัง reload และถอนสิทธิ์ Co-Teacher | PASS · Chromium และ PostgreSQL แยกบน `0009_wp28_rosters` |
| Admin · Room and computer inventory | เปิดห้องจากรายการชั้น 4, ตั้งผังพร้อมทางเดิน, ลงทะเบียนเครื่อง, รีโหลดและเปลี่ยนสถานะบำรุงรักษา | PASS · Chromium บน `0010_wp29_inventory` และ PostgreSQL ตรวจ Teacher read scope กับความจุ |
| Admin → Teacher → Student · การสอบ | Course/Section, Exam, Attempt, file และ retrieval | NOT_RUN · รอ WP27–WP35 |
| Image and data revalidation | Actual app runtime | Verified image, revision, loopback health, proxy authentication |

Prototype regression ใช้ Chromium context แยกจาก application และไม่ใช้ browser storage ของเจ้าของ ผลรวมและ fingerprint ติดตามใน [Progress](SECURELAB_AUTONOMOUS_V7_PROGRESS.md)

Prototype สองรอบแรกผ่าน 112/113 รอบแรก trace ของกรณี in-progress Section หายเมื่อ Playwright สองชุดใช้ output directory เดียวกัน รอบสอง PDF preview timeout เมื่อรันสาม workers ทั้งสองกรณีผ่าน 2/2 เมื่อรันซ้ำแบบหนึ่ง worker ชุดเต็มครั้งที่สามใช้อาร์ติแฟกต์แยกและสอง workers ผ่าน **113/113** ใน 8.4 นาที

WP26 รอบ release ใช้ artifacts แยกและสอง workers ผ่าน **113/113** ใน 7.1 นาที ใน real Chromium การนำเข้าจากหน้าจอเพิ่ม CSV 1 ราย, XLSX 4 ราย, PDF 1 ราย และ PDF เดิม 0 ราย ตรวจความสัมพันธ์ Master–Account และ Audit Hash Chain 33 เหตุการณ์หลัง restart PostgreSQL แยก

| WP26 scenarios | สถานะและหลักฐาน |
| --- | --- |
| 1–7 | PASS · Chromium เปิด Student Management เดิม, สร้าง Master ก่อน Account, นำเข้าจริงครบสามรูปแบบและนำเข้าซ้ำ |
| 8–11 | PASS · PostgreSQL ตรวจ mixed import, invalid, conflict และ stale preview พร้อมยืนยันว่า record เดิมไม่ถูกแก้ |
| 12–17 | PASS · PostgreSQL ตรวจ search, filters, counts, pagination, stable ID และ suspension · Chromium ตรวจ Advanced Filter และเพิ่มสมาชิก Class Group |
| 18–22 | PASS · Chromium สร้าง/แก้ Teacher Master และ issue ให้สองบทบาท · PostgreSQL ตรวจ single-use |
| 23–26 | PASS · PostgreSQL ตรวจ expiry/reissue และทั้งสอง role เปิดบัญชีผ่าน Chromium โดยไม่มี Google หรือ Face step |
| 27–33 | PASS · Chromium ตรวจ role layout, reload, logout, storage และการเข้าถึง Admin endpoints จาก session อื่น · PostgreSQL ตรวจการเพิกถอนจริงและ cookie เดิม |
| 34–36 | PASS · Disposable restart ตรวจ DB relationships และ Audit Hash Chain · WP25 Academic regression ผ่านบน WP26 |
| 37 | PASS ในขอบเขต WP26 · ตรวจ renderer เดิมและภาพ Desktop/Mobile ของ Admin Overview, Student/Teacher/Administrator Directory, Admin Profile, Teacher Profile และ Student Account หน้า Exam และ Teaching workflow อยู่นอก scope ของเกณฑ์นี้ |

[WP26 Chromium](e2e-real/wp26-directory.spec.ts) · [WP26 PostgreSQL](backend/tests/test_wp26_lifecycle.py) · [WP26 evidence](docs/verification/v7/wp26-verification.json) · [WP27 Chromium](e2e-real/wp27-catalog.spec.ts)

## เทียบ 20 scenarios ของ FE-02.3.1 กับ WP28

| Scenario เดิม | ผลบน Backend candidate |
| --- | --- |
| 01–02 | PARTIAL · Admin สร้างและเพิ่ม Student ด้วย roster import, ข้ามข้อมูลซ้ำบน PostgreSQL และ Teacher อ่านรายชื่อจาก Section ID เดียวกันผ่าน Chromium ส่วนการเลือกใน Exam Wizard รอ WP30 |
| 03–05 | PARTIAL · Admin เปิด Section โดยมี Primary/Co-Teacher เทียบสิทธิ์ของ Teacher และอ่านได้ทันทีหลังมอบหมาย ส่วนการ Publish, Exam เดิม และ stale Exam draft รอ WP30 |
| 06–07 | PARTIAL · Section ID คงเดิมหลังเปลี่ยนหมายเลข และ server calendar มีการทดสอบขอบเขต Bangkok อยู่แล้ว ส่วน Exam archive รอ WP30 |
| 08–10 | NOT_RUN · รอ Exam participant snapshots, capacity และ Seat Allocation |
| 11–12, 17 | PARTIAL · WP29 ตรวจ maintenance, ผังที่มีทางเดินและที่นั่งไม่มีเครื่อง, การปฏิเสธลดผังเมื่อยังมีเครื่องผูกอยู่ และ stable Seat ID ส่วนการซ่อม Seat Assignment, Room Reservation และประวัติการสอบจริงรอ WP30–WP31 |
| 13–14, 18 | NOT_RUN · รอ Room Reservations และ Exam Area |
| 15–16 | NOT_RUN · รอ overlap policy และ authoritative timing บน Exam |
| 19 | PARTIAL · PostgreSQL ตรวจ stale roster import และ rollback เมื่อ Class Group assignment ทำให้สมาชิกซ้ำ ส่วนการทดสอบ fault ทั้งเส้นทางของ Exam รอ WP30 |
| 20 | NOT_RUN · รอ Attempt, Submission และ Teacher retrieval |

[20 scenarios เดิม](SECURELAB_FE02_3_1_SCENARIO_EVIDENCE_MATRIX.md) · [WP28 Chromium](e2e-real/wp28-rosters.spec.ts) · [WP28 PostgreSQL](backend/tests/test_wp28_rosters.py)


## WP30 · File Submission Policy

Prototype Chromium ผ่าน 4/4 ครอบคลุม Teacher Wizard, Student submission และ Room flow ส่วน Real candidate ผ่าน 1/1 ในเส้นทาง Admin–Teacher roster ที่ต่อด้วยการบันทึกและเปิดร่าง WP30 จาก PostgreSQL โดยใช้ Co-Teacher [ผลตรวจสอบ](SECURELAB_WP30_FILE_POLICY_VERIFICATION.md)

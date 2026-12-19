# SecureLab V7 · Autonomous progress

อัปเดต 13 ธันวาคม 2569 ตามเวลา Asia/Bangkok · Local application เปิด WP26 แล้ว เจ้าของยังมี Owner Acceptance แยก

| Work Package | สถานะ | ผลจริงและขั้นต่อไป |
| --- | --- | --- |
| WP24/WP24.1 | TECHNICAL_PASS | First Admin Active และ Can Provision, Argon2id, first-use false พร้อม linked login/change/session Audit Actual DB ตรวจ read-only |
| WP25 | TECHNICAL_PASS | App `0004_wp25` เพิ่ม `class_group_counter`, `class_group` เชื่อม Academic route เดิมและ 7 API operations รวม settings, counter preview และ atomic Wizard disposable Chromium และ Backend regression สองรอบผ่าน |
| WP26 | LOCAL_APPLIED | `0006_wp26_lifecycle` ผ่าน disposable PostgreSQL และ Chromium จากนั้น apply บนฐานเดิม มี 20 tables ไม่นับ Alembic เชื่อม Directory เดิมของ Admin, Student Management, Group Members, Teacher Profile และ Student Account ใช้ CSV/XLSX/PDF แบบตารางข้อความและข้อมูลเปิดใช้งานแบบส่งมอบโดยผู้มีสิทธิ์ |
| WP27 | DISPOSABLE_CANDIDATE | `0007_wp27_catalog` เชื่อม Course Catalog, Faculty-only CSV และแผนเปิดสอนเดิมผ่าน API จริง Wizard เปิด Section และนำเข้า Teaching Plan CSV/XLSX ใช้ `0008_wp28_section_assignments` สำหรับ Primary/Co-Teacher ส่วนการแก้ไข Section ทดสอบร่วมกับ WP28 |
| WP28 | DISPOSABLE_CANDIDATE | `0009_wp28_rosters` เชื่อม Section edit และ roster ของ Admin กับ Teacher โดยใช้ PostgreSQL และ canonical Section ID ร่วมกัน การตรวจ frozen Exam roster และ cross-role แบบครบเส้นทางรอ WP30–WP31 |
| WP29 | DISPOSABLE_CANDIDATE | `0010_wp29_inventory` เชื่อมผังห้องเดิมกับ Room, Seat, Aisle/Unused และ Computer ผ่าน PostgreSQL ตรวจการตั้งห้องจากทะเบียนชั้น 4 และคำนวณความจุตามทะเบียนเครื่อง การสำรวจอุปกรณ์จริงและเส้นทาง Exam Reservation ยังเปิดอยู่ |
| WP30 | IN_PROGRESS | `0011_wp30_exam_drafts` ทดสอบ Backend สำหรับร่างส่วนตัวตาม Teacher ID และ canonical Section แล้ว การเชื่อม Wizard เดิม, scheduling, reservation และ publication อยู่ในขั้นถัดไป |
| WP31 | NOT_STARTED | Allocation, moves และ monitored publication พึ่ง WP30 |
| WP32 | NOT_STARTED | Attempt, authoritative time, adjustment และ reopening พึ่ง WP31 |
| WP33 | NOT_STARTED | พิสูจน์ D07 และ private storage ก่อน staged file writes |
| WP34 | NOT_STARTED | Durable admission, BP06A และ immutable revisions พึ่ง WP32–WP33 |
| WP35 | NOT_STARTED | Audit readers, real retrieval, export และ hold พึ่ง publication และ authenticated file references D09 ยังควบคุม purge |
| WP36 | PARTIAL | ตรวจ role/session guard, CSRF, validity, concurrency, audit chain และ safe restore ตาม WP25 |
| WP37 | BLOCKED_BY_DEPENDENCY | Full real cross-role E2E, Pilot/Production และ Owner Acceptance รอขั้นก่อนหน้า |

## การตรวจรวม

- TypeScript, Strict Persistence, prototype และ real production build ผ่าน
- Frontend Domain 279/279 ผ่าน
- WP25 PostgreSQL targeted 8/8 และ real Chromium WP25 1/1 ผ่าน
- Chromium real authentication ของ WP24 1/1 ผ่าน
- Full Backend หลังแยก WP25 metadata จาก WP23 inventory ผ่านสองรอบติดกัน 64/64 และ 64/64
- Full Backend ของ V7 checkpoint ที่รวม WP26 บางส่วนและ recovery fix ผ่าน 68/68 สองรอบแบบ sequential หลัง Chromium จบ โดย source และ test fingerprints ตรงกันทั้งสองรอบ ขณะรันร่วมกับ Chromium เคยพบ 3 ความล้มเหลวใน timing-sensitive WP24 tests เก็บสถานะเป็นข้อจำกัดด้าน environment และยังต้องพิสูจน์ performance ภายใต้ concurrent workload
- Prototype รอบเต็มสองครั้งได้ 112/113 ทั้งคู่ ข้อที่ล้มเหลวต่างกัน รอบแรกชน path ของ trace artifacts รอบสอง PDF preview timeout ใน 3-worker run
- รันทั้งสองกรณีซ้ำแบบหนึ่ง worker และ artifacts แยกผ่าน 2/2 ชุดเต็มครั้งที่สามใช้สอง workers กับ artifacts แยก ผ่าน 113/113 ใน 8.4 นาที
- WP25 operator recovery compatibility ผ่าน targeted PostgreSQL รวมทั้งชุด 9/9
- WP26 Master CRUD, server filtering และ bulk Group Membership ผ่าน disposable PostgreSQL 3/3 ตั้งแต่ checkpoint `0005_wp26_masters`
- WP26 candidate Chromium ผ่าน 1/1 หลังแก้ session refresh ที่ชนกับ snapshot isolation และแยก Account Status Badge ออกจาก Mock Context สำหรับหน้าจอ real mode หัวข้อเหล่านี้ทดสอบซ้ำผ่านทั้ง UI และ 15 คำขอขนานใน PostgreSQL fixture
- WP26 disposable PostgreSQL restart รอบสุดท้ายยืนยัน `0006_wp26_lifecycle`, Student/Teacher Master–Account link, 20 tables และ Audit Hash Chain 33 เหตุการณ์ก่อนและหลัง restart ภายใต้ fixture สังเคราะห์
- WP26 release candidate ผ่าน Backend 78/78 สองรอบเรียงกัน, Domain 279/279, Prototype Chromium 113/113 และ real Chromium WP24, WP25, WP26 อย่างละ 1 scenario ผ่าน TypeScript, Strict Persistence, Prototype และ Real builds ที่ตรวจในรอบนี้
- Application rollout จาก `0004_wp25` ไป `0006_wp26_lifecycle` ทดสอบกู้คืน backup แยกก่อน apply ตรวจ Admin เดิมและ Argon2id credential ตรงกันใน memory, Reference Data 15 รายการ, Class Groups 0 รายการ, Audit Hash Chain 11 เหตุการณ์ และ application HTTP ผ่าน Startup ตรวจแล้ว ไม่มีการเพิ่มข้อมูลสังเคราะห์ในฐานจริง
- WP27 disposable PostgreSQL 3/3 ยืนยัน Catalog, optional Department, version, Course CSV, stale preview และ derived offering เมื่อยกเลิก explicit plan · real Chromium 1/1 ผ่านหน้า Catalog เดิม
- WP27/WP28 disposable PostgreSQL ยืนยัน atomic Section batch, primary instructor constraint, Teaching Plan CSV/XLSX, การอนุมัติสร้าง Course ที่ขาด, การเก็บ `00123` และการข้ามข้อมูลเดิม · real Chromium 1/1 ยืนยัน Wizard เดิมและ Teaching Plan CSV จากหน้าจอจริง
- Candidate `0008_wp28_section_assignments` มี 24 tables ตามการอ่าน PostgreSQL แยก Backend ผ่าน 82/82 สองรอบเรียงกัน และ Prototype Chromium เฉพาะ Catalog, Teaching Wizard และ roster import ผ่าน 20/20 เอกสารผลทดสอบแยกจาก checkpoint ของ WP26 ที่ใช้งานอยู่
- Candidate ผ่าน TypeScript, Strict Persistence, ทั้งสอง production builds และ `git diff --check` Vite ยังเตือนขนาด bundle และ Backend test รายงาน deprecation 2 รายการ

## WP28 · Section roster

Admin แก้หมายเลขตอนเรียนและผู้สอนโดยคง Section ID จัด cohort ทั้งปีหรือเฉพาะ Class Group และบันทึกรายการเพิ่มหรือยกเว้นรายคน Teacher เห็นเฉพาะ Section ที่เป็นผู้สอนหลักหรือผู้สอนร่วม และย้ายนักศึกษาได้เมื่อมีสิทธิ์ในทั้งสอง Section ของรายวิชาและภาคการศึกษาเดียวกัน

Admin ตรวจและนำเข้า CSV, XLSX และ PDF แบบตารางข้อความ พร้อมสร้าง Student Master เมื่อข้อมูลวิชาการครบ Teacher ใช้ CSV เพื่อเพิ่มนักศึกษาที่มี Master อยู่แล้ว การยืนยันตรวจสิทธิ์, row identity และ version ซ้ำ และบันทึกสมาชิกพร้อม Audit ใน transaction เดียวกัน

แอปที่ `127.0.0.1:3001` ใช้ revision `0006_wp26_lifecycle` ส่วน candidate ใช้ origin และ PostgreSQL แยก ผลเทียบแต่ละ cross-role scenario อยู่ในรายงาน E2E และหลักฐานทดสอบ WP28

Backend WP28 ผ่าน 89/89 สองรอบต่อเนื่องหลังเปิด foundation API ของชุด Docker runtime tests ให้ครบ Chromium ผ่านเส้นทาง Admin → Teacher → Admin 1/1 รวมการถอนสิทธิ์ผู้สอนร่วม ผลนี้อ้างถึง source และ image fingerprint ของ checkpoint ก่อนเริ่ม WP29

## WP29 · ห้องสอบและคอมพิวเตอร์

ห้องชั้น 4 ทั้งเจ็ดห้องเริ่มจากทะเบียนที่อนุมัติ โดยฐาน candidate มี Exam Room, Seat และ Computer เป็นศูนย์ก่อนทดสอบ Admin ใช้หน้าผังเดิมตั้งค่าห้องที่มีอยู่ กำหนดที่นั่ง พื้นที่ว่าง หรือทางเดิน และบันทึกหมายเลขเครื่อง, Serial, IPv4 และ MAC เมื่อเปลี่ยนเครื่องเป็นสถานะบำรุงรักษา ความจุตามทะเบียนลดลงทันที

PostgreSQL ตรวจ seat ID เดิมหลังขยายผัง ปฏิเสธการลบที่นั่งที่ยังผูกเครื่องและคำสั่ง version เก่า Teacher อ่านเฉพาะห้องที่มีความจุตามทะเบียนและเห็นสถานะของที่นั่ง ส่วนข้อมูล IP, MAC และ Serial จำกัดไว้สำหรับ Admin Chromium ทดสอบการตั้งผัง บันทึกเครื่อง รีโหลด และเปลี่ยนสถานะผ่าน UI เดิม 1/1 ข้อมูลอุปกรณ์ทั้งหมดในชุดทดสอบเป็นข้อมูลสังเคราะห์

หลังเชื่อม WP29 ชุด Backend เต็มผ่าน 91/91 สองรอบต่อเนื่อง Domain 279/279, Prototype Chromium เฉพาะเส้นทางที่ได้รับผล 20/20, TypeScript, Strict Persistence และ production builds ทั้งสองโหมดผ่าน

## ปรับตัวกรองหน้า Admin ตอนเรียน · 14 ธันวาคม 2569

จัดตัวกรองคณะ ภาควิชา และสาขาวิชาตามลำดับด้วย canonical IDs เลือกเฉพาะระดับที่ต้องการได้ และล้างค่าลูกเฉพาะเมื่อหลุดจากขอบเขต เมื่อภาควิชาไม่มีสาขาวิชาที่เลือกได้ หน้าเดิมซ่อนตัวกรองและจัดพื้นที่ใหม่ สาขาวิชาตรงกับสมาชิกที่เปิดใช้งานใน Section หลังรวม cohort, Class Group และรายการเพิ่มหรือยกเว้น สมาชิกทั้งหมดอยู่ในโมเดลเดิม

Candidate ใช้ `GET /api/v1/sections` สำหรับกรอง นับ และแบ่งหน้าตาม Section ใน PostgreSQL โดยใช้ endpoint รายวิชาเดิมสำหรับข้อมูลประกอบ ทดสอบ PostgreSQL WP28 ผ่าน 8/8, Prototype Chromium ผ่าน 2/2 รวมถึงจอ 390px และ candidate Chromium บน `0010_wp29_inventory` ผ่าน 1/1 พร้อมตรวจการจัดรายชื่อและถอนสิทธิ์ผู้สอนร่วม แอปที่พอร์ต 3000 และ 3001 ตอบ HTTP 200 โดยพอร์ต 3001 เปิดใช้งานด้วย WP26 การเปลี่ยนแปลงรอบนี้อยู่ใน candidate

## WP30 · ร่างการสอบ

API ร่างการสอบผูกกับบัญชี Teacher เจ้าของร่าง รองรับสร้าง อ่าน แก้ไข ลบ และ replay ตาม Idempotency-Key ตรวจ Section และสมาชิกจาก PostgreSQL ก่อนเขียน และบันทึก Audit พร้อมการแก้ไข ผล integration ยืนยันว่า Admin และ Teacher คนอื่นอ่านหรือแก้ร่างไม่ได้ การบันทึกร่างยังไม่เชื่อม Wizard เดิม ส่วนการสร้างรอบสอบจริงจะใช้ policy, resource reservation และ publication gate ของ WP30–WP31

วันที่ 14 ธันวาคม 2569 เพิ่ม `GET /api/v1/exam-drafts/{id}` สำหรับเปิดร่างเดิมพร้อม ETag PostgreSQL ผ่าน 1/1 ตรวจทั้งเจ้าของและบัญชีอื่น

ร่างการสอบผ่าน targeted PostgreSQL 1/1 และ Backend ชุดเต็มล่าสุด 92/92 ชุดทดสอบยังยืนยันว่าไม่มีการสร้าง Exam หรือ Room Reservation จากคำสั่งร่าง [หลักฐาน WP30 draft](docs/verification/v7/wp30-draft-verification.json)

## ตำแหน่งและการตัดสินใจ

แอปจริงที่ `http://127.0.0.1:3001/` ใช้ FastAPI loopback 28083 และ PostgreSQL internal ของ project ที่ได้รับอนุมัติ Prototype สงวน renderer และ persistence เดิม Google, Face, Agent และ Offline อยู่ใน deferral ตาม Owner Pilot และ Production ยังต้องผ่าน release gates

[System acceptance](SECURELAB_V7_SYSTEM_ACCEPTANCE_REPORT.md) · [Owner decisions](SECURELAB_V7_OWNER_DECISION_REGISTER.md) · [WP26 rollout](docs/verification/v7/wp26-app-rollout.json) · [WP26 fingerprints](docs/verification/v7/wp26-verification.json) · [WP27/WP28 Wizard evidence](docs/verification/v7/wp27-wp28-disposable-verification.json) · [WP28 roster evidence](docs/verification/v7/wp28-roster-verification.json) · [WP29 inventory evidence](docs/verification/v7/wp29-inventory-verification.json) · [Historical browser verification](docs/verification/v7/browser-regression.json)


## WP30 · File Submission Policy

WP30 เชื่อม Wizard เดิมกับ Real Draft API ใน candidate แล้ว Teacher บันทึกและเปิดร่างที่ใช้ Allow All พร้อมเงื่อนไขรายข้อจาก PostgreSQL ได้ ข้อจำกัดเดิมเรื่อง Wizard ในบันทึกก่อนหน้านี้ได้รับการแก้แล้ว งานถัดไปคือ immutable policy version และ Room Reservation ก่อน participant และ seat allocation ใน WP31 [ผลตรวจสอบ](SECURELAB_WP30_FILE_POLICY_VERIFICATION.md)

Checkpoint สำหรับงานต่อคือ transaction T06 ของ WP30–WP31 เมื่อ promote ร่าง ให้ตรวจ Section และ Room ด้วย stable IDs ตรวจ ETag กับสิทธิ์ของ Teacher ตรวจความครบถ้วนของ File Policy ฝั่ง Backend และทดสอบการจองช่วงเวลาทับซ้อนทั้งกรณีแถวเดียวกันและต่างแถว ก่อนเชื่อม participant snapshot และ seat allocation ที่ใช้ Room Reservation นั้น [Transaction T06](docs/architecture/06_TRANSACTION_CONCURRENCY_MATRIX.md)

WP30 เพิ่มการสืบทอดนามสกุลรายข้อใน Wizard ที่ใช้ร่วมกันแล้ว ร่าง PostgreSQL เก็บทั้งโหมดสืบทอดและโหมดกำหนดเฉพาะข้อพร้อม Exact Count ตัวตรวจสำหรับ T06 คำนวณ effective policy จาก payload เดียวกัน ส่วนการ promote ร่างพร้อม immutable policy version, Room Reservation และงาน WP31–WP37 ยังรอดำเนินการ [หลักฐานการตรวจ](SECURELAB_WP30_FILE_POLICY_VERIFICATION.md)

WP30 เพิ่ม Backend preflight ให้เจ้าของร่างตรวจ File Policy ของร่างที่บันทึกไว้ตาม ETag ได้ API ส่งจำนวนไฟล์และนามสกุลที่มีผลจริงต่อข้อ การแก้ไขและลบร่างล็อกแถวฐานข้อมูลก่อนเทียบ ETag เพื่อให้การตรวจเวอร์ชันอยู่ใน transaction เดียวกับการเปลี่ยนข้อมูล [สัญญา API](SECURELAB_V7_API_IMPLEMENTATION_MATRIX.md)

### 18 ธันวาคม 2569 · WP30 schema สำหรับตารางสอบ

Revision `0012_wp30_exam_schedule` เพิ่ม `exam_node`, `exam`, `exam_policy_version`, `room_reservation` และ FK สำหรับร่างที่แก้ข้อสอบเดิม ใช้ schema ตาม Data Dictionary และจำกัด migration ไว้ที่ disposable PostgreSQL ผล targeted Backend 2/2 รวม upgrade และ downgrade กลับมาที่ `0011` และตรวจสิทธิ์ runtime ในตาราง policy version

WP30 อยู่ที่ **PARTIAL** ตารางใหม่พร้อมสำหรับต่อ transaction T06 ที่ต้องเขียน exam, policy version, reservation และข้อมูลที่นั่งอย่างสอดคล้องกัน การป้องกันการจองซ้อนและ publication ยังรอการเชื่อมระดับ transaction ส่วน WP31–WP37 อยู่ที่ **NOT_STARTED** สำหรับ deliverable หลักในแผนรอบนี้ ยังไม่มีผลตรวจรับครบทุกบทบาทหรือผล rollout

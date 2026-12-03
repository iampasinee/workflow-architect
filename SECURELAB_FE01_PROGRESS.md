# SecureLab FE-01 — บันทึกความคืบหน้า

เริ่มจาก Git HEAD `3f7c6d7` และ working tree สะอาด โดยใช้รายงานปิด WP21 เป็น baseline การทดสอบ

| งาน | ผลตรวจเริ่มต้น | การดำเนินการ |
| --- | --- | --- |
| FE01-A | พบ Student CRUD, import parser, mock auth, Academic Wizard และ Course/Section เดิม | แยกสิ่งที่ใช้ต่อได้กับช่องว่างตามสรุปด้านล่าง |
| FE01-B | ตรวจซ้ำได้บางกรณี และรายชื่อเดิมถูกปฏิเสธทั้ง batch | เพิ่มการจำแนกแถวและ revalidation ใน AppContext |
| FE01-C | ตรวจ active Student ID แต่ไม่เทียบ Master email และฟอร์มแก้ข้อมูลวิชาการได้ | ตรวจ identity และ academic path จาก Master ทั้งก่อนเริ่มและก่อนบันทึก |
| FE01-D | มีภาควิชาและสาขาใน demo เกินชุดเป้าหมาย | ปรับเฉพาะ fresh seed เก็บ legacy lookup และ academic CRUD เดิม |
| FE01-E | Course Master แยกจาก Section ได้อยู่แล้ว ขาดแผนเปิดสอนก่อนมี Section | เพิ่ม `plannedTerms` แบบ optional และรวมมุมมองกับ Section เดิมตามเทอม |
| FE01-F | รหัส อีเมล และปีที่เข้าศึกษาของ normal seed ไม่สอดคล้องกัน | ทำ fresh seed ให้ตรงกันโดยคง Student IDs และกลุ่มข้อสอบเดิม |
| FE01-G | สถานะใบหน้าอิง URL และ dashboard ใช้ตัวเลขประกอบคงที่ | ใช้สถานะจากบัญชีจำลองและ derived counts |
| FE01-H | Baseline 238 domain และ 33 Chromium scenarios | ผ่าน domain 247/247 และ Chromium 42/42 สองรอบ |
| FE01-I | README อธิบาย pre-FE-01 | อัปเดต README และ AGENTS พร้อมรายงานตรวจรับ ข้อมูลจำลอง และผลต่อ Backend |

## หลักฐานก่อนแก้

- `StudentManagement.tsx` มีฟอร์ม manual และ cascade filters แต่ความซ้ำตรวจจากการเทียบรหัสใน UI เป็นหลัก
- `StudentImportDialog.tsx` และ `rosterImport.ts` มีตัวอย่าง CSV และอ่าน UTF-8 CSV, XLSX ชีตแรก กับ PDF ตารางข้อความ เครื่องมือตรวจ roster ของ Teacher ใช้กติกาเดิม
- `MockRegistrationFlow.tsx` มีห้าขั้นและต้องผ่าน `verified_mock` แต่เคยผ่าน email selector แล้วแก้ `majorId` และปีที่เข้าศึกษาผ่านการลงทะเบียน
- `academicState.ts` และ `academicStructureWizard.ts` รองรับ stable ID, การเพิ่มโครงสร้าง และ guard ตามความสัมพันธ์
- `courseState.ts` ตรวจ uniqueness และสิทธิ์ Teacher ตาม Section ใช้ `sectionIdentity.ts` สำหรับ canonical exam reference
- `browserPersistence.ts` รองรับ redo journal และ stale-state protection การทดสอบใช้ข้อมูลสังเคราะห์และ browser contexts แยก ส่วน enforcement จริงเป็นขอบเขต Backend ในอนาคต

## สถานะส่งมอบ

- FE01-A ถึง FE01-I เสร็จในขอบเขต Frontend prototype และพร้อมให้เจ้าของตรวจรับ
- FastAPI และ PostgreSQL ของ WP21 ยังหยุดอยู่ และ Backend fingerprint ตรงกับ WP21 baseline
- Frontend ยังเปิดที่ [localhost:3000](http://localhost:3000) เพื่อพัฒนาต่อ
- Owner acceptance รอการตรวจของเจ้าของ ส่วน WP22 และ Frontend–Backend integration ยังไม่มีการอนุมัติ

[รายงานตรวจรับและหลักฐาน](SECURELAB_FE01_ADMIN_ACADEMIC_STUDENT_REPORT.md)

## FE-01.1 — Existing demo upgrade

ผลจาก FE-01 เดิมเป็น baseline ของชุด fresh demo สำหรับข้อมูลที่บันทึกแล้ว FE-01.1 เพิ่ม migration schema 5 → 6 และพิสูจน์ด้วย Chromium snapshot ที่ frontend ก่อน FE-01 เขียนจริง หลัง reload ได้ 1 คณะ 1 ภาควิชา 5 สาขา และ 7 กลุ่มเรียนใน fixture คงข้อมูลที่สร้างเอง ข้อมูลที่แก้ไข และ records ที่มี reference คลุมเครือ

Domain ผ่าน 248/248 และ Chromium ผ่าน 46/46 สองรอบ Backend คงสถานะ ON_HOLD และ fingerprint เดิม เจ้าของยังต้องตรวจใน browser profile ของตนก่อนรับ FE-01 และก่อนเริ่มงาน Admin ถัดไป [รายงาน FE-01.1 และภาพก่อน/หลัง](SECURELAB_FE01_1_ACADEMIC_MIGRATION_REPORT.md)

## FE-01.2 — ชื่อสาขาและตารางนักศึกษา

ปรับชื่อ ITI, INET และ ITT ใน fresh seed และ migration schema 7 โดยคงรหัสกับ stable ID แยกคอลัมน์สถานะ การลงทะเบียน และการลงทะเบียนใบหน้า พร้อมเมนู ⋮ สำหรับ action เดิม

Domain ผ่าน 250/250 และ Chromium ผ่าน 50/50 สองรอบบน revision เดียวกัน Backend ยัง ON_HOLD และ fingerprint ตรงกับ WP21 Frontend เปิดที่ [localhost:3000](http://localhost:3000) รอเจ้าของตรวจและยืนยันผล [รายงาน FE-01.2 พร้อมภาพ](SECURELAB_FE01_2_UI_REFINEMENT_REPORT.md)

## FE-01.3 — Functional Acceptance

ตรวจผ่าน 18/18 Acceptance Items ด้วย Chromium และข้อมูลสังเคราะห์ แก้ defect ที่ยืนยันได้ 6 รายการ ครอบคลุม edit, details, status commit, deletion guard, CSV safety และ admission-year grouping เส้นทางข้ามบทบาทและไฟล์ CSV ที่ดาวน์โหลดตรวจผ่าน พร้อมหลักฐานภาพและไฟล์ใน `docs/verification/fe013/`

Domain ผ่าน 250/250 และ Chromium ผ่าน 57/57 สองรอบบน revision เดียวกัน Backend คง fingerprint เดิมและหยุดอยู่ Frontend ยังเปิดที่ [localhost:3000](http://localhost:3000) ผลตรวจรับทางเทคนิคพร้อมแล้ว รอเจ้าของยืนยัน [รายงาน FE-01.3](SECURELAB_FE01_3_STUDENT_FUNCTIONAL_ACCEPTANCE_REPORT.md)

## FE-01.4 — Student Import และ Course Catalog CSV

ยืนยันผ่านหน้า Admin ว่าไฟล์รายชื่อนักศึกษาแบบผสม CSV, XLSX และ PDF ตารางข้อความข้ามข้อมูลเดิมและแถวซ้ำ เพิ่มเฉพาะรายชื่อใหม่ที่ถูกต้อง ทดสอบการนำเข้าซ้ำ การ reload การคง Master และ Mock Account เดิม ผล Task A เป็น `VERIFIED_EXISTING_IMPLEMENTATION`

เพิ่มการนำเข้า Course Master แบบ CSV ในแท็บรายวิชาทั้งหมด มีไฟล์ตัวอย่าง ตัวเลือกคณะ/ภาควิชา ผลตรวจรายแถว และผลหลังยืนยัน ชุดทดสอบ Catalog 5 → 8 รายวิชา และคง 8 เมื่อนำเข้าไฟล์เดิมซ้ำ รายวิชาใหม่เลือกไปวางแผนเปิดสอนและสร้าง Section ผ่าน workflow เดิมได้

Domain ผ่าน 252/252 และ Chromium ผ่าน 64/64 สองรอบบน fingerprint เดียวกัน Frontend เปิดที่ [localhost:3000](http://localhost:3000/) Backend ยัง ON_HOLD และ fingerprint ตรง WP21 ผลตรวจรับทางเทคนิคพร้อมแล้ว รอเจ้าของตรวจรับ [รายงานและหลักฐาน FE-01.4](SECURELAB_FE01_4_IMPORT_ENHANCEMENT_REPORT.md)

## FE-01.5 — Course Import, Academic Period และ Teaching Assignment

ปรับ Course CSV ให้เลือกเฉพาะคณะและตรวจรหัสกับ Catalog ทั้งชุด เก็บ Department ของ Course เดิมไว้ เพิ่มค่าปีการศึกษาปัจจุบันและปีวางแผนเพิ่มเติมแบบ journaled ตัวเลือกภาคเรียนใช้ชุดร่วม 1/2/ฤดูร้อน และเลือกปีเพื่อดูข้อมูลได้โดยไม่เปลี่ยนปีปัจจุบัน

เปิดตอนเรียนแบบเลือกอาจารย์หลักก่อนเพิ่มหลายรายวิชา กำหนดหมายเลขและผู้สอนร่วมรายตอนเรียน ตรวจทั้ง batch ก่อนบันทึก แล้วจัดรายชื่อภายหลังจากเมนูของแต่ละตอนเรียน นักศึกษาไม่ได้สิทธิ์สอบจาก roster ที่ยังไม่ตั้งค่า คง Section IDs และประวัติสอบเดิม

ผลตรวจรับทางเทคนิคผ่าน 20/20 Domain tests 258/258 และ Chromium 69/69 สองรอบบน fingerprint เดียวกัน Frontend เปิดที่ [localhost:3000](http://localhost:3000/) Backend fingerprint ตรง WP21 และงาน Backend ยัง ON_HOLD รอเจ้าของตรวจรับ [รายงาน FE-01.5](SECURELAB_FE01_5_TEACHING_ASSIGNMENT_REPORT.md) · [ผลต่อ Backend](SECURELAB_FE01_5_BACKEND_ARCHITECTURE_IMPACT.md)

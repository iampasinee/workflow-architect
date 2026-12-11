# SecureLab FE-01.8A — จัดการรายชื่อนักศึกษาตอนเรียน

## ตรวจของเดิมและแนวทางที่ใช้

| งาน | สภาพก่อนแก้ |
| --- | --- |
| Effective roster, Student identity และ Student Master | ALREADY_IMPLEMENTED ใน courseState, studentMaster และ AppContext |
| CSV/XLSX/PDF แบบตารางข้อความ | ALREADY_IMPLEMENTED ใน rosterImport และ sectionRosterImport มีตัวอย่าง CSV เดิม |
| หน้าจัดการตอนเรียน | PARTIALLY_IMPLEMENTED มี cohort/ข้อยกเว้นรายคน โดยยังขาดรายการสมาชิกเป็นหน้าหลักและการเลือกหลายคน |
| สิทธิ์ฝั่งเซิร์ฟเวอร์และความสอดคล้องระหว่างผู้ใช้ | REQUIRES_FUTURE_BACKEND_ENFORCEMENT |

หน้าจัดรายชื่อใหม่เปิดจาก Section ID และดึงตอนเรียนปัจจุบันจาก Courses แสดงบริบทวิชา เทอม และจำนวนจาก selector เดียวกับจำนวนบนหน้าจัดตอนเรียน แสดงสถานะ pending แยกจาก configured ที่มีสมาชิก 0 คน โดยนับเฉพาะ Student ที่ active ตามกติกาเดิม ใช้ Modal เดิมและตารางเลื่อนภายใน

การเพิ่มรายคนกรองตามชื่อ/รหัส คณะ ภาควิชา สาขา ปี และกลุ่ม ใช้ AcademicCascade และ canonical IDs เปลี่ยนตัวกรองได้โดยคงรายการที่เลือกในร่าง สมาชิกเดิมและผู้ที่ถูกยกเว้นจะไม่แสดงเป็นตัวเลือก ระบบใช้คำสั่ง `saveSectionRoster` เดิมตรวจสิทธิ์ สถานะ และการชนกับตอนเรียนอื่นในเทอมเดียวกัน บันทึก Student IDs เป็น explicit inclusions โดยยังคง cohorts และ exclusions เปิดแก้กลุ่มหรือข้อยกเว้นได้จากหน้าจอแยก

ปุ่มนำเข้าเรียก `SectionRosterImportDialog` เดิม เพิ่มเทมเพลต XLSX จากข้อมูลสังเคราะห์ที่ใช้ทดสอบ parser ควบคู่ CSV ใช้ preview และ journal ร่วมสำหรับ Students, Courses และ Exam snapshots เมื่อจำเป็น Import commit ไม่เขียนบัญชีหรือสถานะใบหน้า หลังโหลดใหม่ตัวเลือกบัญชีที่ยังไม่ลงทะเบียนยังมาจากกลไก mock เดิม การลงทะเบียนและสถานะใบหน้ายังต้องผ่าน flow เดิม

แก้ `SectionRosterDialog.tsx`, `AcademicCascade.tsx`, `SectionRosterImportDialog.tsx`, selector ใน `courseState.ts` และเพิ่ม `public/section-roster-template.xlsx` ไม่มีการเพิ่มโครงสร้างข้อมูล roster ใหม่

## ภาพหน้าจอจาก Chromium

[ก่อนแก้](docs/verification/fe018a/before.png) · [สมาชิกปัจจุบัน](docs/verification/fe018a/roster-current.png) · [ตัวกรองตามลำดับ](docs/verification/fe018a/roster-filters.png) · [เลือกหลายคน](docs/verification/fe018a/roster-selected.png) · [CSV ผสมข้อมูลเดิมและใหม่](docs/verification/fe018a/section-roster-preview.png) · [XLSX preview](docs/verification/fe018a/section-xlsx-preview.png)

## Functional Acceptance

| ID | ผล | หลักฐาน |
| --- | --- | --- |
| A-01 | PASS | เปิดจากเมนูของ QA999 และตรวจผลที่ canonical Section ID ใน persisted Courses |
| A-02 | PASS | Browser ตรวจ Student Code ของสมาชิกเริ่มต้นและสมาชิกหลังเพิ่ม โดยใช้ sectionStudents |
| A-03 | PASS | หน้าหลักแสดง roster และมีตัวเปิด editor กลุ่มแยก |
| A-04 | PASS | Browser ค้นตาม Student Code แล้วเลือก |
| A-05 | PASS | Browser ค้นตามชื่อเต็มแล้วเลือก |
| A-06 | PASS | Browser เลือกคณะ ภาควิชา สาขา ปี และกลุ่มด้วย fixture เดิม |
| A-07 | PASS | Browser เปลี่ยนคณะและตรวจภาควิชา สาขา และตัวเลือกกลุ่มถูกล้าง |
| A-08 | PASS | Browser เลือกและเพิ่ม 2 คนในคำสั่งเดียว |
| A-09 | PASS | Browser เปลี่ยนคำค้นระหว่างการเลือกและตรวจจำนวนรวม |
| A-10 | PASS | Browser ยืนยันสมาชิกเดิมไม่ปรากฏใน checkbox |
| A-11 | PASS | Domain ทดสอบการชนกันของตอนเรียน และคำสั่ง saveSectionRoster ตรวจซ้ำก่อนบันทึก |
| A-12 | PASS | Browser เปิดตัวนำเข้า CSV จากหน้าจัดการรายชื่อและตรวจ preview |
| A-13 | PASS | Browser เปิดตัวนำเข้า XLSX จากหน้าจัดการรายชื่อและตรวจ preview |
| A-14 | PASS | CSV ผสมอ้างอิง Student ID เดิมและเทียบ Student Master เดิมก่อน/หลัง |
| A-15 | PASS | CSV ยืนยันสร้าง Student Master ใหม่หนึ่งรายการ |
| A-16 | PASS | CSV ข้ามแถวซ้ำและยืนยันนำเข้าซ้ำแล้วเพิ่ม 0 สมาชิก |
| A-17 | PASS | หลัง import ไม่มีบัญชีเขียนใน auth collection และหลัง reload ใช้รายการจำลองยังไม่ลงทะเบียนตามกลไกเดิม |
| A-18 | PASS | Domain ตรวจข้อมูลตัวตน ไม่รับรายการที่ขัดแย้งหรือข้อมูลไม่สมบูรณ์ |
| A-19 | PASS | Browser จำลอง quota failure ระหว่าง commit XLSX/PDF และตรวจอ่าน journal หลัง reload |
| A-20 | PASS | Domain ตรวจ cohort/exclusions และ Browser เทียบ eligibleStudentIds ของ completed exam |

## ผลการตรวจและข้อจำกัด

ก่อนเริ่ม WP-B ชุด `e2e/bulkAssignments.spec.ts` และ `e2e/teachingAssignment.spec.ts` ผ่าน 14/14 และ `npm.cmd run test:courses` ผ่าน 60/60 หลังเพิ่ม regression สำหรับ selector รายชื่อและจำนวน การรันครั้งแรกพบตัวเลือกทดสอบที่อ้างป้ายแบบ exact, นักศึกษาทดลองที่ถูกพัก และการนำทางขณะ Modal ยังเปิด แก้ locator/fixture ให้สอดคล้องกับ UI แล้วรันใหม่พร้อมคง assertion ด้านข้อมูล

งานนี้ยังใช้ข้อกำหนด roster และสิทธิ์เดิม ไม่มีการเพิ่มสิทธิ์สร้าง Master ให้ Teacher หรือ Student การตรวจผลสะสม, fingerprint, ข้อจำกัด browser persistence และงาน Backend ในอนาคตอยู่ใน [Final Acceptance](SECURELAB_FE01_8_FINAL_ACCEPTANCE_REPORT.md) และ [Backend Architecture Impact](SECURELAB_FE01_8_BACKEND_ARCHITECTURE_IMPACT.md)

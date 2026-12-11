# SecureLab FE-01.6 — ผลกระทบต่อสถาปัตยกรรม Backend ในอนาคต

WP21 ยังอยู่ในสถานะ **ON_HOLD** เอกสารนี้บันทึกข้อกำหนดทางสถาปัตยกรรมจาก workflow ใน Frontend [รายงานปิด WP21](SECURELAB_WP21_CLOSURE_REPORT.md) · [Data Dictionary เดิม](docs/architecture/05_DATA_DICTIONARY.md)

| ขอบเขต | ข้อกำหนดเมื่อได้รับอนุมัติให้พัฒนา Backend |
| --- | --- |
| Academic Calendar | คำนวณจากนาฬิกาฝั่ง server โดยใช้ Asia/Bangkok และตั้งค่าขอบเขตที่เกิดซ้ำตามนโยบายสถาบัน วันที่ 1 มิ.ย. เริ่มปีและภาค 1 วันที่ 1 ธ.ค. เริ่มภาค 2 วันที่ 1 เม.ย. เริ่มฤดูร้อน การเปลี่ยนค่า policy ควรมี effective date และบันทึกเวอร์ชัน เก็บค่า override เก่าเป็นหลักฐานแทนการใช้ตัดสินปีปัจจุบัน |
| Academic Period และประวัติ | แยกค่าปัจจุบันจากตัวกรองและ period ที่เก็บจริง กำหนด unique key Course + Academic Year + Semester คง period ล่วงหน้าที่เคยได้รับอนุญาตให้สร้าง แยกปฏิทินวิชาการจาก time authority กฎการปิดสอบและการส่งข้อสอบ |
| Student Master และ roster | ใช้ Admin authorization ตรวจ normalized Student Code กับ email บนข้อมูลทุกสถานะและ unique constraints แยก Student identity จากบัญชี/ใบหน้า บันทึก Master ใหม่และ Section membership ด้วย transaction เดียว รับรอง uniqueness ของคู่ Section ID และ Student ID พร้อมตรวจ overlap ใน Course/period เดียวกันตาม effective roster |
| Cohort และข้อยกเว้น | เก็บ inclusion/exclusion และ cohort แยกตามกฎเดิม ตรวจสมาชิกจริงก่อนยืนยันไฟล์ ข้าม membership ที่ตรงกัน คงการยกเว้นและให้ใช้คำสั่งย้ายที่ได้รับอนุญาตเมื่อชนตอนเรียนอื่น Record ใหม่เริ่มสถานะบัญชีไม่ลงทะเบียน |
| Exam snapshots | ตรึง membership ของรอบสอบที่เข้าเงื่อนไขก่อนเปลี่ยน roster ภายใน transaction เดียวกัน รักษา snapshot ที่มีอยู่ stable IDs, seats, submissions และ audit references แยกสถานะ roster pending ออกจาก roster ที่จัดแล้วแต่ไม่มีผู้เรียน |
| Bulk teaching assignment | ตรวจรหัสและชื่อ Course, Faculty สำหรับวิชาใหม่, สถานะอาจารย์ และ Primary/Co-Teacher IDs ก่อนบันทึก Course Master, Period และ Sections ภายใน transaction เดียว เก็บเลขที่ระบุในกติกานำเข้า หากตรงข้อมูลเดิมให้ข้าม หากขัดแย้งให้บล็อกทั้งชุด |
| Concurrent allocation | Manual batch ใช้เลขถัดจากเลขสูงสุดใน Course และ period ใช้ DB constraint บนเลขตอนเรียน และกลไกจัดสรรที่รองรับ concurrent writers หากข้อเสนอเปลี่ยนให้ส่ง preview ใหม่และรอการยืนยัน แยกจาก bulk ที่ตรวจเลขจากไฟล์ |
| Idempotency และ recovery | เก็บ request identity และผลยืนยันของ batch ที่เขียนจริง ใช้ unique constraints และ transaction recovery รองรับ retry หลัง timeout หรือ connection loss ตอบ conflict และ validation รายแถวจาก authoritative state แยกจากการตรวจหน้า preview |
| Authorization | ตรวจ Admin permission ใน import ทั้งสองประเภท และตรวจสิทธิ์ผู้สอนตาม Section แยกจากสังกัด Teacher บัญชี Student ได้สิทธิ์ลงทะเบียนจาก Student Master ที่ active ตามเงื่อนไขเดิมและผ่านขั้นลงทะเบียนของตน |

Frontend ใช้เวลาจาก browser และ redo journal บน LocalStorage เพื่อกู้การเขียนค้างตามข้อจำกัดของ prototype งานนี้ยังไม่ได้เชื่อม Backend หรือเปลี่ยนนโยบาย BP06A

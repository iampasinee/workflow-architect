# SecureLab V2 — บันทึกการดำเนินงาน

HEAD เมื่อเริ่มงาน b37a28f44793c3ca899ca30634d02e5dc68f625e ต้นทางสะอาด Node 24.18.0 และ npm 11.16.0

## Baseline

ผ่าน lint, domain 229/229, Chromium 26/26 (68.9 วินาที), build (7.1 วินาที), diff และ npm audit ทั้งสองแบบ (0 findings) รายละเอียดคำสั่งและเวลาอยู่ใน engineering report ปลายทาง

## WP07

เจ้าของเลือกว่ารีเซ็ตเฉพาะค่าจำลองและการแสดงผล เก็บ attempt, ไฟล์, submission, drafts และความสัมพันธ์เดิม ปุ่มเดิมล้างทั้ง origin และทิ้ง bytes โดยขาดข้อมูลอ้างอิง

ยืนยันว่า IDB helper เดิม resolve ตอน request success, React delete/rename อัปเดตก่อน commit และ draft writer เดิมแทน malformed JSON ด้วยอาร์เรย์ว่าง แก้ใน stagedUploadStorage, ExamSessionView, AppContext, examWizard และผู้เรียก เพิ่ม browserPersistence กับการทดสอบ Node และ Chromium ใช้เฉพาะ disposable origin

นโยบาย multi-tab เป็น single editing tab พร้อมตรวจ stale baseline ก่อนบันทึก การแข่งขันพร้อมกันและ cross-store atomicity ยังต้องใช้ backend รายงานเดิมคงไว้เป็นประวัติ

WP07 ผ่านชุด domain เดิมและ Chromium 30/30 หลังแก้ legacy Section ที่ยังมี courseId เก่าซ้อนอยู่ใน Course เจ้าของ เพิ่ม regression โดยเก็บ fixture เดิม เริ่ม WP08 ย้าย ExamLayout ออกจาก service และลบ declaration ที่ไม่มี consumer

## WP08–WP11

WP08 ผ่าน lint, strict persistence check, Course 46, Wizard 18, Rooms 28, Final Confirmation 2 และ Persistence 9 เคส WP09 ถอด dependencies ที่ไม่มี consumer, ทดลอง clean install และวัด build แล้ว Focus/PDF/XLSX ผ่าน targeted Chromium 3/3 WP10 มีเอกสาร inventory, transaction/retrieval readiness และ server enforcement แยกสามฉบับ

WP11 ตรวจแบบ cumulative โดยรัน build หลัง Chromium ทั้งสองรอบ ชุดทดสอบรวม 238 domain และ 33 browser cases เจ้าของยังไม่ได้รับรองผล และ actual user data/production security อยู่นอกขอบเขตการทดลองครั้งนี้

## Checkpoint สำหรับ handover

WP07–WP11 ผ่าน controlled technical gates ผล final domain 238/238 และ Chromium 33/33 สองรอบใน 70.08 และ 59.22 วินาที lint, strict persistence, build, diff และ audits ผ่าน Final fingerprint C61C0EF734B39B3E337CF6F5440E78E28875F98BDA1E270C7D05412766E51AAC

พร้อม review สถาปัตยกรรม backend ตามเอกสาร WP10 ข้อมูลผู้ใช้จริงและ production security มีสถานะ NOT_RUN Owner acceptance รอการตรวจรับโดยเจ้าของ ข้อจำกัดที่ส่งต่อคือ one editing tab, cross-store durability และนโยบาย resume/revision/retention

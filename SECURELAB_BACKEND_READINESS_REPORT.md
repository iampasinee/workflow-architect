# SecureLab — Backend Architecture Readiness

ผลทดสอบ frontend ใช้ประกอบ architecture review ของ domain, authorization และ transaction boundaries ข้อเสนอต่อไปนี้เป็น design candidates สำหรับ review

## ธุรกรรมและ candidate interfaces

|Workflow|Candidate interface|ข้อกำหนดฐานข้อมูลและ concurrency|สถานะ|
|---|---|---|---|
|Registration|create enrollment / confirm identity|unique provider subject และ normalized email ตรวจ profile และ role ใน transaction เดียว ใช้ idempotency key หากตอบกลับไม่ถึง client|Ready for Backend design|
|Academic CRUD และ import|bulk validate แล้ว commit หรือ create/update child|foreign keys, delete restrict, unique studentCode/email, lock class-group counter และตรวจ active parents|Ready for Backend design|
|Course/Section edit|update section ด้วย expected version|unique course/year/semester/number, check teacher assignment, detect whole-cohort/group collisions ภายใน transaction|Ready for Backend design|
|Exam + seats|create/update exam และ allocate seats คำขอเดียว|lock room/time reservation ตรวจ row range overlap, capacity, roster, stable Section ID; เขียน exam, seats และ audit ร่วมกัน|Ready for Backend design|
|Roster exception|move/include/exclude Student ใน Course เดียว|lock สอง Section ตามลำดับคงที่ snapshot ongoing/completed roster ก่อนแก้ เขียน exceptions พร้อม audit|Ready for Backend design|
|ย้ายอุปกรณ์สอบ|move assignment with reason|lock source/destination, unique student/seat per exam, record source/destination stable IDs และ actor พร้อม mutation|Ready for Backend design|
|Timing และ reopening|adjust scoped time / grant / revoke|resolve target และ actor, lock exam/attempt, append event และ update projection ด้วย server time|Ready for Backend design|
|Submission finalize|create attempt / stage objects / finalize manifest|object bytes อยู่นอก DB ใช้ versioned object, verify object ก่อน metadata transaction, idempotent finalize, unique revision, protect approved history และจัดการ orphan ตาม retention|Requires external infrastructure|
|Download/export|read finalized manifest / request export job|query ตาม scope, audit action, report partial failure ราย object และแนบ manifest ไฟล์ที่สำเร็จ ห้ามแสดง partial เป็น complete|Ready for Backend design|
|Audit/history|append server event ใน transaction เจ้าของ command|actor และ reason ที่เชื่อถือได้ จำกัดการอ่าน/ส่งออกและลบตามนโยบาย retention Migration เก็บ raw source และ mapping|Requires business-policy decision|

## Migration assessment

เทียบ stable IDs และ duplicate business keys จากข้อมูลที่ได้รับอนุญาตก่อน import ตรวจ historical Room และ Section ที่ resolve ไม่ได้ รวมทั้ง file metadata ที่ขาด bytes, legacy adjustedMinutes ที่อาจรวมเวลาจากหลายกลไก, audit ที่ขาด actor และ timestamp แยก quarantine สำหรับ manual review และนับผลก่อน/หลัง migration การนำเข้าข้อมูลจริงและการเก็บ retention ต้องได้รับการกำหนดโดยเจ้าของข้อมูล

## นโยบายที่ต้องตกลงก่อน implementation

- attempt resume หลังปิดแท็บ ระยะ grace ฝั่ง server และผลเมื่อ connection ขาดระหว่าง finalize
- การเปิดรับใหม่หลัง final submission ใช้ revision เดิมหรือ revision ใหม่ และบทบาทที่เห็นหรือส่งออกแต่ละ version
- เวลามาตรฐานและการแปลง local schedule เป็น instant, reporting timezone และการแก้ไขข้อมูลประวัติ
- การเก็บข้อมูลและหลักฐานตามสถาบัน รวมถึง biometric, violation, audit, staged orphan และไฟล์ส่งแล้ว
- รูปแบบ deployment ในห้องปิด, agent availability, failure modes และวิธีสอบต่อเมื่อ server หรือเครื่องล้มเหลว

Domain inventory และ server-enforcement requirements เป็นเอกสารคู่กัน PostgreSQL schema, API contract และการอนุญาต implementation อยู่ใน architecture review แยกต่างหาก

# SecureLab — ข้อกำหนดการบังคับใช้ฝั่ง Server

|ขอบเขต|อำนาจและหลักฐานที่ต้องมี|สถานะ|
|---|---|---|
|University identity|ตรวจ provider token ฝั่ง server, issuer/audience/expiry และ stable subject ใช้อีเมลมหาวิทยาลัยเพื่อจับคู่บัญชีที่ provision แล้ว ตรวจรายการ Student ที่มีสิทธิ์ก่อนเข้า exam|Requires external infrastructure|
|Roles และ session|role จากบัญชี server, staff domain ใช้ระบุองค์กร, provision Admin ผ่านสิทธิ์แยก ใช้ server session ที่หมุนและ revoke ได้ เมื่อบัญชีถูกระงับให้ปิดสิทธิ์และ session ที่เกี่ยวข้อง รหัสผ่านจริงต้อง hash ฝั่ง server หากเลือกใช้ password เพิ่ม|Ready for Backend design|
|Read และ command authorization|ตรวจ principal, subject และ object ทุกครั้ง Student ดู attempt/submission ของตน Teacher ดู section/exam ที่ได้รับมอบหมาย Admin ใช้สิทธิ์แยกตาม command Browser หรือตัวจำลองส่ง claim มาประกอบการตรวจได้|Ready for Backend design|
|Exam access และเวลา|ตรวจ roster, device/seat ถ้ากำหนด, exam state, attempt, server time และ grants จาก store ที่เชื่อถือได้ รักษา global/individual scope และ Latest Valid Grant Wins ใช้หลักฐานเวลาฝั่ง server สำหรับ timeout และ grant expiry|Ready for Backend design|
|Agent และ device|แยก enrollment, device identity, การยกเลิก credential, telemetry provenance และ policy version ออกจาก IP/MAC ที่ใช้แสดง ออกแบบการรับเหตุการณ์และเจ้าหน้าที่ตรวจสอบกรณี false positive|Requires external infrastructure|
|Face verification|กำหนดการยินยอม การเก็บข้อมูล ระยะเวลาลบ และกระบวนการยืนยันตัวตนทางเลือก ให้ mock status เป็นข้อมูลจำลอง|Requires business-policy decision|
|Upload และ preview|จำกัดขนาด จำนวน และชนิดใน server ตรวจประเภทจริง คุม quota และเวลา parse แสดง text แบบ escaped จำกัด resource สำหรับ ZIP/PDF และจัดการชนิดที่ไม่รองรับ เก็บ object แยกจากเว็บและใช้ชื่อ object ที่ server ออก|Ready for Backend design|
|Execution boundary|Upload, preview และ storage ห้าม execute ไฟล์ทุกชนิด Code Judge ในอนาคตดำเนินงานเฉพาะ isolated sandbox แยกระบบ มีข้อจำกัด CPU, memory, time, output และ network|Requires external infrastructure|
|Finalized bytes|server ตรวจ size, digest, object version และ ownership ของ staging file แต่ละรายการก่อนสร้าง manifest แบบ immutable ID ที่อนุญาตให้อ่านต้องผูกกับ revision ที่ finalized|Ready for Backend design|
|Retrieval/export|ตรวจ object authorization ตอนร้องขอและก่อนออกลิงก์ชั่วคราว scope ตาม exam และ role Manifest ระบุ revision, object version, ชื่อ, bytes, digest และรายการที่ส่งออกไม่ได้ Audit export จำกัดข้อมูลตามสิทธิ์ รายงานเหตุการณ์ของ export แยกจากไฟล์คำตอบ|Ready for Backend design|
|Legacy upload history|แยก metadata ที่มี blob เชื่อมได้ออกจากระเบียนที่ขาด bytes/digest ห้ามคำนวณค่าแทนจากชื่อไฟล์|Requires migration assessment|
|Production monitoring|พฤติกรรม browser, demo audit และ mock face status ใช้สาธิต flow ความน่าเชื่อถือของ enforcement ต้องทดสอบบนระบบและ endpoint ที่ได้รับอนุญาต|Not feasible under current constraints|

สิ่งที่ frontend ทำได้ในปัจจุบัน ได้แก่เลือก persona, ตรวจรูปแบบอีเมล, จำลอง registration/face enrollment, filter visibility, ใช้ browser clock และแสดง policy บริการจริงต้องสร้าง session และยืนยันความสัมพันธ์จากฐานข้อมูล แยกการแสดงผลออกจากการตัดสินสิทธิ์

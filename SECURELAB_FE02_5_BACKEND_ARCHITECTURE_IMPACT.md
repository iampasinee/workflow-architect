# SecureLab FE-02.5 · ผลกระทบต่อสถาปัตยกรรม Backend

8 ธันวาคม 2569 · Architecture notes · Backend ON_HOLD

## ขอบเขตคำสั่ง

คำสั่งเพิ่มสมาชิกควรรับ canonical Section ID และ stable Student IDs ที่ผู้สอนยืนยัน ส่วนเส้นทาง CSV ควร resolve รหัสนักศึกษาแบบ string บน Server โดยยอมรับ UTF-8 และ BOM ตรวจข้อมูลประกอบถ้ามี และส่งผลรายแถวก่อนยืนยัน Preview ควรผูกกับ actor, Section, file content หรือชุดแถวที่ตรวจ, roster revision และรายการ IDs ที่จะแก้จริง การหมดอายุหรือ revision เปลี่ยนต้องให้ตรวจใหม่ ไม่ควรใช้จำนวนแถวหรือชื่อบุคคลเป็น identity หรือเป็นหลักฐานยืนยันไฟล์

Server ต้อง derive actor จาก session ตรวจสถานะและ assignment แบบ Primary/Co-Teacher ของ Section ทุกครั้งทั้ง preview และ commit แยก permission เพิ่ม membership จากสิทธิ์สร้างหรือแก้ Student Master ซึ่งยังเป็นของ Admin ตามเดิม ให้ lookup คืนเฉพาะข้อมูลที่จำเป็นต่อการเลือกและแก้ความขัดแย้งของผู้สอน

## Validation และธุรกรรม

- ตรวจ canonical Course–Section–Academic Period, ความสัมพันธ์ของ Student Master, effective cohort + inclusion − exclusion, account status และการอยู่ซ้ำในอีก Section ของ Course และ period เดียวกัน ตรวจจากทุกตอนเรียนที่เกี่ยวข้อง แม้ผู้สอนจะมีสิทธิ์ดูเพียงบางตอน
- ให้ preview และ commit ใช้กฎชุดเดียวกัน ข้ามสมาชิกเดิมและแถวซ้ำที่ข้อมูลตรงกัน ปฏิเสธทั้งชุดเมื่อมีรหัสไม่พบ ตัวตนขัดแย้ง ข้อมูลไม่ถูกต้อง หรือสมาชิกอยู่ตอนเรียนอื่น การย้ายควรเป็นคำสั่งที่ยืนยันแยกและตรวจสิทธิ์ทั้งต้นทางและปลายทาง
- บันทึก membership, historical roster snapshots ที่จำเป็น และ audit event ใน transaction เดียว ใช้ lock หรือ revision check ที่ครอบคลุม Course และ period เพื่อกันการเพิ่มข้าม Section พร้อมกัน Database constraints ควรรักษาความเป็นเอกลักษณ์ของ overrides และ stable foreign keys ส่วน overlap ของ effective roster ที่รวม cohort ต้องตรวจร่วมกับข้อมูล cohort ในธุรกรรมเดียวกัน
- ใช้ idempotency key สำหรับการส่งคำสั่งเดิมซ้ำหลัง timeout และตรวจ payload ว่าตรงกับคำสั่งเดิม CSV เดิมที่ข้อมูลตรงกันต้องไม่เพิ่มสมาชิกซ้ำแม้มีการ retry การรายงานว่าบันทึกสำเร็จควรรอผล commit ของ Server

## การสอบและ Audit

Upcoming whole-Section ใช้รายชื่อปัจจุบัน และแสดงผู้มีสิทธิ์ที่ยังไม่มีที่นั่งผ่าน flow แก้ที่นั่งเดิม Explicit subset คง Student IDs ที่ยืนยันไว้ การเปลี่ยน roster ต้องตรึง eligibility ของ in-progress/completed ตาม lifecycle ที่อนุมัติ และคง Seat Assignments, submissions และประวัติการสอบ คำสั่งเพิ่มสมาชิกไม่มีหน้าที่เลือกเครื่องหรือขยายเวลาสอบ ข้อกำหนด BP06A และ timing/reopening อยู่ในขอบเขตเดิม

Audit ฝั่ง Server ควรเก็บ actor ID, target Section ID, Student IDs, source manual/CSV, request/correlation ID, ผลลัพธ์ และ timestamp ของ Server ควรกำหนดนโยบาย retention และการเข้าถึง audit สำหรับหลักฐานที่มีข้อมูลนักศึกษา LocalStorage และ redo journal ของ prototype ใช้ทดสอบ flow และการกู้คืนใน browser การควบคุมความพร้อมกันระดับฐานข้อมูล, server-authoritative audit และ Production Security ยังไม่ได้ตรวจ

ดูข้อกำหนดเดิมด้าน roster, exam snapshot และสิทธิ์ข้ามบทบาทใน [FE-01.8 Backend Impact](SECURELAB_FE01_8_BACKEND_ARCHITECTURE_IMPACT.md), [FE-02.2 Backend Impact](SECURELAB_FE02_2_BACKEND_ARCHITECTURE_IMPACT.md) และ [FE-02.3.1 Closure](SECURELAB_FE02_3_1_CROSS_ROLE_ACCEPTANCE_CLOSURE_REPORT.md).

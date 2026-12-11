# SecureLab FE-01.8 — ผลต่อสถาปัตยกรรม Backend

สถานะ Backend **ON_HOLD** เอกสารนี้อธิบายผลต่อการออกแบบในอนาคตจากการตรวจ services และ flow ที่ใช้งานจริงของ Frontend โดยคง WP21 และยังไม่เริ่ม WP22–WP26

## Section Roster และ Student Master

| เรื่อง | หลักฐานจาก Frontend | สัญญาที่ต้องบังคับใช้เมื่อมี Backend |
| --- | --- | --- |
| สมาชิกชัดเจนและ cohort | `SectionRosterDialog` อ่าน effective roster จาก `courseState` ส่วนการเพิ่มส่ง explicit Student IDs ไปยังคำสั่งเดิม | แยก cohort rule จาก explicit inclusion/exclusion อ้าง Section ID และ Student ID ตรวจสิทธิ์ Admin ฝั่ง server |
| การนำเข้าตอนเรียน | `sectionRosterImport` ตรวจทุกแถวกับ Student Master ทั้งชุด มี preview และการตรวจซ้ำตอน commit | ใช้ transaction เดียวกับการสร้าง Master และ membership ยืนยัน revision ก่อน commit ทำให้ retry มีผลเท่าเดิม |
| ความไม่ซ้ำ | identity ใช้ Student Code และอีเมลที่ normalize แล้ว Section ใช้ Course+academic year+semester | Unique constraints สำหรับ canonical identity และ membership ตรวจ effective cohort/overrides ร่วมกันเมื่อเพิ่มหรือย้าย ห้ามเลือกตัวตนแทนจากชื่อ |
| ประวัติสอบ | การเปลี่ยน roster เก็บ snapshot ของผู้มีสิทธิ์ตามกฎเดิม | Snapshot อ้าง Student ID และ Section ID ป้องกันการเปลี่ยน historical roster จากการแก้ membership หรือ Student profile ภายหลัง |

ระบบ import เขียน Master/Courses และ snapshot ที่เกี่ยวข้องผ่าน redo journal ของ browser เส้นทางนี้ไม่มีการสมัครบัญชีจากการนำเข้า การลงทะเบียนและใบหน้าใช้ flow จำลองเดิม

## Room Layout และ Computer

| เรื่อง | หลักฐานจาก Frontend | สัญญาที่ต้องบังคับใช้เมื่อมี Backend |
| --- | --- | --- |
| พื้นที่ผัง | Exam Room กำหนด envelope ขนาดรายห้อง optional `unusedPositions` เก็บพิกัดทางเดิน | ตำแหน่งอ้าง Room Layout version, row, column ระบุสถานะ seat/aisle/unclassified แยกจาก Computer ส่งต่อช่อง legacy ที่คลุมเครือโดยเก็บข้อมูลเดิม |
| ตัวตน | Seat ID และ Computer ID เป็นความสัมพันธ์หลัก รหัส A01 เป็น label ส่วน IP/MAC ใช้ตรวจความซ้ำและ metadata | Unique seat coordinate ต่อ layout และ binding ที่มีผลพร้อมกันไม่เกินหนึ่งเครื่องต่อที่นั่ง จัดการตัวตนอุปกรณ์ตาม Device Binding ในอนาคต |
| แก้ผังพร้อมกัน | Frontend ตรวจ journal revision, Computer ที่ผูกอยู่, audit, Seat Assignment และช่วงสอบก่อนบันทึก | ใช้ revision check และ transaction lock หรือวิธีควบคุม concurrency ที่เทียบเท่ากับ Room Layout, reservation และ binding ในการแก้ผังเดียวกัน |
| ผังย้อนหลัง | การสอบเดิมอาจมีเพียง range และ Seat Assignment หรือ audit เก็บ ID ที่ถูกอ้างอิง จึงคุมการเปลี่ยนตำแหน่งที่มีหลักฐาน | เก็บ layout version ที่อ้างถึงตอนเปิดสอบและประวัติ Seat/Device binding แยกจากผังปัจจุบัน รวมทั้งการย้ายเครื่อง |
| ความจุและการจอง | Admin/Teacher ใช้ projected Room และ `availableExamSeats` เดียวกัน ระบบตรวจ range และการซ้อนแถวตามกฎเดิม | ตรวจ active room, coordinate, Seat, computer binding, readiness และ reservation ในช่วงเวลาสอบ ณ จุดบันทึกและจัดที่นั่ง ป้องกัน double allocation |
| เพิ่ม/ยกเลิกการผูกเครื่อง | เรียก RoomAction เดิม ตรวจรหัสเครื่อง Serial IP MAC และข้อมูลอ้างอิง | ใช้ FK/unique constraints ตรวจการสอบและ audit actor ก่อนแก้ binding เก็บ device lifecycle และประวัติเมื่อเปลี่ยนเครื่อง |

## ขอบเขตหลักฐานและประเด็นเปิด

การ commit ของ browser ใช้ journal เพื่อกู้คืน และ persistence tests จำลองการเขียนล้มเหลว กลไกนี้ไม่ได้ให้คุณสมบัติ transaction ของฐานข้อมูลหรือการบังคับ authorization ฝั่ง server การให้สิทธิ์ตามบทบาทใน prototype เป็น mock ข้อมูลผังขนาดจริงของทั้งเจ็ดห้องและนโยบาย retention ของ Room Layout version เป็นข้อมูลที่ยังต้องกำหนดเมื่อออกแบบ Backend รอบนี้ยังไม่เปลี่ยน exam timing, BP06A, authentication, Device Agent หรือ biometric verification

ผลการตรวจและ before/after อยู่ใน [Section Roster](SECURELAB_FE01_8A_SECTION_ROSTER_REPORT.md), [Flexible Room Layout](SECURELAB_FE01_8B_FLEXIBLE_ROOM_LAYOUT_REPORT.md) และ [Final Acceptance](SECURELAB_FE01_8_FINAL_ACCEPTANCE_REPORT.md)

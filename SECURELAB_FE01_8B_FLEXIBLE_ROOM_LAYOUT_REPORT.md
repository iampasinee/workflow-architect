# SecureLab FE-01.8B — ผังห้องยืดหยุ่นและเครื่องคอมพิวเตอร์

## ตรวจของเดิมและแนวทางที่ใช้

| งาน | สภาพก่อนแก้ |
| --- | --- |
| ห้องคงที่ชั้น 4 และ Resize รายห้อง | ALREADY_IMPLEMENTED |
| Seat ID, Computer ID, IP/MAC/Serial และสถานะเครื่อง | ALREADY_IMPLEMENTED |
| ทางเดินหรือตำแหน่งที่ตั้งเป็นพื้นที่ว่าง | NOT_IMPLEMENTED ใน UI เดิม |
| ความจุพร้อมจัดสรร และการป้องกันข้อมูลที่ถูกอ้างอิง | PARTIALLY_IMPLEMENTED |
| เวอร์ชันผังย้อนหลังและการบังคับใช้พร้อมกันหลายผู้ใช้ | REQUIRES_FUTURE_BACKEND_ENFORCEMENT |

ขอบผังยังเป็นแถว × คอลัมน์ เพิ่ม optional `unusedPositions` บน Exam Room record ใน schema v2 เดิม ตำแหน่งทางเดินไม่มี Seat record และ Computer ผูกได้เฉพาะ Seat ID ที่มีจริง ตำแหน่งเพิ่มเริ่มเป็น Seat ไม่มีเครื่อง แก้ประเภทได้จาก preview โดยใช้คีย์บอร์ด ที่นั่งที่คงอยู่รักษา ID และรหัสเดิม ผังเก่าที่มีช่องหายจะแสดงเป็นตำแหน่งที่ยังไม่กำหนดและคงความหมายเดิม ที่นั่งเก่าที่ไม่มีเครื่องยังเป็นที่นั่งจริง

การตัดพื้นที่หรือเอาที่นั่งออกให้ยืนยันก่อนบันทึก Domain ตรวจ Computer binding, Seat Assignment, รหัส Seat/Device ใน audit, ช่วงพื้นที่ของการจองที่ยังใช้งาน และขอบ range ที่ข้อสอบเดิมอ้างอิง ไม่แก้ข้อมูลสอบหรือโยกผู้เข้าสอบอัตโนมัติ ปุ่มที่นั่งที่มีเครื่องเปิดการแก้ไขอุปกรณ์เดิม ปุ่มที่นั่งว่างเปิดการเพิ่มเครื่องที่เลือกที่นั่งไว้แล้ว เครื่องเดิมที่ยังไม่กำหนดที่นั่งสามารถกำหนดจากรายการจัดการเครื่องเดิม

สรุป Admin แยกขอบผัง ที่นั่งจริง เครื่องตามสถานะ ที่นั่งไม่มีเครื่อง ทางเดิน และตำแหน่งเดิมที่ยังไม่กำหนด สีเขียว/เหลือง/เทามีข้อความกำกับ ความจุสอบอ้าง `availableExamSeats` เดียวกับ Teacher Wizard และการจัดสรรที่นั่ง การแก้ผังและเครื่องใช้ redo journal และแสดงผลสำเร็จหลัง commit

ไฟล์หลัก `types/rooms.ts`, `services/roomState.ts`, `services/browserPersistence.ts`, `context/AppContext.tsx`, `RoomComputerSetup.tsx` และ `services/examWizard.ts` โครงสร้าง Physical Room และ catalog เดิมคงอยู่

## ภาพหน้าจอจาก Chromium

[ผังเดิม B4-01A](docs/verification/fe018b/before.png) · [แก้ผัง B4-08 ขนาด 6×9](docs/verification/fe018b/room-editor.png) · [ผังไม่สม่ำเสมอและความจุ](docs/verification/fe018b/room-irregular-capacity.png) · [สถานะเครื่อง](docs/verification/fe018b/room-device-status.png) · [ปฏิเสธการลดผัง](docs/verification/fe018b/room-shrink-rejected.png) · [390px](docs/verification/fe018b/room-mobile.png) · [ความจุใน Teacher Wizard](docs/verification/fe018b/room-teacher-capacity.png)

## Functional Acceptance

| ID | ผล | หลักฐาน |
| --- | --- | --- |
| B-01 | PASS | fixedRoomCatalog ทดสอบ Floor 4 และ 7 รหัสเดิม Browser เทียบ Room records ที่ไม่ถูกแก้ |
| B-02 | PASS | Browser เปลี่ยน B4-08 โดยเทียบห้องอื่น ๆ ก่อนและหลังทั้ง collection |
| B-03 | PASS | Browser ขยายผัง B4-08 จาก 5 เป็น 6 แถว |
| B-04 | PASS | Browser ขยายจาก 8 เป็น 9 คอลัมน์ |
| B-05 | PASS | Browser เทียบ Computers ทั้งชุดหลังขยาย อุปกรณ์เพิ่มหลังกรอกและกดบันทึกเท่านั้น |
| B-06 | PASS | ภาพและ Browser แสดง ไม่มีเครื่อง ในตำแหน่ง B09/D09 พร้อมพื้นเทา |
| B-07 | PASS | Browser บันทึก A09/C09 เป็นทางเดินแล้วเปิดหน้าซ้ำ |
| B-08 | PASS | Domain สร้างผัง 5×9 โดยที่นั่งรายแถวเป็น 9,8,6,9,8 |
| B-09 | PASS | Browser เทียบ Seat records เดิมและ Domain ตรวจรหัสเดิมของตำแหน่งที่คงอยู่ |
| B-10 | PASS | Browser เทียบ Computer records เดิมและ Domain ตรวจการเปลี่ยนสถานะโดยใช้ ID เดิม |
| B-11 | PASS | Browser สร้างและผูกเครื่องทดลองที่ E09 |
| B-12 | PASS | พร้อมใช้งาน/บำรุงรักษาผ่าน Browser และกรณีปิดใช้งานผ่าน Domain |
| B-13 | PASS | Domain ทดสอบเครื่องซ้ำต่อ seat และความไม่ซ้ำของหมายเลขเครื่อง Serial IP MAC |
| B-14 | PASS | Browser ยืนยันลดผังแล้วถูกปฏิเสธด้วย E01 และรหัสเครื่อง Domain ครอบคลุมจองและ audit |
| B-15 | PASS | Browser ลดจาก 6×9 เป็น 5×9 หลังตัดเฉพาะแถวว่าง |
| B-16 | PASS | Browser ตรวจตำแหน่ง 45, ที่นั่งจริง 43, เครื่อง 41, บำรุงรักษา 1 และความจุ 40 |
| B-17 | PASS | เครื่องบำรุงรักษาและ inactive, ทางเดิน, Seat ไม่มีเครื่อง ถูกคัดออกโดย availableExamSeats |
| B-18 | PASS | Teacher Wizard อ่านผัง 5×9 และพื้นที่เต็มห้องรองรับ 40 เครื่องตาม UI จริง |
| B-19 | PASS | Domain ตรวจ availability ของ range และคง regression การจัดที่นั่งใน Teacher flow |
| B-20 | PASS | Domain ตรวจการอ้างอิงเดิม การจอง-ผังเดิม และ audit Seat IDs |
| B-21 | PASS | Browser reload แล้วยังเห็น A09 ทางเดินและ E09 บำรุงรักษา |
| B-22 | PASS | Domain ตรวจ v1/legacy/v2 และ room journal Browser ฉีด quota failure แล้ว reload สำเร็จ |
| B-23 | PASS | Browser ใช้ Enter เลือกตำแหน่ง และตรวจ scroll ภายในที่ 390px |
| B-24 | PASS | Regression Room และ Exam Wizard คงข้อจำกัด ข้อมูลเดิม และการใช้ canonical IDs |

## ข้อจำกัด

ช่วงที่เก็บเฉพาะ range และการอ้างอิง Seat/Device เดิมยังไม่มี snapshot ผังเต็มรูปแบบ ห้าม resize ที่ทำให้ range ที่รู้จักใช้ไม่ได้ และเก็บที่นั่งที่ถูกอ้างอิงโดย Assignment หรือ audit ไว้ บริเวณ legacy ที่ไม่มี range หรือ reference ยังตีความย้อนหลังได้เท่าข้อมูลที่มี การจองพร้อมกันหลายผู้ใช้และ Device Binding จริงอยู่ในงาน Backend ในอนาคต

ผล Room/Course/Exam domain, การตรวจข้ามบทบาท, ผล E2E สะสม และ fingerprint อยู่ใน [Final Acceptance](SECURELAB_FE01_8_FINAL_ACCEPTANCE_REPORT.md) · [Backend Architecture Impact](SECURELAB_FE01_8_BACKEND_ARCHITECTURE_IMPACT.md)

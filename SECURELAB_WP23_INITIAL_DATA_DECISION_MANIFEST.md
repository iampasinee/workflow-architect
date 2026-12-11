# SecureLab WP23 · Initial Data & Owner Decision Manifest

10 ธันวาคม 2569 · Owner อนุมัติทุกรายการด้านล่างในคำสั่ง WP23 Owner Approval & Implementation Authorization

| รายการ | ข้อเสนอเพื่ออนุมัติ | สถานะ |
| --- | --- | --- |
| WP22 Owner Acceptance | รับรองผล Technical Closure ตามรายงาน WP22 ก่อนเริ่มเขียน WP23 | APPROVED |
| Exact WP23 targets | ยืนยัน app และ test จาก Environment Manifest รวม namespace, ports, credentials references และ distinct volumes | APPROVED |
| D02 · Academic seed | อนุมัติ reference seed 1 Faculty, 1 Department และ 5 Majors ด้านล่าง ใช้ stable alias mapping และ abort เมื่อพบ conflicting record | APPROVED |
| D03 · Room seed | อนุมัติ Floor 4 และ physical room codes 7 รายการ ยังไม่มี Exam Room, Seat, Computer หรือข้อมูลความจุพร้อมสอบ | APPROVED |
| D04 · Bootstrap | ยืนยันผู้รับหน้าที่ operator และกลไก one-time CLI ผ่าน terminal แบบ no-echo, Argon2id, serialized atomic transaction, exact-target guard และ audit. Operator ป้อน password เองที่เครื่อง | APPROVED |
| Audit Hash Chain | อนุมัติกลไก V6.1 สำหรับ WP23 ด้วย fixed genesis, versioned canonical bytes, SHA-256 และต่อ chain ภายใน transaction ที่ serialize. ตรวจ altered/reordered rows. External checkpoint และการป้องกันการเขียนประวัติใหม่โดย DB superuser ยังต้องกำหนดแยก | APPROVED |

## รายการ seed ที่เสนอ

| Entity | Code / alias ที่ตรวจจาก repository | ชื่อ |
| --- | --- | --- |
| Faculty | faculty-001 | คณะเทคโนโลยีและการจัดการอุตสาหกรรม |
| Department | IT / department_it | ภาควิชาเทคโนโลยีสารสนเทศ |
| Major | IT / prog_002 | สาขาวิชาเทคโนโลยีสารสนเทศ |
| Major | ITI / program_iti | สาขาวิชาเทคโนโลยีสารสนเทศ |
| Major | INE / program_ine | สาขาวิชาวิศวกรรมสารสนเทศและเครือข่าย |
| Major | INET / program_inet | สาขาวิชาวิศวกรรมสารสนเทศและเครือข่าย |
| Major | ITT / program_itt | สาขาวิชาเทคโนโลยีสารสนเทศ |

ชื่อ INE ใช้ค่าจาก canonical academic-state initializer ที่ปรับ legacy name แล้ว. สร้าง UUIDv5 จาก aliases ที่อนุมัติ โดยใช้ namespace ของ WP23 reference v1 ไม่มีการกำหนด institutional code ใหม่จากการคาดเดา. Room catalog ใช้ floor_fixed_4 เป็น reference alias และ codes B4-01A, B4-01B, B4-08, B4-09, B4-11, B4-13, B4-16. เก็บห้องอ้างอิงอย่างเดียว ไม่ใช้ legacy LAB aliases หรือผังเครื่องเดโมเป็น inventory จริง.

ยืนยัน D04 เฉพาะ first Admin. Ordinary account activation, session/login และการส่ง credential ยังอยู่ใน WP24. การอนุมัติกลไกและ runtime targets แยกจากผล commissioning ซึ่งต้องมี operator ดำเนินการจริง. ผู้รับผิดชอบคือ SecureLab Project Owner หรือ Authorized System Operator. ช่องป้อนรหัสผ่านอยู่ใน Terminal ของ operator.

[WP22 closure](SECURELAB_WP22_CLOSURE_REPORT.md) · [WP23 environment](SECURELAB_WP23_ENVIRONMENT_MANIFEST.md).

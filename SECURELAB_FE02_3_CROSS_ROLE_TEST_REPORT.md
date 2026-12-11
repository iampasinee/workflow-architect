# FE-02.3 · Cross-role Test Report

ใช้ isolated Chromium contexts, synthetic state และ browser-local test clock การเปลี่ยน Admin/Teacher ภายใน scenario ใช้ role login จริงของ mock app ผลด้านล่างแยกผล replay regression ออกจากการทดสอบทุกขั้นใน scenario เดียว

| Scenario | ผล | หลักฐาน / ช่องว่าง |
| --- | --- | --- |
| 01 สร้าง Student และเพิ่ม Section → Teacher | PASS | Supplemental Chromium สร้าง Master ผ่าน Admin UI เพิ่ม Student ID เดิมใน Section และค้นเจอหนึ่งรายการใน Teacher Wizard |
| 02 Admin import และ duplicate → Teacher | PASS | [bulkAssignments](e2e/bulkAssignments.spec.ts) สร้างหนึ่ง Master, repeated import 0, เปิด Teacher ค้นและเลือกได้ 1 และลงทะเบียนผ่าน identity เดิม |
| 03 Admin สร้าง Course/Section/assignment → Teacher สร้าง Exam | PARTIAL | [FE01](e2e/fe01.spec.ts), [teachingAssignment](e2e/teachingAssignment.spec.ts), [Teacher](e2e/teacher.spec.ts) ตรวจแต่ละช่วงตามลำดับทางระบบ ผ่านคนละ fixture |
| 04 Admin เพิ่ม Co-Teacher → authorized access | PARTIAL | teaching assignment save และ Teacher Wizard/authorization domain ยืนยัน co access; ไม่มี login เป็น Co-Teacher คนใหม่หลังการเพิ่มในเคสเดียว |
| 05 Admin ถอน assignment → stale Teacher draft | PASS | [Admin E2E](e2e/admin.spec.ts) ใช้สองแท็บใน context เดียว Admin ถอน Co-Teacher ผ่าน UI แล้ว draft save ถูกปฏิเสธ ตรวจค่าก่อน/หลัง |
| 06 เปลี่ยน Section number ของ Exam ที่อ้างถึง | PASS | Supplemental Chromium เปลี่ยนเลขตอนที่มี Exam จาก 1 เป็น 12 ผ่าน Admin UI ตรวจ Exam.sectionId เท่าเดิมและ Teacher เห็นเลขใหม่ |
| 07 Academic rollover และ archive | PASS | Supplemental Chromium ใช้ clock ก่อนและหลังเที่ยงคืน Bangkok 1 ธ.ค. ตรวจ default Admin และ Teacher ใน context เดียวและอ่าน Exam เดิมได้ ส่วน June/April ตรวจที่ domain |
| 08 Roster เปลี่ยนก่อนสอบและ seating | PARTIAL | Domain ยืนยัน live roster และ FE-02.2 area guard; ยังไม่มี chain แก้ roster แล้วทำ targeted unassign ใน browser |
| 09 Roster หลังเริ่มและ frozen record | PASS | [bulkAssignments](e2e/bulkAssignments.spec.ts) เปลี่ยน Section roster ผ่าน UI และตรวจ snapshot/archived bytes เดิม |
| 10 เพิ่ม Student หลังตั้ง explicit subset | PARTIAL | domain subset และ Wizard เลือก/บันทึก subset; ยังไม่มีการเพิ่มจาก Admin ต่อใน browser context เดียว |
| 11 Assigned Computer readiness → Teacher repair | PASS | [Flexible Rooms](e2e/flexibleRooms.spec.ts) ใช้รอบ fixture เริ่มต้น Admin ทำเครื่องที่ถูกจัดแล้วเป็น maintenance และ Teacher ย้าย พร้อมตรวจ Room, Exam และ Student ID |
| 12 Irregular room → Teacher allocate | PARTIAL | Flexible Rooms Admin เปลี่ยนผังจริง และ Teacher เห็น capacity; Exam Workflow ทดสอบ allocation และ room domain แยกกรณี |
| 13 การจองของ Teacher คนอื่น | PARTIAL | [examWorkflow](e2e/examWorkflow.spec.ts) ใช้ fixture การจองของ Section ที่มองไม่เห็น ตรวจ dropdown และ stale publish; ไม่มี login ไปสร้าง reservation นั้นใน browser |
| 14 Area Review ก่อน Admin แก้ Room | PASS | Supplemental Chromium เปิด Area Review และให้อีกแท็บบันทึก maintenance ผ่าน Admin UI ตรวจหลัง Teacher กดยืนยันว่าค่า Exam/Seat เดิมและ dialog คงอยู่ |
| 15 ขอ extension ที่ชน | PASS | [timing](e2e/timing.spec.ts) room/individual ไม่แก้ exam และ audit เมื่อทับรอบ Section อื่น |
| 16 ขอ extension ที่ valid | PASS | timing E2E รายคน + audit และ domain adjacent, disjoint, repeated |
| 17 ลบ Room/Seat/Computer ที่มี reference | PARTIAL | Room layout shrink ถูกปฏิเสธผ่าน UI, device delete domain, fixed room catalog |
| 18 Teacher จัดพื้นที่ → Admin stats / Student assignment | PARTIAL | examWorkflow ตรวจ assignment + audit หลัง reload และ Admin projection ใช้ canonical room tests; ไม่มี Admin/Student เปิดดูต่อจากคำสั่งเดียวกัน |
| 19 Cross-role persistence failure | PASS | Section roster import และ multi-collection journal recovery, area quota/retry และ storage failure tests |
| 20 Historical exam/submission หลัง Admin master update | PARTIAL | frozen roster browser, Admin Student Master edit, Teacher historical detail แยก test; ยังไม่มี scenario ที่ส่งไฟล์จริงแล้วเปลี่ยน Master ต่อจากนั้น |

## หลักฐาน red/green

- ADR-16 ก่อนแก้ `npm.cmd run test:e2e -- --workers=1 e2e/timing.spec.ts -g ADR-16` ล้มที่ข้อความปฏิเสธ หลังแก้ 3/3 timing E2E ผ่าน รวม individual extension และ reopening เดิม
- ชุด cross-role รอบแรกผ่าน 12/13 การเปลี่ยน assigned Computer เป็น maintenance ไม่ commit เพราะเครื่องเดิมไม่มี Serial หลังแก้ targeted ผ่าน 1/1. Stale draft E2E ที่เพิ่มผ่าน 1/1
- [ADR-16 conflict](docs/verification/fe023/adr16-conflict.png) · [Admin import → Teacher](docs/verification/fe023/teacher-roster-after-admin-import.png) · [maintenance warning](docs/verification/fe023/assigned-computer-maintenance.png) · [stale draft](docs/verification/fe023/stale-teacher-draft.png)
- Supplemental Chromium ใช้ localhost:3000 และผ่านทั้ง 2 เคส ตรวจ [การเปลี่ยนเลขตอน](docs/verification/fe023/admin-renumber-teacher-exam.png) และ [stale Area Review](docs/verification/fe023/stale-area-after-admin-maintenance.png). เก็บสคริปต์ที่ตรวจซ้ำได้ไว้ที่ [renumber](docs/verification/fe023/renumber.ts.txt) และ [stale-area](docs/verification/fe023/stale-area.ts.txt) สำหรับเปิดรัน ให้คัดลอกเป็นไฟล์ .ts ใน directory เดิม แล้วใช้ tsx จาก root ของ repo
- Supplemental Master + Calendar ผ่านทั้งสอง assertions ดู [Teacher roster หลัง Admin สร้าง Master](docs/verification/fe023/manual-master-teacher-selection.png) และ [สคริปต์](docs/verification/fe023/roster-calendar.ts.txt). การทดลองครั้งแรกถูก decline เพราะ fixture มี ambiguous exam reference ตาม guard เดิม จากนั้นใช้ isolated fixture ที่ Section resolve ได้ครบก่อนรัน chain จริง

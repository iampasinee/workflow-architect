# SecureLab FE-02.3.1 · Scenario Evidence Matrix

6 ธันวาคม 2569 · Chromium แบบ isolated ใช้ mock identities และ synthetic data. ทุก chain ใหม่ใช้ข้อมูลชุดเดียวและคง stable IDs. PASS ในตารางอ้างผลทดสอบที่รันจริงทั้ง maintained และ supplemental

| # | ผล | เส้นทาง | หลักฐาน |
| --- | --- | --- | --- |
| 01 | PASS | Admin สร้าง Student → เพิ่มใน Section → Teacher | Supplemental roster-calendar รันซ้ำ ตรวจ canonical Student ID และ Student ใน Teacher Wizard |
| 02 | PASS | Admin import/duplicate → Teacher | bulkAssignments สร้าง Master ครั้งเดียว, preview ซ้ำ 0 เพิ่ม, Teacher เลือกได้ครั้งเดียว |
| 03 | PASS | Admin สร้าง Course/Section → Teacher publish | Closure UI สร้าง Course, Section ภาค 1/2569 และ roster 1 คน; กรอง Teacher B ก่อนเพิ่มสิทธิ์; Exam มี Section ID จาก Admin และคงหลัง reload |
| 04 | PASS | Admin เพิ่ม Co-Teacher | Closure ใช้ Mock Login คนละบัญชี; ก่อนเพิ่ม B ไม่เห็น Course หลังเพิ่มเห็น Wizard และรอบเดิมหลัง reload; Section ที่ไม่เกี่ยวข้องถูกกรอง และ primary เดิมคงอยู่ |
| 05 | PASS | Admin ถอน Co-Teacher → stale draft | admin.spec actual Admin edit ในอีกแท็บ; draft และ exam ไม่มีการเขียน |
| 06 | PASS | Admin เปลี่ยนเลข Section → Teacher อ่าน Exam เดิม | Supplemental renumber รันซ้ำ; label เปลี่ยนเป็น 12 แต่ Section ID เดิม |
| 07 | PASS | Bangkok academic rollover และอ่าน archive | Supplemental roster-calendar ตรวจทั้งสองพอร์ทัลก่อนและหลัง Dec boundary กับ Exam เดิม รวม domain June/April |
| 08 | PASS | เพิ่ม/ลด live roster และ capacity | Closure ใช้ Exam แบบ all; ลดเป็นพื้นที่หนึ่งเครื่อง แล้ว Admin เพิ่ม Student; Teacher เห็น unassigned และ auto-assign หยุดโดยคงที่นั่งเดิม; review ขยายแล้วจัดสองที่นั่งไม่ซ้ำ; Admin exclude; Teacher ลบเฉพาะ assignment ที่ stale แล้วปรับพื้นที่ต่อได้; reload และ Student ที่ถูกตัดออกไม่เห็น Exam |
| 09 | PASS | Admin เปลี่ยน roster หลังเริ่ม → frozen history | bulkAssignments ตรวจการเปลี่ยน roster กับ frozen records; Room Closure ตรวจ snapshot หลังหมดเวลา |
| 10 | PASS | เพิ่มสมาชิกหลังสร้าง explicit subset | Closure เพิ่ม Student ใหม่ใน Section เดียวกัน; login Student เห็น all exam และไม่เห็น explicit exam; subset และ assignment เดิมคงอยู่ |
| 11 | PASS | Admin เปลี่ยน assigned Computer → Teacher repair | flexibleRooms ทำ maintenance แล้ว Teacher ย้ายพร้อมเหตุผล ตรวจ Computer/Seat IDs |
| 12 | PASS | Admin จัด irregular Room → Teacher allocate | Room Closure เพิ่มคอลัมน์พร้อม aisle และช่องไม่มีเครื่อง ปิดเครื่องหนึ่งและตั้ง maintenance อีกหนึ่ง; canonical readiness กับ dropdown ตรงกันที่ 38 เครื่อง; สร้าง Exam จริงและตรวจ assigned Seat อยู่ใน ready set |
| 13 | PASS | Teacher A จอง → Teacher B จองซ้อนไม่ได้ | Closure ใช้บัญชี A/B จริงใน mock; A publish และจองเต็มห้อง; B ที่มี Section อื่นเผยแพร่จาก stale tab ไม่ได้, reload แล้วห้องไม่อยู่ใน options เวลาเหลื่อม แต่เลือกได้ตรงขอบ adjacent |
| 14 | PASS | Teacher Area Review ค้าง → Admin เปลี่ยน readiness | Supplemental stale-area รันซ้ำกับ Admin UI ตรวจ Exam และ Seat records เท่าเดิม |
| 15 | PASS | ADR-16 conflict | timing.spec ปฏิเสธทั้ง room และ individual พร้อมค่า audit เดิม |
| 16 | PASS | Working-time extension ที่อนุญาต | timing.spec และ examCommand.test ตรวจ scope, adjacent, disjoint, reload |
| 17 | PASS | ปกป้อง Room, Seat, Computer references | Room Closure ลดผัง/ลบเครื่อง/ถอดเครื่องผ่าน UI และตรวจ state เดิม; ไม่มี action ทำช่องที่ติดเครื่องเป็นทางเดิน; domain ปฏิเสธ Seat/Room deletion บน state เดียวกัน; maintenance ของเครื่องที่มีประวัติยังทำได้โดยคง IDs |
| 18 | PASS | Teacher ปรับพื้นที่ → Admin และ Student | Room Closure review และย้ายจาก A ไป B ตรวจ exam/area audit/assignment, Admin อ่าน Room State เดิม และ Student login เห็น Seat กับ Computer ที่ย้ายแล้ว |
| 19 | PASS | Persistence failure ข้ามบทบาท | bulkAssignments และ examWorkflow ตรวจ redo journal, no false success และ recovery |
| 20 | PASS | ส่งไฟล์จริง → Admin เปลี่ยน Master → Teacher อ่าน history | Room Closure ตั้ง 2 ข้อ กำหนด Q1 ให้ส่ง .py หนึ่งไฟล์; Student submit bytes จริง; หลังหมดเวลา Admin แก้ชื่อและเพิ่ม Student; Teacher เห็นชื่อไฟล์เดิม, compliance และจำนวนจริง; reload ตรวจ roster snapshot, stable Exam, Section, Seat, Student, submission, upload IDs และ bytes เดิม |

- Maintained E2E [Closure](e2e/crossRoleClosure.spec.ts), [Room Closure](e2e/crossRoleRoomClosure.spec.ts), [Admin](e2e/admin.spec.ts), [Flexible Rooms](e2e/flexibleRooms.spec.ts), [Bulk Assignments](e2e/bulkAssignments.spec.ts), [Timing](e2e/timing.spec.ts), [Exam Workflow](e2e/examWorkflow.spec.ts). Maintained domain [Exam Commands](src/services/examCommand.test.ts), [Room State](src/services/roomState.test.ts), [Exam Wizard](src/services/examWizard.test.ts).
- Supplemental ที่รันซ้ำจากชุด FE-02.3 `renumber`, `stale-area`, `roster-calendar` exit 0 ทุกตัว. ใช้ tsx จาก root กับ localhost:3000 ตาม [สคริปต์เดิม](SECURELAB_FE02_3_CROSS_ROLE_TEST_REPORT.md). หลักฐาน [Section renumber](docs/verification/fe0231/admin-renumber-teacher-exam.png), [stale Area Review](docs/verification/fe0231/stale-area-after-admin-maintenance.png), [manual roster](docs/verification/fe0231/manual-master-teacher-selection.png).
- [ช่วงติดกันของ Teacher B](docs/verification/fe0231/cross-teacher-adjacent.png), [stale Seat Assignment](docs/verification/fe0231/roster-stale-assignment.png), [ปฏิเสธลบเครื่อง](docs/verification/fe0231/protected-device.png), [Student เห็นที่นั่งใหม่](docs/verification/fe0231/student-confirmed-seat.png), [จำนวนไฟล์จริง](docs/verification/fe0231/archive-count.png), [ประวัติและ compliance](docs/verification/fe0231/historical-submission.png).
- คลังไฟล์ Teacher จำลองการดาวน์โหลด จึงตรวจ bytes ด้วยการอ่าน IndexedDB ใน context ทดสอบโดยใช้ upload ID จาก submission จริง. ดู [Closure Report](SECURELAB_FE02_3_1_CROSS_ROLE_ACCEPTANCE_CLOSURE_REPORT.md).


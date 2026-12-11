# SecureLab FE-02.3 · Cross-role Business Logic Audit

## สรุปและขอบเขต

ตรวจ Admin → Teacher → Student จาก browser prototype ด้วยข้อมูลสังเคราะห์ Baseline ตรงกับ FE-02.2 ทั้ง Frontend และ Backend แก้เฉพาะเส้นทางที่พบความคลาดเคลื่อนระหว่างคำสั่งหรือผลที่แสดง ส่วนรายละเอียดการทดลองและช่องว่างอยู่ใน [Cross-role Test Report](SECURELAB_FE02_3_CROSS_ROLE_TEST_REPORT.md) และ [Final Acceptance](SECURELAB_FE02_3_FINAL_ACCEPTANCE_REPORT.md).

อ่านข้อกำหนด [AGENTS](AGENTS.md), [README](README.md), [package.json](package.json), [FE-01 progress](SECURELAB_FE01_PROGRESS.md), [FE-02 progress](SECURELAB_FE02_PROGRESS.md), [FE-01.3](SECURELAB_FE01_3_STUDENT_FUNCTIONAL_ACCEPTANCE_REPORT.md), [FE-01.4](SECURELAB_FE01_4_IMPORT_ENHANCEMENT_REPORT.md), [FE-01.5](SECURELAB_FE01_5_TEACHING_ASSIGNMENT_REPORT.md), [FE-01.6](SECURELAB_FE01_6_ACADEMIC_CALENDAR_AND_BULK_ASSIGNMENT_REPORT.md), [FE-01.8A](SECURELAB_FE01_8A_SECTION_ROSTER_REPORT.md), [FE-01.8B](SECURELAB_FE01_8B_FLEXIBLE_ROOM_LAYOUT_REPORT.md), [FE-02.1](SECURELAB_FE02_1_EXAM_QUESTION_SUBMISSION_POLICY_REPORT.md), [FE-02.2](SECURELAB_FE02_2_EXAM_WORKFLOW_AREA_MANAGEMENT_REPORT.md) และ [V4.1 ADRs](docs/architecture/16_ARCHITECTURE_DECISIONS.md). รายงานผลกระทบหลัก ได้แก่ [FE-01.8](SECURELAB_FE01_8_BACKEND_ARCHITECTURE_IMPACT.md), [FE-02.1](SECURELAB_FE02_1_BACKEND_ARCHITECTURE_IMPACT.md) และ [FE-02.2](SECURELAB_FE02_2_BACKEND_ARCHITECTURE_IMPACT.md).

## เส้นทาง producer / consumer

| จุดตรวจ | Producer → shared contract → consumer | การจำแนก |
| --- | --- | --- |
| Academic calendar | `academicCalendar` ส่ง Bangkok period ให้ Admin teaching assignment, Teacher Wizard และ derived year ผ่าน academicYear; Exam edit ใช้ Section เดิม | CONFIRMED_CONSISTENT จาก domain rollover และ teaching assignment regression |
| Course/Section | Admin Catalog/import → `courseState` และ `sectionIdentity` → Teacher Wizard/Monitoring/Student eligibility | CONFIRMED_CONSISTENT สำหรับ stable ID, guards และ assigned projection; LEGACY_COMPATIBILITY สำหรับเลข Section เก่าที่ resolve ได้รายการเดียว |
| Teacher Account | Teacher profile/status + Mock Auth → current actor + canonical assigned Section → exam commands | CONFIRMED_CONSISTENT ในกรณี assignment ที่ทดสอบ; CONFIRMED_DEFECT สำหรับ stale draft write เดิม |
| Student Master/Roster | Admin Student/Section และ Teacher roster overrides → `studentMatchesSection`, `snapshotAffectedExamRosters` → Wizard, area, Student access | CONFIRMED_CONSISTENT สำหรับ normalized IDs, pending roster และ explicit subset; INTENTIONAL_POLICY_DIFFERENCE สำหรับ live upcoming vs frozen historical |
| ห้องและเครื่อง | Admin Room Computer Setup → `roomState.projectRooms` → `availableExamSeats` → Wizard, allocation, area | CONFIRMED_CONSISTENT สำหรับ ready capacity; CONFIRMED_DEFECT สำหรับ status-only ของเครื่อง legacy และการตรวจที่นั่งหลัง master เปลี่ยน |
| Reservation | Wizard/full-envelope และ area/row-range → `findExamRoomConflict` → จากทุก exam รวม Section อื่น | INTENTIONAL_POLICY_DIFFERENCE ตาม FE-02.2; CONFIRMED_DEFECT สำหรับ timing path เดิมที่ไม่ได้เรียก conflict guard |
| Timing, reopening และ file policy | Teacher Monitoring → `examCommand`/timing → Student deadline/Rules → staged upload/receipt → Teacher Repository | CONFIRMED_DEFECT สำหรับ commit และ audit เดิม; CONFIRMED_CONSISTENT สำหรับ FE-02.1 question/Auto Submission regression |
| Persistence | AppContext → per-collection keys + journal; IndexedDB → attempt/Blob | PROTOTYPE_LIMITATION ไม่มี atomic LocalStorage–IndexedDB และไม่มี multi-user isolation; regression ตรวจ sequential stale tabs |
| Seed และ migration | initialData + academic, room, course และ Section migrations | LEGACY_COMPATIBILITY รักษา exam period และ room identity เดิม; seed 2569/1 เป็นข้อมูลตัวอย่างย้อนหลังเมื่ออยู่ภาค 2 |
| Audit ฝั่ง Admin | Room กับ Teacher profile mutation ไม่ผลิต event ละเอียดเท่าคำสั่ง Exam; การจัดที่นั่ง/เวลาใช้ event canonical | POTENTIAL_RISK ด้าน traceability; ต้องระบุ coverage ของ event และมี server audit ในอนาคต |

ดู [ownership และ lifecycle matrix](SECURELAB_FE02_3_SHARED_DATA_CONSISTENCY_MATRIX.md) กับ [รายการแก้ไข](SECURELAB_FE02_3_DEFECT_CORRECTION_REPORT.md).

## ประเด็นที่ต้องตัดสินแยก

- NEEDS_OWNER_DECISION การอ่านหลักฐานของอดีตผู้สอนหลังถอน assignment ปัจจุบันใช้สิทธิ์ตาม Section ที่ยังได้รับมอบหมายและเก็บ records ไว้ ทางเลือกสำหรับ Backend คือคง current assignment หรือเพิ่ม archived access เฉพาะผู้ได้รับอนุญาตพร้อม audit เฟสนี้คงสิทธิ์ตาม assignment
- NEEDS_OWNER_DECISION เมื่อเครื่องของรอบที่เริ่มแล้วไม่พร้อมและไม่มีเครื่องว่างในพื้นที่ การแก้ตาม flow ปัจจุบันต้องใช้เครื่องว่างในพื้นที่เดิม การอนุมัติย้ายข้ามพื้นที่หรือจองทรัพยากรเพิ่มเติมต้องมีขั้นตอนผู้คุมสอบที่ออกแบบแยก ควรคงการห้ามปรับ area ระหว่างสอบและกำหนด supervised escalation ภายหลัง
- FUTURE_BACKEND_ENFORCEMENT ต้องมี authorization หลังถอนสิทธิ์, room/seat/device reservation locks, versioned room layouts, roster snapshots และ timestamps ที่เชื่อถือได้ Browser audit ยังตรวจย้อนกลับตามข้อมูลที่เก็บอยู่และมีข้อจำกัดด้าน tamper resistance. BP06A และ Production Security อยู่ที่ NOT_RUN

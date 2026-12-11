# FE-02.3 · Shared Data Consistency Matrix

คำว่า key ด้านล่างหมายถึง LocalStorage prefix `securelab_` ถ้ามิได้ระบุเป็นอย่างอื่น ทุกความสัมพันธ์ใช้ ID ใน prototype การอนุญาตจาก Server ยังเป็นงาน Backend

| Entity · identity · storage | Admin → Teacher | Teacher → Admin / Student | Guard, History และหลักฐาน |
| --- | --- | --- | --- |
| Faculty · facultyId · academic_state | Admin จัดการและอ่าน | Teacher อ่านบริบท Course และ affiliation / Student profile อ่าน Major path | การลบตรวจ child และ reference; academic tests; DB FK |
| Department · departmentId · academic_state | Admin จัดการภายใต้ Faculty | Teacher profile อ่านรหัส / Student derive | Cascading parent validation; academic/FE01 E2E; DB FK |
| Major · majorId · academic_state | Admin กำหนดสาขา Student และ cohort | Teacher อ่าน roster / Student derive | Parent active ใน assignment ใหม่; ป้องกันลบเมื่อมี reference; DB FK |
| Class Group · classGroupId · academic_state | Admin จัดกลุ่มตาม Major+Admission Year | Teacher อ่าน cohort filter / Student profile | ไม่ใช้ code เป็น key; sequence และ reference guard; courses/academic tests; unique constraint |
| Student Master · studentId · students | Admin CRUD/import, status | Teacher อ่าน/เลือกเฉพาะที่เกี่ยวข้อง / Student ลงทะเบียนด้วย Master | Normalized code+email, status, protect audit/exam references; FE01 และ bulkAssignments; Server identity |
| Teacher Master · teacherId · teachers | Admin profile/status | Teacher role และ Section ownership / ไม่มี assignment ให้ Student โดยตรง | Affiliation FK, active สำหรับ write, mock login; auth/course E2E; Server sessions/revocation |
| Course · courseId · courses | Admin CRUD/import Faculty | Teacher อ่าน assigned Sections / Student อ่าน Course จาก Section | code uniqueness, deletion guard; admin/FE01 E2E; DB FK |
| Course Offering · courseId+year+term · courses.plannedTerms + derived Sections | Admin จัด planned term | Teacher กรองภาคเรียน / Student อ่าน actual Section | Projection เดียวใช้ period metadata; ปฏิทิน Bangkok; teaching assignment E2E |
| Section · sectionId · courses.sections | Admin เขียนเลขตอนเรียน/สถานะ | Teacher resolve Exam / Student resolve eligibility | unique Course+year+term+number; ย้ายข้าม Course มี Exam ห้าม; closure/teacher tests |
| Section Teacher Assignment · sectionId + teacherId · courses.sections | Admin primary/co | Teacher ได้สิทธิ์ตาม assignment / Teacher metadata ของรอบ | active และไม่ซ้ำ; stale command checks; Admin E2E; Server role/subject |
| Section Roster · sectionId · courses.sections | Admin cohorts + include/exclude/import | Teacher อ่าน effective cohort และจัด exception ตามสิทธิ์ / Student access | pending, overlap และ freeze guards; courses, bulkAssignments; roster versioning |
| Exam Session · examId · exams | Admin อ่าน dependencies | Teacher สร้าง/แก้ upcoming / Student Rules, timing และ file policy | canonical sectionId, area/seat journal, lifecycle; examWorkflow/closure |
| Exam Participants · examId+studentId · exams.importedStudentIds | Admin roster changes กระทบความเป็น eligible | Teacher เลือกทั้งตอนหรือ subset / Student ต้องอยู่ใน subset ถ้ามี | ตรวจ dedup, explicit empty, eligible roster; examWorkflow/examRoster |
| Exam Roster Snapshot · examId+studentId · exams.eligibleStudentIds | Admin roster mutations snapshot ก่อนกระทบ history | Teacher อ่านรายชื่อย้อนหลัง / Student history | freeze เฉพาะตาม lifecycle; bulkAssignments/closure; immutable version ใน Backend |
| Physical Room · physicalRoomId · room_state | Admin ดูแล physical catalog ที่กำหนด | Teacher/Student อ่านผ่าน Room projection | fixed Floor 4, parent guard; room tests; layout lineage |
| Exam Room · roomId · room_state | Admin layout/readiness | Teacher ตรวจ capacity และ reservation / Student อ่าน room | projected active room+parent, historical reference; flexibleRooms |
| Seat · seatId · room_state | Admin layout/unused positions | Teacher อ่าน/pick seatNo แล้ว audit อ้าง ID / Student ตำแหน่ง | delete/move reference checks; irregular room tests; physical seat FK |
| Computer · computerId · room_state | Admin readiness/register/bind | Teacher อ่าน device availability / Student เห็นเครื่องที่ถูกจัด | unique identifiers, protected device identity, state changes allowed; readiness E2E; trusted device mapping |
| Room Reservation · examId+roomId · exams.date/time/layout | Admin room writes อ่าน refs | Teacher create/full room, area editing / Student schedule | half-open time, disjoint rows, ADR-16; examWorkflow/timing; DB lock |
| Seat Assignment · examId+studentId / room seat · seat_assignments | Admin อ่าน reference เพื่อปกป้อง Seat/Device | Teacher allocate/move/clear / Student workstation | eligible+ready, no duplicate, explicit repair, history; flexibleRooms; DB uniqueness |
| Timing Adjustment · examId+scope/studentId · exams | Admin อ่าน reference | Teacher scoped active command / Student effective scheduled deadline | ADR-16, audit journal; exam-commands/timing; authoritative clock |
| Reopening Grant · examId+scope/studentId · exams.reopenedStudents | Admin อ่าน reference | Teacher grant / Student Latest Valid Grant Wins | expiry exclusive, ไม่มี room occupancy เพิ่ม; timing E2E; immutable events |
| Submission · submissionId+uploadId · submissions + IndexedDB | Admin อ่าน integrity/audit references | Teacher อ่านของ Section ที่มีสิทธิ์ / Student stage+submit | questionCount/policy/attempt; questionPolicy/storageFailures; durable manifest |
| Audit Event · eventId · audit_log | Admin อ่าน audit | Teacher timing/area/seat event + Student outcome evidence | actor, target, reason, provenance browser; timing/audit E2E; append-only Server |
| Draft · draftId+teacherId · teacher_exam_drafts_v1 | Admin เปลี่ยน canonical teaching data | Teacher scoped restore/write / ไม่มี Student consumer | assertCurrent และ authorization ก่อนเขียน, ไม่มี canonical exam จน publish; stale draft E2E |

ตัวอ่านหลัก [AppContext](src/context/AppContext.tsx), [Course State](src/services/courseState.ts), [Academic State](src/services/academicState.ts), [Room State](src/services/roomState.ts), [Section Identity](src/services/sectionIdentity.ts), [Persistence](src/services/browserPersistence.ts), [IndexedDB](src/services/stagedUploadStorage.ts), [ADR register](docs/architecture/16_ARCHITECTURE_DECISIONS.md).

## Lifecycle

| Mutation | Upcoming | In progress | Completed / frozen / staged or submitted |
| --- | --- | --- | --- |
| Admin เปลี่ยน master / roster | ใช้ live roster; explicit subset ไม่ขยาย | snapshot ก่อนแก้เมื่อกติกาอนุญาต | รักษา eligible snapshot และ FK; login status ยังแยก |
| Admin จัดการ Room / Computer | สถานะจริงเปลี่ยนได้และแจ้งเตือน allocation | รักษา identity ที่อ้างอิงและใช้ flow ย้ายเครื่องเดิม | อนุญาต metadata ตาม guards; ไม่ลบ history |
| Teacher แก้ข้อมูล / area | เฉพาะ Section ที่ได้รับมอบหมาย, ตรวจ bounds/capacity/overlap และ review | ปิดแก้ area; seat move แยก | ห้ามแก้ history; policy/roster/reservation ป้องกันเมื่อมี protected activity |
| Teacher จัดที่นั่ง | เติมช่องว่าง, ย้าย/ยกเลิกโดยผู้ใช้ | ย้ายไปเครื่องว่างพร้อมเหตุผล | ห้ามแก้ที่นั่งย้อนหลัง |
| Teacher timing / reopening | คำสั่งเริ่มได้ตาม effective status และ schedule เดิม | timing ตรวจ ADR-16; reopening current grant | reopening ตามกติกาเดิม ไม่มีการเพิ่ม reserved time |
| Student finalization | ใช้ staging ตามสิทธิ์/เวลา | คง FE-02.1 policy | เก็บ compliance/manifest; Frontend กับ blob stores แยก transaction |

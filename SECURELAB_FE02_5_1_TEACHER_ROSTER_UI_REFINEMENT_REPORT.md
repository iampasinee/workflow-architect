# SecureLab FE-02.5.1 · ปรับหน้ารายชื่อตอนเรียนและตัวกรองการสอบของอาจารย์

8 ธันวาคม 2569 · Frontend prototype · Backend ON_HOLD

## พฤติกรรมที่ส่งมอบ

- ตาราง Teacher แสดง 9 คอลัมน์ตามลำดับ ได้แก่ รหัสนักศึกษา, ชื่อ-นามสกุล, สาขาวิชา, ปีที่เข้าศึกษา / ชั้นปี, กลุ่มเรียน, สถานะ, การลงทะเบียน, การลงทะเบียนใบหน้า และการจัดการ ใช้ badge และตัวเลือกชุดเดียวกับ Admin Student Management ชั้นปีคำนวณจาก academic calendar เดิม
- สถานะบัญชีอ่านจาก Student Master ส่วน SecureLab registration และ Face Enrollment อ่านจาก `studentAccountStatus` บน Mock Account แยกเป็นสองคอลัมน์และสองตัวกรอง แม้กติกา registration ที่สำเร็จยังต้องมี face status ที่ผ่านใน mock ตามเดิม บัญชีที่ลงทะเบียนใบหน้าจำลองแล้วอาจยังลงทะเบียน SecureLab ไม่เสร็จ หน้า Teacher ระบุว่าเป็นข้อมูลใบหน้าจำลอง
- ช่อง **สถานะ**, **การลงทะเบียน** และ **การลงทะเบียนใบหน้า** แทนการ์ดจำนวนสองใบใน Section detail ค่าเริ่มต้น **ทั้งหมด** และใช้ร่วมกับช่องค้นหา ตารางเลื่อนแนวนอนบนจอเล็ก จำนวนบนปุ่มสลับ Section ยังนับจาก effective roster ทั้งหมด การเพิ่มหลายคนและนำเข้า CSV ใช้ dialog เดิม
- หน้า **จัดการสอบ** เหลือ dropdown ปีการศึกษาและภาคการศึกษาในแถวบน เริ่มที่ภาคปัจจุบันจาก Bangkok Academic Calendar เลือก **ทุกปีการศึกษา** และ **ทุกภาคการศึกษา** เพื่อดูรายการที่มีสิทธิ์ตาม canonical Section การเลือกปีหรือภาคคงคำค้น สถานะและรูปแบบสอบไว้ ปุ่ม **ล้างตัวกรอง** ยังคืนค่าเฉพาะคำค้น สถานะ และรูปแบบสอบ ผู้ใช้เลือกปี/ภาคปัจจุบันได้จาก dropdown และเมื่อเข้าเมนูใหม่ค่าเริ่มต้นจะตามปฏิทิน

## การนำออกจากตอนเรียน

Teacher ใช้ RowActionMenu เดียวกับ Admin สองรายการมีไอคอนและข้อความ **ย้ายตอนเรียน** และ **นำออกจากตอนเรียน** การย้ายคง flow และข้อกำหนดต้นทาง/ปลายทางเดิม การนำออกให้ยืนยันด้วยรหัสนักศึกษา ชื่อ รายวิชา และ Section

การตรวจ repo พบว่า Teacher เดิมมีคำสั่งย้ายที่ถอน membership จากต้นทางอยู่แล้ว และ Admin มีคำสั่งจัด inclusion/exclusion. การนำออกในขอบเขตที่ขอจึงใช้การเปลี่ยนต้นทางชุดเดียวกับการย้าย ซึ่งตัด explicit inclusion ของคนที่เลือก และเพิ่ม exclusion ถ้า cohort ยังทำให้ Student คนนั้นเป็นสมาชิก การกระทำนี้ไม่เปลี่ยนกฎ cohort หรือ membership ของ Section อื่น

AppContext ตรวจ role และสถานะ Teacher, assignment ของ Section, effective membership, ความสดของ LocalStorage และ legacy exam references ก่อน commit. ใช้ redo journal เดิมเพื่อเขียน Courses, Exam eligibility snapshots และ audit event พร้อมกัน แจ้งสำเร็จหลัง commit ผ่าน Audit เก็บ actor, Student ID, Section ID และผลลัพธ์ฝั่ง Frontend.

การทดสอบเทียบ Student Master, mock registration/face state, Seat Assignments และ submissions ก่อนและหลังนำออก ส่วนรอบสอบที่กำลังดำเนินการหรือจบแล้วเก็บ eligible roster เดิมด้วย snapshot. Upcoming whole-Section อัปเดต eligibility ตาม roster และแจ้งที่นั่งที่ต้องตรวจสอบ โดยคง assignment records ไว้ให้ผู้สอนแก้ผ่าน flow เดิม. Explicit subset คง `importedStudentIds` และใช้ eligibility ร่วมกับ roster ตามกติกาเดิม.

## ไฟล์ที่เปลี่ยน

| ไฟล์ | ผล |
| --- | --- |
| [StudentRosterStatus](src/components/common/StudentRosterStatus.tsx), [StudentManagement](src/components/admin/StudentManagement.tsx) | ย้ายรูปแบบ badge, choices และ matching ของตัวกรองจาก Admin มาใช้ร่วมกัน โดยรักษาค่าตัวเลือกและชื่อเดิมของ Admin |
| [StudentGroupManager](src/components/teacher/StudentGroupManager.tsx), [RowActionMenu](src/components/common/RowActionMenu.tsx) | ตาราง 9 คอลัมน์ ตัวกรอง ควบคุมเมนูด้วยแป้นพิมพ์ และ confirmation. Shared menu รองรับรายการที่ใช้ไม่ได้โดยแสดง aria-disabled |
| [courseState](src/services/courseState.ts), [AppContext](src/context/AppContext.tsx) | ใช้ helper ถอน membership ร่วมกับการย้ายและผ่าน journal/snapshot/audit เดิม |
| [CourseExamSessionManager](src/components/teacher/CourseExamSessionManager.tsx), [useAcademicPeriodFilter](src/utils/useAcademicPeriodFilter.ts) | เอาสอง shortcut และ handlers ที่ไม่มีผู้เรียกออก คง year/semester state และ filtering service เดิม |
| [Domain tests](src/services/courseState.test.ts), [Roster E2E](e2e/teacherSectionStudentManagement.spec.ts), [Academic Period E2E](e2e/teacherAcademicPeriod.spec.ts), [Teacher E2E](e2e/teacher.spec.ts) | เพิ่ม removal และ status regression พร้อมปรับตัวควบคุมใน assertion ที่ถูกแทน |

ตรวจหลักการและผลก่อนหน้าจาก [AGENTS](AGENTS.md), [README](README.md), [package scripts](package.json), [Admin Student Management](SECURELAB_FE01_3_STUDENT_FUNCTIONAL_ACCEPTANCE_REPORT.md), [FE-02.4](SECURELAB_FE02_4_TEACHER_ACADEMIC_PERIOD_FILTERING_REPORT.md), [FE-02.5](SECURELAB_FE02_5_TEACHER_SECTION_STUDENT_MANAGEMENT_REPORT.md), [FE-02.5 Backend Impact](SECURELAB_FE02_5_BACKEND_ARCHITECTURE_IMPACT.md) และ [FE-02.3.1 Closure](SECURELAB_FE02_3_1_CROSS_ROLE_ACCEPTANCE_CLOSURE_REPORT.md).

## ภาพและการเปรียบเทียบ

คำขอรอบนี้มีไฟล์ข้อความแนบเพียงอย่างเดียว ใช้ข้อกำหนดข้อความและหน้า Admin ปัจจุบันเป็น reference. การเปรียบเทียบกับภาพอ้างอิงของเจ้าของเป็น NOT_RUN. ภาพก่อนและหลังสองหน้าหลักใช้ seed เดโมเดียวกัน วันที่ตรึงเดียวกัน และจอ 1440 × 950 px. ภาพกรณีกรองและนำออกใช้ข้อมูลสังเคราะห์ FE025QA.

| มุมมอง | หลักฐาน |
| --- | --- |
| รายชื่อตอนเรียนและตัวกรอง | [ก่อนแก้](docs/verification/fe0251/before-roster.png) · [หลังแก้และครบ 9 คอลัมน์](docs/verification/fe0251/after-roster.png) · [ตัวกรองและการค้นหาร่วมกัน](docs/verification/fe0251/combined-status-filters.png) |
| การจัดการสมาชิก | [เมนูย้ายและนำออก](docs/verification/fe0251/move-remove-menu.png) · [ยืนยันนำออก](docs/verification/fe0251/remove-confirmation.png) · [กล่องเพิ่มและนำเข้าเดิม](docs/verification/fe0251/existing-add-import.png) |
| ตัวกรองการสอบ | [ก่อนแก้](docs/verification/fe0251/before-exams.png) · [หลังแก้](docs/verification/fe0251/after-exams.png) · [เลือกทุกปีและทุกภาค](docs/verification/fe0251/after-exams-all-1440.png) |
| จอ 390 px | [รายการนักศึกษา](docs/verification/fe0251/roster-responsive-390.png) · [การสอบ](docs/verification/fe0251/after-exams-responsive-390.png) |

## Functional Acceptance

ผลจาก [Roster E2E](e2e/teacherSectionStudentManagement.spec.ts), [Academic Period E2E](e2e/teacherAcademicPeriod.spec.ts) และ [Course State tests](src/services/courseState.test.ts)

| AC | ผล | หลักฐาน |
| --- | --- | --- |
| 01 | PASS | เทียบ headers ทั้ง 9 รายการด้วยชื่อและลำดับจริง |
| 02 | PASS | ไม่พบป้าย membership source บนตาราง |
| 03 | PASS | เทียบ Student คนเดียวกัน Admin ↔ Teacher ครบปกติ ระงับ พ้นสภาพ |
| 04 | PASS | เทียบ SecureLab registration จากทั้งสองหน้า |
| 05 | PASS | เทียบ Face Enrollment จากทั้งสองหน้าและตรวจ mock indicator |
| 06 | PASS | fixture ใบหน้าจำลองผ่านแต่ยังไม่ลงทะเบียน แสดงคนละค่าและกรองแยกได้ |
| 07 | PASS | ไม่พบการ์ดนักศึกษาเดิม และกลุ่มเรียนยังอยู่ใน headers/บริบท |
| 08 | PASS | เห็นสาม dropdown และตรวจค่าเริ่มต้นทั้งหมด |
| 09 | PASS | เลือกระงับ/พ้นสภาพแล้วเห็นแต่รายการที่ตรง |
| 10 | PASS | เลือกลงทะเบียนแล้ว พบสมาชิกที่ลงทะเบียนครบ |
| 11 | PASS | เลือกใบหน้าแล้ว พบสมาชิกที่มี face status แม้ยังไม่ลงทะเบียน |
| 12 | PASS | ใช้ทั้งสาม dropdown ร่วมกับคำค้น พบหนึ่งแถว แล้วสลับไป Section ที่ผลกรองว่าง |
| 13 | PASS | ตรวจ count บน Sec 1 ก่อน/หลังกรองและสลับตอนเรียน |
| 14 | PASS | เทียบ Student, Courses, Auth, Exams, Seats และ Submissions ก่อน/หลังกรอง |
| 15 | PASS | เมนูย้ายตอนเรียนมีไอคอน SVG และข้อความ |
| 16 | PASS | เมนูนำออกจากตอนเรียนมีไอคอน SVG และข้อความ |
| 17 | PASS | FE-02.5 E2E ย้ายจากเมนูใหม่ผ่าน destination ID เดิมและตรวจ roster ต้นทาง/ปลายทาง |
| 18 | PASS | นำออกทั้งสมาชิก cohort และ inclusion ตรวจ overrides และ Section พี่น้องคงเดิม |
| 19 | PASS | เทียบ Student Master และ Mock Account bytes หลังนำออก |
| 20 | PASS | Escape คืน focus โดยไม่เขียน และ stale removal หลัง Admin ถอนสิทธิ์ไม่แก้ Courses/Exams/Audit หลัง Admin commit |
| 21 | PASS | Frozen completed/in-progress roster, explicit subset, ที่นั่งและ submissions คงอยู่ ตรวจการแจ้งที่นั่ง stale ของ upcoming |
| 22 | PASS | Regression manual เลือกและยืนยันหลายคน |
| 23 | PASS | Regression CSV preview, conflicting rows, dedup, reimport และ admin consistency |
| 24 | PASS | ตรวจไม่พบปุ่มแสดงทั้งหมดแบบแยก |
| 25 | PASS | ตรวจไม่พบ shortcut/text ภาคการศึกษาปัจจุบัน |
| 26 | PASS | ทดสอบปี/ภาคแยก เลือกย้อนหลังและ summer |
| 27 | PASS | เลือกทุกปี/ทุกภาคและตรวจเฉพาะ exams ที่ได้รับสิทธิ์ พร้อม unresolved guards |
| 28 | PASS | เข้าเมนูใหม่ที่ภาคปัจจุบันและตรวจ Bangkok rollover จริง |
| 29 | PASS | ค้นและกรองสถานะ/รูปแบบพร้อมปี/ภาค และใช้ปุ่มล้างตัวกรอง |
| 30 | PASS | Tab ผ่านตัวกรอง, เรียกเมนูด้วยลูกศร/Enter, Escape คืน focus และจอ 390 px เลื่อนตารางในกรอบ |
| 31 | PASS | โหลดใหม่แล้วเปรียบเทียบ 3 ค่าสถานะของนักศึกษารายเดิมกับ Admin อีกครั้ง |
| 32 | PASS | รัน maintained และ supplemental ตาม [Cross-role matrix](SECURELAB_FE02_3_1_SCENARIO_EVIDENCE_MATRIX.md) |
| 33 | PASS | เทียบ Backend fingerprint กับ FE-02.5 |

## Regression

### Assertions ที่เปลี่ยนตาม UI ที่อนุมัติ

- `teacherAcademicPeriod.spec.ts` เปลี่ยนการกดแสดงทั้งหมดเป็นเลือกทุกปีและทุกภาค ตรวจว่าคำค้น สถานะ และรูปแบบยังอยู่จนกด **ล้างตัวกรอง**. การตรวจย้อนภาคปัจจุบันเปลี่ยนเป็นเลือก dropdown และทดสอบการเข้าเมนูใหม่ก่อน rollover. จำนวน Section ตรวจบนปุ่มสลับตอนเรียนแทนการ์ดสรุปที่ถูกถอด คงการตรวจ unauthorized/legacy results และ snapshot เดิม
- `teacher.spec.ts` สองเคสเปิดทุกปี/ทุกภาคผ่าน dropdown ก่อนตรวจ fail-closed และการแก้ Exam ย้อนหลัง โดยคง stable Section assertions
- `teacherSectionStudentManagement.spec.ts` เปิดเมนูแล้วเลือก **ย้ายตอนเรียน** แทนปุ่มย้ายเดิม คงการตรวจปลายทางและ persisted membership. ย้ายขั้นตอน Admin ถอน assignment ไป helper ที่ทดสอบร่วมกับ removal ใหม่
- FE-02.4 shortcut และการ reset filters พร้อมกันเป็นพฤติกรรมที่ถูกแทนใน FE-02.5.1. หลักฐานเดิมคงในรายงานประวัติ และตรวจ all-period, canonical linkage, search/status/mode, clearance และ rollover ผ่าน UI ที่ใช้งานปัจจุบัน

### ผลคำสั่ง

- Domain scripts ทั้ง 20 รายการใน package.json ผ่าน 278/278, exit 0 ทุกชุด, fail/skip 0. เพิ่ม domain removal 1 เคสจาก 277 เดิม และ Chromium เพิ่ม 3 เคสจาก 102 เดิม.
- `npm.cmd run lint`, `npm.cmd run check:persistence` และ `npm.cmd run build` ตามลำดับ ผ่าน exit 0 ทั้งหมด. Vite เตือน chunk เกิน 500 kB.
- `npm.cmd audit`, `npm.cmd audit --omit=dev`, `git diff --check` exit 0 ทั้งหมด. npm audit สองแบบรายงาน 0 vulnerabilities ณ เวลาที่รัน. Git เตือน working-copy LF → CRLF.
- Focused Chromium ครั้งแรกผ่าน 11/12. การยืนยันแบบ stale ถูกบล็อก แต่ assertion เทียบกับช่วงก่อน Admin commit ซึ่ง commit นั้นตรึง historical roster ตามเงื่อนไขเดิม จึงย้ายจุดอ่าน snapshot มาอยู่หลัง Admin commit และก่อนกดคำสั่ง Teacher พร้อมคงการเปรียบเทียบข้อมูลเต็มชุด
- `npm.cmd run test:e2e -- --workers=4 --reporter=list,json --output="<temp>/run-N-results"` ใช้ origin 127.0.0.1:43121, isolated Chromium contexts, synthetic data และ retries 0. ผลชุดเต็มบน fingerprint เดียวกันมีดังนี้

| รอบ | ผ่าน | Fail | Skip | Flaky | Retry | Reporter errors | Exit | วินาที |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 105/105 | 0 | 0 | 0 | 0 | 0 | 0 | 347.9 |
| 2 | 105/105 | 0 | 0 | 0 | 0 | 0 | 0 | 339.2 |

Node แจ้งเตือน FORCE_COLOR override NO_COLOR. ผลคำสั่ง, จำนวน tests และ hash รายรอบอยู่ใน [Validation evidence](docs/verification/fe0251/validation-evidence.json).
- FE-02.5 เคยพบ Student staging notification ขาดหนึ่งรอบก่อนผ่านสองรอบ. ไม่เกิดซ้ำในการรันสองรอบของ FE-02.5.1. ยังเป็นข้อสังเกต intermittent เดิมและยังไม่ได้ยืนยันสาเหตุ.
- Supplemental renumber, stale-area และ roster-calendar ใช้ dropdown คู่แทน shortcut ในสำเนาทดสอบชั่วคราว. ทั้งสาม exit 0 บน localhost:3000 ด้วย node_modules/.bin/tsx.cmd. หลักฐานร่วมกับ maintained suites ครบ 20/20 สถานการณ์.

## Fingerprints และขอบเขต

| ขอบเขต | ก่อนแก้ | หลังแก้ |
| --- | --- | --- |
| Frontend | `269C6F19AD733E404B958E09538BDE95635663A6B59D761CB36B9AE1B5752166` | `D0D785C85CA261DE153F960CF020D947603A4A2BD7EDA023E5AFC7917C47A467` |
| Backend | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` |

ใช้วิธี SHA-256 เดียวกับ FE-02.5 รวม source files ที่ tracked/untracked และข้าม path ที่ย้ายหรือลบ. Frontend และ Backend ตรงกันก่อนและหลังแต่ละรอบ และ Backend ตรงกับก่อนเริ่ม FE-02.5.1. ตรวจ working tree ของ backend/ ไม่มีรายการเปลี่ยนแปลง และไม่พบ local listener ที่พอร์ต WP21 15432 หรือ 18080.
Frontend ตอบ HTTP 200 ที่ http://localhost:3000. Backend ON_HOLD และ Production Security, BP06A Runtime กับ FE-01.7 AC-01 เดิมเป็น NOT_RUN. การตรวจสิทธิ์และ audit รอบนี้เป็น prototype ฝั่ง browser. ไม่มี policy blocker สำหรับการนำ membership ออกใน Section ที่ผู้สอนได้รับมอบหมาย.

## Completion Gates

| Gate | ผล |
| --- | --- |
| `REQUESTED_NINE_COLUMNS_VERIFIED` | YES |
| `ADMIN_TEACHER_STATUS_CONSISTENCY_VERIFIED` | YES |
| `ACCOUNT_REGISTRATION_STATUS_VERIFIED` | YES |
| `FACE_ENROLLMENT_STATUS_VERIFIED` | YES |
| `SECTION_SUMMARY_CARDS_REMOVED` | YES |
| `THREE_STATUS_FILTERS_VERIFIED` | YES |
| `COMBINED_FILTERING_VERIFIED` | YES |
| `FILTERING_DOES_NOT_MUTATE_ROSTER` | YES |
| `MOVE_ACTION_ICON_AND_LABEL_VERIFIED` | YES |
| `REMOVE_ACTION_ICON_AND_LABEL_VERIFIED` | YES |
| `SECTION_REMOVAL_PRESERVES_STUDENT_MASTER` | YES |
| `HISTORICAL_EXAM_DATA_PRESERVED` | YES |
| `FE025_MANUAL_AND_CSV_ADDITION_PRESERVED` | YES |
| `REDUNDANT_EXAM_QUICK_ACTIONS_REMOVED` | YES |
| `ALL_PERIOD_DROPDOWN_FILTERING_PRESERVED` | YES |
| `ALL_33_ACCEPTANCE_ITEMS_PASSED` | YES |
| `PREVIOUS_20_CROSS_ROLE_SCENARIOS_PRESERVED` | YES |
| `FRONTEND_DOMAIN_REGRESSION_PASSED` | YES |
| `TWO_CONSECUTIVE_E2E_RUNS_PASSED` | YES |
| `FRONTEND_BUILD_PASSED` | YES |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES |
| `FE02_5_1_TECHNICAL_ACCEPTANCE_RECOMMENDED` | YES |
| `OWNER_FE02_5_1_ACCEPTANCE` | NOT_RUN · รอเจ้าของยืนยัน |

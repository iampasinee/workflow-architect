# SecureLab FE-02.4 · ตัวกรองปีการศึกษาและภาคเรียนสำหรับอาจารย์

7 ธันวาคม 2569 · Frontend prototype · Backend ON_HOLD

## พฤติกรรมที่ส่งมอบ

- **จัดการรายวิชา & กลุ่มเรียน** เริ่มที่ปีการศึกษาและภาคเรียนปัจจุบัน เลือกปีและภาคได้อิสระและค้นด้วยรหัสหรือชื่อวิชา การ์ดแยกตาม Course และภาคการศึกษา แต่ละ Section แสดงบทบาทของอาจารย์และจำนวนสมาชิกจริงจาก effective roster จำนวนวิชาและนักศึกษานับแบบไม่ซ้ำ ส่วนจำนวนสมาชิกตอนเรียนนับทุก membership ที่ปรากฏหลังกรอง
- **จัดการสอบ** เริ่มที่ภาคปัจจุบันและใช้ตัวกรองปีและภาคพร้อมคำค้น สถานะ และรูปแบบการสอบ ปุ่ม **แสดงทั้งหมด** ล้างทั้งห้าตัวกรองและแสดงรายการทุกภาคที่อาจารย์มีสิทธิ์ ปุ่ม **ภาคการศึกษาปัจจุบัน** คืนค่าปีและภาคตามปฏิทินโดยเก็บคำค้น สถานะ และรูปแบบที่เลือกไว้ ยอดบนแท็บคือยอดทั้งหมดที่มีสิทธิ์ ส่วนข้อความใต้ตัวกรองระบุยอดที่พบเทียบกับยอดทั้งหมด
- Calendar hook เดิมคำนวณวันเปลี่ยนภาคตาม Asia/Bangkok วันที่ 1 มิถุนายนเริ่มปีและภาค 1 วันที่ 1 ธันวาคมเริ่มภาค 2 วันที่ 1 เมษายนเริ่มภาคฤดูร้อน ค่าตัวกรองที่ยังตามปฏิทินเปลี่ยนเมื่อข้ามขอบเขต ส่วนค่าที่เลือกเองจะคงอยู่ในหน้าปัจจุบัน
- Year options ใช้ตัวช่วยเดียวกับ Admin ซึ่งรวมปีปัจจุบัน รายการปีย้อนหลังตามช่วงมาตรฐาน และปีจาก Section หรือแผนรายวิชาที่อยู่ในข้อมูลของหน้านั้น ค่าที่เลือกอยู่ใน React state การกรองจึงใช้ข้อมูลที่โหลดมาอ่านเพื่อแสดงผล

## Canonical data และขอบเขตสิทธิ์

Course และ Section มาจาก projection ของ AppContext ตาม Primary Teacher และ Co-Teacher การเปิดรายละเอียดเลือก Section ด้วย stable ID ภายใน Course และภาคของการ์ดนั้น คำนวณ roster ด้วย `studentMatchesSection` ซึ่งรวม cohort และ individual overrides ตามกติกาเดิม

รายการสอบผ่าน `getAuthorizedMonitoringExams` และ `examSection` ก่อนเทียบปีและภาคจาก Section ที่ resolve ได้ วันที่สอบยังใช้แสดงตารางและคำนวณ lifecycle ส่วนกรณี legacy ที่จับคู่ได้เพียง Section เดียวเดินตาม migration เดิม กรณี missing และ ambiguous เก็บข้อมูลไว้แต่ไม่ปรากฏในรายการ แม้เลือก **แสดงทั้งหมด** สถานะร่างมีรายการและคำค้นของตัวเอง รายละเอียด แก้ไข พื้นที่สอบ ผังที่นั่ง และ Monitoring ยังใช้ guard และ workflow เดิม

## ไฟล์ที่เปลี่ยน

| ไฟล์ | การเปลี่ยนแปลง |
| --- | --- |
| [StudentGroupManager](src/components/teacher/StudentGroupManager.tsx) | ตัวกรองและการ์ดรายภาค สรุป effective roster และขอบเขตการเลือกตอนเรียน |
| [CourseExamSessionManager](src/components/teacher/CourseExamSessionManager.tsx) | ตัวกรองภาค ปุ่มแสดงทั้งหมดและกลับภาคปัจจุบัน ป้ายภาคบนแถวสอบ ยอดและ empty state |
| [AcademicPeriodFields](src/components/common/AcademicPeriodFields.tsx) | ย้ายจาก Admin มาเป็น shared component เดิม รวม native labels และรูปแบบ select |
| [CoursesAndSectionsPage](src/components/admin/CoursesAndSectionsPage.tsx), [SectionRosterDialog](src/components/admin/SectionRosterDialog.tsx), [SectionRosterImportDialog](src/components/admin/SectionRosterImportDialog.tsx), [TeachingAssignmentDialog](src/components/admin/TeachingAssignmentDialog.tsx), [TeachingImportDialog](src/components/admin/TeachingImportDialog.tsx) | ปรับ import ให้ใช้ตำแหน่ง shared |
| [academicPeriod](src/utils/academicPeriod.ts), [useAcademicPeriodFilter](src/utils/useAcademicPeriodFilter.ts) | ตัวช่วยเทียบและแสดงภาคกับ display state ที่อ้างอิง calendar hook เดิม |
| [teacherExamManagement](src/services/teacherExamManagement.ts), [domain test](src/services/teacherExamManagement.test.ts) | รวมเงื่อนไขปีและภาคกับการค้นสอบ เพิ่มกรณี Section เลขซ้ำ วันที่สอบต่างภาค และ reference ที่ resolve ไม่ได้ |
| [Teacher period E2E](e2e/teacherAcademicPeriod.spec.ts), [Academic migration E2E](e2e/academicMigration.spec.ts), [FE-01 E2E](e2e/fe01.spec.ts), [Teacher E2E](e2e/teacher.spec.ts) | เพิ่มสามเส้นทางทดสอบ และให้ regression เดิมเปิดภาคที่มีข้อมูลหรือเลือกแสดงทั้งหมดก่อนตรวจประวัติ |

อ้างอิงแนวทางและหลักฐานเดิมจาก [AGENTS](AGENTS.md), [README](README.md), [package scripts](package.json), [FE-01 Progress](SECURELAB_FE01_PROGRESS.md), [Academic Calendar](SECURELAB_FE01_6_ACADEMIC_CALENDAR_AND_BULK_ASSIGNMENT_REPORT.md), [Exam Workflow](SECURELAB_FE02_2_EXAM_WORKFLOW_AREA_MANAGEMENT_REPORT.md) และ [Cross-role Closure](SECURELAB_FE02_3_1_CROSS_ROLE_ACCEPTANCE_CLOSURE_REPORT.md).

## ภาพจาก Chromium

ภาพก่อนใช้ seed เดโมบน localhost ส่วนภาพหลังใช้ fixture สังเคราะห์ที่ตรึงปฏิทินและจัดให้มีรายการของหลายภาค จึงใช้เทียบตำแหน่งตัวกรอง การจัดกลุ่ม และการตอบสนองของ layout

| หน้า | ก่อน 1440 px | หลัง 1440 px | ก่อนและหลัง 390 px |
| --- | --- | --- | --- |
| รายวิชา | [ก่อน](docs/verification/fe024/before-course-1440.png) | [ภาคปัจจุบัน](docs/verification/fe024/after-course-current-1440.png) · [ย้อนหลัง](docs/verification/fe024/after-course-historical-1440.png) | [ก่อน](docs/verification/fe024/before-course-390.png) · [หลัง](docs/verification/fe024/after-course-responsive-390.png) |
| การสอบ | [ก่อน](docs/verification/fe024/before-exams-1440.png) | [ภาคปัจจุบัน](docs/verification/fe024/after-exams-current-1440.png) · [แสดงทั้งหมด](docs/verification/fe024/after-exams-all-1440.png) · [ย้อนหลัง](docs/verification/fe024/after-exams-historical-1440.png) · [ไม่พบรายการ](docs/verification/fe024/after-exams-empty-1440.png) | [ก่อน](docs/verification/fe024/before-exams-390.png) · [หลัง](docs/verification/fe024/after-exams-responsive-390.png) |

## Functional Acceptance

รหัสหลักฐานในตารางใช้สามเทสต์ใน [Teacher period E2E](e2e/teacherAcademicPeriod.spec.ts) ได้แก่ **Course** สำหรับหน้ารายวิชา, **Exam** สำหรับตัวกรองการสอบ และ **Rollover** สำหรับ Admin → Teacher และขอบเขตเวลาไทย

| AC | ผล | หลักฐาน |
| --- | --- | --- |
| 01 | PASS | Rollover ตรวจ Admin Wizard และ Teacher ใช้ภาคเดียวกัน พร้อม domain ทดสอบขอบเขต Bangkok วันที่ 1 มิถุนายน 1 ธันวาคม และ 1 เมษายน |
| 02 | PASS | Course เปิดที่ 2569/1 และ Rollover กลับเข้าหน้าเมื่อถึง 2569/2 |
| 03 | PASS | Exam เปิดที่ 2569/1 และ Rollover เปลี่ยน default เมื่อข้ามเที่ยงคืนในหน้าที่เปิดอยู่ |
| 04 | PASS | Course และ Exam เปลี่ยนเฉพาะปีจาก 2569 เป็น 2568 แล้วรายการภาค 1 ถูกซ่อน |
| 05 | PASS | เปลี่ยนภาคโดยคงปี และเลือกภาคเดียวขณะเลือกทุกปีได้ทั้งสองหน้า |
| 06 | PASS | Course เลือกภาคฤดูร้อนแล้วพบ Sec 9 และ Exam พบเฉพาะรอบ summer |
| 07 | PASS | Course/Exam เปิดรายการย้อนหลัง 2568/2 และ legacy regression เปิด 2568/summer |
| 08 | PASS | Course แสดง Primary ในภาคปัจจุบันและ Co-Teacher ในภาคย้อนหลัง รวม E2E เพิ่มและถอน Co-Teacher เดิม |
| 09 | PASS | ค้น QA998 ซึ่งเป็นรายวิชาที่อยู่ใน fixture แต่ Teacher ไม่มีสิทธิ์แล้วไม่พบ |
| 10 | PASS | CS301 Sec 1 แยกเป็นการ์ดตามปีและภาค และ Exam เลือกตาม ID ใน domain test |
| 11 | PASS | Course ค้นด้วยชื่อ Data Structures และรหัส cs301 ร่วมกับปีและภาค |
| 12 | PASS | Exam ค้น historical และเปลี่ยน upcoming → completed ร่วมกับ 2568 และรูปแบบ |
| 13 | PASS | Exam กดแสดงทั้งหมดแล้วพบ 3/3 รอบที่มีสิทธิ์และคืนค่าคำค้น สถานะ และรูปแบบ |
| 14 | PASS | Show All ตัดรายการของ Teacher อื่น พร้อมกรณี legacy missing และ ambiguous |
| 15 | PASS | Exam ใช้ Enter บนปุ่มภาคปัจจุบันและคืนค่าปี ภาค และรายการปัจจุบัน |
| 16 | PASS | Exam สังเคราะห์จัดวันสอบของสามรอบในเดือนกรกฎาคม 2031 แต่แยกตามภาคของ Section เดิม Domain test ใช้วันที่สอบเดียวกันบน ID ต่างกัน |
| 17 | PASS | Course ตรวจยอด 4 ตอน ความต่างระหว่าง membership กับนักศึกษาไม่ซ้ำ และเทียบจำนวนใน Section จริง Exam ตรวจยอด 1/3 และ 3/3 |
| 18 | PASS | ปีและภาคที่ไม่ตรงกับรายการแสดง empty state และค้นรายวิชาที่ไม่มีสิทธิ์ได้ข้อความสอดคล้อง |
| 19 | PASS | เทียบค่าที่บันทึกไว้ของ Courses, Exams, Students, Academic, Seats และ Drafts ก่อน/หลังการกรองใน context แยก |
| 20 | PASS | Rollover ทดสอบขอบ 30 พ.ย. 17:00 UTC ภาคเริ่มต้นเปลี่ยนและเปิดดูรอบเดิมผ่านแสดงทั้งหมดได้ โดย snapshot เท่าเดิม |
| 21 | PASS | Course เปิด roster ใน Section เดิม และ supplemental บน localhost เพิ่มและย้าย Student วัด destination ID ในภาคเดียวกันพร้อมตรวจ Student Master คงเดิม Rollover publish ได้ ชุด regression ทดสอบ edit, draft, seat/area, monitoring และ guards |
| 22 | PASS | Tab ระหว่างตัวกรองรายวิชาและ Enter ในหน้าสอบที่ 390 px ตรวจการล้นแนวนอนทั้ง document และ main |
| 23 | PASS | รันชุด maintained และ supplemental ของ 20 cross-role scenarios ตาม [Scenario matrix](SECURELAB_FE02_3_1_SCENARIO_EVIDENCE_MATRIX.md) |
| 24 | PASS | Backend SHA-256 ตรงกับ FE-02.3.1 และไม่มี Backend diff ใน working tree |

## Regression

- Domain **275/275** ผ่านใน 20 scripts โดยเพิ่ม 1 test case จาก baseline 274. จำนวนตาม `npm.cmd run test:<ชื่อ>` ได้แก่ academic 29, auth 23, courses 60, monitoring 13, exam-status 5, demo-time 5, student-demo 4, file-preview 11, archive-preview 9, final-confirmation 2, prepared-files 3, student-navigation 3, exam-wizard 25, exam-management 13, exam-detail 6, exam-roster 10, rooms 30, exam-commands 9, audit 2, persistence 13. ทุกคำสั่ง exit 0, failed 0, skipped 0.
- `npm.cmd run lint`, `npm.cmd run check:persistence` และ `npm.cmd run build` รันตามลำดับ และผ่านทั้งหมดด้วย exit 0. Build มีคำเตือน Vite เรื่อง chunk เกิน 500 kB.
- `npm.cmd audit` และ `npm.cmd audit --omit=dev` exit 0 ทั้งคู่ รายงาน 0 vulnerabilities ณ เวลาที่รัน. `git diff --check` exit 0. Git เตือนเรื่อง working-copy LF → CRLF โดยไม่มีการแปลงไฟล์ทั้งหมด.
- `npm.cmd run test:e2e -- --workers=4 --reporter=list,json --output="<temp>/run-N-results"` รันทีละรอบบน origin 127.0.0.1:43121 แยก browser context ใช้ synthetic records และ config retries 0. ผลบน revision เดียวกันมีดังนี้

| รอบ | ผ่าน | Fail | Skip | Flaky | Retry | Reporter errors | Exit | วินาที |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 98/98 | 0 | 0 | 0 | 0 | 0 | 0 | 303.6 |
| 2 | 98/98 | 0 | 0 | 0 | 0 | 0 | 0 | 274.0 |
- รอบสำรวจผ่าน 63/95 และรอบ targeted ที่เริ่มซ้อนใช้ output directory เดียวกัน ทำให้เกิด ENOENT/ENOTEMPTY ในไฟล์ Playwright traces พร้อม regression สองจุดที่ยังคาดว่ารายวิชาย้อนหลังแสดงทันที จึงใช้โฟลเดอร์แยกและเลือกภาคใน test เดิม รอบ focused 1/3 และ 19/21 ช่วยตรวจ locator ของตัวกรองสถานะและรูปแบบกับ roster และแก้ assertion ที่เคยคาดให้ document มีความกว้างเท่ากับ viewport แม้ scrollbar จะใช้พื้นที่ภายใน
- รัน supplemental `node_modules/.bin/tsx.cmd` กับสำเนา renumber, stale-area และ roster-calendar จาก FE-02.3.1 ที่เลือกแสดงทั้งหมดเมื่ออ่านประวัติ ทั้งสาม exit 0 บน localhost:3000. รวมหลักฐานกับชุด maintained สำหรับ 20 สถานการณ์และข้อแก้ไขก่อนหน้า 6 รายการ ดู [รายงานทดสอบเดิมและสคริปต์](SECURELAB_FE02_3_CROSS_ROLE_TEST_REPORT.md).
- Playwright web server และ worker แจ้งว่า FORCE_COLOR override NO_COLOR. เก็บ screenshots ในบริบทแยกจากโปรไฟล์ผู้ใช้

## Fingerprints และ Backend isolation

| ขอบเขต | ก่อน | หลัง |
| --- | --- | --- |
| Frontend | `D38E6B2AD811318FD2912C683332C5E0BE34EE05412C4D3114C9D139F227ABA9` | `6D830B70DDAF9B17EE135AD76F958001E556AB0F204E3E5FF0775DA9C1ACF162` |
| Backend | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` |

ใช้ SHA-256 จากรายชื่อ path ที่เรียงและ digest เนื้อหาไฟล์ตาม convention FE-02.3.1 ครอบคลุม src, e2e, package และ config ที่ระบุใน helper เดิม ส่วน Backend ยกเว้น backend/README.md. ปรับตัวช่วยชั่วคราวให้ข้าม path ที่ถูกย้ายใน working tree. ตัวช่วยเดิมอ่าน path เดิมหลังย้ายไฟล์ไม่ได้ตอนเริ่มรอบ 1 จึงบันทึก hash ด้วยตัวช่วยที่แก้แล้วระหว่างรัน ก่อนจบรอบ 1 ก่อนเริ่มรอบ 2 และหลังจบรอบ 2 ได้ค่าเดียวกัน โดย source และ test files คงเดิมตลอดการรันทั้งสองรอบ.

Frontend ตอบ HTTP 200 ที่ http://localhost:3000. ตรวจ `git status --short -- backend` ไม่มีรายการ และ Docker CLI เชื่อม Docker Desktop engine ไม่ได้ในรอบนี้ ตรวจ TCP listeners ไม่พบพอร์ต WP21 15432 และ 18080 ไม่มีการสั่ง start FastAPI, PostgreSQL หรือ WP22. BP06A Runtime และ Production Security ยัง NOT_RUN.

## ข้อจำกัด

สิทธิ์ที่ทดสอบเป็น mock authorization ของ Frontend. การอ่านประวัติผูกกับสิทธิ์การสอนที่มีอยู่ตามนโยบายเดิม. ตัวกรองเป็น state เฉพาะหน้าที่เปิดอยู่ และกลับไปค่าเริ่มต้นเมื่อเปิดหน้าใหม่. การตรวจ responsive ใช้ Chromium 390 และ 1440 px. ภาพก่อนและหลังใช้คนละชุดข้อมูลตามที่อธิบายในหัวข้อภาพ. ที่ 390 px แถบหัวแอปส่วนกลางตัดบางส่วนด้านขวาทั้งภาพก่อนและหลัง ตารางสอบยังเลื่อนในกรอบของตาราง.

## Completion Gates

| Gate | ผล |
| --- | --- |
| `CANONICAL_ACADEMIC_CALENDAR_REUSED` | YES |
| `TEACHER_COURSE_PERIOD_FILTER_VERIFIED` | YES |
| `TEACHER_EXAM_PERIOD_FILTER_VERIFIED` | YES |
| `CURRENT_PERIOD_DEFAULT_VERIFIED` | YES |
| `HISTORICAL_PERIOD_FILTERING_VERIFIED` | YES |
| `SHOW_ALL_EXAMS_VERIFIED` | YES |
| `TEACHER_AUTHORIZATION_PRESERVED` | YES |
| `CANONICAL_SECTION_IDENTITY_PRESERVED` | YES |
| `SUMMARY_COUNTS_CONSISTENT` | YES |
| `HISTORICAL_EXAM_DATA_PRESERVED` | YES |
| `FILTERING_DOES_NOT_MUTATE_DOMAIN_DATA` | YES |
| `ALL_24_ACCEPTANCE_ITEMS_PASSED` | YES · 24/24 |
| `PREVIOUS_20_CROSS_ROLE_SCENARIOS_PRESERVED` | YES · 20/20 |
| `FRONTEND_DOMAIN_REGRESSION_PASSED` | YES · 275/275 |
| `TWO_CONSECUTIVE_E2E_RUNS_PASSED` | YES · 98/98 ทั้งสองรอบ |
| `FRONTEND_BUILD_PASSED` | YES |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES |
| `FE02_4_TECHNICAL_ACCEPTANCE_RECOMMENDED` | YES |
| `OWNER_FE02_4_ACCEPTANCE` | NOT_RUN · รอการยืนยันโดยเจ้าของ |

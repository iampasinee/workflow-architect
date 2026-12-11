# SecureLab FE-02.5.2 · ตัวกรองข้อมูลการศึกษาในหน้าจัดการนักศึกษา

9 ธันวาคม 2569 · Frontend prototype · Backend ON_HOLD

## การเปลี่ยนแปลง

- Admin → จัดการผู้ใช้งาน → นักศึกษา ใช้ตารางเดียว คอลัมน์สาขาอ่าน Major Code จาก canonical Major ที่ resolve ด้วย `majorId` ถ้าไม่พบยังแสดง **ยังไม่กำหนด** ชื่อเต็มอยู่ใน Student details แบบฟอร์ม และ dropdown ตามเดิม
- ใช้ shared `StudentRosterStatus` และ resolver `studentAccountStatus` เดิม จึงคงสถานะบัญชี, SecureLab registration และ mock Face Enrollment เป็นคนละตัวกรองและคอลัมน์ คง RowActionMenu, Student CRUD, การป้องกันการลบข้อมูลอ้างอิง, CSV/XLSX/PDF import และ global summary cards
- ปรับ toolbar ให้ค้นรหัส ชื่อ อีเมล ชื่อหรือรหัสสาขา และกลุ่มเรียนพร้อมตัวกรองสถานะ เปิดแผง **ตัวกรองข้อมูลการศึกษา** เมื่อต้องใช้คณะ ภาควิชา สาขาวิชา ปีที่เข้าศึกษา ชั้นปี หรือกลุ่มเรียน เมื่อพับแผง ค่าที่เลือกยังมีผลและแสดงจำนวนบนปุ่ม
- ค่าเริ่มต้นของทุกมิติเป็นทั้งหมด การค้นหา สถานะ และข้อมูลการศึกษาใช้เงื่อนไข AND กับ Student collection เดียว ปุ่มล้างเฉพาะข้อมูลการศึกษาเก็บคำค้นและสถานะ ปุ่มล้างทั้งหมดคืนค่าทั้งหมด ยอดผลกรองแยกจากสรุป Student Masters ด้านบนและแบ่งหน้าครั้งละ 10 รายการเหมือนเดิม
- FE-02.5.2 ใช้ตัวกรองปีที่เข้าศึกษาแทนมุมมองจัดกลุ่มรายปี และถอดปุ่ม **ส่งออก CSV** เฉพาะหน้านี้ บันทึกข้อกำหนดปัจจุบันใน [AGENTS](AGENTS.md) และ [README](README.md) โดยคงรายงานประวัติไว้

## Canonical identity และ Academic Calendar

`AcademicCascade` ใช้ `academicPath` เดิมกับ stable IDs และมีโหมดสำหรับเลือกแต่ละมิติการศึกษาโดยอิสระเมื่อยังไม่ได้เลือก parent. เมื่อเลือก parent ระบบคงค่าลูกที่สอดคล้องและล้างค่าที่ขัดกัน. Faculty, Department, Major และ Class Group ที่ inactive ยังอยู่ในตัวกรองสำหรับอ่านข้อมูลย้อนหลัง.

ตัวเลือก Major แสดงรหัสและชื่อ ส่วนกลุ่มเรียนใช้ Class Group ID และเพิ่มปีที่เข้าศึกษากับ Major Code เมื่อรหัสกลุ่มซ้ำ ปีที่เข้าศึกษาใช้ค่าปี พ.ศ. เต็ม. ชั้นปีใช้ `deriveStudentYearLevel` และ `calculateYearLevelFromAdmissionYear` เดิมจาก Bangkok Academic Calendar. เมื่อเลือกปีที่เข้าศึกษาหรือชั้นปีที่ขัดกัน ระบบเก็บค่าที่เพิ่งเลือกและล้างอีกค่า รวมทั้งตรวจกลุ่มเรียนซ้ำให้เข้ากับเงื่อนไขปัจจุบัน เมื่อปฏิทินข้ามเดือนมิถุนายน ระบบเก็บปีที่เข้าศึกษา และล้างตัวกรองชั้นปีที่ไม่สอดคล้องกับปีนั้น. รองรับชั้นปีเกิน 4 จาก Student data.

ตัวกรองทั้งหมดอยู่ใน React state และการทดสอบเปรียบเทียบ persisted Student, Academic, Account, Course, Exam, Seat, Submission และ Audit data จาก isolated Chromium context. การเปลี่ยนตัวกรองหรือพับแผงใช้เฉพาะข้อมูลเพื่อแสดงผล.

## ไฟล์และส่วนที่ใช้ร่วมกัน

| ไฟล์ | การเปลี่ยนแปลง |
| --- | --- |
| [StudentManagement](src/components/admin/StudentManagement.tsx) | ตารางเดียว รหัสสาขา ตัวกรองแบบพับ สรุปผลค้นหา และ pagination |
| [AcademicCascade](src/components/admin/AcademicCascade.tsx), [academicState](src/services/academicState.ts), [studentAcademicFilter](src/services/studentAcademicFilter.ts) | ใช้ academic paths เดิมสำหรับตรวจ scope ของตัวเลือก stable IDs และ revalidate ปี/กลุ่ม |
| [Academic tests](src/services/academicState.test.ts), [New Chromium tests](e2e/adminStudentAcademicFilters.spec.ts) | รหัสซ้ำ ข้อมูลย้อนหลัง intersections, pagination, responsive และ June rollover |
| [Student acceptance tests](e2e/studentAcceptance.spec.ts), [FE-01 E2E](e2e/fe01.spec.ts), [Student test support](e2e/studentAcceptanceSupport.ts) | แทน assertions ที่เป็นของ UI เก่าและถอด helper ดาวน์โหลดที่หมดผู้ใช้ |

อ้างพฤติกรรมเดิมจาก [FE-01 Progress](SECURELAB_FE01_PROGRESS.md), [Admin Student acceptance](SECURELAB_FE01_3_STUDENT_FUNCTIONAL_ACCEPTANCE_REPORT.md), [Academic Calendar](SECURELAB_FE01_6_ACADEMIC_CALENDAR_AND_BULK_ASSIGNMENT_REPORT.md), [FE-02.3.1 Closure](SECURELAB_FE02_3_1_CROSS_ROLE_ACCEPTANCE_CLOSURE_REPORT.md), [FE-02.5](SECURELAB_FE02_5_TEACHER_SECTION_STUDENT_MANAGEMENT_REPORT.md) และ [FE-02.5.1](SECURELAB_FE02_5_1_TEACHER_ROSTER_UI_REFINEMENT_REPORT.md).

## ภาพจาก Chromium และข้อจำกัด

คำขอมีไฟล์ข้อความอย่างเดียว การเทียบภาพอ้างอิงของเจ้าของเป็น **NOT_RUN**. ปรับตามข้อกำหนดข้อความและรูปแบบของ Admin เดิม. ภาพก่อนและหลังใช้ seed เดโมเดียวกันที่ 1440 × 950 px. ภาพสภาวะตัวกรองมาจาก fixture สังเคราะห์และมือถือใช้ 390 × 844 px.

| ขั้นตอน | หลักฐาน |
| --- | --- |
| Student Management | [ก่อน](docs/verification/fe0252/before.png) · [หลังและคอลัมน์รหัสสาขา](docs/verification/fe0252/after.png) |
| แผงตัวกรอง | [พับ](docs/verification/fe0252/collapsed.png) · [เปิด](docs/verification/fe0252/expanded.png) · [Cascading คณะ–ภาควิชา–สาขาวิชา](docs/verification/fe0252/cascading.png) |
| ปี ชั้นปี และกลุ่ม | [Admission Year และ Year Level](docs/verification/fe0252/admission-and-year.png) · [Class Group](docs/verification/fe0252/class-group.png) |
| เงื่อนไขร่วม | [ค้นหาและกรองร่วมกับสถานะ](docs/verification/fe0252/combined.png) · [พับโดยคง filter](docs/verification/fe0252/collapsed-active.png) · [ไม่พบผลลัพธ์](docs/verification/fe0252/empty.png) |
| นำเข้าและ responsive | [Import dialog](docs/verification/fe0252/existing-import.png) · [390 px](docs/verification/fe0252/responsive-390.png) |

## Acceptance

หลักฐานชุดใหม่อยู่ใน [Admin Student Academic Filters E2E](e2e/adminStudentAcademicFilters.spec.ts) ทั้งกรณี Cascading, Combined และ June Rollover. ชุดเดิมตรวจ import, CRUD, Teacher consistency และ lifecycle ข้ามบทบาท.

| AC | ผล | หลักฐาน |
| --- | --- | --- |
| 01 | PASS | Cascading ตรวจ cell สาขาเป็น QA-IT เท่านั้น และ FE-01 ตรวจ INET |
| 02 | PASS | เปิด Student detail และแก้ไข ตรวจ Major name ใน dialog และ option |
| 03 | PASS | Combined เทียบ mock face-only กับ registration cell และชุดเดิมตรวจสามสถานะ |
| 04 | PASS | Student acceptance ทดสอบแก้ไข ระงับ เปิดใช้งาน และป้องกันลบข้อมูลอ้างอิง |
| 05 | PASS | Student acceptance ตรวจไม่มีปุ่มแยกตามปีที่เข้าศึกษา |
| 06 | PASS | Student acceptance ตรวจไม่มีปุ่มสลับมุมมองนักศึกษาทั้งหมด |
| 07 | PASS | ตรวจปุ่ม CSV export หายทั้ง Student acceptance และ FE-01 flow |
| 08 | PASS | FE-01 import ตรวจ CSV, XLSX และ PDF แบบข้อความ รวมข้อมูลซ้ำและการโหลดใหม่ |
| 09 | PASS | ปุ่มเปิดแผงมี accessible name และค่าเริ่มต้น aria-expanded=false |
| 10 | PASS | เปิด/พับด้วย mouse, Enter และ Space |
| 11 | PASS | นับและใช้งาน combobox ครบ 6 ตัวในแผง |
| 12 | PASS | เลือก Faculty A เห็น 15 คน, Faculty B เห็น historical Student หนึ่งคน |
| 13 | PASS | เลือก Department A1 เหลือสองคนและเปลี่ยนเป็น A2 ได้ |
| 14 | PASS | เลือก QA-IT และ QA-INET ที่ชื่อเดียวกันด้วยคนละ Major ID |
| 15 | PASS | เลือกปี 2567/2568 ในชุดเดิมและ 2564/2568 ในชุดใหม่ |
| 16 | PASS | เลือกชั้นปี 2, 3, 6 และ 7 |
| 17 | PASS | เลือก filter-group-a68 แล้วเห็นเฉพาะ Student ของ ID นั้น |
| 18 | PASS | ตรวจ Department/Major options จำกัดตาม Faculty และ Department |
| 19 | PASS | Group options จำกัดตามสาขาและ year dimensions |
| 20 | PASS | เปลี่ยน Faculty แล้วล้าง Dept/Major/Group ที่ขัดกัน เปลี่ยนชั้นปีแล้วล้าง Admission และ Group ที่ขัดกัน |
| 21 | PASS | สอง QA-RA แสดงบริบทปี 67/68 และเลือกด้วย ID แยกกัน |
| 22 | PASS | เลือกคณะ ภาควิชา สาขาวิชา ปี ชั้นปี และกลุ่มพร้อมกัน |
| 23 | PASS | ค้น Major Code, ชื่อ Major, Class Group และ email รวมกับตัวกรอง |
| 24 | PASS | คำค้น QA-RA, Major, account active, registration no, face yes เหลือ face-only คนเดียว |
| 25 | PASS | พับแผงแล้วผลเท่าเดิม เปิดใหม่ค่า Major ยังอยู่ |
| 26 | PASS | ตัวนับบนปุ่มแสดง 1 เมื่อมี Major filter |
| 27 | PASS | ล้าง academic only คงคำค้นและสถานะทั้งสาม |
| 28 | PASS | Full reset คืนผล 16/16 |
| 29 | PASS | อยู่หน้า 2 แล้วค้นหา ผลกลับหน้า 1 และยอดเท่าจำนวนที่ตรง |
| 30 | PASS | เงื่อนไขร่วมให้ 0 และแสดงข้อความไม่พบนักศึกษา |
| 31 | PASS | Bangkok June 1 ทำชั้นปี 6 → 7 และ admission 2564 ไม่เปลี่ยน |
| 32 | PASS | คณะ ภาควิชา สาขาวิชา และกลุ่ม inactive ยังเลือกได้และแสดง Student |
| 33 | PASS | เปรียบเทียบ canonical collections ก่อน/หลังกรองและหลังเปลี่ยนปีปฏิทิน |
| 34 | PASS | Tab ผ่าน fields และ main ที่ 390 px ไม่ล้นแนวนอน |
| 35 | PASS | FE-02.5.1 E2E เทียบทั้งสาม status cells ระหว่าง Admin และ Teacher ก่อน/หลัง reload |
| 36 | PASS | Maintained regression และ supplemental จาก [20 สถานการณ์เดิม](SECURELAB_FE02_3_1_SCENARIO_EVIDENCE_MATRIX.md) |
| 37 | PASS | Backend fingerprint คงเดิมจาก FE-02.5.1 |

## Regression

- Superseded UI ใน `studentAcceptance.spec.ts` เปลี่ยนจากหัวกลุ่มรายปีและปุ่มสลับเป็นเลือก Admission Year 2567/2568 พร้อมคงการตรวจ count, search, year level และ reset. กรณีดาวน์โหลด CSV เปลี่ยนเป็นตรวจปุ่มเก่าหายและ Import/New Student ยังเปิดได้
- `fe01.spec.ts` เปลี่ยนการตรวจข้อมูลสมาชิกจาก CSV export เป็นตรวจคอลัมน์บนตาราง รักษาการยืนยัน identity, account, import, suspension/reactivation และ reload ตามเดิม. ตัวช่วย CSV export ที่ถูกถอดใช้เฉพาะ tests สองตำแหน่งนั้น
- Domain scripts ทั้ง 20 ตัว ผ่าน 279/279 จาก 20 scripts ทุกชุด exit 0, skip 0 และ fail 0. Academic tests เพิ่มจาก 29 เป็น 30.
- `npm.cmd run lint`, `npm.cmd run check:persistence`, `npm.cmd run build` ตามลำดับ exit 0 ทั้งหมดบน revision สุดท้าย. Vite เตือน bundle chunk เกิน 500 kB ตามเดิม.
- `npm.cmd audit`, `npm.cmd audit --omit=dev`, `git diff --check` exit 0 ทั้งหมด. npm audit สองแบบรายงาน 0 vulnerabilities ณ เวลาที่รัน และ Git มี LF → CRLF warnings.
- Focused Chromium รอบแรก 19/22 โดยสามเคสใหม่ใช้ fixture ที่ quote schema marker ผิดรูปแบบจึงถูก startup guard ปฏิเสธ. รอบถัดไป 1/3 พบชื่อ accessible ของ select แบบซ้อนและ locator กว้างเกินไป. หลังแก้ fixture, label และ locator ผ่าน 3/3 แล้ว และ targeted บน layout สุดท้ายผ่าน 3/3 รวม assertion ว่า toolbar อยู่แนวเดียวกันที่ 1440 px. TypeScript ระหว่างพัฒนาพบ inference ของ Set ไม่ชัดเจน จึงระบุชนิด number ให้สอดคล้องกับ year-level model.
- Chromium ชุดเต็ม `npm.cmd run test:e2e -- --workers=4 --reporter=list,json --output="<temp>/run-N-results"` ใช้ isolated origin 127.0.0.1:43121 และ separate output directories. ผลชุดเต็มบน fingerprint สุดท้ายมีดังนี้

| รอบ | ผ่าน | Fail | Skip | Flaky | Retry | Reporter errors | Exit | วินาที |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 108/108 | 0 | 0 | 0 | 0 | 0 | 0 | 305.0 |
| 3 | 108/108 | 0 | 0 | 0 | 0 | 0 | 0 | 271.7 |

รอบ 1 ถูกหยุดหลังเทสต์ผ่าน 34 รายการเพื่อแก้ toolbar breakpoint จาก px เป็น rem ให้แนว toolbar ที่ 1440 px ถูกต้อง จึงเป็นรอบไม่สมบูรณ์และออกด้วย exit 1. เพิ่ม assertion ตรวจแนวของคอนโทรลและรันใหม่สองรอบบน revision สุดท้ายโดยใช้ Playwright retries 0. Node แจ้งเตือน FORCE_COLOR override NO_COLOR. ดู fingerprint และหลักฐานรายคำสั่งใน [Validation evidence](docs/verification/fe0252/validation-evidence.json).
- Supplemental renumber, stale-area, roster-calendar รันด้วย node_modules/.bin/tsx.cmd บน localhost:3000 ทั้งสาม exit 0.
- Student staging notification ที่เคยพบใน FE-02.5 ผ่านในสองรอบสุดท้ายและไม่เกิดซ้ำในรอบนี้ สาเหตุของเหตุการณ์เดิมยังไม่ได้รับการยืนยัน.

## Fingerprints และ Backend isolation

| ขอบเขต | ก่อน | หลัง |
| --- | --- | --- |
| Frontend | `D0D785C85CA261DE153F960CF020D947603A4A2BD7EDA023E5AFC7917C47A467` | `808D785729979C91B3E28C011C91D78FCE627A92E6685C4E7BB6FDF7DB3FA222` |
| Backend | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` |

ใช้วิธี SHA-256 แบบเดียวกับ FE-02.5.1. Frontend และ Backend ตรงกันก่อนและหลังสองรอบที่รันครบ ค่า Backend ตรงกับ baseline และไม่มี Backend diff หรือ listener บนพอร์ต WP21 15432 และ 18080. Frontend ตอบ HTTP 200 ที่ http://localhost:3000 และ Backend ยัง ON_HOLD. Production Security, BP06A Runtime และ FE-01.7 AC-01 เดิมเป็น NOT_RUN.

## Completion Gates

| Gate | ผล |
| --- | --- |
| `MAJOR_CODE_ONLY_PRESENTATION_VERIFIED` | YES |
| `ADMISSION_YEAR_GROUPING_VIEW_REMOVED` | YES |
| `STUDENT_CSV_EXPORT_ACTION_REMOVED` | YES |
| `STUDENT_IMPORT_FUNCTIONALITY_PRESERVED` | YES |
| `THREE_STATUS_FILTERS_PRESERVED` | YES |
| `ADVANCED_ACADEMIC_FILTER_PANEL_VERIFIED` | YES |
| `ALL_SIX_ACADEMIC_FILTERS_VERIFIED` | YES |
| `CASCADING_ACADEMIC_FILTERS_VERIFIED` | YES |
| `CANONICAL_CLASS_GROUP_IDENTITY_VERIFIED` | YES |
| `COMBINED_FILTERING_VERIFIED` | YES |
| `COLLAPSED_FILTER_STATE_PRESERVED` | YES |
| `FILTER_RESET_BEHAVIOR_VERIFIED` | YES |
| `CANONICAL_YEAR_LEVEL_CALCULATION_REUSED` | YES |
| `HISTORICAL_ACADEMIC_DATA_PRESERVED` | YES |
| `FILTERING_DOES_NOT_MUTATE_DOMAIN_DATA` | YES |
| `ADMIN_TEACHER_STATUS_CONSISTENCY_PRESERVED` | YES |
| `ALL_37_ACCEPTANCE_ITEMS_PASSED` | YES |
| `PREVIOUS_20_CROSS_ROLE_SCENARIOS_PRESERVED` | YES |
| `FRONTEND_DOMAIN_REGRESSION_PASSED` | YES |
| `TWO_CONSECUTIVE_E2E_RUNS_PASSED` | YES |
| `FRONTEND_BUILD_PASSED` | YES |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES |
| `FE02_5_2_TECHNICAL_ACCEPTANCE_RECOMMENDED` | YES |
| `OWNER_FE02_5_2_ACCEPTANCE` | NOT_RUN · รอเจ้าของยืนยัน |

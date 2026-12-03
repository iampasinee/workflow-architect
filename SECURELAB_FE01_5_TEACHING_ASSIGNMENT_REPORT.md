# SecureLab — FE-01.5 Course Import, Academic Period & Teaching Assignment

## สรุป

- **Course CSV Import** เลือกเฉพาะคณะ รองรับคณะที่ยังไม่มีภาควิชา และข้ามข้อมูลเดิมที่ตรงโดยคง Department และสถานะเดิมไว้
- **ปีการศึกษา** ตัวเลือกมาจากปีปัจจุบัน ปีถัดไป ปีที่ตั้งให้วางแผนเพิ่ม และประวัติ Section / Offering Admin เปลี่ยนการตั้งค่าได้ด้วยตัวเอง และการเลือกดูปีอื่นมีผลเฉพาะหน้าที่เปิดอยู่
- **เปิดตอนเรียนใหม่** เลือกภาคเรียน อาจารย์หลัก และหลายรายวิชา กำหนดจำนวน/หมายเลขแยกวิชาและอาจารย์ร่วมแยกตอนเรียน ก่อนยืนยันทั้งชุด
- **จัดรายชื่อภายหลัง** ตอนเรียนใหม่เริ่มสถานะยังไม่ได้จัดรายชื่อ อาจารย์ที่ได้รับมอบหมายมองเห็นตอนเรียนได้ ส่วน Student จะได้สิทธิ์จาก roster ที่จัดแล้วตามกฎเดิม

## Baseline และสาเหตุเดิม

ตรวจ `AGENTS.md`, README, รายงาน FE-01.3/01.4, progress, บันทึกผลต่อ Backend และ Data Dictionary จาก working tree บน Git HEAD `713051f` ซึ่งมีงาน FE-01.4 อยู่แล้ว เปรียบเทียบ runtime, domain services และเส้นทาง Admin/Teacher/Student ก่อนแก้ Frontend fingerprint ก่อนงานตรง FE-01.4 `3B4D24027B7E6C50DF859E1B396B2F618A71DC2ADF43B37D104B053F3C9C4D1A`

| หัวข้อ | ก่อนแก้ |
| --- | --- |
| Course ownership | `CourseInput` และฟอร์มกำหนดทั้ง Faculty และ Department การเทียบ import ต้องตรงทั้งคู่ Migration ใช้ภาควิชาเริ่มต้นเมื่อ resolve ไม่ได้ จึงต้องแก้ normalization พร้อมปรับ UI |
| ปีและภาคการศึกษา | ปีปัจจุบันเริ่ม 2569 จากค่ากลางในหน่วยความจำ ตัวเลือกหน้า Admin สร้างจากช่วงรอบปีปัจจุบันและ periods ที่เก็บไว้แล้ว แต่ฟอร์ม Section จำกัดปีไว้ไม่เกินปีปัจจุบัน ไม่มีหน้า Admin สำหรับบันทึกค่ากลาง ภาคเรียนใช้ค่าหลัก 1, 2, summer อยู่แล้ว แต่ข้อความแต่ละหน้าต่างกัน |
| เปิดตอนเรียน | ฟอร์มเดิมเพิ่มทีละวิชาและทีละตอนเรียน ต้องเลือกกลุ่มนักศึกษา ตอนเรียนที่ต้องจัดรายชื่อภายหลังไม่มีสถานะโดยตรง |
| สิทธิ์และประวัติ | Teacher ใช้ primary/co-teacher บน Section ส่วน Student ใช้ cohort รวม inclusion/exclusion และ frozen Exam roster ในการสอบที่ตรึงแล้ว |

ภาพก่อนแก้ [Course Import](docs/verification/fe015/before-import.png) · [เปิดตอนเรียน](docs/verification/fe015/before-opening.png)

## A · Faculty-only Course CSV

คณะเป็นข้อมูลบังคับ ภาควิชาเป็นข้อมูลเสริมในฟอร์มเพิ่ม/แก้รายวิชา เมื่อระบุภาควิชาต้องอยู่ในคณะเดียวกัน และการแก้สังกัดต้องรักษาขอบเขต cohort ที่อ้างอิงใน Section เดิม งานย้ายข้อมูลคงสังกัดเดิมที่ resolve ได้ด้วย ID หรือความสัมพันธ์เดิมที่ชัดเจน ใช้ชื่อ legacy เป็นหลักฐานและเลี่ยงการกำหนดภาควิชาเริ่มต้นให้รายวิชาที่ไม่มีภาควิชา

CSV คง `courseCode,courseName`, UTF-8/BOM, ขนาดไม่เกิน 10 MB, quoted fields และรหัสเป็น string ตรวจ normalized code ทั้ง Catalog ครอบคลุมคณะอื่นและรายวิชาปิดใช้งาน เปรียบเทียบรหัส ชื่อ และคณะที่ส่งมา จัดกลุ่มเป็น new, matching, duplicate, conflict หรือ invalid และใช้ batch validation เดิม ภาควิชาที่ไฟล์ไม่ได้ระบุไม่เป็นเหตุให้ชนกับรายการเดิมที่ตรงกัน หน้าผลหลังยืนยันอ่านจำนวนจาก commit จริง [ภาพนำเข้าเฉพาะคณะ](docs/verification/fe015/faculty-only-import.png)

## B · Academic period

- ค่ากลาง พ.ศ. เป็นตัวเลขเต็ม ค่าเริ่มต้นของ demo คือ 2569 ตัวเลือกเพิ่มปีถัดไปโดยอัตโนมัติ รวมช่วงย้อนหลังสามปีและปีที่พบจริงจาก plans และ Sections รวมถึงปีที่จะวางแผนเพิ่มเติมที่ Admin เลือก
- ในแท็บ **รายวิชาที่เปิดสอน → ตั้งปีการศึกษา** Admin ที่ active บันทึกปีปัจจุบันและปีวางแผนเพิ่มเติมได้ ใส่ปีวางแผนเพิ่มเติมที่มากกว่าปีปัจจุบัน หรือเว้นว่างเพื่อใช้ชุดปีที่คำนวณตามปกติ ระบบบันทึก `securelab_current_academic_year` และ `securelab_planning_academic_year` ด้วย redo journal
- กรณีทดสอบเลื่อนค่ากลางเป็น 2570 ได้ 2571 เพิ่มโดยอัตโนมัติ และเปิด Section ในปีวางแผน 2576 ได้ โดยปีปัจจุบันยังเท่ากับ 2570 ปีเดิม 2555/2568 และแผน 2574 ยังอยู่ในตัวเลือก วันเปลี่ยนเป็น 1 มกราคมตามเวลาจำลองไม่เปลี่ยนค่ากลาง
- ใช้ภาคเรียนที่ 1, ภาคเรียนที่ 2, ภาคฤดูร้อน ผ่าน shared options และ formatter สำหรับ Admin, Teacher และข้อมูลการสอบของ Student การเขียนแผนและ Section ใหม่ปฏิเสธค่าภาคเรียนอื่น เก็บค่าผิดมาตรฐานที่พบใน fixture legacy ไว้ตามเดิมเพื่อดูย้อนหลัง
- การคำนวณชั้นปียังอ่านปีเข้าศึกษาที่บันทึกไว้และปีการศึกษาปัจจุบัน [ภาพตั้งปี](docs/verification/fe015/academic-period-settings.png)

## C · Teacher-first Open New Section

Wizard ใช้หกขั้น **ภาคการศึกษา → อาจารย์หลัก → รายวิชา → จำนวนและหมายเลข → อาจารย์ร่วม → ตรวจสอบ** ค้นหาผู้สอนตามชื่อหรืออีเมล ค้นหารายวิชาตามรหัสหรือชื่อ และนำรายวิชาออกจาก draft ได้ ก่อนยืนยันยังไม่มีการเขียน Catalog ผู้สอนร่วมสามารถใช้ชุดเดียวกันทุกตอนเรียนของวิชานั้นแล้วแก้รายตอนเรียนได้

หมายเลขเริ่มจากเลขสูงสุดของ Course และ period ที่เลือกบวกหนึ่ง ทุก Section ใช้ stable ID ใหม่จาก identity service คำสั่งตรวจ Course, period, Teacher, จำนวน และหมายเลขทั้งกับ Catalog และรายการใน batch ก่อน commit ผ่าน snapshot และ redo journal เดียวกัน Section ใหม่มีผลใน Offering selector เดิมตาม period ที่ใช้ร่วมกับ `plannedTerms` เมื่อมีแผนเดิม สรุปแสดงจำนวน Section ทั้งหมด อาจารย์ที่มอบหมายแบบไม่ซ้ำ และสัดส่วนจัดรายชื่อแล้ว/ค้างอยู่

ตัวอย่างจากการทดสอบเลือก CS301 สองตอนเรียนและ QA999 หนึ่งตอนเรียน CS301 มีหมายเลข 1 และ 2 อยู่แล้ว ระบบเสนอ 3 และ 4 จากนั้นแก้ 4 เป็น 7 และตั้งผู้สอนร่วมเฉพาะตอนเรียน 3 หลังยืนยันเพิ่ม 3 Section โดยไม่เพิ่ม Course Master และคงข้อมูลสอบเดิม
[ภาพกำหนดผู้สอนร่วม](docs/verification/fe015/co-teacher-configuration.png) · [ภาพก่อนยืนยัน](docs/verification/fe015/batch-preview.png) · [ภาพสรุปแผนเปิดสอน](docs/verification/fe015/offering-progress.png)

## D · Deferred roster และความเข้ากันได้

- Section ที่สร้างใหม่เขียนสถานะ `pending` พร้อม roster ว่าง หน้า Section แสดง **ยังไม่ได้จัดรายชื่อ** และ **จัดรายชื่อแล้ว** แยกจากจำนวนคนที่คำนวณจริง Admin ใช้เมนู ⋮ **จัดการรายชื่อนักศึกษา** เพื่อกำหนด cohort และข้อยกเว้นรายคน บันทึก roster ว่างได้เมื่อยืนยันตั้งค่าจริง จึงแสดง **จัดรายชื่อแล้ว · 0 คน** ได้
- Faculty-only Course เลือก Major ในภาควิชาที่ใช้งานภายใต้คณะนั้น ส่วน Course ที่มี Department ยังคงจำกัด Major ตามภาควิชาเดิม หากไม่จำกัด Class Group ก็ยังหมายถึงทั้ง Major และปีที่เข้าศึกษาที่ระบุ ตรวจ cohort ชนกันและ effective Student membership ซ้ำใน period เดียวกัน
- `pending` ยังอยู่ใน Teacher projection แต่ไม่ให้สิทธิ์ Student Course หรือ Exam เมื่อบันทึก cohort ที่ตรง นักศึกษาจึงเห็นรอบสอบที่ใช้ตอนเรียนนี้ใน UI ตัวสร้างข้อสอบเดิมตรวจจำนวนผู้มีสิทธิ์จริงต่อไป
- Migration infer `configured` จาก cohort หรือรายการเพิ่ม/ยกเว้นเดิม เก็บ legacy ที่ไม่มีหลักฐานการจัดรายชื่อไว้เป็นกรณีสถานะไม่ชัดเจน หน้าจอแสดงว่ายังไม่ได้จัดรายชื่อ และคง frozen roster ที่ตรวจอ้างอิง canonical Section ได้ การแก้ roster ตรึง membership ของการสอบที่เกี่ยวข้องตามกฎเดิมผ่าน journal เดียวกับการบันทึก Section
- คง schema วิชาการ 7 เพราะค่าปีเป็น settings key เพิ่มแบบ optional และ roster lifecycle อ่านย้อนหลังได้ ทดสอบ persisted demo รุ่นเก่า, replay journal, การ hydrate ซ้ำ, ประวัติข้อสอบ และ IndexedDB เดิม [ภาพจัดรายชื่อภายหลัง](docs/verification/fe015/deferred-roster.png)

## Functional Acceptance

| รายการ | ผล | หลักฐาน |
| --- | --- | --- |
| FA-01 | PASS | นำเข้าเลข `00155` โดยเลือกคณะที่ไม่มีภาควิชา |
| FA-02 | PASS | เทียบข้ามคณะและสถานะ เก็บ Department กับ ID ของรายการเดิม และนำเข้าซ้ำเพิ่ม 0 |
| FA-03 | PASS | พบปีปัจจุบัน ปีเก่า ปีถัดไป และสร้างตอนเรียนในปีวางแผนเพิ่มเติมโดยไม่เลื่อนปีปัจจุบัน |
| FA-04 | PASS | ตัวเลือกภาคเรียนสามค่า และ domain commands ปฏิเสธค่าที่ไม่รองรับ |
| FA-05 | PASS | ค้นอาจารย์หลักด้วยอีเมล เลือกบัญชี active และใช้ stable ID |
| FA-06 | PASS | ค้นจากชื่อ/รหัส เพิ่มสอง Course ลบออกแล้วเพิ่มคืน และกันการเลือกซ้ำ |
| FA-07 | PASS | ตั้ง CS301 สองตอนเรียนและ QA999 หนึ่งตอนเรียน |
| FA-08 | PASS | หมายเลขแนะนำ 3/4 หลัง 1/2 แก้เป็น 7 ได้ และ preview ปฏิเสธเลขชน |
| FA-09 | PASS | กำหนดผู้สอนร่วมทุกตอนเรียนแล้วปรับรายตอนเรียน ตรวจ duplicate/primary-as-co ใน domain |
| FA-10 | PASS | ตรวจ preview และยกเลิกแล้ว Catalog เท่าเดิม |
| FA-11 | PASS | ยืนยัน 3 ตอนเรียน ใช้ Section IDs ไม่ซ้ำและ period ถูกต้อง |
| FA-12 | PASS | ไม่มีขั้นบังคับเลือก Student/Cohort และ Section ใหม่มีสถานะ pending |
| FA-13 | PASS | Student ไม่เห็น Exam ที่อ้างถึง pending ทั้งใน UI และแม้มี snapshot จำลองที่ไม่สอดคล้องกัน |
| FA-14 | PASS | เปิดเมนูจัดรายชื่อ กำหนดกลุ่ม INET-DE-RA และตรวจ inclusion/exclusion ใน domain |
| FA-15 | PASS | ตรวจ pending → configured 0 คน → configured ที่มีผู้เข้าเรียน |
| FA-16 | PASS | ตรวจ progress ใน Offering จาก Sections จริงและนับอาจารย์โดยไม่ซ้ำ |
| FA-17 | PASS | Stable IDs, สังกัด, co-teacher และข้อมูลข้อสอบเดิมคงอยู่ ข้อมูล legacy เพิ่มเฉพาะ roster status ที่อนุมานได้ |
| FA-18 | PASS | ครูเห็นวิชาที่ได้รับมอบหมาย Student เห็นรอบสอบหลังจัดรายชื่อ และ regression สร้างสอบผ่าน |
| FA-19 | PASS | ตรวจ reload หลัง import, batch และ roster รวมถึงค่าปีและ stable IDs |
| FA-20 | PASS | ตรวจหมายเลขชน ครู/วิชาใช้ไม่ได้ stale preview, quota, journal replay และ persisted demo migration |

## การตรวจสอบและ fingerprints

| คำสั่ง | ผล |
| --- | --- |
| `npm.cmd run test:<suite>` จาก `package.json` ครบ 20 domain scripts | 258/258 ผ่าน · 0 fail, 0 skipped |
| `npm.cmd run test:e2e -- e2e/teachingAssignment.spec.ts e2e/courseImport.spec.ts e2e/fe01.spec.ts --workers=3` | รอบ targeted ผ่าน 21/21 ก่อนตรวจ regression รอบส่งมอบ |
| `npm.cmd run test:e2e -- --workers=3` รอบส่งมอบ 1 | 69/69 ผ่าน · 148.6 วินาที |
| `npm.cmd run test:e2e -- --workers=3` รอบส่งมอบ 2 | 69/69 ผ่าน · 151.9 วินาที |
| `npm.cmd run lint`, `npm.cmd run check:persistence`, `npm.cmd run build`, `git diff --check` | ผ่านทั้งหมด |
| `npm.cmd audit` และ `npm.cmd audit --omit=dev` | exit 0 และพบ 0 vulnerabilities ทั้งสองคำสั่ง |

ทั้งสองรอบส่งมอบใช้ Chromium 3 workers, retries 0, skipped 0 และ Frontend fingerprint เดียวกัน Domain scripts ได้แก่ academic, auth, courses, monitoring, exam-status, demo-time, student-demo, file-preview, archive-preview, final-confirmation, prepared-files, student-navigation, exam-wizard, exam-management, exam-detail, exam-roster, rooms, exam-commands, audit และ persistence

รอบพัฒนาพบ selector ของ year/semester ที่อ่านชื่อไม่ชัด จึงกำหนด accessible names ใน shared selector และรันทวน อีกกรณี E2E migration เดิมคาดว่า Course records ต้องเท่ากับ snapshot เดิมทุก key จึงเพิ่ม expectation ให้ตรวจ Course และ Section เดิมทั้ง record พร้อม `rosterStatus: configured` ที่อนุมานได้ และตรวจซ้ำหลัง reload โดยยังเทียบ Exam, seat, submission และ violation กับข้อมูลต้นฉบับครบ มีคำเตือน runner เรื่อง `NO_COLOR/FORCE_COLOR`, Vite chunks เกิน 500 kB และ Git line-ending normalization เก็บผลรายคำสั่งไว้ใน `%TEMP%\securelab-fe015`

- Frontend fingerprint ก่อนและหลังการรันส่งมอบทั้งสองรอบ `1DCFB0F94FB83C89F5A08B5912A44758E5861EDC8762C691149A26217D345440` ตรวจในขอบเขต `src/`, `e2e/`, manifest, lockfile และไฟล์ config ตามวิธีเดียวกับ FE-01.4
- Backend fingerprint ก่อนและหลังตรง WP21 `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` ไม่มี diff ใน `backend/` และไม่พบ listener ของ WP21 ที่พอร์ต 18080/15432 งาน Backend ยัง ON_HOLD
- Frontend ที่ `localhost:3000` ตอบ HTTP 200 และผ่าน smoke test บน Chromium context แยก โดยชั้นปีของนักศึกษาจำลองปีเข้าศึกษา 2567 เปลี่ยนจาก 3 เป็น 4 หลัง Admin เปลี่ยนปีปัจจุบันจาก 2569 เป็น 2570 และยังคงถูกต้องหลัง reload
- ตรวจ flow ที่ viewport 390 px ผ่านหน้าจริง ไม่มี horizontal overflow ในขั้นหมายเลขตอนเรียน และกด Escape ปิดกล่องได้ [ภาพบนมือถือ](docs/verification/fe015/mobile-opening.png)


ไฟล์หลักที่เปลี่ยนอยู่ใน `src/components/admin/` กลุ่ม Catalog, period, teaching assignment และ roster, `src/context/AppContext.tsx`, `src/services/courseState.ts`, `courseImport.ts`, `teachingAssignment.ts`, `browserPersistence.ts`, `sectionIdentity.ts`, `src/utils/academicPeriod.ts` และ `src/types/` ปรับการแสดงภาคเรียนใน Teacher screens เดิม รวมทั้ง tests และ README ผลต่อ target Backend อยู่ใน [บันทึกผลต่อสถาปัตยกรรม](SECURELAB_FE01_5_BACKEND_ARCHITECTURE_IMPACT.md)

## ข้อจำกัดและการตรวจรับโดยเจ้าของ

- กล่องเปิดตอนเรียนจำกัดครั้งละ 500 ตอนเรียนเพื่อคุมจำนวนฟอร์มและข้อมูลที่เขียนใน LocalStorage สามารถแบ่งเป็นหลายชุดได้ ส่วนหมายเลขตอนเรียนยังใช้จำนวนเต็มบวก
- ไม่มีนโยบายปฏิทินสถาบันสำหรับเลื่อนปีอัตโนมัติ ผู้ดูแลระบบกำหนดค่ากลางเอง ผลทั้งหมดใช้ browser context แยกและข้อมูลจำลอง เจ้าของยังไม่ได้ตรวจใน browser profile ที่มีข้อมูลจริง
- เปิด [Frontend](http://localhost:3000/) แล้วตรวจใน **จัดการรายวิชาและตอนเรียน** โดยลองดาวน์โหลดตัวอย่างและนำเข้า CSV ที่มีทั้งวิชาเดิมและใหม่ ตรวจปีปัจจุบันและปีวางแผน เปิดตอนเรียนจากหลายวิชา และใช้เมนู **จัดการรายชื่อนักศึกษา** ตรวจการเปลี่ยนสถานะก่อนส่งผลตรวจรับ

## Mandatory Acceptance Gates

| Gate | ผล |
| --- | --- |
| `FACULTY_ONLY_COURSE_IMPORT_VERIFIED` | YES |
| `COURSE_DUPLICATE_PREVENTION_PRESERVED` | YES |
| `EXISTING_COURSE_AFFILIATIONS_PRESERVED` | YES |
| `ACADEMIC_YEAR_OPTIONS_GENERATED` | YES |
| `FUTURE_ACADEMIC_YEAR_PLANNING_SUPPORTED` | YES |
| `CANONICAL_ACADEMIC_YEAR_PRESERVED` | YES |
| `EXACT_THREE_SEMESTER_OPTIONS_VERIFIED` | YES |
| `SEARCHABLE_TEACHER_SELECTION_VERIFIED` | YES |
| `SEARCHABLE_MULTI_COURSE_SELECTION_VERIFIED` | YES |
| `MULTIPLE_SECTIONS_PER_COURSE_VERIFIED` | YES |
| `SECTION_NUMBER_UNIQUENESS_PRESERVED` | YES |
| `OPTIONAL_CO_TEACHERS_VERIFIED` | YES |
| `PER_SECTION_TEACHER_ASSIGNMENT_VERIFIED` | YES |
| `BATCH_SECTION_PREVIEW_VERIFIED` | YES |
| `BATCH_SECTION_CREATION_VERIFIED` | YES |
| `BATCH_PERSISTENCE_FAILURE_HANDLED` | YES |
| `SECTION_CREATION_WITHOUT_STUDENTS_VERIFIED` | YES |
| `ROSTER_PENDING_STATE_VERIFIED` | YES |
| `ROSTER_CONFIGURED_EMPTY_STATE_VERIFIED` | YES |
| `DEFERRED_STUDENT_ASSIGNMENT_VERIFIED` | YES |
| `PENDING_ROSTER_STUDENT_ACCESS_DENIED` | YES |
| `STUDENT_ROSTER_COUNTS_VERIFIED` | YES |
| `COURSE_OFFERING_ROSTER_PROGRESS_VERIFIED` | YES |
| `EXISTING_COHORT_SEMANTICS_PRESERVED` | YES |
| `HISTORICAL_EXAM_REFERENCES_PRESERVED` | YES |
| `CROSS_ROLE_COMPATIBILITY_VERIFIED` | YES |
| `MIGRATION_AND_RELOAD_VERIFIED` | YES |
| `ALL_20_FUNCTIONAL_ACCEPTANCE_ITEMS_PASSED` | YES |
| `FRONTEND_DOMAIN_REGRESSION_PASSED` | YES |
| `TWO_CONSECUTIVE_E2E_RUNS_PASSED` | YES |
| `FRONTEND_BUILD_PASSED` | YES |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES |
| `FE01_5_TECHNICAL_ACCEPTANCE_RECOMMENDED` | YES |
| `OWNER_FE01_5_ACCEPTANCE` | NOT_RUN |

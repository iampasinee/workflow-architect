# SecureLab FE-01.1 — การย้ายข้อมูลวิชาการเดโมที่บันทึกไว้

## สาเหตุและขอบเขต

FE-01 เปลี่ยน `createInitialAcademicState()` ซึ่งเป็น fallback เมื่อไม่มี `securelab_academic_state` เท่านั้น การ hydrate แท็บเดิมใช้ LocalStorage ก่อน และ migration เดิม normalize schema 5 โดยคง Departments, Majors และ Class Groups ไว้ การเปิดหน้าเดิมจึงได้จำนวนจาก canonical state เก่าใน summary cards และ tab counters แม้ Vite จะโหลดโค้ดใหม่แล้ว Legacy lookup สนับสนุนการอ่านข้อมูลเดิมและยังมีหน้าที่นั้นหลังแก้ไข

ทำซ้ำจาก source `3f7c6d78e6726d2aa1a4e2bf6a5e4710f473385f` ที่พอร์ตทดสอบ 43122 แล้วบันทึกค่าที่ frontend เขียนจริงจาก Chromium context แยก ชุดก่อน FE-01 ที่ทำซ้ำมี **1 คณะ / 3 ภาควิชา / 5 สาขา / 10 กลุ่มเรียน** ภาพของเจ้าของแสดง 9 กลุ่มเรียน จึงใช้ข้อมูลแต่ละ record กับ reference ในการตัดสินใจและไม่ใช้จำนวนกลุ่มเป็นเงื่อนไข migration [fixture](e2e/fixtures/pre-fe01-demo.json) · [Student/Teacher demo snapshot](src/data/legacyAcademicDemo.json)

## Academic inventory และ mappings

| ID เดิมหรือ ID ใหม่ | ต้นฉบับ | การดำเนินการใน known demo ที่ยืนยันได้ |
| --- | --- | --- |
| `faculty-001` | FAC01 · คณะเทคโนโลยีและการจัดการอุตสาหกรรม | คง ID และชื่อ FAC01 เป็นรหัสภายในตัวอย่าง |
| `department_it` | IT · ภาควิชาเทคโนโลยีสารสนเทศ | คง ID และชื่อ |
| `prog_002` | IT · สาขาวิชาเทคโนโลยีสารสนเทศ | คงเดิม ภาควิชา IT และสาขา IT อยู่คนละ namespace |
| `program_iti` | ไม่มี | เพิ่ม ITI · สาขาวิชาเทคโนโลยีสารสนเทศ (ต่อเนื่อง) ภายใต้ IT |
| `program_ine` | INE · สาขาวิชาวิศวกรรมเครือข่ายและความปลอดภัย | คง ID และแก้เป็น สาขาวิชาวิศวกรรมสารสนเทศและเครือข่าย |
| `program_inet` | INET · สาขาวิชาวิศวกรรมสารสนเทศและเครือข่าย | คง ID และแก้เป็น สาขาวิชาวิศวกรรมสารสนเทศและเครือข่าย (เทียบโอน) |
| `program_itt` | ไม่มี | เพิ่ม ITT · สาขาวิชาเทคโนโลยีสารสนเทศ (เทียบโอน) ภายใต้ IT |
| `dep_002`, `prog_003` | DEP02 · ภาควิชาวิศวกรรมอุตสาหการ และ IE · สาขาวิชาวิศวกรรมอุตสาหการ | เอาออกเมื่อยังตรงต้นฉบับและตรวจแล้วว่าไม่มี reference เหลือ |
| `dep_003`, `prog_004` | DEP03 · ภาควิชาวิทยาการคอมพิวเตอร์ และ CS · สาขาวิชาวิทยาการคอมพิวเตอร์ | เอาออกตามเงื่อนไขเดียวกันหลังแก้ references ที่ยืนยันได้ |

ทุกสาขาเป้าหมายอยู่ภายใต้ `department_it` ไม่มี mapping สำหรับ IE → ITI หรือ CS → ITT

### กลุ่มเรียนและ sequence history

| Stable ID | สาขาและปี | Group code | ผลใน fixture |
| --- | --- | --- | --- |
| `group_inet_de_ra` | INET 2567 | INET-DE-RA | คงไว้ |
| `group_inet_de_rb` | INET 2567 | INET-DE-RB | คงไว้ |
| `group_ine_de_ra` | INE 2567 | INE-DE-RA | คงไว้ |
| `group_ine_de_rb` | INE 2567 | INE-DE-RB | คงไว้ |
| `group_ine_de_rc` | INE 2567 | INE-DE-RC | คงไว้ |
| `group_005` | IT 2568 | IT-DE-RA | คงไว้และรับ `std_0003` ตาม mapping ของ FE-01 |
| `group_006` | IT 2567 | IT-DE-RB | คงไว้ |
| `group_007` | IE 2568 | IE-DE-RA | เอาออกเมื่อไม่มี reference เหลือ |
| `group_008` | CS 2568 | CS-DE-2A | เอาออกหลังย้าย reference ของ synthetic Student ที่ยืนยันได้ |
| `group_009` | CS 2567 | CS-DE-3A | เอาออกเมื่อไม่มี reference เหลือ |

ก่อนเอาออกตรวจ Student และ Section cohort รวมถึง draft references ประวัติ sequence counters ยังอยู่ และ legacy aliases `group_001` ถึง `group_004` ยังชี้ไปที่กลุ่ม INET เดิม กลุ่มจริงหลังย้ายมี 7 กลุ่มตามข้อมูลที่คงไว้

## Reference inventory ก่อนและหลัง

| แหล่งอ้างอิง | ก่อน | ผลหลัง |
| --- | --- | --- |
| Student Master | `std_0003` อยู่ `prog_004` / `group_008` ปี 2568 | อยู่ `prog_002` / `group_005` ปี 2568 คง `std_0003` และสถานะระงับ |
| Teacher | `tch_0002` อ้างถึง `dep_003` | ย้ายสังกัดไป `department_it` ตาม fresh seed เฉพาะ record ที่ตรงต้นฉบับ คง Teacher ID และ assignment |
| Mock Accounts | อีเมลของบัญชีเดโมและ Master หลายรายต่างกัน | เทียบ ID, role, subjectId และอีเมลเดิมที่รู้จักก่อนย้าย คง credential, registration และ face state ของบัญชีที่ยืนยันได้ |
| Class Groups | `group_007`, `group_008`, `group_009` ผูกกับ IE/CS | เอาออกเฉพาะกลุ่มที่ตรงต้นฉบับและไม่มีการอ้างอิง |
| Course ownership, Section cohorts และ includes/excludes | ชุดปกติใช้ภาค IT และ cohorts INE/INET | ค่าเดิมโดยไม่เขียนทับ มีการตรวจ source IDs และค่ารหัส/ชื่อเดิมใน protected collections |
| Exam drafts, ExamSession และ roster snapshots | Snapshot เดโมไม่มี draft ที่ชี้ไปยังกลุ่มที่ถูกเอาออก | คง read/write contracts เดิม และเพิ่ม negative test ให้ draft ที่อ้าง IE ทำให้ IE และภาคต้นสังกัดยังอยู่ |
| Seat Assignments, Submissions และ Audit/Violations | ผูกกับ Exam และ Student IDs เดิม รวม historical filenames | คง IDs, เนื้อหาประวัติ, ชื่อไฟล์ และ storage references ไม่แก้ IndexedDB |
| Derived UI selectors | อ่าน catalog schema 5 | อ่าน catalog canonical หลัง commit ไม่มี UI whitelist หรือการซ่อนแถว |

### Student identities ใน existing demo

ตรวจ Master ทั้ง record กับหลักฐาน synthetic เดิม และใช้ code/email/admissionYear ที่ตรงกับ FE-01 สำหรับ 22 records ที่ตรวจผ่าน คง internal ID ทุกตัว `std_0001` ใช้รหัส `6701011500167` และ `std_0002` ใช้ `6710123457` ส่วน `std_0003` ใช้ `6810123458` ตามปีของ cohort ตัวอย่างที่ลงทะเบียนแล้วล็อกอินด้วยบัญชี mock ID เดิมหลังเปลี่ยนอีเมลไปตาม Student Code ใหม่ กลไกนี้เป็น migration เฉพาะ known-demo ไม่มีการเปลี่ยนกฎ identity ของฟอร์ม Admin หาก Master หรือบัญชีไม่ตรงหลักฐานหรือชนกัน จะคงข้อมูลเดิมไว้

## Version และ recovery

Schema **5 → 6** ทำงานหลัง replay journal เดิมและก่อน AppContext hydrate ใช้ full-record comparison กับ seed ต้นฉบับ ตรวจ references ก่อนเอาแต่ละ record ออก และคง stable IDs ของ record ที่เหลือ Versions 1–4 ผ่านตัว normalize ไป schema 5 ก่อน แล้วใช้การย้ายเดโมเมื่อเปิดครั้งถัดไป

บันทึก original snapshots ที่ได้รับผลใน `securelab_migration_originals_v1` ภายใต้ key `fe011:` สำหรับบัญชีเก็บเฉพาะ ID และอีเมลเดิมโดยไม่ทำสำเนารหัสผ่านเพิ่ม เขียน version 6 ใน redo journal เดียวกับการเปลี่ยน catalog และ references การทดสอบขัดจังหวะ write เห็น recovery UI ขณะที่ version ยังเป็น 5 เมื่อแก้การขัดข้องและ reload journal replay สำเร็จ หลัง migration และ reload ค่า schema, academic และ Student IDs เท่าเดิม ไม่มีการล้าง storage

## ผล runtime และภาพหน้าจอ

- Fresh context และ existing schema 5 ที่บันทึกจากโค้ดเดิมให้ผล **1 คณะ / 1 ภาควิชา / 5 สาขา** เหมือนกันหลัง upgrade และ reload ตรวจทั้ง stored values, summary cards, tab counts, ชื่อ Major และ Department table
- Fixture ที่มี Faculty, Department, Major และ Student ที่สร้างเอง พร้อม Major เก่าที่มีคนแก้และถูกอ้างถึง ยังเก็บ record เหล่านั้นไว้ UI แสดง ID ที่ต้องตรวจสอบและยังเพิ่ม Faculty ได้
- Chromium ตรวจ Mock Login ด้วย account ที่ย้ายมา รหัสผ่านเดิมและ `verified_mock` เดิม เข้าขั้นกติกาสอบได้ รวมถึงตรวจ Student ที่มี Master เดิมสามารถเริ่ม registration และ Teacher เห็นรายวิชาที่ได้รับมอบหมาย
- ตรวจตัวเลือกบนพอร์ต 3000 หลังย้ายข้อมูลจริงใน Chromium context แยกครบ 6 จุด ได้แก่ Student Editor, Student Import, Teacher Editor, Course Editor, Section Assignment และ Academic Structure Wizard ตัวเลือกภาควิชาที่ตรวจมีเฉพาะ IT ส่วน Student Editor และ Import แสดงครบ 5 สาขา ตัวเลือก cohort ของ Section มี ITT และไม่มี IE [ทะเบียนทดสอบ](e2e/academicMigration.spec.ts)

[ภาพก่อนย้ายจากโค้ดเดิม](docs/verification/fe011-academic-before.png) · [ภาพหลังย้ายและ reload ที่พอร์ต 3000](docs/verification/fe011-academic-after.png)

## ผลตรวจ regression

Domain baseline ของ FE-01 คือ 247 tests ผ่านทั้งชุด รอบนี้ผ่าน **248/248** ใน 20 คำสั่ง โดยเพิ่มหนึ่งเคสใน `test:persistence` ทุกคำสั่ง exit 0, fail 0, skip 0

| คำสั่ง npm.cmd run | Pass | คำสั่ง npm.cmd run | Pass |
| --- | ---: | --- | ---: |
| `test:academic` | 27 | `test:auth` | 23 |
| `test:courses` | 50 | `test:monitoring` | 13 |
| `test:exam-status` | 5 | `test:demo-time` | 5 |
| `test:student-demo` | 4 | `test:file-preview` | 11 |
| `test:archive-preview` | 9 | `test:final-confirmation` | 2 |
| `test:prepared-files` | 3 | `test:student-navigation` | 3 |
| `test:exam-wizard` | 18 | `test:exam-management` | 12 |
| `test:exam-detail` | 6 | `test:exam-roster` | 9 |
| `test:rooms` | 28 | `test:exam-commands` | 8 |
| `test:audit` | 2 | `test:persistence` | 10 |

- `npm.cmd run test:e2e -- e2e/academicMigration.spec.ts` ผ่าน 4/4 หลังแก้ JSON import attribute และปรับ locator ให้ตรวจค่าการ์ดที่ถูกต้องโดยตรง
- `npm.cmd run test:e2e` สองรอบต่อเนื่องผ่าน **46/46 ทั้งสองรอบ** จาก baseline 42 ใช้ 4 workers, 0 retries, 0 failures, 0 skips, exit 0 รอบละ 1.6 นาที
- `npm.cmd run lint`, `npm.cmd run check:persistence`, `npm.cmd run build`, `npm.cmd audit`, `npm.cmd audit --omit=dev` และ `git diff --check` ผ่าน exit 0 ทั้งสอง audits พบ 0 vulnerabilities มีคำเตือน bundle chunk เกิน 500 kB, normalization LF/CRLF บน Windows และคำเตือนตัวแปรสีของ Playwright
- Frontend SHA-256 ตามวิธี WP21 สำหรับ revision สุดท้าย `6233A093E58C16F672E8534FB46ABD4E68D81DBD36DFDF5ACA95EB212A69AB59`
- Backend SHA-256 `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` ตรง WP21 FastAPI และ PostgreSQL ของ WP21 ยังหยุดอยู่ Vite ตอบ HTTP 200 ที่พอร์ต 3000 และรับการทดสอบผ่าน Chromium profile แยก
- บันทึกการทดสอบอยู่ที่ `%TEMP%\securelab-fe011` ได้แก่ `e2e-1.log`, `e2e-2.log`, `targeted.log`, domain logs และ build log

## วิธีดูผลในเบราว์เซอร์ของเจ้าของ

1. เปิด origin เดิมที่เคยใช้ เช่น [http://localhost:3000](http://localhost:3000) แล้ว reload หน้า หากมีแท็บอื่นของ SecureLab ที่กำลังแก้ข้อมูล ให้ปิดแท็บนั้นก่อน
2. เข้า Admin → **จัดการคณะและกลุ่มเรียน** ตรวจการ์ดและแท็บ **ภาควิชา** กับ **สาขาวิชา** ชุดเดโมเดิมที่ย้ายได้ครบจะแสดง 1/1/5
3. หากมีข้อความเก็บข้อมูลวิชาการเดิม ระบุ ID ที่แสดง ก่อนจะย้ายหรือลบต้องยืนยันว่าจะเก็บ record, ย้าย Student/Teacher/Section หรือจัดการร่างสอบที่อ้างถึงอย่างไร แต่ละ Major และ Class Group ต้องมี mapping ที่ยืนยันได้
4. หากเห็นหน้าการกู้คืน ให้แก้ปัญหาพื้นที่จัดเก็บหรือปิดแท็บที่แก้พร้อมกัน จากนั้นคลิก **โหลดหน้าใหม่** เพื่อ replay journal

ตรวจเฉพาะ Chromium contexts ควบคุม เจ้าของยังต้องตรวจ profile ของตนและยืนยัน acceptance

## Mandatory gates

| Gate | ผล |
| --- | --- |
| `ROOT_CAUSE_CONFIRMED` | YES |
| `FRESH_SEED_TARGET_VERIFIED` | YES |
| `LEGACY_DEMO_MIGRATION_IMPLEMENTED` | YES |
| `LEGACY_DEMO_MIGRATION_RUNTIME_VERIFIED` | YES |
| `LEGACY_DEMO_FACULTY_COUNT_1_VERIFIED` | YES |
| `LEGACY_DEMO_DEPARTMENT_COUNT_1_VERIFIED` | YES |
| `LEGACY_DEMO_MAJOR_COUNT_5_VERIFIED` | YES |
| `EXACT_REQUIRED_MAJOR_NAMES_VERIFIED` | YES |
| `ALL_TARGET_MAJORS_BELONG_TO_IT_DEPARTMENT` | YES |
| `OBSOLETE_DEMO_ENTITIES_SAFELY_RETIRED` | YES |
| `CLASS_GROUP_REFERENCES_PRESERVED` | YES |
| `STUDENT_IDENTITY_REFERENCES_PRESERVED` | YES |
| `USER_CREATED_DATA_PRESERVED` | YES |
| `USER_MODIFIED_DATA_PRESERVED` | YES |
| `REGISTERED_ACCOUNTS_PRESERVED` | YES |
| `HISTORICAL_EXAM_REFERENCES_PRESERVED` | YES |
| `MIGRATION_IDEMPOTENCY_VERIFIED` | YES |
| `MIGRATION_RELOAD_PERSISTENCE_VERIFIED` | YES |
| `MIGRATION_FAILURE_RECOVERY_VERIFIED` | YES |
| `ACADEMIC_EXPANSION_PRESERVED` | YES |
| `EXISTING_DEMO_STUDENT_CONSISTENCY_VERIFIED` | YES |
| `FRONTEND_DOMAIN_REGRESSION_PASSED` | YES |
| `TWO_CONSECUTIVE_FRONTEND_E2E_RUNS_PASSED` | YES |
| `FRONTEND_BUILD_PASSED` | YES |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES |
| `OWNER_EXISTING_BROWSER_VERIFIED` | NOT_RUN |
| `FE01_1_TECHNICAL_ACCEPTANCE_RECOMMENDED` | YES |
| `OWNER_FE01_ACCEPTANCE` | NOT_RUN |

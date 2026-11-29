# SecureLab FE-01.2 — ชื่อสาขาและตารางจัดการนักศึกษา

## สรุป

FE-01.2 ปรับชื่อสาขาใน seed และข้อมูลเดโมเดิม แยกสถานะนักศึกษาออกเป็นสามคอลัมน์ และย้ายการดำเนินการเดิมเข้าเมนู ⋮ ใช้ AppContext, Mock Account และ Modal เดิม

## ชื่อสาขาและ Stable ID

| รหัส | ID | ก่อน FE-01.2 | หลัง FE-01.2 |
| --- | --- | --- | --- |
| IT | `prog_002` | สาขาวิชาเทคโนโลยีสารสนเทศ | สาขาวิชาเทคโนโลยีสารสนเทศ |
| ITI | `program_iti` | สาขาวิชาเทคโนโลยีสารสนเทศ (ต่อเนื่อง) | สาขาวิชาเทคโนโลยีสารสนเทศ |
| INE | `program_ine` | สาขาวิชาวิศวกรรมสารสนเทศและเครือข่าย | สาขาวิชาวิศวกรรมสารสนเทศและเครือข่าย |
| INET | `program_inet` | สาขาวิชาวิศวกรรมสารสนเทศและเครือข่าย (เทียบโอน) | สาขาวิชาวิศวกรรมสารสนเทศและเครือข่าย |
| ITT | `program_itt` | สาขาวิชาเทคโนโลยีสารสนเทศ (เทียบโอน) | สาขาวิชาเทคโนโลยีสารสนเทศ |

ทั้งห้ารายการคงความสัมพันธ์กับ `department_it` และคง ID กับรหัสเดิม ระบบตรวจความซ้ำของรหัสในภาควิชาเดียวกัน และรองรับชื่อที่ซ้ำกันตามนโยบายใหม่ ตัวเลือกในแบบฟอร์ม Admin, Academic Wizard, Course และ Section ใช้รูปแบบ `รหัส — ชื่อสาขาวิชา` โดยเก็บ ID เป็นค่าตัวเลือก ตัวแก้ legacy reference ใช้ ID หรือ Code ที่ยืนยันได้ก่อนและเก็บหลักฐานชื่อเดิมเมื่อระบุสาขาไม่ได้อย่างชัดเจน

### Schema 7

หลัง replay redo journal และ migration FE-01.1 แอปตรวจ record ของ ITI, INET และ ITT ใน schema 6 โดยเทียบ ID, Code, parent, ชื่อเดิม และ metadata กับ snapshot เดโม หากตรงทั้งหมดจึงเขียนเฉพาะชื่อใหม่และ version 7 ผ่าน journal เดียวกัน หาก record ถูกแก้เอง แอปคงไว้ แม้ยังมีคำต่อท้ายในชื่อ เก็บข้อมูล academic ก่อนเขียนไว้ภายใต้ `fe012:securelab_academic_state` ใน `securelab_migration_originals_v1`

Chromium ทดสอบทั้ง fresh seed, schema 6 จาก FE-01.1 และ path ย้อนจาก schema 5 ค่าที่บันทึกของ Student, Teacher, Course, Exam, Seat Assignment, Submission, Mock Account และ Audit ใน scenario schema 6 ถูกเทียบก่อนและหลังแบบ byte-for-byte และตรวจ Class Group links แยกต่างหาก ทดสอบ reload และ replay หลังขัดจังหวะการเขียนด้วย ชื่อซ้ำแบบไม่มีหลักฐาน ID หรือ Code ยังคงไม่ถูกผูกกับสาขาโดยคาดเดา [schema 6 fixture](e2e/fixtures/fe011-academic.json)

## ตารางและเมนูของนักศึกษา

- **สถานะ** แสดง lifecycle ของ Student Master เช่น ปกติ ถูกระงับ และพ้นสภาพ
- **การลงทะเบียน** แสดงผลจาก Mock Account
- **การลงทะเบียนใบหน้า** แสดงจาก `verified_mock` มีข้อความกำกับว่าเป็นการจำลองใต้หัวข้อจัดการข้อมูลนักศึกษา

ป้ายสถานะปกติ/ลงทะเบียนแล้วเป็นเขียว สถานะที่ถูกระงับหรือพ้นสภาพเป็นแดง และยังไม่ลงทะเบียนเป็นเทากลาง คงข้อมูลรหัส ชื่อ อีเมล สาขา ปีที่เข้าศึกษา ชั้นปี และกลุ่มเรียน พร้อม search, filters และ pagination

เมนู ⋮ ของแต่ละแถวมีดูรายละเอียด แก้ไขข้อมูล ระงับ/เปิดใช้งาน และลบข้อมูล ปุ่มลบแยกด้วยเส้นและสีแดง ทุก action ใช้ handler, dialog และ guard เดิม เมนูเปิดทีละรายการ ปิดเมื่อเลือก action คลิกข้างนอก หรือกด Escape ใช้ปุ่มลูกศรกับ Home/End เพื่อเปลี่ยนรายการและ Enter เพื่อยืนยัน ใช้ portal เพื่อให้เมนูไม่ถูกตัดด้วยกรอบตาราง คืน focus ให้ปุ่มแถวเดิมเมื่อปิดด้วยคีย์บอร์ด และให้ Modal คืน focus หลังปิด dialog ที่เปิดจากเมนู

ตรวจ viewport 1920, 1440, 1280 และ 390 px ด้วย Chromium โดยตรวจขอบ viewport และ hit test ของเมนู ตารางเลื่อนในกรอบของตัวเองเมื่อพื้นที่แคบ ทั้งหน้าคงอยู่ในขอบจอ

### ภาพใน Chromium context ควบคุม

- [ชื่อสาขาก่อน](docs/verification/fe012-academic-before.png) · [ชื่อสาขาหลัง](docs/verification/fe012-academic-after.png)
- [ตารางนักศึกษาก่อน](docs/verification/fe012-students-before.png) · [ตารางนักศึกษาหลัง](docs/verification/fe012-students-after.png) · [เมนู ⋮](docs/verification/fe012-student-menu.png)

## ไฟล์ที่เปลี่ยนใน FE-01.2

- Academic naming, legacy lookup และ schema upgrade ใน `academicState.ts`, `academicDemoMigration.ts`, `browserPersistence.ts`, `AppContext.tsx` และ `academicYear.ts`
- UI ใน `StudentManagement.tsx`, `RowActionMenu.tsx`, `AcademicCascade.tsx`, `AcademicStructureWizard.tsx` และ `CoursesAndSectionsPage.tsx`
- Domain tests ใน `academicState.test.ts` และ `browserPersistence.test.ts` พร้อม Chromium tests ใน `adminRefinement.spec.ts`, `academicMigration.spec.ts` และ `fe01.spec.ts`
- Schema 6 fixture, ภาพ Chromium ห้าภาพ, README, AGENTS, บันทึกความคืบหน้า และรายงานนี้

ปรับ assertions ที่เดิมคาดหวังคำต่อท้ายและข้อความสถานะแบบรวม ให้ตรวจชื่อที่เจ้าของอนุมัติใหม่และค่าของคอลัมน์ใบหน้าโดยตรง เคสเดิมเกี่ยวกับ identity, permission, migration, enrollment และข้อสอบยังทำงานในชุด regression

## ผลทดสอบและ Backend isolation

| การตรวจ | ผล |
| --- | --- |
| FE-01.1 baseline | Domain 248/248 และ Chromium 46/46 สองรอบ |
| Domain จาก `package.json` ทั้ง 20 คำสั่ง | **250/250** เพิ่ม 2 เคสใน `test:academic` และ `test:persistence` ทุกคำสั่ง exit 0, fail 0, skip 0 |
| `npm.cmd run test:e2e -- e2e/adminRefinement.spec.ts e2e/academicMigration.spec.ts` | 8/8 ผ่าน ก่อนเก็บรายละเอียดระยะคอลัมน์ |
| `npm.cmd run test:e2e` รอบแรกบน final revision | **50/50** ผ่าน 1.8 นาที, exit 0, fail 0, skip 0 |
| `npm.cmd run test:e2e` รอบที่สองบน final revision เดียวกัน | **50/50** ผ่าน 1.7 นาที, exit 0, fail 0, skip 0 |
| `npm.cmd run lint`, `npm.cmd run check:persistence`, `npm.cmd run build`, `git diff --check` | Exit 0 |
| `npm.cmd audit` และ `npm.cmd audit --omit=dev` | Exit 0 และ 0 vulnerabilities ทั้งสองคำสั่ง |

TypeScript ระหว่างพัฒนาแจ้งชนิดของ DOM element ที่ใช้เดินเมนูด้วยคีย์บอร์ด แก้โดยระบุชนิดของ panel แล้วตรวจใหม่ รอบสุดท้ายใช้ Chromium 4 workers, 0 retries บันทึกอยู่ที่ `%TEMP%\securelab-fe012` ใน `targeted.log`, `e2e-2.log`, `e2e-final.log` และรายงานแต่ละคำสั่ง Vite แจ้งคำเตือน chunk เกิน 500 kB, Git แจ้ง LF/CRLF normalization และ Playwright แจ้งคำเตือนตัวแปรสี ตรวจ Academic Structure และ Student Management เพิ่มที่พอร์ต 3000 หลังโหลด schema 6 และเปิดเมนู ไม่พบ application console errors หรือ page errors ใน flow นี้

- Frontend SHA-256 จาก `6233A093E58C16F672E8534FB46ABD4E68D81DBD36DFDF5ACA95EB212A69AB59` เป็น `C082201F3AAFCFA1CA8902910BFCE79375D1DB6EF1A40D011F62EE34288A343B`
- Backend SHA-256 คงเดิม `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` WP21 FastAPI และ PostgreSQL หยุดอยู่ Frontend ตอบ HTTP 200 ที่พอร์ต 3000

## ขอบเขตและวิธีตรวจรับ

เปิด [localhost:3000](http://localhost:3000) ที่ origin ที่เคยใช้แล้ว reload หน้า จากนั้นเข้า Admin → **จัดการคณะและกลุ่มเรียน** เพื่อตรวจชื่อกับรหัสทั้งห้ารายการ และเข้า **จัดการผู้ใช้งาน → นักศึกษา** เพื่อตรวจคอลัมน์สถานะและเมนู ⋮ หากเคยแก้ชื่อหรือข้อมูลสาขาเอง แอปจะคง record นั้นไว้ การตรวจครั้งนี้ใช้เฉพาะข้อมูลสังเคราะห์และ isolated Chromium contexts

## Mandatory acceptance gates

| Gate | ผล |
| --- | --- |
| `REQUIRED_MAJOR_NAMES_UPDATED` | YES |
| `FRESH_SEED_NAMES_VERIFIED` | YES |
| `EXISTING_SCHEMA6_DEMO_NAMES_UPDATED` | YES |
| `MAJOR_CODES_PRESERVED` | YES |
| `MAJOR_STABLE_IDS_PRESERVED` | YES |
| `DUPLICATE_DISPLAY_NAMES_SUPPORTED` | YES |
| `MAJOR_SELECTOR_LABELS_UNAMBIGUOUS` | YES |
| `ACADEMIC_REFERENCES_PRESERVED` | YES |
| `MIGRATION_IDEMPOTENCY_VERIFIED` | YES |
| `MIGRATION_RELOAD_PERSISTENCE_VERIFIED` | YES |
| `STUDENT_OPERATIONAL_STATUS_COLUMN_SEPARATED` | YES |
| `STUDENT_REGISTRATION_STATUS_COLUMN_SEPARATED` | YES |
| `STUDENT_FACE_STATUS_COLUMN_SEPARATED` | YES |
| `EXISTING_STATUS_FILTERS_PRESERVED` | YES |
| `STUDENT_ROW_ACTION_MENU_IMPLEMENTED` | YES |
| `EXISTING_ACTION_BEHAVIOR_PRESERVED` | YES |
| `KEYBOARD_INTERACTION_VERIFIED` | YES |
| `RESPONSIVE_TABLE_LAYOUT_VERIFIED` | YES |
| `FRONTEND_DOMAIN_REGRESSION_PASSED` | YES |
| `TWO_CONSECUTIVE_FRONTEND_E2E_RUNS_PASSED` | YES |
| `FRONTEND_BUILD_PASSED` | YES |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES |
| `OWNER_EXISTING_BROWSER_VERIFIED` | NOT_RUN |
| `FE01_2_TECHNICAL_ACCEPTANCE_RECOMMENDED` | YES |
| `OWNER_FE01_2_ACCEPTANCE` | NOT_RUN |

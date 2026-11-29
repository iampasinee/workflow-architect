# SecureLab FE-01 — รายงานจัดการนักศึกษา โครงสร้างวิชาการ และการเปิดสอน

## 1. สรุปผู้บริหาร

FE-01 เพิ่มการนำเข้ารายชื่อแบบข้ามรายการเดิมที่ตรงกัน ตรวจสิทธิ์ลงทะเบียนกับ Student Master และเพิ่มแผนเปิดสอนรายเทอมใน Admin Frontend พัฒนาต่อได้แบบ standalone ส่วน WP21 คงสถานะ **ON_HOLD** สำหรับงาน Backend ถัดไป เจ้าของยังอยู่ระหว่างตรวจรับ

## 2. Baseline

เริ่มจาก Git HEAD `3f7c6d7` และ working tree สะอาด WP21 บันทึก Frontend domain 238/238, Chromium 33/33 และ Backend 32/32 ในขอบเขตทดสอบเดิม Frontend SHA-256 ก่อน FE-01 ตาม WP21 report คือ `C61C0EF734B39B3E337CF6F5440E78E28875F98BDA1E270C7D05412766E51AAC` [WP21 Foundation](SECURELAB_WP21_BACKEND_FOUNDATION_REPORT.md) · [WP21 Closure](SECURELAB_WP21_CLOSURE_REPORT.md)

## 3. การตรวจของเดิม

| ขอบเขต | ผลตรวจเริ่มต้น |
| --- | --- |
| Student CRUD และ import readers | มี manual editor, cascade, CSV UTF-8, XLSX ชีตแรก, PDF ตารางข้อความ, CSV template และ 10 MB limit ใช้ซ้ำได้ |
| Identity และ duplicates | ทำได้บางส่วนใน UI และ roster review โดยรายการเดิมและซ้ำในไฟล์ถูกปฏิเสธทั้งหมด |
| Registration | มี Mock Account แยก, password, role gate และ face step การตรวจ Master เทียบเฉพาะ ID/active ฟอร์มเขียนทับข้อมูลวิชาการได้ |
| Academic Structure | Faculty → Department → Major, Class Group, Wizard, CRUD และ delete guard ใช้ซ้ำได้ ชุดเดโมไม่ตรงรายการใหม่ |
| Course / Section | Course Master รองรับไม่มี Section อยู่แล้ว การเปิดสอนช่วงก่อนมี Section ยังไม่มีสถานะพร้อมบันทึก |
| Persistence | LocalStorage redo journal, raw evidence, stale-state protection และ IndexedDB stage transaction ใช้ซ้ำได้ |
| Monitoring, audit, rooms | ใช้ regression เดิม บทบาทและการอนุญาตยังอยู่ในขอบเขต prototype |
| Production enforcement | เป็นขอบเขต Backend ในอนาคตตามข้อกำหนด WP21 |

## 4. ปัญหาที่ตรวจยืนยัน

รายชื่อที่มีอยู่ทำให้ import ทั้งชุดไม่ผ่าน หน้า Student แสดงการลงทะเบียนใบหน้าจาก URL อ้างอิง และบาง seed ใช้รหัส/อีเมลไม่ตรงปีหรือ mock identity พร้อมกันนั้น Course ที่ตั้งใจจะเปิดสอนยังแยกจาก Course ที่ไม่เปิดเทอมนั้นไม่ได้

## 5. สาเหตุ

กฎตรวจซ้ำผูกกับ error เดียว การลงทะเบียนอ้างอิงจาก Mock Account แทนการยืนยัน identity กับ canonical Student Master และหน้ารายวิชา derive เฉพาะ Sections ที่มีอยู่ อัปเดตกฎใน services และเรียกจาก AppContext เพื่อให้ preview และ write command ใช้ผลตรวจชุดเดียวกัน

## 6. Student Master

คง `Student.id` เป็น internal ID ใช้ `studentCode` เป็น string และผูก `email` กับบัญชีมหาวิทยาลัย ฟอร์ม manual กับ import ตรวจ identity และ academic context ร่วมกัน Admin ยังแก้ปีที่เข้าศึกษาของ Master กรณีมีข้อยกเว้นที่ตรวจสอบแล้ว การเปลี่ยนอีเมลที่ผูกกับบัญชีลงทะเบียนแล้วถูกป้องกัน

## 7. ขั้นตอนนำเข้า

เลือกคณะ ภาควิชา สาขาวิชา ปีที่เข้าศึกษา และกลุ่มเรียนถ้าต้องการ จากนั้นเลือกไฟล์ ตรวจจำนวนแถว และกรอง preview ตามผล เมื่อยืนยัน AppContext ตรวจข้อมูลอีกครั้งและรอ journal commit ก่อนแสดงจำนวนที่เพิ่มและข้าม

## 8. ผลตรวจรายแถว

| ผล | การดำเนินการ |
| --- | --- |
| `NEW_VALID` | สร้าง Master พร้อม stable ID ใหม่เมื่อ batch valid |
| `EXISTING_MATCH` | ข้ามและเก็บค่ารายชื่อกับบัญชีเดิม |
| `DUPLICATE_IN_FILE` | ใช้แถวแรกที่ตรงกันเพียงแถวเดียว |
| `IDENTITY_CONFLICT` | ระงับทั้ง batch เมื่อรหัส อีเมล ชื่อ หรือความสัมพันธ์ที่ระบุไม่ตรง |
| `INVALID_ROW` | ระงับทั้ง batch เมื่อข้อมูลหรือ context ใช้ไม่ได้ |
| `ADMISSION_YEAR_CONFLICT` | ระงับทั้ง batch เมื่อปีในไฟล์หรือรหัสของผู้สมัครใหม่ไม่ตรงกับปีที่เลือก รายชื่อเดิมเทียบกับปีที่เก็บใน Master |

ตัวตรวจใช้ code ที่ trim และตัดขีด กับ email ที่ trim และ lowercase เทียบทุก Master รวม inactive และบัญชีที่มีข้อมูลแล้ว

## 9. สิทธิ์ลงทะเบียน

ตรวจ email/code ตรงกับ Master ที่มีอยู่เพียงหนึ่งรายการและเปิดใช้งาน พร้อม active academic path และกลุ่มเรียนที่ถูก scope ตั้งแต่ขั้นเลือกบัญชี และตรวจอีกครั้งขณะ commit ข้อมูล Master ในฟอร์มเป็น read-only การยืนยันอัปเดต Mock Account ของ Student ID เดิมและยังต้องผ่าน `verified_mock`

## 10. สถานะบัญชีและใบหน้า

สถานะบน Admin อ่าน `registered` และ `faceEnrollmentStatus` จาก Mock Account แยกจากสถานะ active/suspended และ URL ภาพเดโมการสอบ ยังไม่มี persisted registration draft ที่ต้องแสดงสถานะระหว่างลงทะเบียน

## 11. Academic Structure

Fresh demo มีคณะเทคโนโลยีและการจัดการอุตสาหกรรม ภาควิชาเทคโนโลยีสารสนเทศ และสาขา IT, ITI, INE, INET, ITT ตามชื่อที่อนุมัติ `FAC01` เป็นรหัสภายในตัวอย่าง คง Academic Structure Wizard และการเพิ่มคณะ ภาควิชา สาขาวิชา และกลุ่มเรียน

## 12. Course Catalog

Catalog แสดง Course Master ตามรหัส ชื่อ academic ownership และสถานะ Admin สร้าง Course ที่ยังไม่มีแผน ตอนเรียน หรือ Teacher assignment ได้ และยังบังคับ uniqueness ของ Course Code เดิม

## 13. Course Offering

เพิ่ม `Course.plannedTerms?: CourseTerm[]` ใช้ Course ID ที่เก็บอยู่กับปีและภาคการศึกษาเป็น composite identity มุมมองรวมแผนที่บันทึกกับเทอมที่ derive จาก Section เดิม วิธีนี้เก็บความตั้งใจเปิดสอนก่อนมี Section ได้โดยไม่ต้อง migrate ไปยัง collection ใหม่ ใช้ตัวกรองเทอมที่แยกจากค่าปีการศึกษากลาง

## 14. Section Management

ใช้ Section editor เดิมกับ Primary Teacher, Co-Teachers, cohort และ Group narrowing เมื่อตั้งต้นจากแผน ฟอร์มใช้เทอมที่เลือก ตัวรวมอาจารย์นับ unique IDs ของตอนเรียนที่เปิดใช้งานและ filtered roster count ใช้ membership เดิม Section ที่อ้างอิงใน Exam ถูกห้ามย้ายข้าม Course หรือเทอม Stable ID และการเปลี่ยนหมายเลขในเทอมเดียวกันยังใช้ได้

## 15. UI/UX

หน้า Student แสดง identity และ email ในช่องเดียวกัน สถานะการเปิดใช้งาน บัญชี และใบหน้าอยู่ในกลุ่มสถานะเดียว มี filter และยอดสรุปทุก Student หน้าจัดการรายวิชามีแท็บ Catalog, Offering และตอนเรียน ใช้ Modal, focus restoration และ Tailwind เดิม

## 16. การแก้ Mock Data

ปรับรหัสและอีเมลของ fresh Students ให้ตรงปีของ cohort, ตั้ง academic ownership ของ Course โดยใช้ IDs และแก้สังกัด Teacher ของ fresh demo ให้ไปยังภาควิชา IT ตั้ง account aliases สำหรับ demo identity เดิมตามหลักฐาน [รายงานข้อมูลจำลอง](SECURELAB_FE01_MOCK_DATA_CONSISTENCY_REPORT.md)

## 17. ก่อนและหลัง

Fresh demo มี 22 Masters ที่มี code/email ไม่ซ้ำ, คณะ 1, ภาควิชา 1 และ Major 5 รหัสภาควิชา IT และสาขา IT อยู่คนละ entity type รหัสส่งไฟล์ใน historical seed, legacy room IDs และ negative fixtures คงไว้ตามหน้าที่ของข้อมูลเดิม

## 18. Migration และการรักษาข้อมูล

เก็บ academic/Student data ที่เคยบันทึกไว้ ส่วน `plannedTerms` เป็น optional field ที่ journal validator ตรวจปี ภาค และ uniqueness แอปใช้ schema เดิม ไม่มีคำสั่งล้าง LocalStorage หรือ IndexedDB การเปลี่ยนสมาชิกที่กระทบรอบที่เริ่มไปแล้วจะตรึง roster ของ Exam ที่ resolve ได้ก่อนบันทึกการเปลี่ยนแปลง

## 19. ผลต่อ Teacher และ Student

Teacher Portal ยังอิง Section assignment กับสิทธิ์เดิม แม้มี Catalog/แผนโดยไม่มอบหมาย ส่วน Student exam eligibility ยังอิง canonical Section ID, roster และ snapshots เมื่อเริ่มสอบ กรณีเทอมที่มีเลข Section ซ้ำยังมี regression coverage Flow ทำข้อสอบและส่งไฟล์ยังอยู่ใน regression suite เดิม

## 20. ผล Domain Tests และ validation

ผ่าน 247/247 tests ใน 20 คำสั่ง เพิ่ม 9 เคสจาก baseline 238 โดยเก็บ intent เดิมทั้งหมด ตารางระบุจำนวน pass/fail/skip และ exit code ของแต่ละคำสั่ง

| คำสั่ง | Pass | Fail | Skip | Exit |
| --- | ---: | ---: | ---: | ---: |
| `npm.cmd run test:academic` | 27 | 0 | 0 | 0 |
| `npm.cmd run test:auth` | 23 | 0 | 0 | 0 |
| `npm.cmd run test:courses` | 50 | 0 | 0 | 0 |
| `npm.cmd run test:monitoring` | 13 | 0 | 0 | 0 |
| `npm.cmd run test:exam-status` | 5 | 0 | 0 | 0 |
| `npm.cmd run test:demo-time` | 5 | 0 | 0 | 0 |
| `npm.cmd run test:student-demo` | 4 | 0 | 0 | 0 |
| `npm.cmd run test:file-preview` | 11 | 0 | 0 | 0 |
| `npm.cmd run test:archive-preview` | 9 | 0 | 0 | 0 |
| `npm.cmd run test:final-confirmation` | 2 | 0 | 0 | 0 |
| `npm.cmd run test:prepared-files` | 3 | 0 | 0 | 0 |
| `npm.cmd run test:student-navigation` | 3 | 0 | 0 | 0 |
| `npm.cmd run test:exam-wizard` | 18 | 0 | 0 | 0 |
| `npm.cmd run test:exam-management` | 12 | 0 | 0 | 0 |
| `npm.cmd run test:exam-detail` | 6 | 0 | 0 | 0 |
| `npm.cmd run test:exam-roster` | 9 | 0 | 0 | 0 |
| `npm.cmd run test:rooms` | 28 | 0 | 0 | 0 |
| `npm.cmd run test:exam-commands` | 8 | 0 | 0 | 0 |
| `npm.cmd run test:audit` | 2 | 0 | 0 | 0 |
| `npm.cmd run test:persistence` | 9 | 0 | 0 | 0 |

`npm.cmd run lint`, `npm.cmd run check:persistence`, `npm.cmd run build`, `npm.cmd audit`, `npm.cmd audit --omit=dev` และ `git diff --check` ผ่านด้วย exit 0 ทั้งสอง npm audits รายงาน 0 vulnerabilities Vite แจ้งเตือน bundle chunk เกิน 500 kB ตามเดิม และ Git แจ้ง LF/CRLF normalization บน Windows

## 21. ผลตรวจ CSV, XLSX และ PDF

ทดสอบ CSV UTF-8 BOM พร้อมรหัสมีขีด, email case normalization, รายชื่อเดิมที่ลงทะเบียนแล้ว, duplicate ในไฟล์ และผล commit/reload ใช้ fixtures สังเคราะห์ทดสอบ parser และ import UI ของ XLSX กับ text-table PDF ตามด้วย repeat import ตรวจ invalid CSV rows, email conflict, ไฟล์เสีย XLSX/PDF, ชนิดที่ไม่รองรับ และไฟล์เกิน 10 MB ผลสแกนภาพและรูปแบบ PDF อิสระอยู่นอกขอบเขต

## 22. ผล Browser E2E

`npm.cmd run test:e2e` ผ่าน **42/42 สองรอบต่อเนื่อง** ในเวลารอบละ 1.3 นาที แต่ละรอบ exit 0, fail 0, skip 0, 4 workers, retries 0 ใช้ setup เดิมบนพอร์ต 43121 โดยเพิ่ม 9 scenarios จาก 33 เดิม รวมการสร้าง manual, stale import หลัง reload, quota failure ก่อนเขียน journal, Mock Registration หลังนำเข้า, term filtering และ Teacher projection

ก่อน acceptance รอบตรวจพบ accessible labels ของ select ที่ยังไม่ชัดเจน, import ของ warning icon ที่ขาดหลังปรับโค้ด และ timeout 5 วินาทีขณะ PDF worker ยังอ่านไฟล์ รอบแก้ไขเพิ่ม label, คืน import ดังกล่าว และรอผล parser ใต้ขอบเขตเวลาโดยคง assertion ของผลนำเข้าเดิม TypeScript ที่ตรวจพบระหว่างแก้เป็นการเรียก signature เก่าของ test และชนิด key ใน Map ซึ่งแก้และตรวจใหม่แล้ว Chromium แจ้งคำเตือน `NO_COLOR` / `FORCE_COLOR` จาก test runner

ทดสอบเพิ่มเติมที่ [Vite พอร์ต 3000](http://localhost:3000/) ด้วย Chromium context แยก หน้า Student Management ที่ viewport 390 px ไม่มี horizontal overflow ระดับเอกสาร หน้าต่าง import อยู่ใน viewport และกด Escape แล้วคืน focus ให้ปุ่มเปิด ไม่มี page error หรือคำขอ Backend จาก flow ที่ตรวจ ชุดทดสอบใช้ข้อมูลสังเคราะห์เท่านั้น

## 23. Backend isolation

ตรวจ Docker ก่อนและหลัง พบว่า WP21 development/test containers หยุดอยู่เดิม ไม่มี listener ที่ API พอร์ต 18080 และ Frontend พอร์ต 3000 ตอบ HTTP 200 ระหว่างตรวจ FE-01 ไม่ได้เปลี่ยน Backend source, dependency lock, Compose, Alembic, PostgreSQL data หรือ historical reports

| ขอบเขต | SHA-256 ตามวิธี WP21 |
| --- | --- |
| Frontend ก่อนงานตาม WP21 report | `C61C0EF734B39B3E337CF6F5440E78E28875F98BDA1E270C7D05412766E51AAC` |
| Frontend revision ที่ทดสอบสองรอบ | `AA146E3FD5482F6A8347A8D1ED48586A7F864ED99FCD64FCDF569D7ACDFF224B` |
| Backend เทียบกับ WP21 report | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` |

Frontend fingerprint เปลี่ยนจากไฟล์ที่ได้รับอนุมัติและคงค่าตลอด acceptance Backend fingerprint ตรงกับ baseline บันทึกคำสั่งและผลตรวจอยู่ที่ `%TEMP%\securelab-fe01` เช่น `final-test-*.log`, `verified-e2e-1.log`, `verified-e2e-2.log`, `npm-audit*.log` และ `fingerprint-final-after.txt`

## 24. ไฟล์เปลี่ยน

- Student import และ Admin UI ที่ `src/services/studentMaster.ts`, `src/services/rosterImport.ts`, `src/components/admin/StudentImportDialog.tsx`, `StudentManagement.tsx` และ `AdminDashboard.tsx`
- Mock Account และ registration ที่ `src/services/authState.ts` และ `src/components/auth/`
- Academic/Course ที่ `src/services/academicState.ts`, `src/services/courseState.ts`, `src/data/initialData.ts`, `src/types.ts`, `src/types/course.ts` และ `CoursesAndSectionsPage.tsx`
- Write path และ persistence ที่ `src/context/AppContext.tsx` และ `src/services/browserPersistence.ts`
- Domain tests ใน `academicState.test.ts`, `courseState.test.ts`, `examRoster.test.ts` และ browser tests ใน `e2e/fe01.spec.ts`, `e2e/closure.spec.ts`, `e2e/rosterFormats.spec.ts`
- README, AGENTS และรายงาน FE-01 สี่ฉบับ

## 25. ข้อจำกัดที่เหลือ

ข้อมูลทดสอบใช้ Chromium contexts แยกจาก profile จริง การนำเข้า PDF จำกัดตารางข้อความที่ตัวอ่านรองรับ XLSX ที่ต้องคงเลขศูนย์นำหน้าควรเก็บ Student Code เป็น text เก็บข้อมูลวิชาการ legacy ที่มีผู้ใช้อยู่ไว้จนกว่าจะมี mapping ที่ได้รับอนุมัติ Browser รองรับการแก้ไขหนึ่งแท็บต่อ origin ถ้าข้อมูลถูกเปลี่ยนหลัง preview จากอีกแท็บ ระบบปฏิเสธ stale write และให้ reload ก่อนตรวจใหม่

## 26. ผลต่อ Backend ในอนาคต

บันทึกผลต่อ Student Master, canonical identity, authorization, Course Period, Section, import commit และ migration แยกจาก implementation สถานะ BP06A runtime และ production security คือ `NOT_RUN` [Architecture impact](SECURELAB_FE01_BACKEND_ARCHITECTURE_IMPACT.md)

## 27. รายการตรวจรับของเจ้าของ

- [ ] ตรวจผลเพิ่มและข้ามจาก roster ตัวอย่างที่เตรียมเอง
- [ ] ตรวจการปฏิเสธบัญชีที่ไม่มี Master และสถานะ Admin หลังลงทะเบียนจำลอง
- [ ] ตรวจเทอมเป้าหมาย ตั้งแผน และเพิ่ม Section กับผู้สอน
- [ ] ยืนยันว่าข้อมูล legacy ที่ต้องเปลี่ยนมี mapping ที่ได้รับอนุมัติ

## Mandatory completion gates

| Gate | ผล | ขอบเขตหลักฐาน |
| --- | --- | --- |
| `STUDENT_MASTER_RECORD_SEPARATED_FROM_REGISTRATION` | YES | สร้าง Master แล้วเริ่มลงทะเบียนภายหลัง ใน Chromium |
| `STUDENT_CSV_IMPORT_VERIFIED` | YES | CSV UTF-8 BOM ผ่าน parser และ commit UI |
| `STUDENT_XLSX_IMPORT_VERIFIED` | YES | XLSX สังเคราะห์ชีตแรก ผ่าน parser และ commit UI |
| `STUDENT_PDF_TEXT_TABLE_IMPORT_VERIFIED` | YES | PDF ตารางข้อความสังเคราะห์ ผ่าน parser และ commit UI |
| `EXISTING_STUDENT_DUPLICATES_SKIPPED` | YES | CSV mixed และ repeat XLSX/PDF |
| `DUPLICATE_ROWS_WITHIN_FILE_HANDLED` | YES | เหมือนกันข้ามหนึ่งแถว เนื้อหาขัดแย้งระงับชุด |
| `STUDENT_IDENTITY_CONFLICTS_REJECTED` | YES | Domain และ Chromium สำหรับรหัสซ้ำ อีเมลซ้ำ และข้อมูลขัดแย้ง |
| `EXISTING_STUDENT_RECORDS_PRESERVED` | YES | เทียบ serialized Master และ Mock Account สังเคราะห์ก่อนและหลัง |
| `REPEATED_IMPORT_IDEMPOTENT` | YES | CSV, XLSX, PDF และ stale preview หลัง reload |
| `IMPORT_RELOAD_PERSISTENCE_VERIFIED` | YES | ทั้งสามชนิดไฟล์และทดสอบ journal failure |
| `REGISTRATION_REQUIRES_EXISTING_STUDENT_RECORD` | YES | ตรวจ Master ก่อนเลือกข้อมูลและก่อน commit |
| `UNKNOWN_STUDENT_REGISTRATION_REJECTED` | YES | Chromium ใช้ valid domain ที่ไม่มี Master |
| `INACTIVE_STUDENT_REGISTRATION_REJECTED` | YES | Chromium ใช้ inactive demo และอ่าน alert |
| `DUPLICATE_ACCOUNT_REGISTRATION_REJECTED` | YES | ยืนยันบัญชีเดิมซ้ำหลังลงทะเบียน |
| `EXISTING_STUDENT_IDENTITY_PRESERVED` | YES | Master จาก import คงค่าและ stable ID หลังลงทะเบียน |
| `ADMIN_REGISTRATION_STATUS_VERIFIED` | YES | หน้า Admin แสดงก่อนและหลังลงทะเบียนและใช้ registration filter |
| `ADMIN_FACE_ENROLLMENT_STATUS_VERIFIED` | YES | แสดง verified_mock หลังผ่าน 6 ขั้นและ reload |
| `MOCK_BIOMETRIC_LIMITATIONS_PRESERVED` | YES | Chromium ผ่าน Mock Face Enrollment และไม่มีการบันทึกภาพใน registration |
| `DEFAULT_FACULTY_REQUIREMENT_MET` | YES | Fresh seed 1 คณะ ชื่อตรงตามที่อนุมัติ |
| `DEFAULT_DEPARTMENT_REQUIREMENT_MET` | YES | Fresh seed 1 ภาควิชา Code IT |
| `FIVE_REQUIRED_MAJORS_VERIFIED` | YES | Domain ตรวจรหัสและชื่อครบ Chromium ตรวจสองเทียบโอนและหนึ่งต่อเนื่อง |
| `ACADEMIC_STRUCTURE_EXPANSION_PRESERVED` | YES | Wizard domain regression และ Chromium เพิ่ม Faculty |
| `CLASS_GROUP_SCOPE_PRESERVED` | YES | Domain group validation และ import/registration Chromium |
| `ACADEMIC_REFERENCE_INTEGRITY_VERIFIED` | YES | Domain delete guards และ parent/cohort references |
| `COURSE_CATALOG_SEPARATED_FROM_TEACHING_ASSIGNMENTS` | YES | Course มีได้โดยไม่มี plan, Section หรือ assignment |
| `SEMESTER_BASED_COURSE_OFFERING_VERIFIED` | YES | Planned Offering และ Section ในเทอมเดียวกันผ่าน Chromium |
| `COURSE_WITHOUT_TEACHER_OR_SECTION_SUPPORTED` | YES | สร้าง Course Master ผ่าน UI และตรวจ stored state |
| `COURSE_SECTION_ASSIGNMENT_VERIFIED` | YES | Primary/co-teacher, cohorts, composite uniqueness และ Teacher Portal |
| `SEMESTER_FILTER_ISOLATION_VERIFIED` | YES | สลับภาคและตรวจ Section แยกจาก term อื่น |
| `DERIVED_TEACHER_COUNTS_VERIFIED` | YES | Unique Teacher IDs จาก Section และเคส 0→1 ใน Offering |
| `DERIVED_SECTION_COUNTS_VERIFIED` | YES | Term scoped Section selector และ filtered rows |
| `CANONICAL_SECTION_IDENTITY_PRESERVED` | YES | Existing and added domain + Chromium canonical Section tests |
| `HISTORICAL_EXAM_RELATIONSHIPS_PRESERVED` | YES | ทดสอบ roster snapshot, historical monitor และ block referenced reparent |
| `NORMAL_SEED_STUDENT_CODE_CONSISTENCY_VERIFIED` | YES | รหัส unique และ normalize ตรงกับบัญชีใน fresh seed |
| `MOCK_EMAIL_IDENTITY_CONSISTENCY_VERIFIED` | YES | ตรวจ account subject ID และ email ของทุก fresh Student |
| `ADMISSION_YEAR_CONSISTENCY_VERIFIED` | YES | รหัส ปี และอีเมลของ fresh demo สอดคล้องกัน |
| `YEAR_LEVEL_CALCULATION_VERIFIED` | YES | คำนวณจากปีการศึกษากลางลบปีที่เข้าศึกษาบวกหนึ่ง |
| `SEED_REFERENTIAL_INTEGRITY_VERIFIED` | YES | Academic, Exam, Seat, Submission, Teacher และ Violation references |
| `MOCK_REGISTRATION_STATE_CONSISTENCY_VERIFIED` | YES | Canonical mock accounts และ mandatory verified_mock |
| `INTENTIONALLY_INVALID_TEST_FIXTURES_PRESERVED` | YES | Ambiguous/missing, invalid cohort และ storage failure ยังถูกรัน |
| `EXISTING_PERSISTED_DATA_PRESERVED` | YES | Legacy hierarchy และ stale imported Master ผ่าน synthetic tests |
| `FRONTEND_DOMAIN_REGRESSION_PASSED` | YES | 247/247 ใน 20 คำสั่ง |
| `NEW_FEATURE_TESTS_PASSED` | YES | เพิ่ม 9 domain cases และ 9 Chromium scenarios |
| `TWO_CONSECUTIVE_FRONTEND_E2E_RUNS_PASSED` | YES | 42/42 สองรอบบน source และ test revision เดียวกัน |
| `TYPESCRIPT_PASSED` | YES | lint และ strict persistence validation |
| `FRONTEND_BUILD_PASSED` | YES | Vite production bundle exit 0 |
| `WHITESPACE_VALIDATION_PASSED` | YES | git diff --check และตรวจ untracked deliverables |
| `FRONTEND_DEPENDENCY_AUDIT_REVIEWED` | YES | npm audit ทั้งสองคำสั่ง exit 0 และ 0 vulnerabilities |
| `FRONTEND_STANDALONE_OPERATION_VERIFIED` | YES | Vite port 3000 และ E2E แยก port 43121 ขณะ WP21 หยุด |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES | SHA-256 ตามวิธี WP21 ตรงกับ baseline |
| `FE01_IMPLEMENTATION_COMPLETED` | YES | Scope Frontend FE01-A ถึง FE01-I |
| `FE01_TECHNICAL_ACCEPTANCE_RECOMMENDED` | YES | Development prototype พร้อมให้เจ้าของตรวจรับ |
| `OWNER_FE01_ACCEPTANCE` | NOT_RUN | รอเจ้าของตรวจรับจริง |
| `READY_FOR_NEXT_ADMIN_FEATURE_REVIEW` | YES | พร้อมทบทวนในรอบถัดไป |
| `WP22_IMPLEMENTATION_AUTHORIZED` | NO | Backend on hold |
| `FRONTEND_BACKEND_INTEGRATION_AUTHORIZED` | NO | Standalone Frontend |
| `REAL_GOOGLE_AUTHENTICATION_VERIFIED` | NOT_RUN | Mock Google selector |
| `REAL_FACE_VERIFICATION_VERIFIED` | NOT_RUN | Mock Face Enrollment |
| `ACTUAL_USER_DATA_VERIFIED` | NOT_RUN | ใช้ synthetic fixtures เท่านั้น |
| `BP06A_RUNTIME_VERIFIED` | NOT_RUN | Target Backend policy |
| `PRODUCTION_SECURITY_VERIFIED` | NOT_RUN | ขอบเขต development prototype |

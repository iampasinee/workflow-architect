# SecureLab — FE-01.4 Student Import Verification & Course Catalog CSV Import

## สรุปผล

- **Task A · VERIFIED_EXISTING_IMPLEMENTATION** ผลผ่านการนำเข้า Student Master แบบผสมผ่านหน้า Admin จริงครบ CSV, XLSX และ PDF ตารางข้อความ ข้ามรายชื่อเดิมและแถวซ้ำ เพิ่มเฉพาะรายชื่อใหม่ที่ผ่านการตรวจ ชุดทดสอบเปรียบเทียบ Student Master เดิมทั้ง record และ Mock Account เดิมรวมสถานะลงทะเบียนและใบหน้า
- **Task B · IMPLEMENTED** เพิ่มปุ่ม **นำเข้ารายวิชา** ในแท็บ **รายวิชาทั้งหมด** รองรับ CSV, ดาวน์โหลดตัวอย่าง, เลือกหน่วยงาน, ตรวจผลรายแถว, ยืนยัน และแสดงผลการบันทึก จัดเก็บเฉพาะ Course Master
- ตรวจด้วย Chromium บน Vite test origin แยกที่ `127.0.0.1:43121` และข้อมูลสังเคราะห์ การตรวจรับโดยเจ้าของยังรอผล

## การตรวจ implementation ก่อนแก้

- อ่านแนวทางและ baseline ตาม `AGENTS.md`, `README.md`, FE-01 progress และรายงาน FE-01.3 ตรวจ `StudentManagement`, `StudentImportDialog`, `studentMaster`, `rosterImport`, `CoursesAndSectionsPage`, `courseState`, `AppContext`, `browserPersistence` และชุดทดสอบ
- `StudentImportDialog` แสดงผลจาก `reviewNewStudents` ส่วน `AppContext.importStudents` ตรวจซ้ำกับ Student Master และ Mock Account ทั้งชุดก่อน commit จึงครอบคลุม active, inactive และ suspended แม้ตารางถูกกรอง กติกา normalization, conflict และการบันทึกเดิมใช้ต่อได้ทั้งหมด แชร์เฉพาะ CSV parser เดิมกับ Course Import โดยคงพฤติกรรมของ Student และ Teacher roster ไว้
- Course Catalog เดิมเพิ่มรายวิชาผ่านฟอร์มทีละวิชาและมี workflow แผนเปิดสอนแยกอยู่แล้ว ช่องว่างที่พบคือยังไม่มี CSV import สำหรับ Course Master
- การรันทดสอบ Student รอบแรกพบข้อผิดพลาดของ fixture และตัวจับผลทดสอบ ได้แก่ locator นับข้อความในตัวกรองรวมกับเซลล์ PDF สังเคราะห์วางคอลัมน์ชิดจนตัวอ่านข้อความรวมอีเมลกับชื่อ และ assertion เปรียบเทียบบัญชีรวมบัญชีจำลองของนักศึกษาใหม่ที่ระบบสร้างให้หลัง reload ปรับเฉพาะชุดทดสอบแล้วรันทวน กฎนำเข้า Student Master เดิมทำงานตรงตามข้อกำหนด

## ผล Task A · Student Import

ชุดผสมแต่ละไฟล์มี 5 แถว ได้แก่ Master สังเคราะห์เดิม 3 สถานะ แถวใหม่ 1 แถว และแถวใหม่ซ้ำอีก 1 แถว ใช้ Student seed 22 รายการร่วมกับ Master เพิ่มสำหรับทดสอบ 3 รายการ

| รูปแบบ | ก่อนนำเข้า | เดิมที่ตรง / ซ้ำ | เพิ่ม | หลังนำเข้าและ reload | นำเข้าไฟล์เดิมซ้ำ |
| --- | ---: | ---: | ---: | ---: | --- |
| CSV | 25 | 3 / 1 | 1 | 26 | เพิ่ม 0 ข้าม 5 คง 26 |
| XLSX ชีตแรก | 25 | 3 / 1 | 1 | 26 | เพิ่ม 0 ข้าม 5 คง 26 |
| PDF ตารางข้อความ | 25 | 3 / 1 | 1 | 26 | เพิ่ม 0 ข้าม 5 คง 26 |

- ตรวจรหัสที่มีขีดและอีเมลตัวพิมพ์ใหญ่ในไฟล์เทียบกับข้อมูล canonical และตรวจว่า record เดิม 25 รายการคงทุก field รวม stable IDs สถานะและสังกัด หลัง import, reload และ reimport
- รันทวนเคส CSV ที่มี Master ลงทะเบียนแล้วและ Mock Face Enrollment ผ่านแล้วร่วมกับรายชื่อใหม่ เปรียบเทียบ Mock Account เดิมและทดสอบลงทะเบียน/ระงับ/เปิดใช้งานตาม FE-01.3
- รันทวนไฟล์ XLSX และ PDF ที่ทุกแถวเป็นรายชื่อใหม่ นำเข้าซ้ำจนทุกแถวตรงแล้วได้เพิ่ม 0 รวมถึง batch ที่รหัสหรืออีเมลขัดแย้ง, ปีไม่ตรง, แถวผิดและ journal quota ที่ต้องหยุดทั้งชุด
- หลักฐานการแยกประเภทในหน้า preview [CSV](docs/verification/fe014/student-mixed-csv.png) · [XLSX](docs/verification/fe014/student-mixed-xlsx.png) · [PDF](docs/verification/fe014/student-mixed-pdf.png)

## Task B · Course CSV contract และหน้าจอ

เส้นทาง **Admin → จัดการรายวิชาและตอนเรียน → รายวิชาทั้งหมด → นำเข้ารายวิชา** ใช้ shared Modal และตัวเลือกคณะ/ภาควิชาแบบไล่ระดับเดิม

| ข้อมูล | ข้อกำหนด |
| --- | --- |
| รูปแบบไฟล์ | `.csv` แบบ UTF‑8 รองรับ BOM สูงสุด 10 MB ใช้ comma เป็นตัวคั่น ข้อมูลมี 2 คอลัมน์ รองรับชื่อที่ครอบด้วยเครื่องหมายคำพูดและ escape quotes ตาม CSV |
| `courseCode` | ต้องมี เก็บเป็น string คงเลขศูนย์นำหน้า ตัดช่องว่างและแปลงเป็นตัวพิมพ์ใหญ่ ใช้ตัวอักษรอังกฤษ ตัวเลขหรือขีดกลาง 1–20 ตัวอักษร |
| `courseName` | ต้องมี ตัดช่องว่างหัวท้าย ยาวไม่เกิน 200 ตัวอักษร ใช้ชื่อภาษาไทยหรืออังกฤษได้ |
| คณะและภาควิชา | ต้องเลือกทั้งสองค่าที่สัมพันธ์กันและเปิดใช้งานในกล่องนำเข้า หนึ่งคู่ต่อไฟล์ เก็บ stable IDs ตาม Course Master |
| คอลัมน์เสริมและค่าเริ่มต้น | ไม่มีคอลัมน์เสริมในรุ่นนี้ รายวิชาใหม่เริ่มสถานะเปิดใช้งานตามค่าเริ่มต้นของฟอร์มเพิ่มรายวิชา |

ตัวอย่างไฟล์ที่ดาวน์โหลดจริง [Course CSV template](docs/verification/fe014/course-template.csv)

```csv
courseCode,courseName
00140,การจัดการข้อมูล
FE014-A,"Security, ""Laboratory"""
```

หน้าตัวอย่างแสดงหน่วยงานของชุด รหัส ชื่อ และผลตรวจแต่ละรายการ พร้อมจำนวนทั้งหมด รายวิชาใหม่ รายวิชาเดิม รายการซ้ำ และรายการที่ต้องแก้ไข ตรวจรหัสเทียบกับ Course Catalog ทั้งชุดรวมรายวิชาปิดใช้งาน แม้หน้ารายการจะกรองสถานะอยู่ ชื่อและ stable IDs ของหน่วยงานต้องตรงจึงข้ามเป็น `EXISTING_MATCH` สถานะของรายวิชาเดิมคงอยู่ แถวซ้ำที่ตรงกันสร้างได้อย่างมากหนึ่งรายการ ถ้าชื่อหรือเจ้าของขัดแย้ง หรือไม่ผ่าน validation จะปิดปุ่มยืนยันทั้งชุด

## ผล Task B · การตรวจผ่าน UI

| สิ่งที่ตรวจ | ผลที่พบ |
| --- | --- |
| 1–4 · ดาวน์โหลดตัวอย่าง, parse และแสดงใน Catalog | เปิดไฟล์ที่ดาวน์โหลดจริง ตรวจ BOM, headers, แถวตัวอย่าง แล้วอัปโหลดไฟล์ผสมที่มีชื่อไทย/อังกฤษ, escaped comma/quotes และรหัส `00140` ที่คงเลขศูนย์ |
| 5–7 · ผสมของเดิม, reimport และแถวซ้ำ | Catalog เริ่ม 5 รายวิชา ไฟล์ผสม 5 แถวมีของเดิม 2 แถว เพิ่ม 3 เป็น 8 นำเข้าซ้ำเพิ่ม 0 ข้าม 5 คง 8 ไฟล์อีกชุดที่มีแถวเทียบเท่ากัน 2 แถวเพิ่มได้เพียง 1 รายการ |
| 8–11 · ข้อมูลขัดแย้งหรือไฟล์ผิด | รหัสเดิมแต่ชื่อไม่ตรง รหัสซ้ำในไฟล์แต่คนละชื่อ ชื่อว่าง รหัสผิดรูปแบบ ขอบเขตวิชาการว่าง จำนวนคอลัมน์ผิด หัวคอลัมน์ผิด quote ไม่ปิด และ XLSX ถูกปฏิเสธตามกรณี ทดสอบภาควิชาภายใต้คณะปิดใช้งานด้วย domain test |
| 12–14 · ปิดใช้งาน, record เดิม และ reload | รายวิชาปิดใช้งานยังถูกตรวจพบแม้กรองเฉพาะ active เปรียบเทียบ Course Master เดิมรวม IDs และความสัมพันธ์เท่ากันทุก field พบรหัสและ IDs ใหม่เท่าเดิมหลัง reload |
| 15–17 · แผนเปิดสอนและตอนเรียน | ตรวจว่า Courses ใหม่มี `sections: []` และยังไม่มี `plannedTerms` ผู้ดูแลเลือกวิชาที่นำเข้าในตัวเลือกแผนเปิดสอนได้ จากนั้นสร้างตอนเรียนภาคฤดูร้อน 2568 พร้อมอาจารย์หลักผ่าน workflow เดิม |
| 18–20 · commit, cancel และข้อมูลนอกขอบเขต | จำลอง `QuotaExceededError` ที่ journal แล้วไม่มีผลสำเร็จและ Catalog คงเดิม ยกเลิกก่อนยืนยันไม่เขียนข้อมูล เทียบ Student, Teacher, Exam และ Mock Account snapshots แล้วเท่าเดิม ทดสอบการแก้จากสถานะอื่นหลัง preview ทั้งกรณีรอเพิ่มและรอข้ามรายการ ระบบให้ reload เพื่อทบทวนก่อนยืนยัน |

หลักฐาน [ไฟล์ผสมที่อัปโหลด](docs/verification/fe014/course-mixed.csv) · [ตัวอย่างผลตรวจ](docs/verification/fe014/course-mixed-preview.png) · [ผลหลังยืนยัน](docs/verification/fe014/course-import-result.png) · [แถวขัดแย้ง](docs/verification/fe014/course-import-conflict.png) · [ตอนเรียนที่สร้างภายหลัง](docs/verification/fe014/imported-course-offering.png)

## Persistence และงาน Backend ในอนาคต

การยืนยันตรวจ active Admin และสถานะปัจจุบันผ่าน persistence snapshot แล้วคำนวณผลจาก Catalog และ academic state อีกครั้ง ทั้งชุดเขียนผ่าน redo journal ที่ key `securelab_courses` ก่อนแสดงผลสำเร็จ ไฟล์และผล preview อยู่ในหน่วยความจำของ dialog ข้อมูลเดิมและสถานะการสอบอ้างอิง IDs เดิม การสร้าง Course ใช้ record builder เดียวกับการเพิ่มรายวิชาปกติ ส่วนการนำเข้าใช้ stable ID จาก `entityIdentity` โดยกันการชนทั้งใน Catalog และใน batch schema วิชาการยังเป็น 7 และใช้ LocalStorage/IndexedDB ตามเดิม

สำหรับ Backend ในอนาคต เงื่อนไขที่ต้องรักษาคือ uniqueness บนรหัสวิชาที่ normalize แล้วทุกสถานะ ตรวจสิทธิ์และความสัมพันธ์คณะ/ภาควิชาฝั่ง server และ revalidate ภายใน transaction ที่สร้างเฉพาะ Course Master ผลตอบกลับควรรายงาน created/skipped และข้อผิดพลาดรายแถวตามผล commit จริง ข้อเสนอนี้ยังเป็น contract ระดับพฤติกรรมของ prototype

## การทดสอบและ fingerprints

รันคำสั่งผ่าน npm.cmd ใน Windows PowerShell ใช้ Chromium 3 workers, retries 0

| คำสั่ง | ผล |
| --- | --- |
| `npm.cmd run test:e2e -- e2e/fe01.spec.ts e2e/courseImport.spec.ts --workers=3` | 16/16 ผ่าน · 59.2 วินาที |
| `npm.cmd run test:e2e -- --workers=3` รอบ final 1 | 64/64 ผ่าน · 116.4 วินาที |
| `npm.cmd run test:e2e -- --workers=3` รอบ final 2 | 64/64 ผ่าน · 123.5 วินาที |
| `npm.cmd run test:<suite>` ทุก domain script ใน package.json รวม 20 คำสั่ง | 252/252 ผ่าน · 0 fail, 0 skipped |
| `npm.cmd run lint`, `npm.cmd run check:persistence`, `npm.cmd run build`, `git diff --check` | ผ่านทั้งหมด |
| `npm.cmd audit`, `npm.cmd audit --omit=dev` | exit 0 ทั้งคู่ · พบ 0 vulnerabilities ณ เวลาตรวจ |

Domain suites ที่รัน ได้แก่ academic, auth, courses, monitoring, exam-status, demo-time, student-demo, file-preview, archive-preview, final-confirmation, prepared-files, student-navigation, exam-wizard, exam-management, exam-detail, exam-roster, rooms, exam-commands, audit และ persistence

ระหว่างพัฒนา TypeScript ตรวจพบชนิด `Set<unknown>` ของชุด Course IDs จึงระบุชนิดให้ตรงกับ allocator และรัน lint ผ่าน ทดสอบ Chromium เต็มชุดผ่านอีกรอบก่อนยืนยัน fingerprint ของ revision สุดท้ายและใช้นับเฉพาะสองรอบสุดท้าย คำเตือน runner เรื่อง `NO_COLOR` / `FORCE_COLOR`, ขนาดบาง Vite chunks เกิน 500 kB และ Git line endings ยังปรากฏ ผลคำสั่งเก็บใน `%TEMP%\securelab-fe014`

- Frontend FE-01.3 ตามรายงานเดิม `D8A731F215030B02736BCEF0913D706C371D746097AB8F8B930C9B03268F92B8` จุดเริ่มงานนี้คือ Git HEAD `713051f` และ working tree สะอาด ค่า FE-01.3 ในรายงานเดิมมาจาก working tree ก่อน commit
- Frontend ก่อน ระหว่าง และหลัง Chromium สองรอบสุดท้ายใช้ SHA-256 เดียวกัน `3B4D24027B7E6C50DF859E1B396B2F618A71DC2ADF43B37D104B053F3C9C4D1A` ขอบเขต `src/`, `e2e/`, package manifest/lock, Playwright, TypeScript, Vite และ `index.html`
- Backend fingerprint ตรง WP21 ทั้งก่อนและหลัง `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` วิธีคำนวณใช้ relative path เรียงลำดับและ SHA-256 รายไฟล์ตามรายงาน WP21 โดยเว้น `backend/README.md` คำสั่ง Git ยืนยันว่าไม่มี diff ใน `backend/`
- Frontend standalone ที่ `localhost:3000` ตอบ HTTP 200 และเปิดกล่องนำเข้ารายวิชาได้ใน Chromium context ใหม่ ไม่พบ listener ที่พอร์ต dev ของ WP21 (18080/15432) การตรวจรายการ container ทำไม่ได้เพราะ Docker Desktop Linux engine ไม่ตอบ งาน Backend ยัง ON_HOLD และไม่มีคำสั่งเริ่มบริการหรือเปลี่ยนการเชื่อมต่อ

## ไฟล์ที่เปลี่ยน

| ขอบเขต | ไฟล์ |
| --- | --- |
| หน้าจอ | `src/components/admin/CoursesAndSectionsPage.tsx`, `src/components/admin/CourseImportDialog.tsx` |
| Domain และ persistence | `src/context/AppContext.tsx`, `src/services/courseImport.ts`, `src/services/courseState.ts`, `src/services/entityIdentity.ts`, `src/services/browserPersistence.ts`, `src/services/csvImport.ts`, `src/services/rosterImport.ts` |
| ทดสอบ | `src/services/courseState.test.ts`, `e2e/fe01.spec.ts`, `e2e/courseImport.spec.ts`, `e2e/fixtures/student-mixed.xlsx`, `e2e/fixtures/student-mixed.pdf` |
| รายงานและหลักฐาน | รายงานฉบับนี้, `SECURELAB_FE01_PROGRESS.md`, `docs/verification/fe014/` |

## ข้อจำกัดที่เหลือ

การนำเข้า Course ใช้ CSV แบบหน่วยงานเดียวต่อไฟล์ รายการ PDF ของนักศึกษารองรับเฉพาะตารางข้อความที่อ่านได้ตามกติกาเดิม การทดสอบใช้ Chromium แบบแยกและบัญชีจำลอง เจ้าของยังต้องตรวจรับตามข้อมูลและขั้นตอนใช้งานของตน

## Mandatory Acceptance Gates

| Gate | ผล |
| --- | --- |
| `STUDENT_MIXED_CSV_IMPORT_VERIFIED` | YES |
| `STUDENT_MIXED_XLSX_IMPORT_VERIFIED` | YES |
| `STUDENT_MIXED_PDF_IMPORT_VERIFIED` | YES |
| `EXISTING_STUDENTS_SKIPPED` | YES |
| `VALID_NEW_STUDENTS_IMPORTED` | YES |
| `EXISTING_STUDENT_RECORDS_UNCHANGED` | YES |
| `STUDENT_REIMPORT_IDEMPOTENT` | YES |
| `COURSE_CSV_IMPORT_IMPLEMENTED` | YES |
| `COURSE_CSV_TEMPLATE_VERIFIED` | YES |
| `COURSE_IMPORT_PREVIEW_VERIFIED` | YES |
| `COURSE_DUPLICATE_PREVENTION_VERIFIED` | YES |
| `COURSE_MIXED_IMPORT_VERIFIED` | YES |
| `EXISTING_COURSE_RECORDS_UNCHANGED` | YES |
| `COURSE_REIMPORT_IDEMPOTENT` | YES |
| `COURSE_RELOAD_PERSISTENCE_VERIFIED` | YES |
| `IMPORTED_COURSES_AVAILABLE_FOR_TEACHING_PLANNING` | YES |
| `NO_AUTOMATIC_TEACHER_OR_SECTION_CREATION` | YES |
| `FRONTEND_DOMAIN_REGRESSION_PASSED` | YES |
| `TWO_CONSECUTIVE_E2E_RUNS_PASSED` | YES |
| `FRONTEND_BUILD_PASSED` | YES |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES |
| `FE01_4_TECHNICAL_ACCEPTANCE_RECOMMENDED` | YES |
| `OWNER_FE01_4_ACCEPTANCE` | NOT_RUN |

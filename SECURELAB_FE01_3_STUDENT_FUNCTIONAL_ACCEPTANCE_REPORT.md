# SecureLab FE-01.3 — รายงานตรวจรับการจัดการนักศึกษา

## 1. สรุปผู้บริหาร

ทดสอบ 18 รายการบน UI ของ SecureLab ด้วย Chromium contexts แยกและข้อมูลสังเคราะห์ แก้ปัญหาที่ทำซ้ำได้ในหน้าจัดการนักศึกษา การบันทึกสถานะ การลบ และการส่งออก พร้อมทดสอบเส้นทางข้ามบทบาทตั้งแต่นำเข้าจนถึงเปิดใช้งานซ้ำและอ่านไฟล์ CSV ที่ดาวน์โหลดจริง สถานะ owner acceptance ยังรอยืนยัน

## 2. Baseline

FE-01.2 บันทึก 250 domain tests, 50 Chromium E2E, schema 7 และ WP21 หยุดอยู่ ตรวจ fingerprint ก่อนเริ่มแล้วตรงกับหลักฐานเดิม Frontend `C082201F3AAFCFA1CA8902910BFCE79375D1DB6EF1A40D011F62EE34288A343B` และ Backend `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` ใช้ working tree เดิม ณ HEAD `3f7c6d7` [FE-01.2](SECURELAB_FE01_2_UI_REFINEMENT_REPORT.md)

## 3–4. Coverage และ Acceptance Matrix

ทุกแถวด้านล่างอิงผลทดสอบที่รันใน FE-01.3 คอลัมน์เดิมบอกความครอบคลุมก่อนงาน รอบทดสอบทั้งหมดใช้ demo seed และ fixtures สังเคราะห์ ตัวทดสอบเปิด Admin/Student ผ่านหน้าแอป และ commit ผ่าน form, button หรือ dialog ปกติ มีการใส่ fixture โดยตรงเฉพาะสำหรับตั้งเงื่อนไขเริ่มต้นหรือขัดจังหวะ test storage

| Acceptance ID | ความครอบคลุมเดิม | ข้อมูล ขั้นตอน และสิ่งที่ยืนยันจากผลจริง | Browser test และ defect | ผล |
| --- | --- | --- | --- | --- |
| AC-01 Manual Student Creation | บางส่วน มี duplicate code | เปิดฟอร์มและส่งช่องว่าง ป้อนอีเมลซ้ำกับรหัสคนละคน และป้อนรหัสเดิมแบบมีขีด ระบบปฏิเสธ จากนั้นบันทึกรายชื่อใหม่พร้อม Major INET ปี 2567 และ RA แถวใหม่มีอีเมลตรงรหัส สถานะสมัครและใบหน้ายังไม่ลงทะเบียน และข้อมูลอ่านได้หลัง reload | `studentAcceptance.spec.ts` manual creation และ `fe01.spec.ts` manual creation | PASS |
| AC-02 CSV/XLSX/PDF Import | มี parser และ import UI ครบสามแบบ ต้องยืนยัน status และ context เพิ่ม | เลือกคณะ ภาควิชา สาขาและปี เปิดไฟล์จริง ตรวจชื่อ/รหัส แถวใหม่ แถวเดิม และ reload หลังบันทึก ใช้ไฟล์เสีย ชนิดผิด ข้อมูลไม่ครบ บริบทไม่ครบ ปีไม่ตรง ตัวตนขัดแย้ง และเกิน 10 MB ยืนยันว่า invalid batch ถูกปฏิเสธ | `fe01.spec.ts` CSV import, Admin imports XLSX/PDF และ import rejects | PASS |
| AC-03 Duplicate-safe Repeated Import | มี repeat/import tests เดิม เพิ่ม inactive และ identity conflicts | CSV ใช้รหัสมีขีดซ้ำจากแถวเดียวกัน และแถวบัญชีลงทะเบียนแล้ว ข้าม duplicate โดยเก็บ record เดิม จากนั้นนำเข้าซ้ำพร้อมรายชื่อ inactive แล้วไม่เพิ่มคน ส่วน XLSX/PDF นำเข้าไฟล์เดิมซ้ำแล้วเพิ่มศูนย์ ตรวจ Master และ Mock Account เดิม รวม conflict รหัสซ้ำต่างชื่อและอีเมลซ้ำคนละรหัส | `fe01.spec.ts` CSV import, Admin imports XLSX/PDF และ import rejects | PASS |
| AC-04 Student Search | ขาดตรวจผลตามชุดข้อมูล | ค้นรหัสเต็ม/บางส่วน ชื่อไทย/อังกฤษเต็ม/บางส่วน และคำที่ไม่มีผล เปรียบเทียบจำนวนในตารางกับข้อมูลที่เก็บ ล้างแล้วกลับครบ ใช้ search ร่วมกับ filter สถานะ | `studentAcceptance.spec.ts` search, filter counts and admission-year groups | PASS |
| AC-05 Operational Status Filter | บางส่วน มี suspended เคสเดียว | เลือก active, suspended, graduated-inactive และทุกสถานะ ตรวจจำนวนผลตาม Student Master ใช้ชื่อไทยที่เป็น active ร่วมกับ suspended แล้วผลว่าง | `studentAcceptance.spec.ts` search and filters | PASS |
| AC-06 Registration Status Filter | บางส่วน มี registered | เลือก no/yes/ทั้งหมดและผสม operational filter ตรวจ count เทียบสถานะ Mock Account ของชุดเดโม การเพิ่ม Master อย่างเดียวไม่เพิ่มเลขลงทะเบียน | `studentAcceptance.spec.ts` search and filters, `adminRefinement.spec.ts` statuses และ cross-role | PASS |
| AC-07 Face Enrollment Status Filter | บางส่วน มี yes/no แยก | เลือก yes/no/ทั้งหมดแล้วผสม registration และ operational filter กลุ่มที่ไม่สมัครยังไม่มี `verified_mock` UI และ screenshot ระบุว่าเป็นการจำลอง | `studentAcceptance.spec.ts` search and filters และ `adminRefinement.spec.ts` statuses | PASS |
| AC-08 Admission Year Grouping | มีตัวกรองปี แต่ไม่มีหัวกลุ่มหรือ count | เข้าโหมดตามปี เห็นหัวกลุ่ม 68 และ 67 กับยอด 1 และ 22 ใน fixture 23 คน เลือกทีละปี ตรวจชั้นปีจาก `2569 - admissionYear + 1` ตรวจคู่กับ search ผลว่างและย้อนโหมดรวม | `studentAcceptance.spec.ts` search and filters · D-06 | PASS |
| AC-09 Student Details | บางส่วน เปิด dialog ได้ แต่ขาดสถานะใช้งาน | เปิดรายละเอียดสามแถวจากเมนู ⋮ เทียบรหัส ชื่อ อีเมล และสามสถานะของเจ้าของแถว กด Escape กลับโฟกัสปุ่มเดิม เมนูคีย์บอร์ดตรวจซ้ำด้วย suite เดิม | `studentAcceptance.spec.ts` detail dialog, `adminRefinement.spec.ts` menu · D-02 | PASS |
| AC-10 Edit Student | เดิมทดสอบเปิด editor | เปิดแก้รายการที่สร้างในฟอร์ม เปลี่ยนชื่อ/ยกเลิกแล้ว storage เท่าเดิม ลองเปลี่ยนรหัส/อีเมลให้ซ้ำแล้วบันทึกไม่ได้ เปลี่ยนปีแล้วกลุ่มที่ใช้ร่วมกันไม่ได้หายจากตัวเลือก แก้ชื่อที่อนุญาตได้และคง ID, กลุ่มเรียนและ `isFirstTime` ตรวจด้วยหน้าใหม่ | `studentAcceptance.spec.ts` manual creation/edit · D-01 | PASS |
| AC-11 Suspend and Reactivate | บางส่วน มีเปลี่ยนสถานะ UI | ยกเลิกแล้วสถานะเดิม ระงับแล้วแสดงในตัวกรอง บัญชีเดิมยังลงทะเบียนและใบหน้ายัง verified แต่ Mock Login ถูกปฏิเสธ เปิดใช้งานแล้ว login ได้ หลัง reload ยัง active ทดสอบ quota แล้วไม่มีการปิดยืนยันก่อนสำเร็จ | `fe01.spec.ts` cross-role, `studentAcceptance.spec.ts` failed status writes · D-03 | PASS |
| AC-12 Deletion Conditions | เดิมมีการปฏิเสธ Student ที่มีประวัติ/บัญชี | ยกเลิกลบและยืนยันลบรายชื่อสังเคราะห์ที่ไม่มี reference ตรวจผลหลังเปิด context ใหม่ ทดสอบ Student อ้างอิงจากบัญชีและประวัติเดิม รวมรายชื่อที่มีแต่ individual exam timing แล้วต้องเก็บ Student กับ Exam เดิม | `studentAcceptance.spec.ts` manual/delete และ historical timing, `adminRefinement.spec.ts` menu · D-04 | PASS |
| AC-13 Eligible Student Registration | มี import-to-registration | Admin นำเข้า Student จาก UTF-8 CSV แล้ว Student เลือกอีเมลที่ตรง ตั้งรหัสผ่าน และตรวจข้อมูลวิชาการ การไปต่อก่อน Mock Face Enrollment ถูกปิด หลังผ่านจึงลงทะเบียน ผูกบัญชีเดียวกับ Student ID เดิมและเข้า Mock Login ได้ | `fe01.spec.ts` cross-role | PASS |
| AC-14 Ineligible Student Registration Rejection | เดิมมี unknown/inactive และ duplicate | ทดลอง valid domain ที่ไม่มีรายชื่อ รหัสเดิมที่มี Master email ไม่ตรง โดเมนที่ไม่รองรับ นักศึกษาที่ inactive และบัญชีลงทะเบียนแล้ว ปฏิเสธด้วยข้อความภาษาไทย การทดสอบ mismatch เทียบ Student และ Mock Account storage ก่อนกับหลัง | `fe01.spec.ts` registration denies และ cross-role, `studentAcceptance.spec.ts` incompatible Master email | PASS |
| AC-15 Admin Status after Registration | เดิมมีใบหน้าและตัวกรอง registered | หลังลงทะเบียนกลับ Admin ตรงแถว ตัวกรองสมัครและใบหน้าร่วมกันได้ คอลัมน์ปกติ / ลงทะเบียนแล้ว / ลงทะเบียนแล้วถูกต้อง ยอดรวม Student เพิ่มจาก import ครั้งเดียว ส่วน registered/enrolled เพิ่มหลังยืนยัน เปิด browser context ใหม่ด้วย test storage แล้วสถานะยังอยู่ | `fe01.spec.ts` cross-role · ภาพ registered | PASS |
| AC-16 CSV Export | ขาดตรวจ bytes ดาวน์โหลด | โหลดไฟล์จากปุ่มจริง ตรวจชื่อ .csv, UTF-8 BOM, header, row count ทั้ง unfiltered และ filtered ตรวจ code มี 0 นำหน้า ชื่อไทย comma, quote, newline, academic fields, status และข้อความขึ้นต้นคล้ายสูตรซึ่งถูก prefix เป็นข้อความ | `studentAcceptance.spec.ts` export และ `fe01.spec.ts` cross-role · D-05 | PASS |
| AC-17 Reload Persistence | บางส่วน มี reload จำนวนน้อย | นำเข้า สร้าง manual แก้ สมัคร ระงับ เปิดใช้งาน และลบ ผ่าน UI แล้วเทียบ persisted records หลัง refresh, navigation, หน้าใหม่ใน context เดิม และ context restart จาก storageState ชื่อ Major และ references ตรวจทั้ง schema 5/6 และ 7 | `studentAcceptance.spec.ts` manual/restart, `fe01.spec.ts` cross-role และ `academicMigration.spec.ts` | PASS |
| AC-18 Academic Major Verification | มี fresh และ migration ครอบคลุม | ตรวจทั้ง 5 Major จาก fresh, persisted schema 5 และ schema 6 หลังเปิดและ reload ภายใต้ IT code/ID แยกแม้ชื่อซ้ำ ตัวเลือกมี Code + Name กลุ่มเรียนและ Student/Exam references เดิม ข้อมูลเพิ่มเองไม่หายและสร้าง Faculty เพิ่มผ่าน UI ได้ | `academicMigration.spec.ts`, `adminRefinement.spec.ts` schema 6, `fe01.spec.ts` academic seed | PASS |

**รวม 18 รายการ · PASS 18 · FAIL 0 · BLOCKED 0 · NOT_RUN 0**

## 5. ผลแยกตามชนิดไฟล์

| ชนิด | ไฟล์ทดสอบ | ผล |
| --- | --- | --- |
| AC-02A CSV | UTF-8 BOM สร้างใน `e2e/fe01.spec.ts` | ผ่าน preview ชื่อและรหัสมีขีด แยกแถวเดิมและซ้ำ บันทึกหนึ่ง Student และคงสถานะเริ่มต้น |
| AC-02B XLSX | `e2e/fixtures/roster.xlsx` | อ่านชีตแรก พบ `6700000000001` และ `Demo Student` บันทึกและ reload ได้ สมัคร/ใบหน้าเริ่มต้นเป็นยังไม่ลงทะเบียน นำเข้าซ้ำข้ามแถวเดิม |
| AC-02C PDF | `e2e/fixtures/roster.pdf` | อ่านตารางข้อความจริง ได้ข้อมูลเดียวกับ fixture XLSX และผ่าน commit/reload/repeat ทดสอบ PDF ที่อ่านไม่ได้และปฏิเสธด้วยข้อความภาษาไทย |

## 6. เส้นทางข้ามบทบาทและหลักฐาน

| ขั้น | ค่าคาดหวังและผลจริง | หลักฐาน |
| --- | --- | --- |
| Import และอ่านแถว | เพิ่มรายการใหม่ 1 แถวและข้าม 2 แถวเดิม/ซ้ำ สถานะไม่สมัคร | [หลังนำเข้า](docs/verification/fe013/fe013-imported.png) |
| สมัครและ Mock Face Enrollment | ต้องผ่านขั้นใบหน้าจำลองก่อนจบบัญชี Student ID เดิมมี 1 Mock Account พร้อม `verified_mock` | [Admin หลังลงทะเบียน](docs/verification/fe013/fe013-registered.png) |
| ระงับและลองเข้า | ยืนยันระงับแล้วสถานะขึ้นถูกระงับ Mock Login ปฏิเสธ รักษาสถานะการสมัครและใบหน้า | [หลังระงับ](docs/verification/fe013/fe013-suspended.png) |
| เปิดใช้งาน และตรวจหลังรีโหลด | Mock Login สำเร็จ admin เห็นปกติและสองสถานะลงทะเบียนแล้ว | [หลังเปิดใช้งานและส่งออก](docs/verification/fe013/fe013-reactivated.png) |
| Export โดยค้นรหัส | CSV มี 1 แถว ตรงกับ Student Master, academic context และ `active` Student/Account อย่างละหนึ่งรายการ | [CSV ที่ดาวน์โหลดจริง](docs/verification/fe013/fe013-cross-role.csv) |

## 7–9. กรณีปฏิเสธ Export และ Persistence

- ผลทดสอบกรณีปฏิเสธรวม invalid academic context, code/email conflict, ไฟล์ตีความไม่ได้, ขนาดเกินกำหนด, quota, stale import, duplicate account และ historic-reference delete ไม่มีการยืนยันว่าบันทึกสำเร็จในกรณีที่เกิดข้อผิดพลาดที่ทดสอบ
- Export ตามสัญญาที่ README ระบุ ส่งออกทุก record ที่ตรง filter แม้อยู่คนละหน้า ตัวอ่านตรวจ UTF-8 BOM, 10 headers, code เป็น string, ไม่มี duplicate code และ round-trip ของ comma, quote, newline กับข้อความไทย มี apostrophe สำหรับ cell ที่ขึ้นต้นคล้ายสูตร และไม่ส่ง credential หรือข้อมูลใบหน้าจริง [ไฟล์ทดสอบการ escape](docs/verification/fe013/synthetic-student-export.csv)
- เทียบ LocalStorage ผ่าน reload, navigation, หน้าใหม่ และ storageState restart เก็บ schema 7 กับ journal เดิม Student workflow ไม่มี upload bytes ใน IndexedDB ที่ต้องตรวจตรงๆ การทดสอบ regression ของ IndexedDB เดิมยังรันครบ

## 10–13. Defects, Root Causes และผลแก้ไข

| ID | AC | Severity | ยืนยันก่อนแก้และสาเหตุ | จุดที่แก้และผลทดสอบซ้ำ |
| --- | --- | --- | --- | --- |
| D-01 | AC-10/17 | HIGH | แก้ชื่อของ Master ใหม่แล้ว `isFirstTime` เปลี่ยน true → false ฟอร์มส่ง false ทุกครั้ง | `StudentManagement.tsx` คงค่าของ record ที่แก้ รายชื่อใหม่ยังใช้ค่า create เดิม ทดสอบ edit, cancel และ reload ผ่าน |
| D-02 | AC-09 | MEDIUM | เปิดรายละเอียด Student พบ registration และ mock face แต่ไม่มีสถานะใช้งาน | `StudentManagement.tsx` เพิ่ม field จาก Student lifecycle เดียวกับตาราง ตรวจสามแถวและโฟกัสหลังปิดผ่าน |
| D-03 | AC-11 | MEDIUM | ฉีด quota แล้ว toast แจ้งบันทึกไม่ได้ แต่กล่องยืนยันปิดเหมือนสำเร็จ เพราะ UI ใช้ `true` ทับผล | `AppContext.tsx` ส่งผล commit กลับผู้เรียก Student ทั้งสองจุด กล่องยังเปิดและค่าที่บันทึกคงเดิมเมื่อเขียนไม่ได้ |
| D-04 | AC-12 | CRITICAL | ลบ Student ที่อ้างถึงจากการปรับเวลารายบุคคลได้ เพราะ guard เดิมไม่ได้อ่าน key ใน Exam timing | `AppContext.tsx` ตรวจการปรับเวลา reopening และ audit references ตาม Stable ID พร้อมรอ journal ก่อนตอบผลลบ ตรวจการปฏิเสธและการลบที่อนุญาตผ่าน |
| D-05 | AC-16 | MEDIUM | CSV ที่ดาวน์โหลดมีข้อความนำหน้าคล้ายสูตรโดยไม่มีการ escape เพิ่ม การใส่ double quote อย่างเดียวรักษารูป CSV แต่ไม่ทำให้โปรแกรมตารางคำนวณถือเป็นข้อความ | `StudentManagement.tsx` เติม apostrophe สำหรับคำนำหน้าที่เสี่ยง ตรวจ bytes และ parsed output จริงผ่าน |
| D-06 | AC-08 | MEDIUM | เปลี่ยนโหมดปีแล้วได้ filter แต่ไม่มีหัวกลุ่มและยอด | `StudentManagement.tsx` จัดกลุ่มแถวตามปี พร้อม count จาก filtered records ทุกหน้า และรักษา paging เดิม [ภาพหัวกลุ่ม](docs/verification/fe013/fe013-admission-groups.png) |

ทุก defect ข้างต้น retest ผ่าน หลักฐานก่อนแก้อยู่ที่ `%TEMP%\securelab-fe013\pre-fix.log` และ `grouping-before.log` รอบแรกของการเตรียม test พบข้อจำกัด Node ESM import ของ PapaParse และ precondition ของ fixture ชื่อไทยที่ยังมี first/last name ของ demo เดิม แก้เฉพาะ test setup ก่อนใช้หลักฐานตัดสินผล AC

## 14–17. Regression, บันทึกการทดสอบ และ Backend

| คำสั่งและขอบเขต | ผลจริง |
| --- | --- |
| `npm.cmd run test:e2e -- e2e/studentAcceptance.spec.ts e2e/fe01.spec.ts e2e/adminRefinement.spec.ts e2e/academicMigration.spec.ts` | 24/24, exit 0 |
| Domain จาก package.json ทุก 20 scripts | 250/250, fail 0, skip 0, exit 0 ทุกคำสั่ง |
| `npm.cmd run test:e2e` รอบแรก | 57/57, fail 0, skip 0, 0 retries, exit 0, 2.0 นาที |
| `npm.cmd run test:e2e` รอบสอง | 57/57, fail 0, skip 0, 0 retries, exit 0, 1.8 นาที |
| `npm.cmd run lint`, `npm.cmd run check:persistence`, `npm.cmd run build`, `git diff --check` | Exit 0 |
| `npm.cmd audit` และ `npm.cmd audit --omit=dev` | Exit 0, พบ 0 vulnerabilities ทั้งสองคำสั่ง |

Chromium ทั้งสองรอบใช้ 4 workers และ fingerprint เดียวกัน มีคำเตือน NO_COLOR/FORCE_COLOR ของ runner, Vite bundle chunk เกิน 500 kB และ LF/CRLF normalization บน Windows บันทึกอยู่ใน `%TEMP%\securelab-fe013` ที่ `targeted.log`, `e2e-1.log`, `e2e-2.log` และไฟล์ตามชื่อแต่ละคำสั่ง

ทดสอบเสริมที่พอร์ต 3000 ใน isolated Chromium ตรวจกลุ่มปีและเปิดรายละเอียดของ Student เดโมสองรายการ เทียบคณะ ภาควิชา สาขา ปี และกลุ่มเรียน ตรวจปฏิเสธการลบซ้ำแยกสาม preconditions ได้แก่ reopening, audit และ registered account โดยใช้ ID สังเคราะห์แล้วกดผ่าน dialog ปกติ [รายละเอียดนักศึกษา](docs/verification/fe013/fe013-detail.png) · [มุมมองตามปี](docs/verification/fe013/fe013-admission-groups.png)

Frontend ยังตอบ HTTP 200 ที่พอร์ต 3000 และ hash หลังงานเป็น `D8A731F215030B02736BCEF0913D706C371D746097AB8F8B930C9B03268F92B8` Backend hash คงเดิม `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` FastAPI และ PostgreSQL ของ WP21 หยุดอยู่ งาน Backend ถัดไปอยู่ในสถานะ ON_HOLD

## 18–19. ขอบเขตและคำแนะนำตรวจรับ

ผลยืนยันความพร้อมทางเทคนิคเฉพาะ Frontend prototype ตัวอ่าน PDF รองรับตารางข้อความรูปแบบที่ทดสอบ CSV เก็บเลข 0 นำหน้าในไฟล์และเมื่อ parse เป็นข้อความ โปรแกรมตารางคำนวณอาจอนุมานประเภทคอลัมน์เมื่อเปิดไฟล์เอง การทดสอบใช้ profile ควบคุมและ credentials สังเคราะห์ Face Enrollment เป็นการจำลอง

เจ้าของตรวจรับได้จาก [localhost:3000](http://localhost:3000) → **จัดการผู้ใช้งาน → นักศึกษา** ตรวจแถวและตัวกรอง จากนั้นตรวจโหมดตามปีและไฟล์ส่งออก การตรวจรับของเจ้าของยังรอการยืนยัน

## Mandatory completion gates

| Gate | ผล |
| --- | --- |
| `ALL_18_ACCEPTANCE_ITEMS_EXECUTED` | YES |
| `ALL_18_ACCEPTANCE_ITEMS_PASSED` | YES |
| `CSV_IMPORT_VERIFIED` | YES |
| `XLSX_IMPORT_VERIFIED` | YES |
| `PDF_TEXT_TABLE_IMPORT_VERIFIED` | YES |
| `DUPLICATE_PREVENTION_VERIFIED` | YES |
| `SEARCH_AND_FILTERS_VERIFIED` | YES |
| `ADMISSION_YEAR_GROUPING_VERIFIED` | YES |
| `STUDENT_ACTION_MENU_VERIFIED` | YES |
| `STUDENT_DELETION_GUARDS_VERIFIED` | YES |
| `REGISTRATION_ELIGIBILITY_VERIFIED` | YES |
| `CROSS_ROLE_WORKFLOW_VERIFIED` | YES |
| `CSV_EXPORT_CONTENT_VERIFIED` | YES |
| `PERSISTENCE_VERIFIED` | YES |
| `FIVE_MAJOR_REQUIREMENTS_VERIFIED` | YES |
| `ALL_CONFIRMED_IN_SCOPE_DEFECTS_RESOLVED` | YES |
| `FRONTEND_DOMAIN_REGRESSION_PASSED` | YES |
| `TWO_CONSECUTIVE_E2E_RUNS_PASSED` | YES |
| `FRONTEND_BUILD_PASSED` | YES |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES |
| `FE01_3_TECHNICAL_ACCEPTANCE_RECOMMENDED` | YES |
| `OWNER_FE01_ACCEPTANCE` | NOT_RUN |
| `READY_FOR_NEXT_ADMIN_FEATURE_REVIEW` | YES |
| `OWNER_EXISTING_BROWSER_VERIFIED` | NOT_RUN |
| `PRODUCTION_SECURITY_VERIFIED` | NOT_RUN |
| `REAL_FACE_VERIFICATION_VERIFIED` | NOT_RUN |

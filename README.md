# SecureLab

SecureLab เป็น frontend prototype ภาษาไทยสำหรับการจัดสอบในห้องปฏิบัติการ การจัดการผู้ใช้งาน/รายวิชา และการส่งไฟล์ข้อสอบ ใช้ React 19, TypeScript, Vite 6 และ Tailwind CSS 4 ระบบ Login, ICIT, biometric verification, exam monitoring, file transfer และ integrity checking เป็นการจำลองใน browser และยังไม่มี production backend

## เริ่มใช้งาน Frontend แบบ standalone

ติดตั้ง Node.js และ npm แล้วรัน:

```sh
npm ci
npm run dev
```

เปิด <http://localhost:3000> แอปเริ่มที่หน้า Login เสมอ จากนั้นเลือกบัญชีจำลองสำหรับ Student, Teacher หรือ Admin ใน PowerShell ใช้ `npm.cmd` แทน `npm` หาก execution policy ปิดกั้น `npm.ps1`

Frontend ใช้ Mock Authentication, AppContext และ browser storage เปิดใช้งานได้โดยปิด FastAPI และ PostgreSQL ของ WP21 ไม่ต้องตั้ง Backend URL หรือ API key ห้ามใส่ secret ใน client-side environment variables หรือ commit ไฟล์ `.env` ที่มีข้อมูลจริง

## Backend Foundation ของ WP21

WP21 เสร็จสิ้นการตรวจในสภาพแวดล้อม development/test ประกอบด้วย FastAPI, PostgreSQL, Alembic, Docker Compose, dependency lock และชุดทดสอบ WP21 เป็นหลักฐานของ foundation เดิม. Real authentication ใช้ WP24 ตามหัวข้อถัดไป และ Frontend ต้นแบบยังเปิดแบบ standalone ได้.

เมื่อต้องการเปิด Backend ให้เตรียม secrets และ build image ตามคู่มือ แล้วรัน `docker compose -f backend/compose.yaml up -d --no-build --wait api` จาก repository root โดย Compose จะเปิด PostgreSQL, migration service และ FastAPI ตามลำดับ `GET /health/live` ตรวจว่า API ตอบสนอง และ `GET /health/ready` ตรวจการเชื่อมต่อ PostgreSQL ค่าเริ่มต้นของ API คือ `127.0.0.1:18080` ส่วน business API ในเอกสารสถาปัตยกรรมเป็น target design [คู่มือ Backend](backend/README.md) · [ผลตรวจ WP21](SECURELAB_WP21_BACKEND_FOUNDATION_REPORT.md) · [รายงานปิดงาน WP21](SECURELAB_WP21_CLOSURE_REPORT.md)

## โหมดข้อมูลจริง WP24–WP26

รัน `powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/start-wp24-real.ps1 -Release WP26` แล้วเปิดแอปที่ port 3001 คำสั่งตรวจ image, revision `0006_wp26_lifecycle` และ same-origin proxy ไปยัง FastAPI ที่ port 28083 Admin ใช้ Academic Management, Student/Teacher Master, Group Members, Admin Directory และ supervised activation กับ PostgreSQL ได้ Student และ Teacher ใช้บัญชีที่เปิดใช้งานแล้วเข้าสู่ระบบเพื่อเปิดข้อมูลของตนเองได้ บริการรายวิชาและการสอบเก็บสถานะตาม Work Package ใน V7 Progress โหมดต้นแบบเปิดแยกด้วย `npm.cmd run dev` [V7 Startup Guide](SECURELAB_V7_LOCAL_STARTUP_GUIDE.md) · [V7 Progress](SECURELAB_AUTONOMOUS_V7_PROGRESS.md)

[คู่มือเริ่มระบบ V7](SECURELAB_V7_LOCAL_STARTUP_GUIDE.md) · [ความคืบหน้า V7](SECURELAB_AUTONOMOUS_V7_PROGRESS.md) · [คู่มือเปลี่ยนรหัสผ่านครั้งแรก](SECURELAB_WP24_OPERATOR_LOGIN_GUIDE.md)

## คำสั่งพัฒนา

| คำสั่ง | การทำงาน |
| --- | --- |
| `npm ci` | ติดตั้ง dependencies จาก lockfile |
| `npm run dev` | เปิด Vite ที่ port 3000 และ LAN |
| `npm run lint` | ตรวจ TypeScript ด้วย `tsc --noEmit` |
| `npm run check:persistence` | ตรวจ TypeScript แบบ strict เฉพาะ browser persistence และ staged uploads |
| `npm run test:persistence` | ทดสอบ migration, redo journal, stale writes และการจัดการ storage failure |
| `npm run test:e2e` | รัน Chromium tests ด้วย Vite ที่ origin สำหรับทดสอบ `127.0.0.1:43121` |
| `npm run test:e2e:headed` | เปิดหน้าต่าง Chromium ระหว่างรันทดสอบ ใช้หนึ่ง worker |
| `npm run test:auth` | ทดสอบโดเมนอีเมล การแยกบทบาท รหัสผ่านจำลอง การลงทะเบียนใบหน้า และ auth migration |
| `npm run test:academic` | ทดสอบ academic model, migration, Class Group, Teacher affiliation และ validation |
| `npm run test:courses` | ทดสอบ Course/Section, teacher assignment, cohort collision และ portal eligibility |
| `npm run test:rooms` | ทดสอบชั้น ห้อง ผังที่นั่ง อุปกรณ์ การย้ายข้อมูล และการป้องกันข้อมูลที่ถูกอ้างอิง |
| `npm run test:exam-wizard` | ทดสอบการสร้าง/แก้ไขการสอบ ร่างการสอบ สิทธิ์ผู้สอน และการตรวจสอบเวลา/ห้องสอบ |
| `npm run test:exam-management` | ทดสอบการค้นหาและตัวกรองรายการสอบของอาจารย์ |
| `npm run test:demo-time` | ทดสอบเวลาเดโม, preset, guard และสถานะข้ามหน้า |
| `npm run test:student-demo` | ทดสอบการเข้าสอบและส่งซ้ำในโหมดทดสอบโดยไม่แก้ submission หลัก |
| `npm run test:exam-status` | ทดสอบสถานะสอบจากวันเวลาและกฎการเข้าสอบ |
| `npm run test:monitoring` | ทดสอบสิทธิ์และข้อมูลปฏิทิน/ภาพรวมการติดตามสอบ |
| `npm run build` | สร้าง production bundle ใน `dist/` |
| `npm run preview` | เปิด production bundle ในเครื่อง |
| `git diff --check` | ตรวจ whitespace errors |

## โครงสร้างโครงการ

- `src/main.tsx`, `src/App.tsx`: startup, login-first และ role-based flow
- `src/components/student/`: identity, exam rules, progress stepper, staged upload และ submission
- `src/components/teacher/`: courses, exams, monitoring, integrity และ reopening
- `src/components/admin/`: dashboard, users, academic structure, Course/Section, rooms, biometric, security, audit และ profile
- `src/components/common/`, `src/components/simulation/`: shared UI และเครื่องมือจำลอง
- `src/components/auth/`: Auth landing, mock Google account selector และ Registration 5 ขั้น
- `src/context/AppContext.tsx`: state, CRUD, persistence และ forward migration
- `src/types.ts`, `src/types/`: domain models
- `src/data/`: mock/seed data
- `src/services/academicState.ts`: academic relationships, migration, selectors และ validation
- `src/services/authState.ts`, `src/types/auth.ts`: กฎโดเมนอีเมล บัญชี mock สถานะใบหน้า และ auth persistence
- `src/services/academicStructureWizard.ts`: atomic-like academic structure wizard transaction
- `src/services/courseState.ts`: Course/Section migration, validation และ portal projections
- `src/services/roomState.ts`, `src/types/rooms.ts`: Floor/Physical Room/Exam Room, ผังที่นั่ง, อุปกรณ์ และ room migration
- `src/services/examWizard.ts`: state ของ Wizard, validation, policy mock และร่างการสอบ
- `src/services/teacherExamManagement.ts`: ตัวกรองรายการสอบของอาจารย์
- `src/services/teacherMonitoring.ts`: สิทธิ์ผู้สอน การสรุปตารางสอบ และตัวกรองติดตามสอบ
- `src/services/demoTime.ts`, `src/utils/useExamClock.ts`: เวลาเดโมชั่วคราวและนาฬิกากลางของหน้าเว็บ
- `src/services/stagedUploadStorage.ts`: IndexedDB staged-file persistence
- `src/utils/academicCalendar.ts`: ปีการศึกษาและภาคเรียนปัจจุบันตาม Asia/Bangkok
- `src/utils/academicYear.ts`: admission code และ derived year level

## ภาษาและ Navigation

UI ปัจจุบันบังคับภาษาไทยทั้งระบบ แต่ Context ยังเก็บ language API เพื่อ compatibility Admin ใช้ hash routes เช่น `#/admin/users/students`, `#/admin/faculties-and-groups` และ `#/admin/courses` การ refresh ยังคงเริ่มที่ Login แล้วเปิด Admin route จาก hash หลังเข้าสู่ระบบ

บทบาท `student`, `teacher` และ `admin` เป็นบทบาทคงที่ แต่ละบทบาทมีเมนูแยกกัน ผู้ดูแลระบบตรวจการแจ้งเตือนล่าสุดจากแดชบอร์ดและดู Audit Log จากเมนูบันทึกประวัติระบบ ลิงก์เดิมของข้อมูลใบหน้าอ้างอิงและหน้ากฎตรวจจับแยกเปิดแดชบอร์ดผู้ดูแลระบบ การตั้งนโยบายรายรอบยังอยู่ใน Exam Wizard และการลงทะเบียนใบหน้าแบบจำลองยังอยู่ในขั้นตอนยืนยันตัวตน

เมนู **ข้อมูลอาจารย์ผู้สอน** อยู่ถัดจากคลังไฟล์คำตอบ แสดง Teacher Master ของบัญชีที่เข้าสู่ระบบแบบ Mock โดยอ้างอิง Account ID และ Teacher ID ข้อมูลเป็นแบบอ่านอย่างเดียวและสรุปรายวิชา ตอนเรียน และการสอบที่มีสิทธิ์ในภาคปัจจุบันตาม Academic Calendar การสลับบทบาทเดโมอย่างเดียวจะแสดงข้อความให้เข้าสู่ระบบด้วยบัญชีอาจารย์ รีเฟรชแล้วเข้าสู่ระบบใหม่เพื่อดูโปรไฟล์

## Authentication และ Registration Mockup

หน้าเริ่มต้นมี `เข้าสู่ระบบ` และ `ลงทะเบียน` โดยใช้ตัวเลือกบัญชี Google แบบจำลอง ยังไม่มี Google OAuth หรือ backend session จริง โดเมนที่รองรับคือ:

- นักศึกษา: `@email.kmutnb.ac.th` และชื่อบัญชีต้องเป็น `s` ตามด้วยรหัสนักศึกษา เช่น `s6701011500167@email.kmutnb.ac.th`
- อาจารย์/ผู้ดูแลระบบ: `@itm.kmutnb.ac.th`

โดเมน `@itm.kmutnb.ac.th` ระบุเพียงว่าเป็นบัญชีบุคลากร ระบบต้องแยก Teacher/Admin จาก mock account record อีกครั้ง และบัญชี Admin ต้องถูก provision ไว้ล่วงหน้า ไม่มี public self-registration สำหรับ Admin

Student Registration มี 5 ขั้น: บัญชี Google จำลอง → ตั้งรหัสผ่าน → ข้อมูลนักศึกษา → ใบหน้า → ตรวจสอบและยืนยัน Teacher ใช้ขั้นตอนเดียวกัน โดยขั้นข้อมูลเป็นข้อมูลอาจารย์ รหัสผ่านต้องยาวอย่างน้อย 8 ตัว มีตัวอักษรอังกฤษและตัวเลข ยืนยันให้ตรงกัน และห้ามมีช่องว่างต้น/ท้าย ขั้นใบหน้าเป็นข้อบังคับ: กดเริ่มสแกนแล้วระบบจำลองภารกิจ 6 ท่าทางทีละขั้น เมื่อครบจะได้ `verified_mock` และไปหน้า Review ได้ทันที ไม่มีรายการตรวจสอบชุดที่สอง เก็บเฉพาะ `FaceEnrollmentStatus` แบบ mock ไม่เปิดกล้องจริง ไม่เก็บภาพ และไม่ทำ biometric matching เมื่อลงทะเบียนสำเร็จ ระบบจะกลับไป Login โดยไม่สร้าง production session

หน้า Login จำลองตรวจอีเมลและรหัสผ่านจากข้อมูล auth mock เดียวกัน บัญชีเดโมที่ลงทะเบียนก่อนเพิ่มขั้นรหัสผ่านใช้ `SecureLab123` เพื่อความเข้ากันได้เท่านั้น การเปลี่ยนบัญชีในขั้นลงทะเบียนจะล้างรหัสผ่านชั่วคราวของบัญชีก่อนหน้า และหน้า Review แสดงเพียงสถานะว่าตั้งรหัสผ่านแล้ว

นักศึกษาต้องมี Student Master ที่เปิดใช้งานและมีอีเมลมหาวิทยาลัยกับรหัสนักศึกษาตรงกันก่อนลงทะเบียน ระบบตรวจความสัมพันธ์ของคณะ ภาควิชา สาขาวิชา ปีที่เข้าศึกษา และกลุ่มเรียนก่อนเริ่มและก่อนบันทึก หน้าลงทะเบียนแสดงข้อมูล Master ให้อ่านได้อย่างเดียว หากข้อมูลคลาดเคลื่อนให้ติดต่อ Admin การยืนยันจะเพิ่มสถานะบัญชีจำลองให้กับ Student ID เดิม ชั้นปีคำนวณจาก `admissionYear` ที่เก็บไว้ใน Master

## การจัดการผู้ใช้งาน

ในหน้า **จัดการข้อมูลนักศึกษา → นำเข้ารายชื่อนักศึกษา** เลือกคณะ ภาควิชา สาขาวิชา ปีที่เข้าศึกษา และกลุ่มเรียนถ้าต้องการ ดาวน์โหลดตัวอย่าง CSV ได้ในหน้าต่างเดียวกัน ระบบอ่าน CSV แบบ UTF-8, Excel (.xlsx ชีตแรก) และ PDF แบบตารางข้อความที่เลือกข้อความได้ ขนาดไม่เกิน 10 MB ใช้คอลัมน์ ลำดับ / เลขประจำตัวนักศึกษา / อีเมล / ชื่อ - สกุล รหัสมีขีดได้ และระบุคอลัมน์ปีที่เข้าศึกษาแบบปี พ.ศ. เต็มได้ถ้าต้องการ

หน้าพรีวิวแยกแถวใหม่ รายชื่อเดิมที่ตรงกัน แถวซ้ำในไฟล์ ข้อมูลตัวตนขัดแย้ง แถวไม่ถูกต้อง และปีที่เข้าศึกษาขัดแย้ง ระบบข้ามรายชื่อเดิมที่ตรงกันและแถวซ้ำที่เหมือนกัน ถ้ามีข้อมูลขัดแย้งหรือแถวไม่ถูกต้อง การยืนยันจะถูกระงับทั้งชุด เมื่อยืนยัน ระบบตรวจซ้ำกับข้อมูลปัจจุบันและแจ้งจำนวนที่เพิ่มกับจำนวนแถวที่ข้ามหลังบันทึกสำเร็จ ตัวนำเข้าของอาจารย์ยังใช้เลือกรายชื่อที่มีสิทธิ์สอบจากตอนเรียนตามเดิม

หน้า Student Management แยกคอลัมน์สถานะ การลงทะเบียน และการลงทะเบียนใบหน้า สองคอลัมน์หลังอิง Mock Account การลงทะเบียนใบหน้าเป็นแบบจำลอง ใช้เมนู ⋮ ของแต่ละแถวเพื่อเปิดรายละเอียด แก้ไข ระงับหรือเปิดใช้งาน และยืนยันการลบ ยอดสรุปคิดจากนักศึกษาทั้งหมด ส่วนตัวกรองแสดงเฉพาะผลค้นหาที่ตรงเงื่อนไข

เมนูจัดการผู้ใช้งานมีหน้าภาพรวม นักศึกษา อาจารย์ และผู้ดูแลระบบ พร้อม search, filters, sorting, pagination, status actions และ CRUD ตามข้อจำกัดเดิม

Workflow “เพิ่มผู้ใช้งาน” เริ่มจากเลือกประเภทบัญชี เมื่อเข้าฟอร์มนักศึกษา อาจารย์ หรือผู้ดูแลระบบ ปุ่ม `ย้อนกลับ` จะกลับไปหน้าประเภทบัญชีโดยไม่ปิด modal และล้าง draft ของบทบาทนั้น ปุ่ม `X` ปิด workflow ทั้งหมด ฟอร์มนักศึกษาใช้ validation และ academic selectors ชุดเดียวกับ Student Management

Teacher affiliation ใช้ stable `facultyId` และ `departmentId` ตามโครงสร้างวิชาการเดียวกับนักศึกษา โดย selector cascade เป็น `คณะ → ภาควิชา` ฟิลด์ข้อความเดิมคงไว้เฉพาะ fallback ของ persisted legacy data รายวิชา/ตอนเรียนที่อาจารย์สอนยังมาจาก Primary Teacher และ Co-Teacher assignment ไม่ได้มาจาก profile affiliation

## โครงสร้างวิชาการ

ชุดเดโมมีคณะเทคโนโลยีและการจัดการอุตสาหกรรม ภาควิชาเทคโนโลยีสารสนเทศ (IT) และสาขา IT, ITI, INE, INET, ITT รหัสคณะ `FAC01` เป็นรหัสภายในตัวอย่าง ใช้ `รหัส — ชื่อสาขาวิชา` ในตัวเลือกเพื่อแยกสาขาที่ใช้ชื่อเดียวกัน

เมื่อ reload ที่ origin เดิม FE-01.1 ย้ายข้อมูลเดโม schema 5 ผ่าน redo journal และเก็บรายการที่แก้เองหรือมี reference ที่ย้ายไม่ได้ ส่วน schema 7 ของ FE-01.2 แก้ชื่อของ ITI, INET และ ITT ที่ยังตรงกับ record เดโมเดิม โดยคงรหัสและ ID ของสาขา [รายงาน FE-01.1](SECURELAB_FE01_1_ACADEMIC_MIGRATION_REPORT.md) · [รายงาน FE-01.2](SECURELAB_FE01_2_UI_REFINEMENT_REPORT.md)

Canonical hierarchy คือ:

```text
คณะ (Faculty)
└── ภาควิชา (Department)
    └── สาขาวิชา (Major)
```

Student academic identity ใช้:

```ts
{
  majorId: string;
  admissionYear: number;
  classGroupId?: string;
}
```

คณะและภาควิชาของนักศึกษาถูก derive จาก `majorId` ส่วน `classGroupId` เป็นกลุ่มประจำแบบ lightweight เช่น RA/RB ไม่ใช่ parent ระดับที่สี่ของ hierarchy และนักศึกษามีกลุ่มประจำได้ไม่เกินหนึ่งกลุ่ม

หน้า `จัดการคณะและกลุ่มเรียน` มีสี่แท็บ:

```text
[ คณะ ] [ ภาควิชา ] [ สาขาวิชา ] [ กลุ่มเรียน ]
```

Class Group ผูกกับ `majorId + admissionYear` และเก็บ sequence ภายใน กลุ่มใหม่สร้างรหัสอัตโนมัติ เช่น `INET-DE-RA`, `INET-DE-RB`, `INET-DE-RC` ลำดับที่เคยใช้แล้วจะไม่ถูกนำกลับมาใช้แม้กลุ่มถูกปิดใช้งานหรือลบอย่างปลอดภัย การลบถูกป้องกันเมื่อยังมีนักศึกษาหรือ Section อ้างอิง

ปุ่ม `เพิ่มโครงสร้างการศึกษา` เปิด Wizard 5 ขั้น:

```text
คณะ → ภาควิชา → สาขาวิชา → ปีที่เข้าศึกษาและกลุ่มเรียน → ตรวจสอบและบันทึก
```

แต่ละขั้นเลือกข้อมูลเดิมหรือสร้างใหม่ได้ Wizard แสดง preview ของรหัสกลุ่ม ตรวจข้อมูลทั้งหมดบน state ชั่วคราว และ commit ครั้งเดียวเมื่อยืนยัน รายการที่ไม่ผ่าน validation จะไม่ถูกบันทึกบางส่วน

## ปีที่เข้าศึกษาและชั้นปี

`admissionYear` เก็บเป็นปีพุทธศักราชเต็ม เช่น `2567` และแสดงเป็น `ปีที่เข้าศึกษา 67` ใน UI ห้ามใช้คำว่า `รุ่น` ชั้นปีไม่ใช่ master data และคำนวณจาก:

```text
yearLevel = currentAcademicYear - admissionYear + 1
```

`academicSettings.currentAcademicYear` อ่านปฏิทินการศึกษาใน `src/utils/academicCalendar.ts` ตาม Asia/Bangkok เริ่มปีใหม่และภาคเรียนที่ 1 วันที่ 1 มิถุนายน ภาคเรียนที่ 2 วันที่ 1 ธันวาคม และภาคฤดูร้อนวันที่ 1 เมษายน การเปลี่ยนตัวกรองไม่เปลี่ยนค่ากลาง Student Code ใช้แนะนำปีที่เข้าศึกษาในฟอร์ม Admin ได้ ส่วนการลงทะเบียนอ่าน `admissionYear` ที่เก็บไว้และตรวจตัวตนด้วยอีเมลมหาวิทยาลัย

Student Management ใช้ตารางเดียวและแสดงรหัสสาขาวิชาจาก Major โดยชื่อเต็มอยู่ในรายละเอียด แบบฟอร์ม และตัวเลือกสาขาวิชา แผง **ตัวกรองข้อมูลการศึกษา** เริ่มแบบพับและกรองคณะ ภาควิชา สาขาวิชา ปีที่เข้าศึกษา ชั้นปี และกลุ่มเรียนร่วมกับคำค้นและสถานะทั้งสามได้ ค่าที่เลือกยังใช้เมื่อพับแผง และมีปุ่มล้างเฉพาะตัวกรองการศึกษาหรือล้างทั้งหมดตามต้องการ ตั้งแต่ FE-02.5.2 ตัวกรองปีที่เข้าศึกษาใช้แทนมุมมองจัดกลุ่มรายปี และถอดปุ่มส่งออก CSV จากหน้านี้ การนำเข้านักศึกษายังคงรองรับ CSV, XLSX และ PDF แบบตารางข้อความ

## Course และ Section

Course ต้องมีคณะด้วย stable ID และระบุภาควิชาได้ตามความเหมาะสม ส่วน Section ระบุปีการศึกษา ภาคเรียน หมายเลขตอนเรียน Primary Teacher, Co-Teachers และสถานะการจัดรายชื่อ

หน้า **จัดการรายวิชาและตอนเรียน** มีแท็บสำหรับรายวิชาทั้งหมด รายวิชาที่เปิดสอน และตอนเรียน

- **รายวิชาทั้งหมด** เพิ่มรายวิชาทีละรายการหรือใช้ CSV `courseCode,courseName` โดยเลือกเฉพาะคณะ ตรวจรหัสจาก Catalog ทั้งชุดก่อนเพิ่ม
- **รายวิชาที่เปิดสอน** แสดงแผนเดิมและตอนเรียน ค่าเริ่มต้นใช้ปฏิทินปัจจุบัน และเลือกดู periods ในประวัติหรือปีล่วงหน้าที่เคยบันทึกไว้ได้
- **ตอนเรียน** แสดงตอนเรียนและสถานะรายชื่อ ส่วนหัวหน้ามีปุ่ม **นำเข้าแผนเปิดสอน (.csv / .xlsx)**, **เพิ่มรายวิชา** และ **เปิดตอนเรียนใหม่**
- **เปิดตอนเรียนใหม่** มีสามขั้น ขั้นแรกเลือกปีการศึกษา ภาคการศึกษา และอาจารย์ผู้สอนหลัก ขั้นที่สองใช้ตารางระบุรายวิชา จำนวนตอนเรียน และผู้สอนร่วมทั้งระดับรายวิชาและรายตอนเรียน ขั้นสุดท้ายตรวจสอบแล้วจึงบันทึก หมายเลขตอนเรียนเสนอจากเลขสูงสุดเดิมและตอนเรียนใหม่เริ่มสถานะ **ยังไม่ได้จัดรายชื่อ**
- **นำเข้าแผนเปิดสอน (.csv / .xlsx)** ใช้ CSV แบบ UTF-8 หรือ XLSX ชีตแรก ตารางมี `courseCode,courseName,sectionNumber,primaryTeacherEmail,coTeacherEmails` โดยคอลัมน์ผู้สอนร่วมเป็นตัวเลือกและคั่นอีเมลด้วย `;` รักษารหัสวิชาเป็นข้อความและใช้หมายเลขตอนเรียนจากไฟล์ ผู้สอนอ้างอิงอีเมลโปรไฟล์อาจารย์ในระบบ การสร้างวิชาที่ยังไม่มีต้องอนุมัติและเลือกคณะก่อนยืนยัน
- **จัดการรายชื่อนักศึกษา** แสดงสมาชิกปัจจุบันตาม effective roster เพิ่มทีละหลายคนผ่านการค้นหาและตัวกรองคณะ ภาควิชา สาขา ปีที่เข้าศึกษา และกลุ่มเรียน ข้อยกเว้นและกลุ่มเดิมแก้ได้จาก **จัดการกลุ่มและข้อยกเว้นเดิม**
- **นำเข้ารายชื่อเข้าตอนเรียน** เปิดได้จากหน้ารายชื่อหรือเมนูตอนเรียน มีตัวอย่าง CSV และ XLSX ใช้ CSV, XLSX ชีตแรก หรือ PDF แบบตารางข้อความ เพิ่มสมาชิกโดยอ้างอิง Student ID เดิม หรือสร้าง Student Master ที่ตรวจข้อมูลและสาขา/ปีที่เข้าศึกษาครบแล้ว ระบบบันทึกทั้งชุดผ่าน journal และคงเงื่อนไขการลงทะเบียนบัญชีเดิม

แผนเปิดสอนเก็บใน `Course.plannedTerms` แบบ optional ภายใต้ `securelab_courses` ส่วนเทอมที่มี Section เดิมแสดงได้จาก Section โดยตรง การเลือกเทอมเพื่อดูข้อมูลไม่เปลี่ยนปีการศึกษากลางของระบบ Section ที่การสอบอ้างอิงจะย้ายรายวิชาหรือเทอมไม่ได้

### แบบอักษรของ Frontend

`font-sans` ใช้ Sarabun สำหรับภาษาไทยและอังกฤษ และใช้ Noto Sans Thai เป็น fallback ส่วน `font-mono` ใช้ IBM Plex Mono สำหรับรหัส ตัวเลข และโค้ด ตั้งค่าใน `src/index.css` ฟอนต์ WOFF2 และใบอนุญาต SIL Open Font License 1.1 อยู่ใน `public/fonts/` Browser โหลดฟอนต์จาก origin เดียวกับ Frontend จึงแสดงตัวอักษรได้ใน LAN ที่ปิดการเชื่อมต่อออกอินเทอร์เน็ต

```ts
type SectionCohort = {
  majorId: string;
  admissionYear: number;
  classGroupIds?: string[];
};
```

`classGroupIds` ว่างหมายถึงทั้ง cohort สาขาวิชา+ปีที่เข้าศึกษา และสามารถเลือก RA, RB หรือ RA+RB ใน Section เดียวได้ Class Group กับ Section เป็นคนละแนวคิด ระบบตรวจ overlap/collision ของนักศึกษาระหว่าง Section ในรายวิชาและภาคการศึกษาเดียวกัน Teacher Portal และ Student eligibility ถูก project จาก Section assignment โดยใช้ stable IDs

หน้า Teacher `จัดการรายวิชา & กลุ่มเรียน` แสดงรายวิชาที่ได้รับมอบหมายก่อน จากนั้นเลือก Section เพื่อดูรายชื่อและค้นหานักศึกษา อาจารย์เพิ่มนักศึกษาที่มีอยู่แล้วหรือย้ายระหว่าง Section ของรายวิชา/ภาคการศึกษาเดียวกันได้เมื่อได้รับมอบหมายทั้งต้นทางและปลายทาง โดยไม่แก้ Student master data การเป็นสมาชิกใช้ cohort เป็นหลัก และเก็บเฉพาะ `includedStudentIds` / `excludedStudentIds` รายคนบน Section เป็นข้อยกเว้น ข้อมูลนี้อยู่ใน `securelab_courses` เดิม; Section เก่าจะมีรายการข้อยกเว้นว่างหลัง migration

การสอบที่ยังไม่เริ่มอ่านรายชื่อ Section ปัจจุบัน ส่วนการสอบที่กำลังสอบหรือเสร็จสิ้นจะบันทึก `eligibleStudentIds` ก่อนการเปลี่ยนรายชื่อครั้งแรก เพื่อไม่ให้การย้ายภายหลังเปลี่ยนสิทธิ์สอบย้อนหลัง ระบบยังเป็น frontend-only และไม่ได้ให้ Teacher สร้างบัญชีนักศึกษา

`ExamSession.sectionId` เป็น canonical reference ไปยัง Section ภายใน Course ที่ระบุด้วย `courseId` การสร้างการสอบต้องใช้ ID ที่ resolve ได้ และ `sectionNo` ใช้สำหรับแสดงผลและรองรับข้อมูลเก่า เมื่อมี `sectionId` แล้ว resolver จะใช้ ID เท่านั้น แม้หมายเลขตอนเรียนจะซ้ำกันในต่างภาคการศึกษา

สำหรับการสอบเก่าที่ไม่มี `sectionId` ระบบทำ forward migration จาก `courseId + sectionNo` เฉพาะเมื่อพบ Section เดียวใน Course นั้น หากไม่พบหรือพบหลายรายการจะเก็บ `sectionResolution` เป็น `missing` หรือ `ambiguous` การใช้สิทธิ์ตาม Section ต้อง resolve สำเร็จ และ guard ที่ปกป้องประวัติยังตรวจการอ้างอิงเดิมก่อนอนุญาตให้แก้ความสัมพันธ์

## การจัดการสอบของอาจารย์

ในขั้นข้อมูลการสอบ อาจารย์เลือกประเภท กำหนดจำนวนข้อ และเพิ่มชื่อต่อท้ายได้ เช่น **การทดสอบย่อย - ครั้งที่ 1** ถ้าเว้นชื่อเพิ่มเติม ระบบแสดงเพียงชื่อประเภท จำนวนข้อกำหนดปุ่มเลือกข้อของนักศึกษาแยกจากจำนวนไฟล์ขั้นต่ำ

หน้า `จัดการสอบ` แยก `การสอบทั้งหมด` กับ `ร่างการสอบ` โดยนับรายการตามสิทธิ์ Course/Section ของอาจารย์ แท็บการสอบทั้งหมดค้นหาชื่อสอบ รหัส/ชื่อวิชา Section และห้องสอบได้ พร้อมกรองสถานะ `กำลังจะถึง` / `กำลังสอบ` / `เสร็จสิ้น` และรูปแบบ `ออนไลน์` / `ออฟไลน์` ตัวกรองนี้ไม่กระทบแท็บร่าง ซึ่งมีการค้นหาแยกต่างหาก

ปุ่ม `สร้างการสอบ` เปิด Wizard 6 ขั้น ได้แก่ ข้อมูลการสอบ → ผู้เข้าสอบ → วันเวลาและห้องสอบ → รูปแบบการสอบ → ข้อกำหนดและนโยบาย → ตรวจสอบและบันทึก รอบใหม่แสดงเฉพาะรายวิชาและตอนเรียนที่อาจารย์ได้รับมอบหมายในภาคปัจจุบันตามปฏิทินกรุงเทพฯ ส่วนการแก้ไขรอบเดิมอ้างภาคการศึกษาของตอนเรียนเดิม

ที่ขั้นผู้เข้าสอบ เลือกใช้รายชื่อที่มีสิทธิ์ทั้งตอนเรียน เลือกเฉพาะรายบุคคล หรือยืนยันจากไฟล์ CSV, XLSX และ PDF ตารางข้อความ การเลือกและนำเข้าใช้ชุดรหัสนักศึกษาชุดเดียวกันของรอบสอบ ข้อมูลนักศึกษาและสมาชิกตอนเรียนจัดการผ่านหน้าที่เกี่ยวข้อง

ที่ขั้นวันเวลาและห้องสอบ เลือกจากห้องว่างตลอดช่วงเวลาที่กำหนดและตรวจจำนวนเครื่องที่พร้อมสอบ รอบใหม่จองทั้งห้องและจัดที่นั่งให้อัตโนมัติ เมื่อบันทึกแล้ว อาจารย์ใช้ปุ่ม `จัดการพื้นที่จัดสอบในห้อง` ในรายการสอบที่ยังแก้ไขได้ เพื่อดูผัง ปรับช่วงแถวและคอลัมน์ และตรวจที่นั่งที่จะย้ายก่อนยืนยัน การบันทึกผังสอบ ที่นั่ง และ audit ใช้ redo journal ชุดเดียวกัน

ร่างการสอบเก็บแยกจาก `ExamSession` ภายใต้ `securelab_teacher_exam_drafts_v1` จนกว่าจะยืนยันสร้าง การแก้ไขการสอบที่มีอยู่คง ID เดิม ตัวเลือกนโยบายออนไลน์/ออฟไลน์เป็นเพียงการตั้งค่าใน frontend; ยังไม่มีการบังคับใช้ผ่าน Agent, เครือข่าย หรือการตรวจใบหน้าจริง

## ติดตามการสอบของอาจารย์

หน้า `ติดตามการสอบ` ใช้การสอบที่อาจารย์มีสิทธิ์จาก Course/Section เดิม ภาพรวมรายวันแสดงตัวนับตามสถานะ ค้นหาและกรองรายการได้ และเปิดรายละเอียดการสอบเดิมเพื่อดูความคืบหน้า ส่วนปฏิทินเต็มหน้าและตัวเลือกวันที่แบบย่อแสดงเฉพาะวันที่กับจำนวนรอบสอบ (`N รอบ`) ไม่ใช้จุดสีหรือสรุปสถานะในช่องวัน

ตัวเลือกวันที่และปฏิทินใช้วันที่ที่เลือกร่วมกัน การเลือกวันจะกลับสู่ภาพรวมรายวันและไม่เปิดรายละเอียดการสอบอัตโนมัติ สถานะการสอบยังอยู่ในภาพรวมรายวันและหน้ารายละเอียด

## เวลาเดโมสำหรับทดสอบหน้าเว็บ

หน้า Student ไม่แสดงแผงหรือปุ่มเลือกเวลาเดโมแล้ว แต่ `demoTime.ts` และ `useExamClock.ts` ยังรองรับการจำลองเวลาภายในสำหรับการทดสอบ frontend โดยไม่แก้ตารางสอบหรือข้อมูลโดเมน โหมดทดสอบการส่งซ้ำยังทำงานได้แม้เวลาสอบจริงผ่านไป หน้า Teacher/Admin ยังคงใช้สถานะสอบจากนาฬิกากลางตามเดิม

สถานะเวลาเดโมอยู่ในหน่วยความจำของแท็บเท่านั้น รีเฟรชแล้วกลับเป็นเวลาจริง ไม่เขียนลง `ExamSession`, `localStorage` หรือข้อมูลโดเมนอื่น ความสามารถภายในนี้ปิดได้ด้วย `DEMO_TIME_ENABLED` ใน `src/services/demoTime.ts` การแก้ไขตารางสอบหรือเปิดรับส่งใหม่ซึ่งบันทึกข้อมูลจริงยังตรวจตามเวลาจริง ไม่ใช่เวลาเดโม นี่เป็นเพียงเครื่องมือทดสอบ frontend ไม่ใช่การบังคับเวลาใน production; ระบบจริงต้องใช้เวลาอ้างอิงจาก server และตรวจช่วงสอบใน backend

## ห้องสอบและเครื่องคอมพิวเตอร์

ผู้ดูแลจัดการเฉพาะชั้น 4 จำนวน 7 ห้อง ได้แก่ B4-01A, B4-01B, B4-08, B4-09, B4-11, B4-13 และ B4-16 แต่ละห้องเริ่มต้นด้วยผังจำลอง 5 แถว × 8 คอลัมน์ รวม 40 เครื่องต่อห้อง ตัวเลขนี้ใช้รอการสำรวจห้องจริง

เลือกห้อง → จัดการห้องสอบ → แก้ไขผัง เพื่อปรับขนาดรายห้องและเลือกตำแหน่งเป็นที่นั่งจริงหรือทางเดิน พื้นที่ขยายเริ่มเป็นที่นั่งไม่มีเครื่อง เครื่องต้องเพิ่มหรือกำหนดจากหน้าจัดการเครื่อง ระบบตรวจการผูกเครื่อง การจอง และข้อมูลสอบที่อ้างถึงก่อนลดผังหรือเอาที่นั่งออก การบันทึกห้องและเครื่องใช้ redo journal

สรุปผังแสดงจำนวนตำแหน่ง ที่นั่งจริง เครื่อง และทางเดินแยกกัน ความจุสอบใช้เครื่องที่ออนไลน์และพร้อมจัดสรรในพื้นที่ที่เลือกจริง

## ขั้นตอนจัดรายชื่อและเครื่องสำหรับรอบสอบ

1. Admin เตรียมนักศึกษาที่เปิดใช้งาน ตอนเรียน ผู้สอน และผังเครื่องของห้อง จากนั้นนักศึกษาจึงเลือกบัญชีมหาวิทยาลัยจำลองเพื่อลงทะเบียนได้
2. อาจารย์เลือกตอนเรียนในเมนูจัดการสอบ ขั้นผู้เข้าสอบใช้ทั้งตอนเรียนหรือเลือก CSV (UTF-8 คั่นด้วยจุลภาค), Excel (.xlsx ชีตแรก) หรือ PDF ตารางข้อความที่เลือกและคัดลอกได้ รองรับคอลัมน์ ลำดับ / เลขประจำตัวนักศึกษา / อีเมล / ชื่อ - สกุล ดาวน์โหลดตัวอย่าง CSV ได้ในหน้านั้น ระบบเทียบรหัสหลังตัดขีดกับข้อมูลนักศึกษาที่เปิดใช้งานในตอนเรียน ตรวจอีเมลและรหัสซ้ำ แล้วแสดงชื่อจากไฟล์เทียบกับชื่อในระบบ อาจารย์ต้องแก้แถวที่ผิดทั้งหมดก่อนยืนยัน
3. การยืนยันนำเข้าบันทึกเฉพาะรหัสอ้างอิงนักศึกษาในร่างหรือรอบสอบ การสร้างรอบตรวจความจุของเครื่องพร้อมใช้และพื้นที่จองตามเวลา ห้องหนึ่งรองรับหลายวิชาพร้อมกันเมื่อใช้คนละช่วงแถว รอบเก่าที่ไม่มีขอบเขตพื้นที่ถือว่าใช้ทั้งห้อง
4. เมื่อสร้างรอบ ระบบจัดที่นั่งตามลำดับรายชื่อในไฟล์หรือตามรหัสนักศึกษาเมื่อใช้ทั้งตอนเรียน นักศึกษาเห็นรอบที่มีสิทธิ์และตำแหน่งที่นั่งในหน้ากติกาก่อนสอบ
5. จาก **จัดการสอบ → รายละเอียดการสอบ → ดูผังที่นั่งสอบ** หรือ **ติดตามการสอบ → ดูรายละเอียด → ดูผังที่นั่งสอบ** อาจารย์เลือกนักศึกษาจากที่นั่งต้นทาง เลือกเครื่องว่าง และระบุเหตุผล การย้ายระหว่างสอบบันทึกต้นทาง ปลายทาง นักศึกษา อาจารย์ เวลา และเหตุผล ดูประวัติและเหตุการณ์เสี่ยงจำลองได้ในรายงานของรอบนั้น

ข้อมูลเดโมเก็บในเบราว์เซอร์ เมื่อเชื่อม backend ให้ใช้การตรวจสิทธิ์และเวลาฝั่งเซิร์ฟเวอร์ และบันทึกการจองพื้นที่/ที่นั่งหรือการย้ายเครื่องกับประวัติเป็นธุรกรรมเดียว รายงานกิจกรรมจริงต้องระบุแหล่งเหตุการณ์และส่งให้ผู้คุมสอบตรวจสอบ

## การส่งไฟล์ข้อสอบ

หน้า Student Exam File Submission ใช้ layout สองคอลัมน์บน desktop: กติกาด้านซ้าย และ Drop Zone ตามด้วยไฟล์ที่เตรียมส่งด้านขวา ต่ำกว่า 1024px จะเรียงแนวตั้ง

ไฟล์ที่เลือกถูกเตรียมส่งใน IndexedDB โดยยืนยันการบันทึกเมื่อ transaction เสร็จ แต่ละไฟล์มี `uploadId` และ `uploadSequence` คงที่ ชื่อส่งเริ่มต้นดังนี้

```text
{studentId}_{firstName}_{lastName}_{questionNumber}.{extension}
6410123457_somying_rakrian_1.py
```

อาจารย์กำหนดจำนวนข้อในขั้นที่ 5 ขั้นย่อย 2 `ไฟล์คำตอบ` ก่อนเลือกนามสกุลและขนาดไฟล์ของรอบสอบ แต่ละข้อเลือกกำหนดจำนวนไฟล์แบบเท่ากับ อย่างน้อย หรือไม่เกิน และเลือกนามสกุลที่อนุญาตได้แยกกัน นามสกุลรายข้อต้องอยู่ในรายการของรอบสอบ ส่วนจำนวนขั้นต่ำตามนามสกุลอยู่ในตัวเลือกขั้นสูง ข้อที่เว้นว่างใช้กติกาของรอบสอบ

นักศึกษาเลือกหมายเลขข้อก่อนเพิ่มไฟล์ ชื่อเริ่มต้นอ้างอิงเลขข้อที่เลือก ข้อที่ใช้รูปแบบเดิมจะให้ยืนยันเมื่อแทนที่ไฟล์นามสกุลเดิม ส่วนข้อที่เปิดเงื่อนไขจำนวนไฟล์หรือจำนวนขั้นต่ำตามชนิดไฟล์รองรับการเพิ่มหลายนามสกุลเดียวกันตามเพดาน และเลือกแทนที่ไฟล์เป็นรายรายการได้

หน้ากติกาและหน้าส่งไฟล์แสดงข้อกำหนดเดียวกัน การส่งด้วยตนเองต้องครบเงื่อนไข เมื่อหมดเวลา ระบบส่งไฟล์ที่บันทึกพร้อมส่งและเข้าเงื่อนไข พร้อมบันทึกข้อที่ยังขาดให้อาจารย์ตรวจสอบ การรีโหลดแท็บเดิมของรอบที่กำหนดกติกาเพิ่มรองรับการกลับเข้า attempt เดิมผ่านหน้ากติกา ข้อมูลไฟล์ยังอยู่ใน IndexedDB และเวลาสอบกับ grace ของ prototype ใช้กติกาเดิม

Rename เปลี่ยนเฉพาะ `submissionName` โดยคง `originalName`, extension, sequence, blob, progress และ upload identity การตรวจไฟล์ใช้ `File.size` เป็น bytes และปฏิเสธเฉพาะไฟล์ 0 bytes จึงรองรับไฟล์ต่ำกว่า 1 KB

ไฟล์ใน attempt ปัจจุบันเปิดดูตัวอย่างได้จากรายการไฟล์ที่เตรียมส่งและหน้าก่อนยืนยันการส่ง: ซอร์สโค้ด/ข้อความแสดงเป็นข้อความอ่านอย่างเดียว (สูงสุด 1 MB), PNG/JPG/WebP/GIF แสดงเป็นภาพพร้อมปุ่มซูม 25–300%, ZIP แสดงโครงสร้างชื่อไฟล์/โฟลเดอร์อย่างเดียว ส่วน SVG, RAR, 7Z และไฟล์ไบนารีอื่นแสดงข้อมูลไฟล์เท่านั้น การดูตัวอย่างทำงานในเบราว์เซอร์และไม่เปลี่ยนกฎอนุญาตชนิดไฟล์ของข้อสอบหรือแก้ไขเนื้อหาไฟล์

### Uploaded File Preview & Execution Safety

SecureLab ถือว่าไฟล์ที่ผู้ใช้อัปโหลด **ทุกไฟล์เป็นข้อมูลที่ไม่น่าเชื่อถือ (untrusted data)** ไม่ว่านามสกุล MIME type ชื่อไฟล์ บัญชีนักศึกษา หรือข้อกำหนดการสอบจะเป็นอย่างไร การดูตัวอย่างเป็นเพียงการตรวจดูแบบอ่านอย่างเดียว ไม่ใช่สภาพแวดล้อมเรียกใช้โค้ด:

```text
Uploaded File → Read as bytes/text → Display read-only preview → NEVER EXECUTE

SecureLab Upload / Preview → NEVER EXECUTE
SecureLab Storage          → NEVER EXECUTE
Future Code Judge         → EXECUTE ONLY INSIDE AN ISOLATED SANDBOX
```

ตัวอย่างมีสี่โหมด: TEXT/CODE แสดงซอร์สโค้ดที่ React escape เป็นข้อความอ่านอย่างเดียว; IMAGE (PNG/JPG/WebP/GIF) แสดงภาพพร้อมซูมและคืน object URL เมื่อปิด; ZIP แสดงเฉพาะ directory metadata เป็นโครงสร้างอ่านอย่างเดียว; OTHER BINARY รวม SVG/RAR/7Z/DOCX/XLSX/PPTX แสดงข้อมูลไฟล์เท่านั้น ใช้ `@zip.js/zip.js` อ่านเฉพาะรายการใน central directory โดยไม่อ่านเนื้อหาไฟล์ภายใน ไม่แตกไฟล์ลง filesystem ไม่เปิดไฟล์ย่อย ไม่รันโค้ด และไม่เปลี่ยนสิทธิ์ส่งไฟล์ตาม Exam Policy

การดูโครงสร้าง ZIP จำกัดขนาดไฟล์ 50 MB, จำนวนรายการ 1,000, ความลึก 20 ระดับ, ความยาว path 512 ตัวอักษร และขนาดรวมก่อนบีบอัดที่รายงาน 250 MB พร้อมตรวจอัตราขยายที่ผิดปกติ ไฟล์ผิดรูปแบบ เข้ารหัส หรือเกินเพดานจะแสดงข้อมูลไฟล์แทนโดยไม่ขัดขวางการส่งไฟล์ เส้นทางสัมพัทธ์ที่มี `..` หรือ absolute path อาจถูกตัวอ่านปฏิเสธหรือแสดงคำเตือนเป็นข้อความเท่านั้น ไม่มีการ resolve หรือเขียนลงเครื่องผู้ใช้

บริการจัดเก็บข้อมูลในอนาคต ไม่ว่าจะเป็น Backend API, PostgreSQL, MinIO/Object Storage, Central Server หรือ Local Exam Server มีหน้าที่รับ ตรวจสอบ จัดเก็บ เรียกคืน ทำ hash และอนุญาตการเข้าถึงไฟล์ **ห้ามเรียกใช้ไฟล์อัปโหลดโดยตรง** หากอนาคตต้องตรวจ/ให้คะแนนโค้ดอัตโนมัติ ต้องสร้างระบบแยกที่ตรวจนโยบายก่อน ส่งไปรันใน sandbox แบบทิ้งได้ (container หรือ VM) จำกัด CPU หน่วยความจำ เวลา และ filesystem ใช้อินพุตอ่านอย่างเดียว ปิด network เป็นค่าเริ่มต้น เก็บผลแล้วทำลาย sandbox ห้ามรันบนเว็บเซิร์ฟเวอร์ Backend Central/Local Exam Server ฐานข้อมูล หรือเครื่องจัดเก็บไฟล์ ปัจจุบันยังไม่มี code judge หรือ sandbox

การส่งด้วยตนเองมี confirmation dialog เมื่อหมดเวลา Frontend prototype ยังจำลองกฎเดิมโดยรอไฟล์ที่เริ่มอัปโหลดแล้วได้สูงสุด **10 วินาที** ก่อนส่งไฟล์ที่พร้อมโดยอัตโนมัติ หากไม่มีไฟล์พร้อมส่งจะแสดงสถานะไม่พบไฟล์ อาจารย์เปิดรับส่งใหม่ได้ตาม flow เดิม

นโยบาย **BP06A** ที่อนุมัติสำหรับ target Backend กำหนดให้การส่งตามตารางได้รับ durable admission ภายใน effective scheduled deadline `D` และบันทึก bytes ครบตาม locked manifest ภายใน `C = D + 120 วินาที` ส่วนการส่งโดยอาศัย reopening grant ต้องบันทึกครบก่อน grant หมดอายุ โดยไม่มีเวลาเพิ่ม WP21 ยังไม่มี upload runtime สำหรับกฎนี้ [ข้อกำหนด BP06A](docs/architecture/18_DEADLINE_UPLOAD_COMPLETION_POLICY.md)

ใน frontend demo (`FRONTEND_DEMO_MODE` ผูกกับ `DEMO_TIME_ENABLED`) นักศึกษาที่ส่งแล้วสามารถเข้าสอบเดิมและทดลองส่งใหม่ได้แม้พ้นเวลาสอบ รอบใหม่ใช้ staging key แยกเพื่อเริ่มจากไฟล์และ checklist ว่าง ผลการทดลองส่งซ้ำเก็บแยกใน `securelab_demo_submission_attempts_v1` และไม่แทน submission หลักใน `securelab_submissions` เมื่อปิด demo mode จะกลับไปใช้กฎล็อกการส่งขั้นสุดท้ายและการเปิดรับส่งใหม่โดยอาจารย์ตามเดิม พฤติกรรมนี้ใช้ทดสอบ frontend เท่านั้น ไม่ใช่การอนุญาตส่งซ้ำในระบบจริง

## Persistence และข้อจำกัด

AppContext เก็บ application state และ submission metadata ใน LocalStorage บัญชีและรหัสผ่านจำลองอยู่ใน `securelab_mock_auth_users_v1` ส่วนร่างการสอบของอาจารย์มี key แยกจากรอบสอบจริง การบันทึก domain state ใช้ redo journal `securelab_pending_commit_v1` เพื่อ replay การเขียนค้างตอนเปิดแอป และตรวจ stale state ก่อนเขียน ใช้หนึ่งแท็บสำหรับงานแก้ข้อมูล หาก hydrate ไม่สำเร็จ ระบบรายงานปัญหาโดยเก็บข้อมูลต้นฉบับไว้

IndexedDB `securelab-staged-uploads` เก็บ staged blobs, file records และ sequence counters แยกจาก LocalStorage การยืนยันการเขียนไฟล์อิง transaction completion ส่วน LocalStorage metadata ใช้ธุรกรรมคนละชุด การรีเซ็ตจากแผงจำลองคืนค่าการแสดงผล และคืนเวลาเดโมเมื่อไม่อยู่ในขั้นตอนที่อาจกระตุ้นการส่งไฟล์อัตโนมัติ ข้อมูลสอบ ประวัติการส่ง และไฟล์ที่เตรียมส่งยังคงอยู่

Browser storage ใช้สำหรับ mock persistence รหัสผ่านจำลองเก็บเป็น plaintext ระบบ production ต้องใช้ backend ตรวจสอบบัญชี จัดการ session และ hash รหัสผ่านฝั่งเซิร์ฟเวอร์ด้วย Argon2/bcrypt หรือเทียบเท่า พร้อมกระบวนการเปลี่ยนและรีเซ็ตรหัสผ่านที่ปลอดภัย

Auth migration ยอมรับอีเมลนักศึกษา mock รูปแบบเดิมผ่าน stable auth ID แล้วเปลี่ยนไปใช้รูปแบบที่ขึ้นต้นด้วย `s` โดยไม่อนุญาตให้ persisted data เปลี่ยน role หรือ subject identity สถานะ `registered` จะสมบูรณ์ได้เมื่อสถานะใบหน้าเป็น `verified_mock` เท่านั้น

Academic, Teacher และ Course data ใช้ forward migration และไม่ล้างข้อมูลเก่าโดยอัตโนมัติ Legacy records จะถูก map เฉพาะเมื่อระบุความสัมพันธ์ได้อย่างไม่กำกวม มิฉะนั้นเก็บข้อความ fallback ไว้ให้ Admin แก้ไข

## การตรวจสอบก่อนส่งงาน

ติดตั้ง browser สำหรับ Playwright ด้วย `npx playwright install chromium` หากเครื่องยังไม่มี จากนั้นรันชุด validation ตาม `package.json`

```sh
npm run lint
npm run check:persistence
npm run test:auth
npm run test:academic
npm run test:courses
npm run test:rooms
npm run test:exam-status
npm run test:demo-time
npm run test:student-demo
npm run test:file-preview
npm run test:archive-preview
npm run test:final-confirmation
npm run test:prepared-files
npm run test:student-navigation
npm run test:exam-wizard
npm run test:exam-roster
npm run test:exam-management
npm run test:exam-detail
npm run test:monitoring
npm run test:exam-commands
npm run test:audit
npm run test:persistence
npm run test:e2e
npm run build
git diff --check
```

ควร regression-test Student, Teacher และ Admin flows ที่ได้รับผลกระทบ Vite อาจแสดงคำเตือน bundle size ซึ่งไม่ทำให้ build ล้มเหลว

อ่านกติกาสำหรับผู้พัฒนาที่ [AGENTS.md](AGENTS.md)

รายละเอียด FE-01 อยู่ใน [รายงานตรวจรับ](SECURELAB_FE01_ADMIN_ACADEMIC_STUDENT_REPORT.md) · [บันทึกความคืบหน้า](SECURELAB_FE01_PROGRESS.md) · [รายงานข้อมูลจำลอง](SECURELAB_FE01_MOCK_DATA_CONSISTENCY_REPORT.md) · [ผลต่อสถาปัตยกรรม Backend](SECURELAB_FE01_BACKEND_ARCHITECTURE_IMPACT.md)

## Canonical contracts

`Course` และ `Section` ใน `src/types.ts` เป็น runtime model ส่วน `CourseInput` และ `SectionInput` เป็น write contracts

เวลาส่งของนักศึกษาใช้เวลาตามตาราง บวก global adjustment และ individual adjustment ของนักศึกษาคนนั้น การเปิดรับเพิ่มใช้ Latest Valid Grant Wins ระหว่าง grant ทั้งห้องกับรายบุคคล เทียบเฉพาะ grant ที่ยังไม่หมดอายุและไม่ถูกถอนกับ scheduled deadline การเปิดรับเพิ่มไม่ขยายตารางสอบหรือสร้าง attempt ใหม่โดยอัตโนมัติ Audit มี provenance และเก็บ legacy evidence การบันทึกขนาดไฟล์ให้สถานะ unverified จนกว่าจะมีหลักฐาน digest

Upload, preview และ storage เก็บหรือแสดงไฟล์เป็นข้อมูลเท่านั้น ห้าม execute ไฟล์ที่อัปโหลด Code Judge ในอนาคตต้องใช้ isolated sandbox แยกจาก web application และ object storage

# SecureLab FE-02.6 · เมนู Admin และ Teacher และข้อมูลอาจารย์ผู้สอน

9 ธันวาคม 2569 · Frontend prototype · Backend ON_HOLD

## Baseline และขอบเขต

ก่อนแก้ตรวจ fingerprint ของ working tree ได้ตรงกับ FE-02.5.2 ทั้ง Frontend `808D785729979C91B3E28C011C91D78FCE627A92E6685C4E7BB6FDF7DB3FA222` และ Backend `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` ใช้รายการ Git รวมไฟล์ใหม่ในขอบเขตเดียวกับรายงานก่อนหน้า Frontend ครอบคลุม `src`, `e2e`, manifest/lockfile และ config สำหรับ build และ Playwright ส่วน Backend ครอบคลุม `backend/` ตามวิธีเดิมที่ยกเว้น README ของ Backend

ผลย้อนหลังที่อ้างอิงคือ FE-02.5.2 37/37, FE-02.5.1 33/33, FE-02.5 34/34, Cross-role 20/20, Domain 279/279 และ Chromium 108/108 สองรอบ โดยแยกจากผลของรอบนี้ ผลย้อนหลังยังอยู่ในรายงานต้นฉบับ [FE-02.5.2](SECURELAB_FE02_5_2_ADMIN_STUDENT_ACADEMIC_FILTER_REPORT.md) · [FE-02.5.1](SECURELAB_FE02_5_1_TEACHER_ROSTER_UI_REFINEMENT_REPORT.md) · [FE-02.5](SECURELAB_FE02_5_TEACHER_SECTION_STUDENT_MANAGEMENT_REPORT.md).

ตรวจ `AGENTS.md`, `README.md`, `package.json`, รายงาน Exam Workflow/Area และ Cross-role เดิม รวมถึง FE-01 และ FE-02 progress เทียบกับเส้นทางที่มีใน Router, Sidebar, Dashboard, Exam Details, Monitoring, Mock Auth, Academic Calendar, AppContext และ tests. [FE-01 progress](SECURELAB_FE01_PROGRESS.md) · [FE-02 progress](SECURELAB_FE02_PROGRESS.md) · [Exam Workflow](SECURELAB_FE02_2_EXAM_WORKFLOW_AREA_MANAGEMENT_REPORT.md) · [Cross-role audit](SECURELAB_FE02_3_CROSS_ROLE_LOGIC_AUDIT.md) · [Cross-role closure](SECURELAB_FE02_3_1_CROSS_ROLE_ACCEPTANCE_CLOSURE_REPORT.md).

## เมนูและ dependency

| เส้นทางเดิม | การเปลี่ยน | การจัดประเภทและผลต่อผู้ใช้ |
| --- | --- | --- |
| Admin `A6/A7` · จัดการข้อมูลใบหน้าอ้างอิง | ถอดเมนู ไอคอน และเส้นทางเดี่ยว | **REMOVED_NAVIGATION_ONLY / FUTURE_FEATURE_RETAINED** · เก็บ `BiometricReferenceManager.tsx` ไว้เป็น source เดิม การดูภาพอ้างอิงและปุ่มขอถ่ายใหม่จากหน้านี้หมดทางเข้า ปุ่มถ่ายใหม่อ้างถึง `triggerBiometricRetake` ซึ่งไม่มีใน AppContext รุ่น baseline การลงทะเบียนและการยืนยันใบหน้าจำลองระหว่างสอบใช้ flow อื่น |
| Admin `A8/A9` · ความปลอดภัยและการตรวจจับ | ถอดเมนู ไอคอน ตัวนับ และทางลัดเก่าจาก Dashboard | **REMOVED_NAVIGATION_ONLY / FUTURE_FEATURE_RETAINED** · เก็บ `CheatDetectionConfig.tsx`, state และ key เดิม หน้าเดิมเป็นทางเข้าเฉพาะสำหรับแก้กฎจำลองส่วนกลางและดูรายการเหตุการณ์รวมทั้งหมด Dashboard ยังแสดงการแจ้งเตือนล่าสุดและปุ่มรับทราบเดิม Header ยังแสดงการเตือน และ Audit Log ยังดูได้ |
| Teacher `T4` · ผังที่นั่งและการย้ายเครื่อง | ถอดเมนูและแทนทางลัดเก่าด้วยทางเข้าตามรอบสอบ | **SHARED_COMPONENT / STILL_REQUIRED** · `SeatAssignmentManager.tsx` รับ Exam ID จากรายละเอียดการสอบใน `T2` หรือจากหน้าติดตามใน `T5/T6` และกลับไปยังรายละเอียดเดิม ทางเข้าทั้งสองใช้คำสั่งเดิม |
| Teacher `T9` · ข้อมูลอาจารย์ผู้สอน | เปิดเมนูถัดจากคลังไฟล์คำตอบ | **STILL_REQUIRED** · React route เดิม แสดง profile แบบอ่านอย่างเดียวพร้อม safe state สำหรับบัญชีที่ระบุ Master ไม่ได้ |
| Hash เก่าของ Admin | กลับ `#/admin/dashboard` | `adminRoutes.ts` ใช้ default route และ `App.tsx` ทำ URL ให้ตรงด้วย `history.replaceState` ครอบคลุมกรณีที่ Admin เปิด hash เก่าจากแดชบอร์ดเดิมโดยไม่มี React state change |
| Teacher route ในหน่วยความจำ | `T4` แสดง Dashboard | Teacher routes ไม่ได้บันทึกข้าม reload และไม่มี Teacher hash router การเปิด hash ของอีกบทบาทใช้ role guard เดิม |

นี่คือ Editor และ Feed ที่หายไปจาก UI หลังถอดเมนู ผู้ดูแลยังรับทราบเหตุการณ์ล่าสุดจาก Dashboard ได้ การแก้กฎจำลองส่วนกลาง การสั่งถ่ายใบหน้าใหม่ และการเปิดรายการเหตุการณ์รวมจากหน้าที่ถอดรอการกำหนดทางเข้าจากเจ้าของ ส่วน Online/Offline, Workspace, Device Signature, External Storage, ประเภทไฟล์และข้อกำหนดรายข้อยังใช้ Exam Wizard และ Student Exam Rules เดิม

### เส้นทางสอบและข้อมูลย้อนหลัง

- **จัดการสอบ → รายละเอียดการสอบ → ดูผังที่นั่งสอบ** เปิดผังของรอบที่เลือก ตรวจผู้มีสิทธิ์ที่ยังไม่มีที่นั่ง ที่นั่งเดิมที่ใช้เครื่องไม่พร้อม และ assignment ที่หมดสิทธิ์ ปุ่มจัดอัตโนมัติยังอยู่ภายใต้ข้อจำกัดของรอบสอบ
- **ติดตามการสอบ → ดูรายละเอียด → ดูผังที่นั่งสอบ** ใช้ component และคำสั่งเดิม เลือกที่นั่งที่มีผู้เข้าสอบ เครื่องว่างในพื้นที่เดิม และระบุเหตุผล Audit บันทึกตัวตนผู้ย้ายและการเปลี่ยนที่นั่ง
- ปุ่ม **จัดการพื้นที่จัดสอบในห้อง** ยังอยู่ในรายการจัดการสอบ การป้องกันการจองทับ ข้อจำกัดหลังเริ่มหรือจบรอบ การจองเมื่อขยายเวลาตาม ADR-16 และ Room/Computer ownership ใช้คำสั่งเดิม ข้อมูล Seat Assignment, roster snapshot, submission และ audit ย้อนหลังยังเชื่อมด้วย ID เดิม

## ข้อมูลอาจารย์ผู้สอน

`LoginLanding.tsx` ใช้การตรวจ Mock Login เดิม จากนั้น AppContext เก็บ Account ID ในหน่วยความจำ `resolveTeacherAccount` ตรวจว่าพบ Account ID เดียวที่มีบทบาท Teacher และอ้างถึง Teacher ID ที่มี Master active เพียงรายการเดียว หน้าโปรไฟล์ตรวจบทบาทและ Teacher ID ของ session อีกครั้ง การออกจากระบบ การสลับบทบาท และการเลือก persona จำลองล้างการผูก Account ID

Teacher Master เป็นแหล่งข้อมูลของชื่อ รหัส อีเมล และสถานะบัญชี ส่วนคณะและภาควิชาใช้ `teacherAcademicFields` ร่วมกับ IDs และ compatibility fallback เดิม สถานะลงทะเบียนและใบหน้าอ่านแยกจาก Mock Account ผ่าน `getMockAccountStatus` ที่แชร์กับ Student status โดยคงข้อกำหนด Student เดิม แสดงเพียงสถานะใบหน้าแบบจำลอง

สรุปใช้ชุด Courses/Sections ที่ AppContext จำกัดให้ Teacher มีสิทธิ์แล้ว ทั้ง Primary และ Co-Teacher กรองภาคด้วย `useAcademicPeriod` และ `isInCourseTerm` นับ Course และ Section ด้วย ID และนับการสอบจาก `getAuthorizedMonitoringExams` ตามภาคของ Section. Bangkok Academic Calendar เริ่มภาค 1 วันที่ 1 มิ.ย., ภาค 2 วันที่ 1 ธ.ค. และภาคฤดูร้อนวันที่ 1 เม.ย. ผลเป็น 0 เมื่อไม่มี assignment ในภาค

หน้าจอใช้ขนาดและรูปแบบการ์ดจาก Admin Profile กับ `AccountStatusBadge` เดิม ตัวอักษรใช้ Sarabun และ IBM Plex Mono จาก origin ของแอป ข้อมูลโปรไฟล์ใช้ Teacher Master และ Mock Account เดิม ทุก session เริ่มจาก Login หลัง refresh โดยไม่มี storage key หรือ migration เพิ่ม

## ภาพจาก Chromium

| ภาพ | หลักฐาน |
| --- | --- |
| Admin ก่อนและหลัง | [ก่อน](docs/verification/fe026/admin-before.png) · [หลัง](docs/verification/fe026/admin-after.png) |
| Teacher ก่อนและหลัง | [ก่อน](docs/verification/fe026/teacher-before.png) · [หลัง](docs/verification/fe026/teacher-after.png) |
| Teacher คนแรกพร้อมสรุปภาคปัจจุบัน | [Desktop](docs/verification/fe026/teacher-profile.png) |
| Teacher อีกบัญชีและหน้าจอเล็ก | [Desktop](docs/verification/fe026/teacher-profile-second.png) · [390px](docs/verification/fe026/teacher-profile-mobile.png) |
| การจัดพื้นที่สอบตามรอบ | [Area dialog](docs/verification/fe026/after-area-dialog.png) · [Seat review](docs/verification/fe026/after-area-seat-review.png) |
| การย้ายเครื่องขณะสอบ | [Live movement](docs/verification/fe026/live-seat-movement.png) |
| การกู้คืน URL เก่า | [Admin Dashboard](docs/verification/fe026/removed-route-recovery.png) |

ภาพเมนูก่อนและหลังใช้ viewport 1440×950 และวันที่ทดสอบเดียวกัน ตรวจตำแหน่งเมนูที่ถอด ลำดับรายการอื่น และตำแหน่ง Profile เรื่องการแสดงผลมือถือใช้ viewport 390×844 และเปิด Profile จากเมนูมือถือจริง

## Acceptance

ผล PASS อ้างจากการทำงานจริงใน Chromium isolated, unit assertions หรือการตรวจ fingerprint ตามรายการ

| AC | ผล | หลักฐาน |
| --- | --- | --- |
| 01 | PASS | Admin sidebar ไม่มี Face Reference และ hash เดิมกลับ dashboard |
| 02 | PASS | Admin sidebar ไม่มี Security Rules และ hash เดิมกลับ dashboard |
| 03 | PASS | เมนูคงลำดับและเปิดงาน Academic, Users, Courses, Rooms และ Audit ใน existing regression |
| 04 | PASS | `adminRefinement`, `adminStudentAcademicFilters` และ `fe01` ตรวจสถานะใบหน้าและตัวกรองอิสระหลัง reload |
| 05 | PASS | Teacher สองบัญชีอ่านสถานะ Mock Account ของตน และ supplementary registration ตรวจค่าหลังบันทึกจริง |
| 06 | PASS | Student registration และ mock verification จาก `fe01` และ Student flows พร้อม supplemental Teacher registration |
| 07 | PASS | `examWorkflow`, `questionPolicy` และ domain Exam Wizard คงการบันทึกข้อกำหนดรายรอบ รวมการตรวจ key กฎเดิมหลังเปิด hash เก่า |
| 08 | PASS | Dashboard แสดงแจ้งเตือนและตรวจค่า Violations/Audit เดิม พร้อม `audit` และ Cross-role room scenarios |
| 09 | PASS | Teacher sidebar ไม่มี T4 และเปิดงานตามรอบได้ |
| 10 | PASS | Teacher profile เป็นรายการท้ายสุด เปิดด้วย Enter และระบุ `aria-current` |
| 11 | PASS | Teacher routes เดิมผ่าน existing dashboard, course roster, exam, monitoring และ answer archive flows |
| 12 | PASS | `examWorkflow` เปิด Area Dialog, review และบันทึกจากรายการจัดการสอบ |
| 13 | PASS | `crossRoleRoomClosure` ตรวจ allocation กับเครื่องพร้อมใช้ และ `crossRoleClosure` ตรวจ auto-assign เมื่อความจุไม่พอ |
| 14 | PASS | `teacherProfile` ย้ายจากหน้าติดตามระหว่างสอบ ต้องใส่เหตุผล และตรวจ destination กับ Audit; `flexibleRooms` ซ่อม assignment จาก Exam Detail |
| 15 | PASS | `teacherProfile` กลับไปยังรอบเดิมหลังย้าย และ `closure` ตรวจ Monitor พร้อมข้อมูลย้อนหลัง |
| 16 | PASS | `examWorkflow`, `timing`, `crossRoleClosure` ตรวจ reservation, lifecycle และ ADR-16 พร้อมตรวจ auto-assign ถูกปิดขณะสอบ |
| 17 | PASS | Mock Login สองบัญชีแสดงข้อมูลคนละ Teacher และไม่แสดงรหัสของบัญชีก่อน |
| 18 | PASS | ทดสอบ Account ID/Teacher ID เมื่อสลับลำดับ Master และเมื่อ ID ซ้ำ |
| 19 | PASS | Admin เลือก Faculty และ Department ในฟอร์มจริง หลังเข้าสู่ระบบโปรไฟล์แสดงจาก canonical academic IDs |
| 20 | PASS | โปรไฟล์แสดงสถานะ active และ resolver ปฏิเสธ suspended |
| 21 | PASS | ตรวจ registration และ face flags แยกผล และทดสอบสถานะ Student แบบ face-only |
| 22 | PASS | ตรวจ DOM โปรไฟล์โดยใช้รหัสผ่านสังเคราะห์ใน flow และรีวิว data projection ของ Account |
| 23 | PASS | หน้าโปรไฟล์ไม่มี form controls หรือ editable elements และแก้ชื่อได้จาก Admin เท่านั้นตาม workflow ที่ทดสอบ |
| 24 | PASS | ตรวจภาค 2/2569 และภาคฤดูร้อนจาก Bangkok Calendar รวม test boundary เดิมเดือน มิ.ย./ธ.ค./เม.ย. |
| 25 | PASS | ตรวจจำนวน 1/2/2 และ 2/2/2 จากสิทธิ์ Primary/Co-Teacher ต่างกัน รวม 0/0/0 เมื่อไม่มี assignment |
| 26 | PASS | ตรวจ missing, inactive, ambiguous และ wrong-role ID พร้อม safe state ใน session จำลอง |
| 27 | PASS | Admin เปลี่ยน Teacher Master และตรวจชื่อใหม่ทั้ง Header และ Profile |
| 28 | PASS | Reload กลับ Login ตาม session policy และ Login อีกครั้งแสดง Master ที่แก้แล้ว |
| 29 | PASS | ทดสอบ hash เก่าทั้งสี่จาก Admin Dashboard หลัง login รวม navigation ไป Audit ต่อได้ |
| 30 | PASS | Admin และ Student เปิด Teacher profile ไม่ได้จาก hash รวมการเปลี่ยนบัญชี Teacher |
| 31 | PASS | ตรวจ Enter, `aria-current`, เมนูมือถือ และไม่มี horizontal overflow ที่ 390px |
| 32 | PASS | ตรวจ Cross-role ทั้ง 20 โดยใช้ maintained scenarios และ supplemental สามรายการ ตาม [Scenario Matrix เดิม](SECURELAB_FE02_3_1_SCENARIO_EVIDENCE_MATRIX.md) |
| 33 | PASS | Backend fingerprint ก่อนและหลังตรงกับ baseline และไม่มี listener WP21 ที่พอร์ต 15432, 18080 ระหว่างตรวจ |

## Assertions ที่ปรับตามเส้นทางใหม่

- `crossRoleClosure.spec.ts` สถานการณ์ 08/10 เปลี่ยนสองจุดจาก T4 และตัวเลือก Exam เป็นเปิด Exam Detail ของรอบเป้าหมายโดยตรวจวันที่ร่วมกับชื่อที่อาจซ้ำกัน เก็บ assertions ที่ตรวจ roster gap, seat capacity, stale assignment และการมองเห็นของ Student
- `teacherSectionStudentManagement.spec.ts` เปลี่ยนสองจุดจาก T4 เป็นผังจาก Exam Detail ใช้ปุ่มย้อนกลับเพื่อสลับ explicit subset กับ whole Section ส่วน assertions เกี่ยวกับ eligibility, การนำรายชื่อออก, ที่นั่งและ audit ยังอยู่
- `flexibleRooms.spec.ts` เปลี่ยนทางเข้า T4 เป็น Exam Detail หลัง Admin บันทึก maintenance ยังตรวจเครื่องต้นทาง ปลายทาง และค่า Room/Exam เดิม
- ไม่พบ E2E ที่เปิด A6–A9 เพื่อแก้ threshold หรือกฎส่วนกลางใน baseline เพิ่มการทดสอบ hash recovery และการอ่าน Violations/Audit เดิม ครอบคลุมการลงทะเบียนใบหน้าผ่านทางเข้าเดิมต่างหาก

## ไฟล์ที่เปลี่ยน

- Navigation และ view placement · `src/App.tsx`, `src/utils/adminRoutes.ts`, `AdminSidebar.tsx`, `AdminDashboard.tsx`, `TeacherSidebar.tsx`, `TeacherDashboard.tsx`.
- Examination scope · `CourseExamSessionManager.tsx`, `ExamDetailPage.tsx`, `LiveExamMonitoring.tsx`, `SeatAssignmentManager.tsx` ใน `src/components/teacher/`.
- Profile/session · `src/components/teacher/TeacherProfile.tsx`, `src/components/auth/LoginLanding.tsx`, `src/context/AppContext.tsx`, `src/services/authState.ts`, `src/services/studentMaster.ts`.
- Tests · `e2e/teacherProfile.spec.ts`, `e2e/crossRoleClosureSupport.ts`, `e2e/crossRoleClosure.spec.ts`, `e2e/flexibleRooms.spec.ts`, `e2e/teacherSectionStudentManagement.spec.ts`.
- เอกสาร · `README.md`, `AGENTS.md`, `SECURELAB_FE02_PROGRESS.md`, รายงานนี้ และภาพ/หลักฐานใน `docs/verification/fe026/`.

## Regression และหลักฐานคำสั่ง

| คำสั่ง | ผลจริง | Exit |
| --- | --- | --- |
| Domain scripts ตาม package.json ทั้ง 20 ชุด | 279/279, fail/skip/todo 0 | 0 ทุกชุด |
| `npm.cmd run lint` → `npm.cmd run check:persistence` → `npm.cmd run build` | ผ่านตามลำดับ Build แจ้งเตือน chunk เกิน 500 kB | 0 ทุกคำสั่ง |
| `npm.cmd audit` และ `npm.cmd audit --omit=dev` | พบช่องโหว่ 0 รายการทั้งสองคำสั่ง | 0 ทั้งสอง |
| `git diff --check` | ผ่าน Git แจ้งการแปลง LF/CRLF ตาม working-tree configuration | 0 |
| Supplemental Chromium | `renumber`, `stale-area`, `roster-calendar`, `registration` ผ่านครบ | 0 ทุกกรณี |
| `npm.cmd run test:e2e -- --workers=4 --reporter=list,json --output <temp>/run-1-results` | 113/113 · 389.2 วินาที · fail/skip/retry/flaky 0 | 0 |
| `npm.cmd run test:e2e -- --workers=4 --reporter=list,json --output <temp>/run-2-results` | 113/113 · 361.0 วินาที · fail/skip/retry/flaky 0 | 0 |

Chromium ใช้ dedicated origin `http://127.0.0.1:43121` และ browser context แยกสำหรับแต่ละ test Node แจ้งเตือนการตั้ง `NO_COLOR` กับ `FORCE_COLOR` ในทั้งสองรอบ [ผลแยกตามคำสั่งและ fingerprints ก่อน/หลัง](docs/verification/fe026/validation-evidence.json).

- Frontend หลังแก้ `E4B4FB6DCA20D7596CB8423F7D5BBF65B68D74EB031FB1EE8F8DE1B80111278C` ตรงกันทั้งก่อนและหลังทั้งสอง Chromium runs
- Backend `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` ตรงกับค่าก่อนแก้และหลังรันทั้งหมด
- Frontend standalone ตอบ HTTP 200 ที่ localhost:3000 และตรวจไม่พบ listener ของบริการ WP21 ที่พอร์ต 15432 และ 18080

Cross-role supplemental ใช้ `.\node_modules\.bin\tsx.cmd` รันสคริปต์เดิมของ renumber, stale-area และ roster-calendar บน localhost:3000 อีกครั้ง Teacher mock registration ใช้ `node` กับ Playwright ใน context ใหม่ ตรวจว่าปุ่มดำเนินการต่อถูกปิดก่อนสแกนจำลองและยืนยันค่าหลัง reload

ระหว่างทำงาน targeted รอบแรก 14/17 พลาดจาก locator ซ้ำสำหรับชื่อการสอบเดียวกัน และการเทียบข้อความเมนูย่อยกับสถานะบัญชี รอบแก้ locator ผ่าน 6/7 และเผยกรณี hash เก่าค้างเมื่อ React route เป็น Dashboard อยู่แล้ว แก้โดย canonicalize URL ใน hash handler ส่วนการย้ายเครื่องผ่านจากทั้งสอง workflow

## Completion Gates

| Gate | ผล |
| --- | --- |
| `ADMIN_FACE_REFERENCE_MENU_REMOVED` | YES |
| `ADMIN_SECURITY_RULES_MENU_REMOVED` | YES |
| `TEACHER_STANDALONE_SEATING_MENU_REMOVED` | YES |
| `TEACHER_PROFILE_MENU_ADDED` | YES |
| `TEACHER_PROFILE_IDENTITY_VERIFIED` | YES |
| `TEACHER_PROFILE_AUTHORIZATION_VERIFIED` | YES |
| `TEACHER_PROFILE_READ_ONLY_VERIFIED` | YES |
| `ADMIN_TEACHER_PROFILE_CONSISTENCY_VERIFIED` | YES |
| `TEACHING_SUMMARY_CONSISTENCY_VERIFIED` | YES |
| `EXISTING_FACE_ENROLLMENT_LOGIC_PRESERVED` | YES |
| `EXISTING_SECURITY_POLICIES_PRESERVED` | YES |
| `EXAM_AREA_MANAGEMENT_PRESERVED` | YES |
| `SEAT_ALLOCATION_PRESERVED` | YES |
| `AUTHORIZED_SEAT_MOVEMENT_PRESERVED` | YES |
| `HISTORICAL_EXAM_DATA_PRESERVED` | YES |
| `REMOVED_NAVIGATION_RECOVERY_VERIFIED` | YES |
| `ALL_33_ACCEPTANCE_ITEMS_PASSED` | YES |
| `PREVIOUS_20_CROSS_ROLE_SCENARIOS_PRESERVED` | YES |
| `FRONTEND_DOMAIN_REGRESSION_PASSED` | YES |
| `TWO_CONSECUTIVE_E2E_RUNS_PASSED` | YES |
| `FRONTEND_BUILD_PASSED` | YES |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES |
| `FE02_6_TECHNICAL_ACCEPTANCE_RECOMMENDED` | YES |
| `OWNER_FE02_6_ACCEPTANCE` | NOT_RUN · รอเจ้าของยืนยัน |

Owner Acceptance รอเจ้าของยืนยัน Production Security, BP06A Runtime และการเทียบภาพอ้างอิงย้อนหลัง FE-01.7 เป็น NOT_RUN ทั้งหมด การยืนยันตัวตนและใบหน้าในรายงานเป็น Mock Frontend ใช้ Playwright contexts พร้อมข้อมูลสังเคราะห์ Frontend ให้บริการแยกที่ `http://localhost:3000` และ Backend อยู่ ON_HOLD

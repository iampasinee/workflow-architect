# SecureLab V7 · Frontend route inventory

สำรวจเส้นทางหลักที่โหลดได้จาก FE-02.6 ตาม [App.tsx](src/App.tsx), [Admin hash routes](src/utils/adminRoutes.ts), [Teacher sidebar](src/components/teacher/TeacherSidebar.tsx) และ [Student exam session](src/components/student/ExamSessionView.tsx) คอลัมน์ปลายทางระบุ Work Package ที่ต้องเชื่อมข้อมูลจริง

| บทบาทและเส้นทาง | หน้าจอเดิมและงานหลัก | Work Package |
| --- | --- | --- |
| สาธารณะ | `LoginLanding`, Password, Registration, Google mock, Face mock | WP24 และ WP26 สำหรับ Login, Activation และ Recovery การตรวจ Google และ Face อยู่ในทะเบียน deferral |
| Admin A1 · `#/admin/dashboard` | `AdminDashboard` สรุปผู้ใช้ รายวิชา ห้องและรอบสอบ | WP26–WP35 |
| Admin A2 · `#/admin/users` | `UserRoleManager` ภาพรวม Student, Teacher และ Admin | WP26 |
| Admin A2_STUDENTS · `#/admin/users/students` | `StudentManagement`, Advanced Academic Filters, detail, create/edit, `StudentImportDialog` | WP26 |
| Admin A2_TEACHERS · `#/admin/users/teachers` | รายชื่อ Teacher, Faculty → Department, form และ profile | WP26 |
| Admin A2_ADMINS · `#/admin/users/admins` | รายชื่อ Admin, provisioning และสิทธิ์ | WP26 |
| Admin ACADEMIC · `#/admin/faculties-and-groups` | `FacultiesAndGroupsPage`, `AcademicCascade`, CRUD dialogs, `AcademicStructureWizard`, Class Group membership | WP25 สำหรับ hierarchy และ Wizard, WP26 สำหรับสมาชิก |
| Admin COURSES · `#/admin/courses` | `CoursesAndSectionsPage`, Course import, Teaching Plan, Section Wizard, Cohort/Exceptions, `SectionRosterDialog`, Roster Import | WP27–WP28 · เชื่อม Catalog, Teaching Plan, Section edit และ roster ใน disposable |
| Admin A4 · `#/admin/rooms` | `RoomComputerSetup` ชั้นและห้อง, row/column envelope, ผัง, ความจุตามทะเบียน | WP29 · เชื่อมผ่าน `RealRoomInventoryPage` ใน disposable |
| Admin A5 · `#/admin/rooms/devices` | `RoomComputerSetup` รายการ Computer และตำแหน่ง | WP29 · เชื่อมทะเบียนเครื่องและสถานะใน disposable |
| Admin A10/A11 · `#/admin/audit-log`, `#/admin/audit-log/details` | `SystemAuditLog` รายการ กรองและดูรายละเอียด | WP35 |
| Admin A12 · `#/admin/profile` | `AdminProfile` สำหรับ prototype, real profile ของ WP24 ภายใน `RealAuthApp` | WP24 และ parity follow-up |
| Teacher T1/T4 | `TeacherDashboard` สรุปตาม Academic Period | WP27–WP30 |
| Teacher T2 | `CourseExamSessionManager`, Exam Creation Wizard, ค้นหา/กรอง, แก้ไข, `ExamDetailPage`, Questions, roster, seats | WP30–WP31 |
| Teacher T3 | `StudentGroupManager` รายวิชา → Section, roster, เพิ่มนักศึกษาและ import | WP28 · real mode เปิดผ่าน `RealTeachingRosterPage` ใน disposable |
| Teacher T5/T6 | `LiveExamMonitoring`, calendar, activity, seats, timing | WP31–WP32 และ WP35 |
| Teacher T7/T8 | `AnswerFileRepository`, preview และดาวน์โหลดตามสิทธิ์ | WP35 |
| Teacher T9 | `TeacherProfile`, ข้อมูลสังกัดและงานสอน | WP26 และ WP28 |
| Student ST1 | `StudentAccessCheck` ตรวจสิทธิ์และการเข้าถึงรอบสอบ | WP26 และ WP32 |
| Student ST2A | `PasswordSetup` | WP24 และ WP26 |
| Student ST2B/ST2C | `FaceEnrollment`, `FaceVerificationLogin` | DEFERRED_BY_OWNER ใน real mode |
| Student ST3 | `ExamInfoRules`, `StudentExamProgressStepper` | WP30 และ WP32 |
| Student ST4–ST7 | `ExamSessionView`, เลือกข้อ, upload/replace/rename/delete, preview, final confirmation และประวัติ | WP32–WP35 |
| Student ST8 overlay | `ViolationOverlay` จำลองเหตุผิดปกติ | Exam Agent DEFERRED_BY_OWNER |

Prototype ควบคุม demo ผ่าน `SimulationToolbar` และใช้ LocalStorage/IndexedDB แยกจาก real mode ตาม [modeEntry.ts](src/modeEntry.ts) และ [AppContext.tsx](src/context/AppContext.tsx) ไฟล์ Admin `BiometricReferenceManager` กับ `CheatDetectionConfig` เป็นแหล่งอ้างอิง capability ที่รอ policy หรืองานอุปกรณ์

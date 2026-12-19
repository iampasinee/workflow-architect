# SecureLab V7 · Frontend parity

| หน้าจอ | ส่วนที่ใช้ซ้ำ | หลักฐานและช่องว่าง |
| --- | --- | --- |
| Admin Academic | `FacultiesAndGroupsView`, `AcademicCascadeView`, `AcademicStructureWizard`, `Modal` | Chromium ยืนยัน 4 tiers, สร้าง/ปิด/ลบ Faculty, reload, cascade และ Wizard 5 ขั้นตอน กลุ่ม 2 รายการจองรหัสจริง |
| Admin Academic mobile | Sidebar, summary cards, 4 tabs และตารางเดิม | ที่ 390px ปรับ tabs เป็น 2 คอลัมน์ ตารางยังเลื่อนแนวนอนเพื่อเข้าถึงทุกคอลัมน์ |
| Academic Group members | Detail section และปุ่มเดิม | WP26 เปิดรายชื่อ คัดตาม Major และ Admission Year เพิ่มสมาชิกจริง และอ่านผลซ้ำใน Chromium |
| Login, Admin Profile, shell | WP24 login, `HeaderView`, `AdminSidebarView`, เค้าโครง `AdminProfile` เดิม | WP26 ใช้ Admin identity จริงและสถานะ Can Provision เครื่องมือ maintenance จำลองอยู่ใน prototype |
| Admin Directory | `GeneralUserRoleView`, `StudentManagementView`, `StudentImportView`, `Modal` | Chromium 1440/390 px ตรวจ Overview, Student, Teacher และ Administrator Directory แสดงข้อมูลจากฐานทดสอบ |
| Admin Catalog และ roster | `CoursesAndSectionsView`, `CourseImportView`, `TeachingAssignmentView`, `TeachingImportView`, `SectionCohortFieldsView` | WP27/WP28 เชื่อมใน disposable รวม Section edit และตรวจ CSV จากหน้าจอ |
| Admin Rooms และ Devices | `RoomComputerSetupView` และ visual layout editor เดิม | WP29 Chromium ตรวจตั้งห้องจากทะเบียนจริงของฐานทดสอบ กำหนดทางเดิน บันทึกเครื่องและเปลี่ยนสถานะ |
| Teacher | `TeacherSidebarView`, `TeacherProfileView`, รายวิชา → Section และ dialog จัด roster | Chromium ตรวจ login, profile, affiliation, scoped roster และการย้าย ส่วน Exam Wizard รอ WP30 |
| Student | `StudentExamProgressStepperView`, `StudentAccessView` | Chromium ตรวจ login, profile และ stepper งานการเข้าถึงรอบสอบและส่งไฟล์รอ Backend |

ภาพ WP26 ที่ตรวจใน Chromium ใช้ข้อมูลสังเคราะห์ · [Overview](docs/verification/v7/wp26-admin-overview-1440.png) · [Administrator Directory](docs/verification/v7/wp26-admin-directory-390.png) · [Student Management](docs/verification/v7/wp26-admin-students-1440.png) · [Teacher Management](docs/verification/v7/wp26-admin-teachers-390.png) · [Admin Profile](docs/verification/v7/wp26-admin-profile-1440.png) · [Teacher Profile](docs/verification/v7/wp26-teacher-1440.png) · [Student Account](docs/verification/v7/wp26-student-390.png)

ภาพจาก Chromium ที่ใช้บัญชีสังเคราะห์ใน disposable environment · [1440 px](docs/verification/v7/real-academic-1440.png) · [1920 px](docs/verification/v7/real-academic-1920.png) · [390 px](docs/verification/v7/real-academic-390.png) · [Wizard](docs/verification/v7/real-academic-wizard-1440.png)

ภาพเทียบจาก prototype โดยปิดชื่อบัญชีใน header · [1440 px](docs/verification/v7/prototype-academic-1440.png) · [1920 px](docs/verification/v7/prototype-academic-1920.png) · [390 px](docs/verification/v7/prototype-academic-390.png) · [Wizard](docs/verification/v7/prototype-academic-wizard-1440.png)

สัดส่วนเนื้อหา Academic ที่ 1920px ใช้ความกว้างสูงสุดเดียวกับ prototype คง visual hierarchy ของหัวเรื่อง การ์ดสรุป ตัวกรองและตาราง ความต่างที่เห็นในภาพเกิดจาก real session header และข้อมูลจริงที่เริ่มด้วย 0 Class Groups เทียบกับ 7 กลุ่มใน fixture ของ prototype

WP29 ใช้ลำดับแท็บ การเลือกห้อง การ์ดสรุป และผังแบบคลิกเลือกได้ตามหน้าเดิม หน้า real เพิ่มการแยกทางเดินจากพื้นที่ว่างและใช้ความจุตามทะเบียนเครื่องจาก PostgreSQL ที่ 390px หน้าจอกว้างอยู่ใน viewport และเลื่อนดูตำแหน่งในผังได้ภายในกรอบ ภาพทั้งสองโหมดใช้ห้องและเครื่องสังเคราะห์คนละชุดเพื่อทดสอบสถานะทางเดิน ที่นั่งไม่มีเครื่อง และเครื่องบำรุงรักษา

[Prototype 1440 px](docs/verification/v7/wp29-prototype-inventory-1440.png) · [Prototype 390 px](docs/verification/v7/wp29-prototype-inventory-390.png) · [Real 1440 px](docs/verification/v7/wp29-real-inventory-1440.png) · [Real 1920 px](docs/verification/v7/wp29-real-inventory-1920.png) · [Real 390 px](docs/verification/v7/wp29-real-inventory-390.png)


## WP30 · File Submission Policy

Prototype และ Real candidate ใช้ Wizard และ Modal เลือกนามสกุลชุดเดียวกัน ตรวจความสอดคล้องในขั้นตั้งค่าและเปิดร่างแล้ว Prototype มี Teacher review และ Student submission ส่วน Real candidate เปิดเฉพาะการบันทึกร่าง [ผลตรวจสอบ](SECURELAB_WP30_FILE_POLICY_VERIFICATION.md)

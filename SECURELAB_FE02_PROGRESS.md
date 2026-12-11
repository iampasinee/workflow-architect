# SecureLab FE-02 · สถานะการพัฒนา Frontend

อัปเดต 9 ธันวาคม 2569

| ขอบเขต | สถานะ |
| --- | --- |
| FE-02.1 · Exam Question and File Submission Policy | ดำเนินการครบใน Frontend prototype · Technical Acceptance แนะนำ |
| Canonical question count | ใช้จำนวนข้อจาก Wizard เดียวกันใน Student Rules และหน้าส่งไฟล์ |
| Optional per-question policy | จำนวนไฟล์, นามสกุลที่อนุญาต, จำนวนขั้นต่ำแยกชนิด |
| Submission workflow | ตรวจที่ staging และ finalization · ส่งอัตโนมัติเมื่อหมดเวลาและแสดงคำตอบที่ยังขาด |
| Functional acceptance | 42/42 · Domain 268/268 · Chromium 86/86 สองรอบติดกันบน fingerprint เดียวกัน |
| Owner FE-02.1 Acceptance | NOT_RUN · รอการยืนยันโดยเจ้าของ |
| FE-02.2 · Teacher Exam Workflow and Area Management | เสร็จใน Frontend prototype · Technical Acceptance แนะนำ |
| FE-02.2 · ผู้เข้าสอบ | เลือกทั้งตอน เลือกรายคน หรือนำเข้า CSV/XLSX/PDF โดยอ้างอิง Student IDs ชุดเดียวกัน |
| FE-02.2 · การจอง | รอบใหม่จองห้องว่างทั้งห้องและจัดที่นั่ง พื้นที่ของรอบเดิมตรวจความจุและการทับช่วงแถวก่อนแก้ไข |
| FE-02.2 · Functional acceptance | 48/48 · Domain 273/273 · Chromium 89/89 สองรอบติดกันบน fingerprint เดียวกัน |
| Owner FE-02.2 Acceptance | NOT_RUN · รอการยืนยันโดยเจ้าของ |
| FE-02.3 · Cross-role Logic Audit | แก้ 5 confirmed defects · Domain 274/274 · Chromium 92/92 สองรอบบน revision เดียวกัน |
| FE-02.3 · Cross-role acceptance | 11/20 ผ่านครบเส้นทาง · 9/20 ตรวจได้บางส่วน · Technical Acceptance ยังไม่แนะนำ |
| Owner FE-02.3 Acceptance | NOT_RUN |
| FE-02.3.1 · Cross-role acceptance closure | ผ่าน 20/20 สถานการณ์ · Domain 274/274 · Chromium 95/95 สองรอบบน revision เดียวกัน |
| FE-02.3.1 · สถานะตรวจรับ | แนะนำ Technical Acceptance สำหรับ Frontend prototype · Owner Acceptance ยังรอการยืนยัน |
| FE-02.4 · Teacher Academic Period & Examination Filtering | หน้ารายวิชาและจัดการสอบเริ่มที่ภาคปัจจุบัน เลือกปีและภาคแยกกันได้ รายการสอบอ่านภาคจาก canonical Section และแสดงทั้งหมดตามสิทธิ์ |
| FE-02.4 · Functional acceptance | 24/24 · คง cross-role 20/20 · Domain 275/275 · Chromium 98/98 สองรอบติดกัน · TypeScript, strict persistence และ build ผ่าน |
| FE-02.4 · สถานะตรวจรับ | แนะนำ Technical Acceptance สำหรับ Frontend prototype · Owner Acceptance ยังรอการยืนยัน |
| FE-02.5 · Teacher Section Student Management & Bulk CSV Import | เปิด effective roster ทั้งตอนเรียน เพิ่มนักศึกษาที่มีข้อมูลอยู่แล้วได้หลายคน และนำเข้า CSV แบบ student_id พร้อม preview |
| FE-02.5 · Functional acceptance | 34/34 · Cross-role 20/20 · Domain 277/277 · Chromium 102/102 สองรอบติดกันบน fingerprint เดียวกัน |
| FE-02.5 · สถานะตรวจรับ | แนะนำ Technical Acceptance สำหรับ Frontend prototype · Owner Acceptance ยังรอการยืนยัน |
| FE-02.5.1 · Teacher Roster UI & Exam Filters | ตาราง 9 คอลัมน์และตัวกรองสถานะแบบเดียวกับ Admin · ย้ายและนำสมาชิกออกตามสิทธิ์ · หน้าสอบเลือกทุกภาคผ่าน dropdown |
| FE-02.5.1 · Functional acceptance | 33/33 · Cross-role 20/20 · Domain 278/278 · Chromium 105/105 สองรอบติดกันบน fingerprint เดียวกัน |
| FE-02.5.1 · สถานะตรวจรับ | แนะนำ Technical Acceptance สำหรับ Frontend prototype · Owner Acceptance ยังรอการยืนยัน |
| FE-02.5.2 · Admin Student Management & Advanced Academic Filters | ตารางแสดงรหัสสาขา · แผงตัวกรองการศึกษาหกช่องแบบพับ · ใช้กรองปีเข้าแทนมุมมองจัดกลุ่มและถอดปุ่มส่งออก CSV |
| FE-02.5.2 · Functional acceptance | 37/37 · Cross-role 20/20 · Domain 279/279 · Chromium 108/108 สองรอบติดกันบน fingerprint เดียวกัน |
| FE-02.5.2 · สถานะตรวจรับ | แนะนำ Technical Acceptance สำหรับ Frontend prototype · Owner Acceptance ยังรอการยืนยัน · เทียบภาพอ้างอิงเจ้าของ NOT_RUN |
| FE-02.6 · Admin & Teacher Menu Simplification | ถอดสองเมนู Admin และผังที่นั่งแบบเดี่ยวของ Teacher ย้ายทางเข้าผังและการย้ายเครื่องไปยังรายละเอียดรอบสอบและหน้าติดตาม เพิ่มข้อมูลอาจารย์แบบอ่านอย่างเดียวสำหรับบัญชีที่ผ่าน Mock Login |
| FE-02.6 · Functional acceptance | 33/33 · Cross-role 20/20 · Domain 279/279 · Chromium 113/113 สองรอบบน fingerprint เดียวกัน · TypeScript, strict persistence และ build ผ่าน |
| FE-02.6 · สถานะตรวจรับ | แนะนำ Technical Acceptance สำหรับ Frontend prototype · Owner Acceptance รอเจ้าของยืนยัน |
| FE-01.7 AC-01 เดิม | NOT_RUN ตามหลักฐานเดิม |
| Backend ต่อจาก WP21 | ON_HOLD · การเชื่อม Frontend/Backend ยังไม่ได้รับอนุมัติ |
| BP06A Runtime / Production security | NOT_RUN |
| Frontend Development | ACTIVE · http://localhost:3000 |

รายละเอียดผลตรวจอยู่ใน [FE-02.1 Engineering Report](SECURELAB_FE02_1_EXAM_QUESTION_SUBMISSION_POLICY_REPORT.md) และผลต่อสถาปัตยกรรมอยู่ใน [Backend Architecture Impact](SECURELAB_FE02_1_BACKEND_ARCHITECTURE_IMPACT.md).

รายละเอียด FE-02.2 อยู่ใน [Exam Workflow and Area Management Report](SECURELAB_FE02_2_EXAM_WORKFLOW_AREA_MANAGEMENT_REPORT.md) และ [FE-02.2 Backend Architecture Impact](SECURELAB_FE02_2_BACKEND_ARCHITECTURE_IMPACT.md).

FE-02.3 ดู [Final Acceptance](SECURELAB_FE02_3_FINAL_ACCEPTANCE_REPORT.md), [Cross-role Audit](SECURELAB_FE02_3_CROSS_ROLE_LOGIC_AUDIT.md), [Shared Data Matrix](SECURELAB_FE02_3_SHARED_DATA_CONSISTENCY_MATRIX.md), [Test Report](SECURELAB_FE02_3_CROSS_ROLE_TEST_REPORT.md) และ [Defect Correction](SECURELAB_FE02_3_DEFECT_CORRECTION_REPORT.md).

FE-02.3.1 ดู [Closure Report](SECURELAB_FE02_3_1_CROSS_ROLE_ACCEPTANCE_CLOSURE_REPORT.md) และ [หลักฐานทั้ง 20 สถานการณ์](SECURELAB_FE02_3_1_SCENARIO_EVIDENCE_MATRIX.md).

FE-02.4 ดู [รายงานตัวกรองปีการศึกษาและภาคเรียนสำหรับอาจารย์](SECURELAB_FE02_4_TEACHER_ACADEMIC_PERIOD_FILTERING_REPORT.md) และ [ภาพก่อน–หลัง](docs/verification/fe024/).

FE-02.5 ดู [รายงานและภาพตรวจรับ](SECURELAB_FE02_5_TEACHER_SECTION_STUDENT_MANAGEMENT_REPORT.md) และ [Backend Architecture Impact](SECURELAB_FE02_5_BACKEND_ARCHITECTURE_IMPACT.md).

FE-02.5.1 ดู [รายงานผลตรวจรับและภาพก่อน–หลัง](SECURELAB_FE02_5_1_TEACHER_ROSTER_UI_REFINEMENT_REPORT.md).

FE-02.5.2 ดู [รายงานผลตรวจรับและภาพก่อน–หลัง](SECURELAB_FE02_5_2_ADMIN_STUDENT_ACADEMIC_FILTER_REPORT.md).

FE-02.6 ดูผลก่อนและหลัง หลักฐานย้ายเครื่อง การตรวจตัวตน และข้อจำกัดของทางเข้าที่ถอดได้ใน [Menu Simplification and Teacher Profile Report](SECURELAB_FE02_6_MENU_SIMPLIFICATION_AND_TEACHER_PROFILE_REPORT.md).

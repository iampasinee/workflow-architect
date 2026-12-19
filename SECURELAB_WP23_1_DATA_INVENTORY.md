# SecureLab WP23.1 · Data Inventory และขอบเขต Frontend

| Path หรือข้อมูล | Classification | ขั้นต่อไป |
| --- | --- | --- |
| PostgreSQL Faculty, Department, Majors, Floor, Physical Rooms | APPROVED_REFERENCE_DATA | เก็บ UUID เดิม นำข้อมูลจาก DB มาเป็น master เมื่อ vertical slice พร้อม |
| Alembic revision และ seed AuditEvents ใน PostgreSQL | SYSTEM_METADATA | เก็บ history และ verify chain ต่อเนื่อง |
| Account, Admin Profile, Credential และ Bootstrap Installation ที่ถูกสร้างจริง | ACTUAL_OPERATIONAL_DATA | ตรวจ linkage และใช้กับ WP24 เมื่ออนุมัติ |
| PostgreSQL disposable tests และ Playwright seeds | AUTOMATED_TEST_FIXTURE | แยก DB, ports, volume และ browser contexts. เก็บ regression fixtures |
| src/services/authState.ts และ src/components/auth | PROTOTYPE_ONLY | WP24 ใช้ server auth/session เมื่ออนุมัติ. Mock state และ mock passwords อยู่เฉพาะต้นแบบ |
| src/data และ AppContext automatic initialization/migrations | PROTOTYPE_ONLY | Master Data, Courses, Sections, Rooms และ Exams ใช้ API ตามลำดับ WP25–WP32 เมื่อเปิด slices. รักษา prototype mode ไว้แยก |
| LocalStorage collections และ redo journal ใน browserPersistence | FUTURE_REAL_MODE_REPLACEMENT | ข้อมูลปฏิบัติการใช้ DB transactions. ประวัติของต้นแบบอยู่แยกจาก authoritative store |
| IndexedDB staged files, legacy uploads, upload ID และ sequence counters | FUTURE_REAL_MODE_REPLACEMENT | WP33/WP34 จัด staged และ durable file storage. ไฟล์และประวัติเดิมอยู่ใน browser origin เดิม |
| Exam mock sessions, demo clock, simulation risk/monitoring | PROTOTYPE_ONLY | Exam state และ trusted telemetry ผูกกับ work packages ของจริง. แยก simulation controls จาก real mode |
| Language และ display preferences | LEGITIMATE_BROWSER_PREFERENCE | เก็บ client preferences ได้. resetToMockDefaults ปรับเวลาเดโม ภาษา และ toast ตาม scope เดิม |
| ข้อมูลใน browser profile ที่ไม่ได้เปิดตรวจ | UNKNOWN_OR_UNVERIFIED | รักษาทั้ง profile. Browser regression ใช้ isolated contexts |

localhost:3000 เป็น Vite Frontend ต้นแบบ. WP23 API ตรวจ health ได้แยกจาก Frontend. ฐานข้อมูลแอปและ browser origin ไม่ใช้ storage ชุดเดียวกัน. WP23.1 ยังไม่มีการย้ายข้อมูลหรือสลับ Frontend เป็น real-data mode. ห้ามใช้ browser seeds เป็นข้อมูลจริงในการเชื่อมแต่ละ slice.

[ผลตรวจข้อมูล clean app](SECURELAB_WP23_1_CLEAN_INITIAL_STATE_REPORT.md).

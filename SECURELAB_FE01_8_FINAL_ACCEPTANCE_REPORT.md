# SecureLab FE-01.8 — Final Acceptance

## ขอบเขตและฐานตรวจสอบ

ปิดงาน Frontend สองส่วนตามลำดับ WP-A แล้ว WP-B โดยยืนยันฐาน FE-01.7.3 ก่อนเริ่มที่ Frontend fingerprint `EFE5DC84107B699123E27296E8D751D2006D6259642727F659B942118147B99B` และ Backend WP21 `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` ดูผลรายข้อ A-01 ถึง A-20 และ B-01 ถึง B-24 พร้อมภาพก่อน/หลังในรายงานแต่ละส่วน

- [FE-01.8A — Section Roster](SECURELAB_FE01_8A_SECTION_ROSTER_REPORT.md)
- [FE-01.8B — Flexible Room Layout](SECURELAB_FE01_8B_FLEXIBLE_ROOM_LAYOUT_REPORT.md)
- [ผลต่อสถาปัตยกรรม Backend](SECURELAB_FE01_8_BACKEND_ARCHITECTURE_IMPACT.md)

## พฤติกรรมที่ตรวจข้ามบทบาท

Admin เพิ่มสมาชิกที่เลือกผ่าน canonical Section ID และตรวจกลุ่ม/ข้อยกเว้นจากหน้าจอแยก CSV/XLSX/PDF เดินผ่าน parser และ journal เดิม Browser ทดสอบข้อมูลผสมเดิม/ใหม่และความล้มเหลวระหว่างบันทึก โดยข้อมูลซ้ำไม่สร้าง Master หรือสมาชิกเพิ่ม ใน Teacher Portal ตรวจการสร้างข้อสอบ การเลือกห้องจากจำนวนเครื่องพร้อมจริง การจัดที่นั่ง และการเข้าถึงผ่าน Section ที่ได้รับมอบหมาย Student Portal ยังใช้ Section และรายชื่อเดิมตามกติกา mock ของข้อสอบ ตรวจ registration, eligibility, staged uploads และการรักษาประวัติเมื่อ reload ในชุด Chromium สะสม

Room Editor ใช้ขอบผังรายห้องและ optional unused positions โดยไม่เปลี่ยน physical room catalog และยังอ่านข้อมูลเดิมผ่าน migration ที่มีอยู่ ตรวจ reload และการกู้ Room commit จาก quota failure ด้วย Chromium แยก context ข้อมูลทดสอบมาจาก seed และ fixture สังเคราะห์

## ข้อจำกัดและสถานะตรวจรับ

ภาพอ้างอิงของเจ้าของที่ระบุในข้อความไม่มีไฟล์ภาพใน attachment รอบนี้ ใช้ข้อกำหนดข้อความและภาพที่จับจากระบบจริง ผลเทียบภาพ AC-01 ของ FE-01.7 ยังคง **NOT_RUN** และไม่มีการอนุมัติ Owner Acceptance อัตโนมัติ ตรวจเฉพาะ prototype และ browser persistence ความปลอดภัยระดับ production, การควบคุมหลายผู้ใช้พร้อมกัน, Device Agent และ snapshots แบบ versioned อยู่ในขอบเขต Backend ในอนาคต

## ผลทดสอบและลายพิมพ์

| การตรวจ | ผ่าน | Fail | Skip | Retry | Exit | เวลา |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Domain ทั้ง 20 scripts | 265/265 | 0 | 0 | — | 0 | — |
| Chromium รอบ 1 | 83/83 | 0 | 0 | 0 | 0 | 211 วินาที |
| Chromium รอบ 2 | 83/83 | 0 | 0 | 0 | 0 | 202 วินาที |
| lint, strict persistence, build และ git diff --check | PASS | — | — | — | 0 | — |
| npm.cmd audit และ npm.cmd audit --omit=dev | 0 vulnerabilities ทั้งสองคำสั่ง | — | — | — | 0 | — |

สองรอบ Chromium ใช้ `npm.cmd run test:e2e -- --workers=4 --reporter=list,json` ต่อกันบน fingerprint เดียวกัน และไม่มี retry ชุดก่อนหน้ามี Domain 261 และ Browser 80 เคส เพิ่มสี่เคส Domain สำหรับ roster, layout และ persistence และเพิ่มสามเคส Browser สำหรับ roster, ผังและความจุ และการกู้ข้อมูลผัง

Vite รายงาน warning เกิน 500 kB ตาม baseline Playwright อาจรายงานการตั้งค่าสีของ terminal ส่วน targeted TypeScript ครั้งแรกพบข้อจำกัดการ infer ของ Map และแก้โดยระบุชนิด Seat กับ Computer ก่อนรันชุดส่งมอบ

| ขอบเขต | ก่อน | หลัง |
| --- | --- | --- |
| Frontend | `EFE5DC84107B699123E27296E8D751D2006D6259642727F659B942118147B99B` | `4E8EBB6FA4D469486F89486D0DE070D070BE04A90B482F0E3F840A543E704E68` |
| Backend WP21 | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` |

SHA-256 ของเทมเพลต XLSX ที่ใช้ในชุดทดสอบทั้งสองรอบ `8C5F01170FFC7D965DDED43D6230133C67DDB9C2040B8036A00AE2A5B948FE8D` บริการ Backend ยัง ON_HOLD และ Frontend ยังรันแยกที่ localhost:3000

## Mandatory Acceptance Gates

| Gate | ผล |
| --- | --- |
| `EXISTING_IMPORT_LOGIC_REUSED` | YES |
| `CURRENT_SECTION_MEMBERS_VIEW_VERIFIED` | YES |
| `INDIVIDUAL_STUDENT_ADD_WORKFLOW_VERIFIED` | YES |
| `CASCADING_ACADEMIC_FILTERS_VERIFIED` | YES |
| `MULTIPLE_STUDENT_SELECTION_VERIFIED` | YES |
| `EXISTING_MEMBERS_EXCLUDED_FROM_ADD_CANDIDATES` | YES |
| `CSV_ROSTER_IMPORT_VERIFIED` | YES |
| `XLSX_ROSTER_IMPORT_VERIFIED` | YES |
| `STUDENT_MASTER_IDENTITY_REUSED` | YES |
| `MISSING_VALID_STUDENT_MASTER_CREATION_VERIFIED` | YES |
| `DUPLICATE_STUDENT_PREVENTION_VERIFIED` | YES |
| `DUPLICATE_MEMBERSHIP_PREVENTION_VERIFIED` | YES |
| `HISTORICAL_COHORT_AND_EXCLUSION_DATA_PRESERVED` | YES |
| `HISTORICAL_EXAM_ROSTERS_PRESERVED` | YES |
| `ALL_20_WPA_ACCEPTANCE_ITEMS_PASSED` | YES |
| `FLEXIBLE_ROOM_DIMENSIONS_VERIFIED` | YES |
| `IRREGULAR_ROW_OCCUPANCY_SUPPORTED` | YES |
| `EMPTY_SEAT_GRAY_PRESENTATION_VERIFIED` | YES |
| `UNUSED_LAYOUT_POSITIONS_SUPPORTED` | YES |
| `STABLE_SEAT_IDS_PRESERVED` | YES |
| `STABLE_COMPUTER_IDS_PRESERVED` | YES |
| `PROTECTED_LAYOUT_REDUCTION_GUARDS_VERIFIED` | YES |
| `COMPUTER_ASSIGNMENT_VALIDATION_VERIFIED` | YES |
| `ACCURATE_ROOM_CAPACITY_VERIFIED` | YES |
| `INVALID_SEATS_EXCLUDED_FROM_EXAM_ALLOCATION` | YES |
| `HISTORICAL_ROOM_AND_EXAM_REFERENCES_PRESERVED` | YES |
| `ROOM_LAYOUT_PERSISTENCE_VERIFIED` | YES |
| `ALL_24_WPB_ACCEPTANCE_ITEMS_PASSED` | YES |
| `CROSS_ROLE_REGRESSION_PASSED` | YES |
| `FRONTEND_DOMAIN_REGRESSION_PASSED` | YES |
| `TWO_CONSECUTIVE_E2E_RUNS_PASSED` | YES |
| `FRONTEND_BUILD_PASSED` | YES |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES |
| `FE01_8_TECHNICAL_ACCEPTANCE_RECOMMENDED` | YES |
| `OWNER_FE01_8_ACCEPTANCE` | NOT_RUN |

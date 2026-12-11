# SecureLab FE-01.7.2 — ปรับ Wizard เปิดตอนเรียนและตรวจภาพอ้างอิง

ตรวจวันที่ 4 ธันวาคม 2569 ตามเวลา Asia/Bangkok

## ผลการเทียบภาพอ้างอิง

AC-01 ยังเป็น **NOT_RUN** ผลรวม Functional Acceptance ของ FE-01.7 คงที่ **37/38** ตรวจไฟล์แนบล่าสุด `ef7ac827-cdbd-4140-a2b1-8da73c66eae1` แล้วพบเฉพาะ `Pasted text.txt` ซึ่งมีเนื้อหาตรงกับไฟล์แนบรอบก่อน ไม่มีภาพ Wizard ขั้นที่ 2, Wizard ขั้นที่ 1 หรือ Faculty Selector ให้เปิดโดยตรง และยังไม่มีภาพส่วนหัวสำหรับปิด AC-01 การปรับรอบนี้อิงเฉพาะข้อกำหนดข้อความ คงรายงาน FE-01.7 และ FE-01.7.1 เป็นหลักฐานย้อนหลัง

## สิ่งที่เปลี่ยน

- ขั้นที่ 1 แสดงตัวกรอง **คณะของอาจารย์** คู่กับช่องค้นหา ขั้นที่ 2 แสดง **คณะของรายวิชา** คู่กับช่องค้นหารหัสและชื่อ ทั้งสองจุดเริ่มที่ **คณะทั้งหมด** และใช้ตัวเลือกจาก Academic State กับความสัมพันธ์ `facultyId` ที่มีอยู่ จึงแสดงตัวกรองได้แม้มีคณะเดียว
- การเปลี่ยนตัวกรองมีผลกับรายการตัวเลือก อาจารย์หลักที่เลือกไว้และรายวิชาที่เพิ่มแล้วจะอยู่ในร่าง เมื่ออาจารย์ที่เลือกอยู่นอกตัวกรอง ระบบแสดงชื่อไว้ใต้ตัวกรอง ผู้สอนร่วมยังเลือกได้ตามกฎเดิมทั้งรายวิชาและรายตอนเรียน
- ขั้นที่ 2 ใช้ Modal เดิมแบบ `wide` สูงสุด 1400 px และจัดความกว้างคอลัมน์ B สำหรับป้าย Sec แบบอ่านอย่างเดียวสี่ป้ายต่อแถว ปุ่มไอคอนถังขยะมีชื่อที่โปรแกรมอ่านหน้าจอใช้และ tooltip ภาษาไทย ทำงานด้วยคีย์บอร์ด
- ขั้นที่ 3 ยังแสดงสรุปก่อนยืนยัน การสร้างตอนเรียนยังผ่านคำสั่งเดิม รวมถึงการตรวจบันทึกซ้ำ การคำนวณเลขเสนอ และ stale-draft recovery

## หลักฐานจาก UI ก่อนและหลัง

| หน้าจอ | ก่อน | หลัง |
| --- | --- | --- |
| ขั้นที่ 1 ที่ 1440 px | [ก่อนปรับ](docs/verification/fe0171/wizard-period-1440.png) | [ตัวกรองคณะอาจารย์](docs/verification/fe0172/wizard-period-1440.png) |
| ขั้นที่ 2 ที่ 1440 px | [ก่อนปรับ](docs/verification/fe0171/wizard-table-1440.png) | [ตัวกรองคณะวิชา ป้าย Sec และไอคอนนำออก](docs/verification/fe0172/wizard-table-1440.png) |
| ขั้นที่ 2 ที่ 1920 px | [ก่อนปรับ](docs/verification/fe0171/wizard-table-1920.png) | [ตาราง Desktop](docs/verification/fe0172/wizard-table-1920.png) |
| ขั้นที่ 2 ที่ 390 px | [ก่อนปรับ](docs/verification/fe0171/wizard-table-390.png) | [มุมเริ่มต้น](docs/verification/fe0172/wizard-table-390.png) · [เลื่อนไปคอลัมน์ B](docs/verification/fe0172/wizard-chips-390.png) |
| ขั้นที่ 3 ที่ 1440 px | [ก่อนปรับ](docs/verification/fe0171/wizard-review-1440.png) | [ตรวจสอบก่อนยืนยัน](docs/verification/fe0172/wizard-review-1440.png) |
| ส่วนหัวหน้า Course Management ที่ 1440 px | [ก่อนรอบนี้](docs/verification/fe0171/header-1440.png) | [หน้าที่กำลังรัน](docs/verification/fe0172/header-1440.png) |

บันทึกภาพที่ localhost:3000 ใน Chromium context ควบคุมที่ 1440, 1920 และ 390 px ภาพที่ 390 px แสดงการเลื่อนภายในตารางเพื่อดูคอลัมน์ B ส่วน footer ยังอยู่บนหน้าจอ Browser test วัดตำแหน่งเลขตอนเรียนที่ 1, 2, 4 และ 5 เพื่อยืนยันการเรียงสี่ช่องในแถวแรก และการขึ้นแถวใหม่ พร้อมตรวจ viewport 1920, 1440, 1280, 1024, 768 และ 390 px

## การทดสอบ

- Focused Chromium ผ่าน 9/9 รวมการใช้ข้อมูลจำลองสองคณะ การค้นหา การเก็บค่าที่เลือกไว้ การห้ามเพิ่มซ้ำ การนำออกด้วย Enter และการตรวจการจัดวาง Sec
- เพิ่ม `e2e/teachingFaculty.spec.ts` หนึ่งเคส และเพิ่ม assertion ใน `e2e/courseLayout.spec.ts` ชุดเต็มจึงเพิ่มจาก 79 เป็น 80 เคส

### ผลรอบส่งมอบ

| การตรวจ | รอบ | ผ่าน | Fail | Skip | Retry | Exit | เวลา |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Domain tests | 20 scripts | 261/261 | 0 | 0 | — | 0 | — |
| Chromium ทั้งชุด | 1 | 80/80 | 0 | 0 | 0 | 0 | 185 วินาที |
| Chromium ทั้งชุด | 2 | 80/80 | 0 | 0 | 0 | 0 | 175 วินาที |
| TypeScript, strict persistence, Vite build และ git diff --check | รอบส่งมอบ | PASS | — | — | — | 0 | — |

รัน `npm.cmd run test:e2e -- --workers=4 --reporter=list,json` สองรอบตามลำดับบน fingerprint เดียวกัน ใช้การตั้งค่า retries=0 ของโครงการ ชุดทดสอบรวมตรวจฟอนต์ที่โหลดจาก origin เดียวกันด้วย Vite ยังมีคำเตือนเรื่องขนาด chunk เกิน 500 kB

## Fingerprints และ Backend

| ขอบเขต | ก่อน | หลัง |
| --- | --- | --- |
| Frontend | `EA2C0682D03F2B6DA891125BC9C7E4B13411642E00F756162BDCA7AB5E9E4280` | `041ED185541E53467732B70E64BB0D9E0A3A907E116B7984691AE0F79A8646AF` |
| Backend WP21 | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` |

Backend ยัง ON_HOLD รอบนี้ไม่มีการเปิดบริการ Backend หรือแก้ schema, policy หรือ source ของ Backend

## Completion Gates

| Gate | ผล |
| --- | --- |
| `REFERENCE_IMAGES_ACCESSIBLE` | NO |
| `AC01_VISUAL_COMPARISON_EXECUTED` | NOT_RUN |
| `COURSE_HEADER_VISUAL_COMPARISON_VERIFIED` | NOT_RUN |
| `TEACHING_WIZARD_VISUAL_COMPARISON_VERIFIED` | NOT_RUN |
| `VISUAL_REFERENCE_LAYOUT_VERIFIED` | NOT_RUN |
| `FACULTY_SELECTOR_FOR_TEACHERS_VERIFIED` | YES |
| `FACULTY_SELECTOR_FOR_COURSES_VERIFIED` | YES |
| `FACULTY_FILTERING_BEHAVIOR_VERIFIED` | YES |
| `SECTION_CHIPS_HORIZONTAL_LAYOUT_VERIFIED` | YES |
| `SECTION_CHIPS_WRAP_AFTER_APPROX_FOUR_VERIFIED` | YES |
| `WIZARD_WIDTH_REFINEMENT_VERIFIED` | YES |
| `REMOVE_ACTION_ICON_VERIFIED` | YES |
| `EXISTING_REMOVE_BEHAVIOR_PRESERVED` | YES |
| `THREE_STEP_WIZARD_PRESERVED` | YES |
| `CO_TEACHER_CAPABILITY_PRESERVED` | YES |
| `AUTOMATIC_SECTION_NUMBERING_PRESERVED` | YES |
| `RESPONSIVE_LAYOUT_VERIFIED` | YES |
| `EXISTING_FE017_FUNCTIONALITY_PRESERVED` | YES |
| `FRONTEND_DOMAIN_REGRESSION_PASSED` | YES |
| `TWO_CONSECUTIVE_E2E_RUNS_PASSED` | YES |
| `FRONTEND_BUILD_PASSED` | YES |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES |
| `FE0172_TECHNICAL_ACCEPTANCE_RECOMMENDED` | NO |
| `OWNER_ACCEPTANCE` | NOT_RUN |

ผลการแก้ UI และ Regression ผ่านตามหลักฐานข้างต้น ส่วน Technical Acceptance เต็มขอบเขตยังรอการเปรียบเทียบ AC-01 และ Owner Acceptance ยังรอเจ้าของยืนยัน

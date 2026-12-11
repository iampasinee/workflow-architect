# SecureLab FE-01.7.3 — จัดตำแหน่งตัวกรองใน Wizard เปิดตอนเรียน

ตรวจวันที่ 4 ธันวาคม 2569 ตามเวลา Asia/Bangkok

## การปรับหน้าจอ

- **ขั้นที่ 1** ใต้หัวข้ออาจารย์ผู้สอนหลัก ช่องค้นหาชื่อหรืออีเมลอยู่ซ้ายและได้พื้นที่กว้างกว่า ตัวเลือกคณะของอาจารย์อยู่ขวา รายชื่ออาจารย์อยู่ถัดลงมา
- **ขั้นที่ 2** ตัวเลือกคณะของรายวิชายังเป็น native select อยู่ซ้ายของช่องค้นหารหัสหรือชื่อวิชา จัดให้อยู่แถวเดียวกันบน Desktop และคุมความกว้าง dropdown ให้สอดคล้องกับขั้นแรก ผลค้นหาอยู่ด้านล่าง
- **หน้าจอแคบ** จัดเรียงตามลำดับเดียวกับการอ่านและใช้ความกว้างเต็มแถว ที่ 390 px ช่องค้นหาอาจารย์อยู่เหนือคณะ ส่วนตัวเลือกคณะรายวิชาอยู่เหนือช่องค้นหารายวิชา
- เปลี่ยนเฉพาะการวาง UI และข้อความ placeholder ขั้นที่ 2 ใช้ตัวกรอง ปฏิทิน ร่างการเลือก และกฎธุรกิจเดิม โครงสร้างสามขั้น ตารางเลื่อน เลข Sec สี่ช่องต่อแถว ผู้สอนร่วม และไอคอนนำออกยังใช้ชุดเดิม

## ภาพก่อนและหลัง

| หน้าจอ | ก่อน FE-01.7.3 | หลัง FE-01.7.3 |
| --- | --- | --- |
| ขั้นที่ 1, 1440 px | [ก่อน](docs/verification/fe0172/wizard-period-1440.png) | [หลัง](docs/verification/fe0173/wizard-period-1440.png) |
| ขั้นที่ 2, 1440 px | [ก่อน](docs/verification/fe0172/wizard-table-1440.png) | [หลัง](docs/verification/fe0173/wizard-table-1440.png) |
| ขั้นที่ 1, 1920 px | [ก่อน](docs/verification/fe0172/wizard-period-1920.png) | [หลัง](docs/verification/fe0173/wizard-period-1920.png) |
| ขั้นที่ 2, 1920 px | [ก่อน](docs/verification/fe0172/wizard-table-1920.png) | [หลัง](docs/verification/fe0173/wizard-table-1920.png) |
| ขั้นที่ 1, 390 px | [ก่อน](docs/verification/fe0172/wizard-period-390.png) | [หลัง](docs/verification/fe0173/wizard-period-390.png) |
| ขั้นที่ 2, 390 px | [ก่อน](docs/verification/fe0172/wizard-table-390.png) | [หลัง](docs/verification/fe0173/wizard-table-390.png) |

ใช้ Chromium context ใหม่กับ localhost:3000 เพิ่ม assertion ตำแหน่ง ลำดับ และความกว้างของ input กับ select ใน `e2e/courseLayout.spec.ts` เดิมที่ 1920, 1440, 1280, 1024, 768 และ 390 px ชุดทดสอบเดิมสำหรับการกรองสองคณะ การคงค่าร่าง และการนำแถวออกยังอยู่ครบ จึงมี E2E 80 เคสเท่าเดิม

## ผลการทดสอบ

| การตรวจ | ผ่าน | Fail | Skip | Exit | เวลา |
| --- | --- | ---: | ---: | ---: | --- |
| Focused Chromium | 2/2 | 0 | 0 | 0 | 46 วินาที |
| Domain tests ทั้ง 20 scripts | 261/261 | 0 | 0 | 0 | — |
| Chromium E2E รอบ 1 | 80/80 | 0 | 0 | 0 | 231 วินาที |
| Chromium E2E รอบ 2 | 80/80 | 0 | 0 | 0 | 174 วินาที |
| TypeScript, strict persistence, production build และ git diff --check | PASS | — | — | 0 | — |

รัน Chromium สองรอบตามลำดับด้วย `npm.cmd run test:e2e -- --workers=4 --reporter=list,json` บน fingerprint เดียวกัน ไม่มี retry ผล Build ยังมี warning เดิมเรื่อง chunk เกิน 500 kB

## Fingerprints และ Backend

| ขอบเขต | ก่อน | หลัง |
| --- | --- | --- |
| Frontend | `041ED185541E53467732B70E64BB0D9E0A3A907E116B7984691AE0F79A8646AF` | `EFE5DC84107B699123E27296E8D751D2006D6259642727F659B942118147B99B` |
| Backend WP21 | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` |

Backend ยัง ON_HOLD และ Frontend ทำงานได้จาก localhost:3000

## Completion Gates

| Gate | ผล |
| --- | --- |
| `TEACHER_FACULTY_FILTER_MOVED_RIGHT` | YES |
| `TEACHER_FACULTY_FILTER_WIDTH_REFINED` | YES |
| `TEACHER_SEARCH_LEFT_FACULTY_RIGHT_LAYOUT_VERIFIED` | YES |
| `COURSE_FACULTY_DROPDOWN_INLINE_WITH_SEARCH_VERIFIED` | YES |
| `COURSE_SEARCH_LAYOUT_REFINED` | YES |
| `RESPONSIVE_LAYOUT_VERIFIED` | YES |
| `EXISTING_FILTER_BEHAVIOR_PRESERVED` | YES |
| `THREE_STEP_WIZARD_PRESERVED` | YES |
| `EXISTING_FE0172_FUNCTIONALITY_PRESERVED` | YES |
| `FRONTEND_DOMAIN_REGRESSION_PASSED` | YES |
| `TWO_CONSECUTIVE_E2E_RUNS_PASSED` | YES |
| `FRONTEND_BUILD_PASSED` | YES |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES |
| `FE0173_TECHNICAL_ACCEPTANCE_RECOMMENDED` | YES |
| `OWNER_ACCEPTANCE` | NOT_RUN |

แนะนำ Technical Acceptance สำหรับขอบเขต FE-01.7.3 ส่วน AC-01 จาก FE-01.7 ยังเป็น NOT_RUN และผลรวมเดิมคงที่ 37/38 การตรวจรับของเจ้าของยังรอยืนยัน

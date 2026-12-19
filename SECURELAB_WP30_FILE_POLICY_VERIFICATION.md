# WP30 · การตั้งค่านามสกุลไฟล์ใน Exam Wizard

Prototype และ Real candidate ใช้ File Policy UI เดียวกันในขั้นที่ 5 ของ Wizard เดิม ที่แอปจริงพอร์ต 3001 ยังอยู่ใน release WP26 การเปลี่ยนแปลงรอบนี้ทดสอบกับ PostgreSQL แบบแยกสภาพแวดล้อม

## พฤติกรรมและสัญญาข้อมูล

- `allow_list` ต้องมีนามสกุลที่ถูกต้องก่อนบันทึกเป็นข้อสอบ `allow_all` ซ่อนปุ่มแก้ไขรายการรวมและจำรายการเดิมไว้เมื่อสลับกลับ โหมดนี้ยังให้แต่ละข้อจำกัดนามสกุลได้
- ส่วนกำหนดแยกรายข้อปิดไว้ตามค่าเริ่มต้น เมื่อเปิด แต่ละข้อกำหนดจำนวนไฟล์แบบตรงตามจำนวนและระบุนามสกุลอย่างชัดเจน ไฟล์นามสกุลเดียวกันหลายไฟล์นับแยกกัน Student ใช้กติกาเดียวกับหน้าตรวจสอบของ Teacher
- ร่างยังเก็บค่าที่ตั้งไม่เสร็จและค่าที่ขัดกับรายการรวมได้ เพื่อให้ Teacher แก้ต่อได้ Wizard แสดงข้อที่ขัดกันและระงับการบันทึกเป็นข้อสอบโดยไม่ลบข้อมูลที่ Teacher เลือกไว้
- ข้อสอบเดิมที่ไม่มีตัวระบุโหมดใหม่ยังใช้กติกาเดิม รวมถึงจำนวนขั้นต่ำ จำนวนสูงสุด และจำนวนขั้นต่ำตามนามสกุล กรณีที่แก้ไขข้อสอบเดิมได้ Wizard ใช้ตัวแก้ไขเดิม
- `ExamCreationWizard.tsx` และ `RealExamDraftPage.tsx` ใช้ Wizard เดียวกัน `FileExtensionSelectorDialog.tsx` ใช้ Modal เดิมจาก `Modal.tsx` เพื่อค้นหา เลือกตามหมวด เพิ่มนามสกุล และยืนยันการเลือก การปิด ยกเลิก และ Escape ใช้ค่าก่อนเปิด Modal
- `examWizard.ts`, `questionSubmission.ts`, `types.ts`, `ExamSessionView.tsx` และ `ExamInfoRules.tsx` ใช้กติกาเดียวกันใน Prototype การตรวจไฟล์ยังตรวจชื่อ ขนาด นามสกุล และจำนวนตามนโยบาย การส่งที่ยังไม่ครบเมื่อหมดเวลายังคงเก็บไฟล์ที่รับไว้
- `wp30_drafts.py` รับค่าผ่าน API และบันทึก `extensionMode`, `questionPolicyEnabled` และรายการรายข้อใน JSONB เดิมของ `0011_wp30_exam_drafts` ตรวจรูปแบบ ค่าซ้ำ ขนาดไฟล์ และจำนวนฝั่ง Backend `wp24_routes.py` ส่ง capability สำหรับเปิดหน้า Real Draft โดยใช้การยืนยันตัวตนและสิทธิ์เดิม พร้อม ETag และ Idempotency-Key

## การตรวจรับ

- TypeScript, Strict Persistence, Prototype build และ Real production build ผ่านทั้งหมด Build ทั้งสองโหมดมีคำเตือนเรื่องขนาด bundle
- Domain tests จากทุกคำสั่ง `tsx --test` ที่ประกาศใน `package.json` ผ่าน 279/279 โดยระบุให้ fixtures ของ historical policy ใช้ schema เดิมอย่างชัดเจน
- `npm run test:e2e -- e2e/questionPolicy.spec.ts e2e/crossRoleRoomClosure.spec.ts` ผ่าน 4/4 ใน Chromium
- PostgreSQL targeted `test_wp30_drafts.py` ผ่าน 1/1 และ Real candidate Chromium `wp28-rosters.spec.ts` เปิดโหมด WP30 ผ่าน 1/1 ทดสอบสร้างร่างและ reload ผ่าน API เดิม [หลักฐาน source digest ของ candidate image](docs/verification/v7/wp30-file-policy/candidate-image.json)
- Backend pytest ผ่าน 89 เคสในการรันครั้งแรก อีก 4 เคส lifecycle หยุดในขั้น setup เพราะ API ของ harness ยังไม่รัน หลังเปิด Compose เฉพาะของ disposable harness แล้ว รัน `pytest tests/test_container_runtime.py` ผ่าน 4/4 และหยุดเฉพาะบริการทดสอบหลังตรวจเสร็จ
- Ruff สำหรับไฟล์ Backend ที่เปลี่ยนและ `git diff --check` ผ่าน
- พอร์ต 3000 และ 3001 ตอบ HTTP 200 ตรวจด้วย curl ผ่าน loopback

| AC | ผล | หลักฐานหรือขอบเขต |
|---|---|---|
| 01–04 | PASS | Prototype ตรวจการแสดงตัวเลือกและซ่อนปุ่ม ส่วน candidate บันทึก Allow All แล้วเปิดร่างจาก PostgreSQL |
| 05–08 | ตรวจจากโค้ด | Wizard ตรวจรายการก่อนบันทึก เก็บรายการเดิม และสรุปโหมดใน UI การสลับกลับใน Chromium ตรวจข้อขัดแย้งที่อ้างอิงรายการเดิม |
| 09–16 | PASS | Chromium เปิด Modal ทั้งสองขอบเขต ค้นหา เลือกหมวด เลือกและยกเลิกทั้งหมวด เพิ่มนามสกุลเอง และ PostgreSQL ปฏิเสธรายการซ้ำ |
| 17–18 | ตรวจจากโค้ด | Modal ตรวจรูปแบบและแสดงจำนวนจากชุดที่เลือก |
| 19 | PASS | Teacher บันทึกนามสกุลรายข้อและตรวจซ้ำจาก Review กับร่างที่เปิดกลับมา |
| 20–21 | PARTIAL | Chromium ตรวจ Escape เส้นทางกดปุ่มยกเลิกและปุ่มปิดใช้กลไกเดียวกัน แต่ยังไม่ได้ทดสอบแยก |
| 22 | PASS | รูปแบบของข้อแรกต่างจากข้อถัดไปและคงค่าเมื่อแสดง Review |
| 23 | NOT_RUN | ใช้การจำกัดความสูงและ overscroll containment ยังไม่มี assertion ทดสอบการเลื่อนพื้นหลังโดยตรง |
| 24–31 | PASS | Chromium 390 px, Wizard รายข้อแบบ exact และ Student submission รวมถึงไฟล์นามสกุลซ้ำ |
| 32–34 | ตรวจจากโค้ดและ Chromium บางส่วน | Chromium ตรวจข้อความเมื่อค่ารายข้ออยู่นอก Allow List ส่วน validation ก่อน Finalize ใช้ตัวตรวจร่วม |
| 35–39 | PASS | ลดจำนวนข้อโดยยืนยันก่อน ตรวจ Review และ PostgreSQL Draft round trip, stale ETag และ rejection |
| 40–42 | PASS | Prototype Chromium ตรวจเงื่อนไขฝั่ง Student และการล็อกข้อสอบหลังมีการส่ง Domain tests ครอบคลุมรูปแบบย้อนหลัง |
| 43 | PARTIAL | ใช้ Wizard ร่วมและยืนยัน draft round trip ใน Real candidate ส่วน published policy และ Real Student ยังไม่ผ่านการตรวจรับ |
| 44 | คงกติกาเดิม | BP05 และ BP06A ไม่มีการแก้ไข ทดสอบการส่งเมื่อหมดเวลาใน Prototype เท่านั้น |
| 45 | PARTIAL | ทดสอบสิทธิ์ร่างและ cross-role roster ของ candidate รวมถึง Prototype Room flow ส่วน Real Room Reservation ยังรอ implementation |

### ภาพจาก Prototype Chromium

| สถานะ | ภาพ |
|---|---|
| Allow List และ Allow All | [Allow List](docs/verification/v7/wp30-file-policy/teacher-global-allow-list.png) · [Allow All](docs/verification/v7/wp30-file-policy/teacher-allow-all.png) |
| ตัวเลือกนามสกุลและหมวด | [Modal](docs/verification/v7/wp30-file-policy/teacher-extension-selector.png) · [เลือกทั้งหมวด](docs/verification/v7/wp30-file-policy/teacher-extension-category.png) |
| นามสกุลที่กำหนดเองและกติการายข้อ | [นามสกุลที่กำหนดเอง](docs/verification/v7/wp30-file-policy/teacher-extension-custom.png) · [การตั้งค่ารายข้อ](docs/verification/v7/wp30-file-policy/teacher-policy-enabled.png) |
| มือถือและหน้าตรวจสอบ | [390 px](docs/verification/v7/wp30-file-policy/mobile-extension-selector.png) · [Review](docs/verification/v7/wp30-file-policy/teacher-review.png) |

## ขอบเขตการส่งมอบ

WP30 เชื่อม Wizard กับการสร้างและเปิดร่างผ่าน Backend แล้ว ขั้นถัดไปจาก checkpoint คือผูกข้อสอบที่เผยแพร่กับ policy version แบบ immutable และยืนยัน Room Reservation ก่อน allocation ใน WP31 งาน WP32–WP37 ยังไม่ได้ส่งมอบจากการทดสอบรอบนี้

## ส่วนต่อยอด · การสืบทอดนามสกุลรายข้อ

- ข้อใหม่เริ่มที่ `inherit_global` และจำนวน 1 ไฟล์ Radio Group ของแต่ละข้อเป็นอิสระกัน โหมด `custom_allow_list` เปิด Modal เดิมและจำกัดรายการตามนโยบายรวม
- การสลับโหมดใช้จำนวนเดิมและเก็บรายการที่เลือกไว้ใน JSONB ของ editable draft โหมดสืบทอดอ่านนโยบายรวมทันที เมื่อกลับไปกำหนดเอง Wizard จะแจ้งหากรายการเดิมอยู่นอกขอบเขต ตอนบันทึกเป็นข้อสอบใน Prototype ระบบเก็บ global policy กับตัวระบุโหมดไว้ในข้อมูลข้อสอบเดียวกัน และตัดรายการ Custom ที่ไม่ได้ใช้ในแต่ละข้อ
- Review และ Student ใช้ตัวคำนวณ effective policy เดียวกัน รายการรายข้อที่มีอยู่ก่อนเพิ่ม discriminator ยังเป็น Custom เมื่อมีรายการนามสกุล และกติกา Minimum, Maximum และ Required Minimum Per Extension ของข้อสอบย้อนหลังยังใช้ตัวตรวจเดิม
- Backend Draft API ตรวจ discriminator, duplicate, ขอบเขตหมายเลขข้อและชนิดข้อมูลโดยไม่ต้องเพิ่ม migration ร่างที่ยังกรอกไม่ครบหรือมี Custom ที่ขัดกับ global ยังบันทึกได้ ตัวตรวจสำหรับ finalization ตรวจครบทุกข้อและคำนวณผลจาก global policy ที่อยู่ใน payload เดียวกัน ทดสอบตัวตรวจโดยตรงแล้ว การเรียกใช้ตอนเผยแพร่พร้อม immutable Exam Policy Version ยังไม่เชื่อมแบบ end-to-end

| หลักฐาน | ผล |
|---|---|
| Domain | 280/280 รวม exact count, สืบทอด Allow All และ Allow List, Custom ว่าง และความเทียบเท่าของนโยบายเดิมเมื่อเติม discriminator |
| PostgreSQL และ Backend policy | 2/2 ตรวจ round trip, stale ETag, การปฏิเสธ mode ที่ไม่ถูกต้องผ่าน API และตรวจความครบถ้วนกับความสัมพันธ์ของนามสกุลก่อน finalization ในตัวตรวจ |
| Real candidate Chromium | 1/1 บันทึกและเปิดร่างกลับผ่าน API และ PostgreSQL ยืนยันสองโหมด จำนวนและรายการ Custom [หลักฐาน image ตรงกับ source](docs/verification/v7/wp30-file-policy/inheritance-candidate-image.json) |
| Prototype Chromium | 4/4 รวม Teacher Wizard ที่รันทดสอบซ้ำหลังเจาะจงข้อความแจ้งเตือน และอีก 3 เคสที่ผ่านในรอบก่อนหน้า ครอบคลุมการสลับโหมด การห้ามเพิ่มนามสกุลนอก Global Allowlist, Review, จอ 390 px และ Student ส่งไฟล์ในข้อที่สืบทอด Allow All [มือถือ](docs/verification/v7/wp30-file-policy/inheritance-mobile.png) · [Review](docs/verification/v7/wp30-file-policy/inheritance-review.png) |
| Validation และ builds | TypeScript, Strict Persistence, Prototype build, Real build, Ruff และ git diff --check ผ่าน |
| Rollout | Prototype พอร์ต 3000 ตอบ HTTP 200 แอปจริงพอร์ต 3001 ไม่มี Frontend ที่กำลังฟังพอร์ตระหว่างตรวจ รอบนี้ทดสอบ Real เฉพาะ disposable candidate |

### WP30 preflight ก่อน promote ร่าง

เรียก `GET /api/v1/exam-drafts/{id}/file-policy-preview` พร้อม `If-Match` เพื่อให้ Backend แกะนโยบายของร่างที่บันทึกไว้และคืน effective extension mode, allowlist, exact count และขนาดไฟล์สูงสุด API คืน ETag ของข้อมูลที่ใช้คำนวณและตรวจเจ้าของร่าง การบันทึกและลบร่างใช้ PostgreSQL row lock ก่อนตรวจเวอร์ชัน

`tests/test_wp30_drafts.py` ผ่าน 2/2 บน disposable PostgreSQL ครอบคลุมร่างไม่สมบูรณ์ สิทธิ์เจ้าของร่าง เวอร์ชันเก่า และผลลัพธ์ของทั้งสองโหมด การตรวจนี้ยังไม่ promote ข้อสอบหรือสร้าง Room Reservation

Real candidate Chromium ผ่าน 1/1 โดยบันทึกร่างจาก Wizard เปิดกลับมา และเรียก preflight ด้วย ETag ของร่างเพื่อเปรียบเทียบผลทั้งสองโหมด [หลักฐาน source และ image](docs/verification/v7/wp30-file-policy/preview-candidate-image.json)

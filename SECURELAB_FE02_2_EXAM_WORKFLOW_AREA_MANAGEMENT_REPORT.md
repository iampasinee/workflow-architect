# SecureLab FE-02.2 · Teacher Exam Workflow และการจัดพื้นที่สอบ

วันที่ 5 ธันวาคม 2569 · Frontend prototype · Backend ON_HOLD

## สภาพก่อนแก้ไข

อ่าน AGENTS, README, package scripts, รายงาน FE-01.6, FE-01.8A/B, FE-02.1 และเอกสารผลต่อ Backend เทียบกับ implementation และ tests ที่ใช้จริงตั้งแต่ Teacher Wizard ไปจนถึง Student submission และ Teacher review ก่อนแก้ไขได้ Frontend fingerprint ตรง FE-02.1 `84CDBF9B8EDF52A460FA72220EA8D2F477760F41C8D44416ACC50A1C3674D44B` และ Backend `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF`. ไฟล์คำขอชุดนี้มีข้อความอย่างเดียว จึงใช้ข้อกำหนดที่เขียนไว้และถ่าย UI จริงของ Chromium เป็นหลัก การเทียบกับภาพอ้างอิงของเจ้าของงานอยู่ที่ NOT_RUN

| ความสามารถ | สถานะก่อนแก้ | สิ่งที่นำมาใช้ |
| --- | --- | --- |
| ปฏิทินกรุงเทพฯ, canonical Section ID, การกำหนดสิทธิ์อาจารย์ | ALREADY_IMPLEMENTED | Academic Calendar, Section Identity, Course State |
| Wizard 6 ขั้น, ร่าง, การเลือก roster ทั้งตอนหรือจากไฟล์ | PARTIALLY_IMPLEMENTED | Wizard, effective Section roster, shared import readers |
| ตรวจจองตามช่วงแถว, readiness, capacity, การจัดที่นั่งและ audit | REQUIRES_MODIFICATION | Existing Room State, Exam Layout และ AppContext |
| เลือกรายบุคคล, dropdown ห้องว่างทั้งห้อง, จัดพื้นที่หลังสร้าง | NOT_IMPLEMENTED | เพิ่มเข้า flow เดิม |
| คำสั่งจองและจัดที่นั่งแบบ Server-authoritative | REQUIRES_FUTURE_BACKEND_ENFORCEMENT | ดู [Backend impact](SECURELAB_FE02_2_BACKEND_ARCHITECTURE_IMPACT.md) |

## Wizard ก่อนและหลัง

| ขั้น | ก่อน | หลัง |
| --- | --- | --- |
| 1 ข้อมูลการสอบ | แสดง Section ที่ได้รับมอบหมายหลายภาค และมีจำนวนข้อ | สร้างใหม่ใช้ภาคปัจจุบันจากปฏิทินกรุงเทพฯ ตัวเลือกแสดงเลขตอนเรียนอย่างย่อพร้อมบริบทภาคเรียนแยก แก้ไขยึด Course และภาคจาก canonical Section เดิม ร่างที่ไม่มี Section ID ต้องเลือกใหม่อย่างชัดเจน |
| 2 ผู้เข้าสอบ | ใช้ทั้งตอนหรือนำเข้า | เพิ่มการค้นด้วยรหัส/ชื่อ เลือกหลายคนและเลือกทุกคนที่แสดง ดูรายชื่อที่เลือกและนำเข้าแบบ Preview รักษาการเลือกเมื่อเปลี่ยนคำค้น |
| 3 วันเวลาและห้องสอบ | การ์ดห้องและกำหนดพื้นที่ด้วยตนเอง | Dropdown แสดงหลังได้วันและเวลาที่ถูกต้อง ตรวจความว่างทั้งห้องสำหรับรอบใหม่ คำนวณที่นั่งและเครื่องพร้อมสอบจากผังจริง จองเต็มผังและสร้างที่นั่งอัตโนมัติ |
| 4 รูปแบบการสอบ | Online / Offline | ใช้ workflow เดิม |
| 5 ข้อกำหนดและนโยบาย | 4 ขั้นย่อย จำนวนข้ออยู่ขั้นแรกของ Wizard | จำนวนข้อขึ้นก่อนประเภทไฟล์โดยรวมที่ขั้นย่อย 2 ตรวจจำนวนก่อนออกจากขั้นและก่อน save กติกา FE-02.1 และขั้นย่อยอื่นใช้เดิม |
| 6 ตรวจสอบและบันทึก | แสดงข้อมูลสรุปและผ่าน validation เดิม | เพิ่ม Academic Period, รายชื่อและจำนวนผู้เข้าสอบจริง, ready capacity, การจองเริ่มต้น และคำอธิบายการจัดพื้นที่ภายหลัง พร้อมตรวจ canonical data อีกครั้ง |

## ข้อมูล การจอง และพื้นที่

- ทั้งหมดในตอนเรียนใช้ effective roster ที่เคารพการรวมและยกเว้นรายคน ชุดที่เลือกเองและชุดจากไฟล์ใช้ `importedStudentIds` ร่วมกัน ส่วน `participantMode` อยู่ใน draft เพื่อให้ไปต่อได้หลังเปิดร่าง การเปลี่ยน Manual ↔ Import รักษาชุดเดิม การเปลี่ยนไปทั้งตอนหรือเปลี่ยน Course/Section จากร่างที่มีรายชื่อขอการยืนยัน ตรวจว่าชุด explicit ไม่ว่าง ไม่มีรหัสซ้ำ และยังอยู่ในตอนเรียนก่อนยืนยัน
- การนำเข้าใช้ UTF-8 CSV, XLSX ชีตแรก และ PDF แบบตารางข้อความผ่านตัวอ่านเดิม จำกัด 10 MB ต่อไฟล์ Preview แยกพร้อมเพิ่ม เลือกไว้แล้ว ซ้ำในไฟล์ ไม่พบ ไม่มีสิทธิ์ ตัวตนขัดแย้ง และแถวไม่ถูกต้อง แถวที่มีปัญหาบล็อกการยืนยันทั้งชุด รหัสที่เลือกอยู่แล้วนับครั้งเดียว
- การจองใช้ขอบเขต `[start, end)` โดยรวมผลขยายเวลาสอบรายห้องและผลขยายรายบุคคลที่ทำให้ห้องยังใช้งาน เวลาเปิดรับส่งใหม่และ grace คงกติกาเดิม Scope ของ dropdown สำหรับรอบใหม่คือทั้งห้อง ส่วนรอบเดิมที่แก้ในห้องเดิมใช้ layout ที่เก็บไว้ และตัด reservation ของตัวเองจาก conflict check เมื่อเปลี่ยนห้องจะใช้เต็มขอบเขตห้องปลายทาง
- จัดพื้นที่ได้จากปุ่มในรายการสอบของอาจารย์ที่มีสิทธิ์และรอบยังไม่เริ่ม แสดงขอบเขตเดิมและที่เสนอ พร้อมที่นั่ง เครื่อง สถานะการจองของรอบอื่น และช่องว่างตามผังจริง ตรวจความจุและการทับช่วงแถว รักษาที่นั่งที่ยังใช้ได้ แสดงต้นทางและปลายทางของแถวที่ต้องย้ายพร้อมเหตุผลก่อนยืนยัน หากผู้ที่มีที่นั่งเดิมหลุดจากรายชื่อผู้มีสิทธิ์ ระบบจะระงับคำสั่งเพื่อให้ตรวจการจัดที่นั่งก่อน
- คำสั่งเขียนตรวจ lifecycle, authorization, ผล allocation ที่ review และความสดของ persisted state อีกครั้ง ใช้ redo journal เดิมบันทึก Exam, Seat Assignments และ Audit Log เป็น logical operation เดียว Area event เก็บพื้นที่ต้นทาง/ปลายทางและเหตุผล ส่วนการย้ายรายคนใช้ Seat/Device ID และ audit เดิม การยกเลิกไม่เขียนข้อมูล
- รอบที่เริ่มแล้ว มี frozen roster หรือมีประวัติที่ต้องรักษาไว้ได้รับการป้องกัน เรื่องการย้ายเครื่องระหว่างสอบยังดำเนินผ่าน flow เดิม Student Question Policy, Auto Submission, prototype grace 10 วินาที และ BP06A เป้าหมาย 120 วินาทีใช้ข้อกำหนดเดิม

## ไฟล์ของ FE-02.2

| ส่วน | ไฟล์ |
| --- | --- |
| Wizard และรายการสอบ | [ExamCreationWizard](src/components/teacher/ExamCreationWizard.tsx), [CourseExamSessionManager](src/components/teacher/CourseExamSessionManager.tsx) |
| รายชื่อ | [ExamParticipants](src/components/teacher/ExamParticipants.tsx), [ExamRosterImport](src/components/teacher/ExamRosterImport.tsx), [rosterImport](src/services/rosterImport.ts) |
| ผังและคำสั่ง | [ExamAreaDialog](src/components/teacher/ExamAreaDialog.tsx), [examArea](src/services/examArea.ts), [examLayout](src/services/examLayout.ts), [examWizard](src/services/examWizard.ts), [AppContext](src/context/AppContext.tsx) |
| Tests | [Exam Wizard domain](src/services/examWizard.test.ts), [Exam Roster domain](src/services/examRoster.test.ts), [FE-02.2 E2E](e2e/examWorkflow.spec.ts), [Teacher](e2e/teacher.spec.ts), [Closure](e2e/closure.spec.ts), [Flexible Rooms](e2e/flexibleRooms.spec.ts), [FE-02.1 Question Policy](e2e/questionPolicy.spec.ts) |
| Docs | [README](README.md), [AGENTS](AGENTS.md), [Progress](SECURELAB_FE02_PROGRESS.md), และ reports / screenshots ใน scope นี้ |

### การปรับ tests ที่อ้าง UI เดิม

`teacher.spec.ts` และ `closure.spec.ts` ใช้วันสังเคราะห์ที่อยู่ใน period ของ fixture ตัวเลือกเลขตอนเรียนซ้ำเหลือเฉพาะภาคปัจจุบัน และยังตรวจ stable ID กับ ambiguous legacy draft เหมือนเดิม `teacher.spec.ts`, `closure.spec.ts`, `flexibleRooms.spec.ts` และ `questionPolicy.spec.ts` เปลี่ยนจากคลิกการ์ดเป็นเลือก Room ID ผ่าน dropdown โดยตรวจจริงหลังตั้งวันเวลา การตรวจความจุห้อง irregular คงค่า 40 เครื่อง `questionPolicy.spec.ts` ย้ายการตั้งและลดจำนวนข้อไปขั้นไฟล์ พร้อมทดสอบตั้งค่า การทดแทน และ Auto Submission เดิม

## ข้อจำกัดและประเด็นนโยบาย

Frontend ยังใช้ Mock Auth และ authorization เชิง prototype พื้นที่รองรับ geometry ช่วงแถวกับคอลัมน์ตาม model เดิม ข้อมูล Room ปัจจุบันเก็บช่องที่เว้นไว้ แต่ยังไม่เก็บประเภททางเดินแยกจากช่องเว้น จึงใช้คำอธิบายร่วมในผัง มีเพียงสถานะ upcoming, in_progress และ completed ใน ExamSession ปัจจุบัน การทดสอบจองอิงช่วงเวลาจริงของสามสถานะนี้

ไม่มีการอนุมัติเวลาเพิ่มจากการจัดพื้นที่ การตรวจครอบคลุมผลของเวลาทำข้อสอบที่ปรับแล้วต่อการจองใหม่และการแก้พื้นที่ ส่วนการตัดสินว่าจะปฏิเสธการขยายเวลาหรือจัดการรอบที่ทับกันเมื่ออนุมัติภายหลังเป็นประเด็นออกแบบ Backend ที่ยังไม่ถูกแก้ในเฟสนี้. FE-01.7 AC-01 เดิม และ Production Security คง NOT_RUN

## ภาพจาก Chromium

| ขั้น | ก่อน | หลัง |
| --- | --- | --- |
| ภาคเรียนและ Section | [ขั้นข้อมูลเดิม](docs/verification/fe022/before-question-count.png) | [ตัวเลือกในภาคปัจจุบัน](docs/verification/fe022/after-academic-period.png) |
| ผู้เข้าสอบ | [ขั้นเดิม](docs/verification/fe022/before-participants.png) | [สามวิธี](docs/verification/fe022/after-participant-modes.png) · [เลือกหลายคน](docs/verification/fe022/after-manual-selection.png) · [Preview](docs/verification/fe022/after-import-preview.png) · [รายชื่อ](docs/verification/fe022/after-participant-roster.png) · [XLSX](docs/verification/fe022/after-import-xlsx.png) · [PDF](docs/verification/fe022/after-pdf-visual.png) |
| วันเวลาและห้อง | [การ์ดเดิม](docs/verification/fe022/before-room.png) | [Dropdown](docs/verification/fe022/after-room-dropdown.png) · [สรุปความจุ](docs/verification/fe022/after-room-summary.png) · [ไม่มีห้องว่าง](docs/verification/fe022/after-no-room.png) · [หน้าจอ 390px](docs/verification/fe022/after-room-mobile.png) |
| ข้อกำหนดและ Review | [การตั้งค่าไฟล์เดิม](docs/verification/fe022/before-file-policy.png) | [จำนวนข้อในขั้นไฟล์](docs/verification/fe022/after-question-count.png) · [ตั้งกติกาแยกรายข้อ](docs/verification/fe022/after-question-policy.png) · [ตรวจสอบก่อนบันทึก](docs/verification/fe022/after-review.png) |
| จัดพื้นที่ | — | [ปุ่มในรายการสอบ](docs/verification/fe022/after-area-action.png) · [ผังและขอบเขต](docs/verification/fe022/after-area-dialog.png) · [เครื่องไม่พอ](docs/verification/fe022/after-area-capacity.png) · [ทับรอบอื่น](docs/verification/fe022/after-area-conflict.png) · [ทบทวนการย้าย](docs/verification/fe022/after-area-seat-review.png) |
| Student | [หลักฐาน FE-02.1](docs/verification/fe021/student-question-selection.png) | [เลือกข้อและดู compliance](docs/verification/fe022/after-student-question.png) |

## Acceptance Matrix

หลักฐานแต่ละข้ออ้างถึงผลทดสอบจริง รายละเอียดสถานะเต็มแสดงในส่วน Verification และ Gates ด้านล่าง

| AC | เกณฑ์ | หลักฐาน | ผล |
| --- | --- | --- | --- |
| AC-01 | ใช้ Academic Calendar กลาง | Domain Bangkok rollover และ Browser บริบทภาคเรียน | ผ่าน |
| AC-02 | Course ปัจจุบันตามสิทธิ์ | Domain Primary/Co-Teacher และ Browser empty state | ผ่าน |
| AC-03 | Section ตาม Course/ภาค | Teacher E2E ตรวจ options และ draft ID | ผ่าน |
| AC-04 | ป้ายตัวเลือกสั้น | Teacher E2E ตรวจ option ตอนเรียน 1 | ผ่าน |
| AC-05 | เปลี่ยน Course ล้างตอนและ subset | Workflow E2E ตรวจ dialog และค่าหลังยืนยัน | ผ่าน |
| AC-06 | แก้รอบเดิมโดยคงภาค | Teacher E2E เปลี่ยนวันอ้างอิงก่อน edit แล้วยังคง Section ID และภาคเดิม | ผ่าน |
| AC-07 | เอาจำนวนข้อออกจากขั้น 1 | Workflow และ Question Policy E2E | ผ่าน |
| AC-08 | ใช้ทั้ง effective Section roster | Teacher E2E สร้างรอบ และ domain roster guards | ผ่าน |
| AC-09 | ค้นด้วยรหัส | Workflow E2E | ผ่าน |
| AC-10 | ค้นด้วยชื่อ | Workflow E2E | ผ่าน |
| AC-11 | เลือกหลายคน | Workflow E2E เลือกทุกคนที่แสดงและเพิ่มรายคน | ผ่าน |
| AC-12 | เปลี่ยนคำค้นยังคงการเลือก | Workflow E2E ตรวจ count และ roster dialog | ผ่าน |
| AC-13 | ป้องกันชุดรายชื่อซ้ำ | Workflow E2E นำเข้ารหัสที่เลือกแล้ว และ domain ปฏิเสธ array ที่ซ้ำ | ผ่าน |
| AC-14 | นำเข้า CSV | Workflow E2E ตรวจ invalid preview และยืนยัน CSV ที่อ่านได้ | ผ่าน |
| AC-15 | นำเข้า XLSX | Workflow E2E อ่านไฟล์ XLSX จริงและเพิ่ม 1 คน | ผ่าน |
| AC-16 | นำเข้า PDF ตารางข้อความ | Workflow E2E อ่านไฟล์ PDF จริงและยืนยันผล | ผ่าน |
| AC-17 | ปฏิเสธรหัสที่ไม่พบหรืออยู่นอกตอน | Workflow E2E ไม่มีรหัส และ domain out-of-section | ผ่าน |
| AC-18 | Teacher ไม่มีคำสั่งสร้าง Student Master | Workflow E2E ตรวจ Master collection เท่าก่อนนำเข้า และ code boundary | ผ่าน |
| AC-19 | ดูรายชื่อและจำนวนจริง | Workflow E2E ตรวจ 2 รายชื่อกับตารางและ draft 3 รายชื่อหลังนำเข้า | ผ่าน |
| AC-20 | ชุดว่างไม่แปลงเป็นทั้งตอน | Workflow E2E next ถูกบล็อก และ domain explicit empty | ผ่าน |
| AC-21 | รักษา frozen roster | Domain course/roster regression, Closure E2E archive visibility และ command guard | ผ่าน |
| AC-22 | เลือกห้องด้วย Dropdown | Workflow E2E | ผ่าน |
| AC-23 | กรองห้องที่ชนเวลา | Workflow E2E จองทุกห้องและตรวจ empty state | ผ่าน |
| AC-24 | กรองห้องที่ถูกจองบางแถว | Workflow E2E แถวเดียวจาก Section ที่อาจารย์คนนี้ไม่เห็น | ผ่าน |
| AC-25 | ช่วงเวลาติดกันใช้ได้ | Workflow E2E เลือกที่ขอบเวลา และ domain เวลาขยาย | ผ่าน |
| AC-26 | คำนวณเครื่องพร้อมสอบจากผัง | Flexible Rooms E2E ยืนยัน 40 เครื่องและ domain | ผ่าน |
| AC-27 | ความจุไม่พอห้ามบันทึก | Domain room-small และ Browser area capacity | ผ่าน |
| AC-28 | เปลี่ยนวัน/เวลาตรวจห้องใหม่ | Workflow E2E dropdown disabled, occupied และ adjacent | ผ่าน |
| AC-29 | แก้รอบเดิมไม่ชนตัวเอง | Teacher edit E2E และ domain exclude-self | ผ่าน |
| AC-30 | ไม่มีตัวควบคุมพื้นที่ในขั้น 3 | Workflow E2E ตรวจ controls และใช้ dropdown | ผ่าน |
| AC-31 | บันทึกจองเต็มห้องและจัดที่นั่ง | Workflow area E2E ตรวจ persisted envelope, assignments | ผ่าน |
| AC-32 | Final save ตรวจซ้ำจองและความจุ | Workflow E2E cross-tab stale commit ถูกปฏิเสธ และ domain availability/capacity validation | ผ่าน |
| AC-33 | จำนวนข้อขึ้นก่อนในขั้นไฟล์ | Workflow E2E ตรวจลำดับ DOM และปฏิเสธศูนย์ | ผ่าน |
| AC-34 | ประเภทไฟล์โดยรวมตามหลังจำนวนข้อ | Workflow E2E ตรวจ DOM และ Question Policy E2E | ผ่าน |
| AC-35 | ข้อกำหนดย่อยรายข้อยังใช้งานได้ | Question Policy E2E | ผ่าน |
| AC-36 | ตรวจ policy ขัดแย้งและข้อจำกัด | Question Policy domain/E2E | ผ่าน |
| AC-37 | จำนวนข้อตรงกัน Teacher และ Student | FE-02.1 domain และ 5-question Browser flow | ผ่าน |
| AC-38 | มีปุ่มจัดพื้นที่สำหรับ Teacher ที่มีสิทธิ์ | Workflow area E2E และ domain command | ผ่าน |
| AC-39 | เห็นผังจริงและที่นั่งปัจจุบัน | Workflow area E2E และภาพ dialog | ผ่าน |
| AC-40 | จัดพื้นที่ใหม่หลังสร้างรอบ | Workflow area E2E บันทึก layout ใหม่ | ผ่าน |
| AC-41 | ปฏิเสธพื้นที่ความจุไม่พอ | Workflow area E2E และ irregular room domain | ผ่าน |
| AC-42 | ปฏิเสธพื้นที่ทับรอบอื่น | Workflow area E2E หลัง reload และ domain overlap | ผ่าน |
| AC-43 | เก็บที่นั่งเดิมเมื่อทำได้และทบทวนการย้าย | Domain รักษาที่เดิมและ Browser แสดง/บันทึกการย้ายพร้อมเหตุผล | ผ่าน |
| AC-44 | ปกป้องรอบกำลังสอบ/ประวัติ | Domain active/completed/frozen guards ร่วมกับ regression | ผ่าน |
| AC-45 | บันทึกคงอยู่และยกเลิกไม่เขียน | Workflow area E2E Cancel, quota failure, retry, audit, reload | ผ่าน |
| AC-46 | ป้องกัน Teacher ที่ไม่เกี่ยวข้อง | Domain command authorization และ Browser รายการข้าม Section ถูกซ่อน | ผ่าน |
| AC-47 | คง flow Admin, Teacher, Student | Full Chromium และ domain suites | ผ่าน |
| AC-48 | Backend fingerprint เดิม | SHA-256 และ git status ของ Backend | ผ่าน |

## วิธีตรวจและข้อสังเกตระหว่างพัฒนา

- ใช้ `npm.cmd run test:e2e -- --workers=4 e2e/teacher.spec.ts e2e/closure.spec.ts e2e/flexibleRooms.spec.ts e2e/questionPolicy.spec.ts` สำหรับ regression เฉพาะส่วน ผ่าน 17/17 และ `npm.cmd run test:e2e -- --workers=3 e2e/examWorkflow.spec.ts` สำหรับ FE-02.2 ผ่าน 3/3 หลังปรับ test selectors, fixture พื้นที่ และกำหนดเวลาอ่าน PDF ให้เท่ากับที่ใช้ใน regression เดิม
- ตรวจ Domain suites ตาม `package.json` ครบ 20 ชุดด้วย `npm.cmd run test:<ชื่อ>` เพิ่ม 4 กรณีใน `test:exam-wizard` และ 1 กรณีใน `test:exam-roster` รวม 273/273 จาก 268 เดิม
- รอบตรวจ TypeScript ที่ทับกับการเขียน `dist/` ได้ TS6053 จากชื่อไฟล์ build ที่เปลี่ยนระหว่าง TypeScript อ่าน directory รัน `npm.cmd run lint` ซ้ำหลัง build ที่กำลังเขียนเสร็จแล้วผ่านโดยไม่ได้เปลี่ยน TypeScript config
- การตรวจ Chromium ใช้ Vite แยกที่ 43121 และ browser context แยกแต่ละเคส การจำลอง cross-tab ใช้ context ทดสอบเดียวกันเพื่อเช็ก stale commit ภาพเพิ่มเติมที่ 1440px และ 390px ถ่ายจาก Vite ที่ localhost:3000 ด้วย browser context สังเคราะห์
- Fingerprint เทียบแบบเดียวกับ FE-02.1 ด้วย SHA-256 จากรายชื่อไฟล์เรียงลำดับและ hash ของ bytes แต่ละไฟล์ ขอบเขต Frontend คือ `src/`, `e2e/`, package/lockfile, TypeScript, Playwright, Vite และ entry HTML ขอบเขต Backend คือ `backend/` ตามวิธีเดิมที่เว้น README

### Validation commands และผล Domain

| คำสั่ง | ผล |
| --- | --- |
| `npm.cmd run lint` | exit 0 เมื่อรันตามลำดับ |
| `npm.cmd run check:persistence` | exit 0 |
| `npm.cmd run build` | exit 0 · Vite เตือน chunk เกิน 500 kB เช่นเดียวกับ baseline |
| `npm.cmd audit` / `npm.cmd audit --omit=dev` | exit 0 ทั้งคู่ · 0 vulnerabilities จาก registry |
| `git diff --check` | exit 0 · มีคำเตือน LF/CRLF ของ Git |
| `curl.exe -sS -o NUL -w "%{http_code}" http://localhost:3000/` | HTTP 200 จาก Vite standalone |

ทุก Domain suite exit 0 และไม่มี failure, skip หรือ retry

| npm script | ผ่าน | npm script | ผ่าน |
| --- | ---: | --- | ---: |
| test:academic | 29 | test:auth | 23 |
| test:courses | 60 | test:monitoring | 13 |
| test:exam-status | 5 | test:demo-time | 5 |
| test:student-demo | 4 | test:file-preview | 11 |
| test:archive-preview | 9 | test:final-confirmation | 2 |
| test:prepared-files | 3 | test:student-navigation | 3 |
| test:exam-wizard | 25 | test:exam-management | 12 |
| test:exam-detail | 6 | test:exam-roster | 10 |
| test:rooms | 30 | test:exam-commands | 8 |
| test:audit | 2 | test:persistence | 13 |

| Fingerprint | ก่อน | หลัง |
| --- | --- | --- |
| Frontend | `84CDBF9B8EDF52A460FA72220EA8D2F477760F41C8D44416ACC50A1C3674D44B` | `EFE866A7CC9DF323965FBCAB9A7217747925651D12C9B3EC243D8E36678C911B` |
| Backend | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` |

ไม่พบการเปลี่ยนไฟล์ใน `backend/` หรือ listener ของ WP21 ที่ 15432 และ 18080 ส่วน Frontend ทำงานแยกที่ 3000

### Full Chromium regression

ใช้ `npm.cmd run test:e2e -- --workers=4 --reporter=list,json` และอ่านผลจาก JSON reporter ค่า retries ใน Playwright config คือ 0 ทุกครั้ง บันทึก fingerprint ก่อนและหลังแต่ละรอบ

| รอบ | ผ่าน | Fail | Skip | Flaky | Retry | Exit | เวลาวินาที | Fingerprint คงเดิม |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 1 ระหว่างเก็บงาน | 89/89 | 0 | 0 | 0 | 0 | 0 | 231.5 | NO |
| 2 ระหว่างเก็บงาน | 89/89 | 0 | 0 | 0 | 0 | 0 | 245.5 | NO |
| 3 บน final revision | 89/89 | 0 | 0 | 0 | 0 | 0 | 231.8 | YES |
| 4 บน final revision | 89/89 | 0 | 0 | 0 | 0 | 0 | 228.2 | YES |

สองรอบแรกเกิดระหว่างปรับผังและ guard ก่อนปิด revision สองรอบหลังใช้ Frontend fingerprint เดียวกันกับตารางข้างบนและผ่าน 89/89 ทั้งคู่ คง Chromium baseline เดิม 86 รายการและเพิ่ม 3 รายการ Node เตือนเมื่อกำหนด `NO_COLOR` และ `FORCE_COLOR` พร้อมกัน

## Mandatory completion gates

เกณฑ์ 48/48 ผ่านในขอบเขต Frontend prototype ตามหลักฐานในตาราง Owner Acceptance รอการยืนยัน โดยมี Technical Acceptance สำหรับ prototype เป็นข้อแนะนำ

| Gate | ผล |
| --- | --- |
| `CANONICAL_ACADEMIC_CALENDAR_REUSED` | YES |
| `CURRENT_PERIOD_COURSE_FILTER_VERIFIED` | YES |
| `SECTION_COURSE_PERIOD_CONSISTENCY_VERIFIED` | YES |
| `HISTORICAL_EXAM_PERIOD_PRESERVED` | YES |
| `MULTIPLE_PARTICIPANT_SELECTION_VERIFIED` | YES |
| `PARTICIPANT_IMPORT_VERIFIED` | YES |
| `PARTICIPANT_DUPLICATE_PREVENTION_VERIFIED` | YES |
| `TEACHER_STUDENT_MASTER_AUTHORITY_UNCHANGED` | YES |
| `ROOM_DROPDOWN_VERIFIED` | YES |
| `WHOLE_ROOM_AVAILABILITY_FILTER_VERIFIED` | YES |
| `ROOM_CAPACITY_CALCULATION_REUSED` | YES |
| `INITIAL_ROOM_RESERVATION_VERIFIED` | YES |
| `AREA_CONTROLS_REMOVED_FROM_CREATION_STEP` | YES |
| `QUESTION_COUNT_RELOCATED_TO_FILE_POLICY` | YES |
| `FE021_QUESTION_REQUIREMENTS_PRESERVED` | YES |
| `STUDENT_QUESTION_COUNT_CONSISTENCY_VERIFIED` | YES |
| `POST_CREATION_AREA_MANAGEMENT_VERIFIED` | YES |
| `AREA_RESERVATION_CONFLICT_GUARDS_VERIFIED` | YES |
| `SEAT_ASSIGNMENT_PROTECTION_VERIFIED` | YES |
| `HISTORICAL_EXAM_DATA_PRESERVED` | YES |
| `ALL_48_ACCEPTANCE_ITEMS_EXECUTED` | YES |
| `ALL_48_ACCEPTANCE_ITEMS_PASSED` | YES |
| `FRONTEND_DOMAIN_REGRESSION_PASSED` | YES |
| `TWO_CONSECUTIVE_E2E_RUNS_PASSED` | YES |
| `FRONTEND_BUILD_PASSED` | YES |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES |
| `FE02_2_TECHNICAL_ACCEPTANCE_RECOMMENDED` | YES |
| `OWNER_FE02_2_ACCEPTANCE` | NOT_RUN |
| `PRODUCTION_SECURITY_VERIFIED` | NOT_RUN |
| `BP06A_RUNTIME_VERIFIED` | NOT_RUN |

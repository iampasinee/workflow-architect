# SecureLab FE-02.5 · จัดการรายชื่อนักศึกษาในตอนเรียนและนำเข้า CSV สำหรับอาจารย์

8 ธันวาคม 2569 · Frontend prototype · Backend ON_HOLD

## พฤติกรรมที่ส่งมอบ

- หน้ารายชื่อ Teacher แสดง effective roster ทั้งตอนเรียน และเก็บช่องค้นหา สถานะนักศึกษา จำนวนสมาชิก การสลับตอนเรียน บริบทปี/ภาค และการย้ายไว้ Toolbar เหลือช่องค้นหาและปุ่ม **เพิ่มนักศึกษา**
- Modal เดิมแสดงรายวิชา ตอนเรียน และภาคการศึกษา แท็บ **ค้นหาและเลือกนักศึกษา** ค้นจากรหัส ชื่อ หรืออีเมล เลือกได้หลายคน คงรายการเมื่อเปลี่ยนคำค้น เลือกทั้งหมดเฉพาะผลที่แสดงและเลือกได้ ลบออกเป็นรายคนหรือล้างทั้งหมด แล้วทบทวนก่อนกดยืนยัน การปิด dialog ทิ้งเฉพาะร่างที่ยังไม่ได้ยืนยัน และ dialog ผูกกับ Section ID
- แท็บ **นำเข้าจากไฟล์ CSV** มี template, file picker, preview รายแถว, ยอดรวม และปุ่มยืนยันที่ระบุจำนวนที่จะเพิ่ม ขนาดสูงสุด 10 MB ตาม parser เดิม Preview แสดงได้ทุกแถวโดยแบ่งหน้า 50 แถว ช่องนำเข้า Admin และ exam-participant ยังคงรองรับรูปแบบเดิม
- Surface เดิมใช้ `Modal` และ `ImportFilePicker` รักษา Sarabun, IBM Plex Mono, scroll ภายใน, footer ยืนยัน, focus trap และ Escape แท็บรองรับลูกศรซ้าย–ขวา และ Home/End

## CSV และกติกาการเพิ่ม

ตัวอย่าง template ที่ดาวน์โหลดได้ใช้ UTF-8 พร้อม BOM โดยรหัสยังเป็น string

```csv
student_id
6701011500181
6701011500182
```

ใช้ alias รหัสเดิม เช่น `student_code`, `student_id`, `รหัสนักศึกษา` และ `เลขประจำตัวนักศึกษา` รับชื่อ อีเมล และปีที่เข้าศึกษาเป็นข้อมูลประกอบเมื่อมีค่า ตรวจข้อมูลที่กรอกกับ Student Master และไม่ใช้คอลัมน์ประกอบแทน stable ID รองรับเลขศูนย์นำหน้าโดยไม่ parse เป็นตัวเลข

| ผลตรวจ | การบันทึก |
| --- | --- |
| พร้อมเพิ่ม | เพิ่มด้วย Student ID หลังยืนยัน |
| สมาชิกเดิมจาก cohort หรือ inclusion | ข้าม |
| แถวซ้ำที่ข้อมูลประกอบตรงกัน | ข้าม |
| ไม่พบ Student Master, สถานะไม่เปิดใช้งาน, ตัวตนขัดแย้ง, ข้อมูลไม่ถูกต้อง, สมาชิกอยู่ตอนเรียนอื่นของรายวิชาและภาคเดียวกัน | บล็อกทั้งชุดและแสดงสาเหตุรายแถว |

Manual และ CSV ใช้คำสั่ง batch เดียวกันสำหรับ Student ที่ active และไม่เพิ่มเงื่อนไขสาขาวิชา Student ที่อยู่ตอนเรียนอื่นต้องใช้การย้ายแบบเดิม โดยแสดงทางเลือกเมื่ออาจารย์ได้รับมอบหมายต้นทาง การเพิ่มนักศึกษาที่ถูกยกเว้นกลับเข้า Section เป็นการเลือกยืนยันโดยตรงตามพฤติกรรมเดิมของ Teacher ทั้งสองแท็บแสดงสถานะนี้ และคำสั่งรักษา exclusions ของผู้เรียนรายอื่น นโยบายของ Admin import ที่คง exclusions และอาจสร้าง Master เมื่อบริบทครบยังใช้กฎเดิม

พบว่า service แบบรายคนเดิมเคยยอมรับ Master ที่ไม่ active ในบาง fixture จึงรักษา contract เดิมของ service wrapper สำหรับความเข้ากันได้ เส้นทาง Teacher UI ใหม่ทั้งสองแท็บใช้กฎ active-only ของ batch โดยใช้เกณฑ์เดียวกับการเพิ่มรายชื่อเป็นชุดของ Admin สมาชิกเดิมและประวัติไม่ถูกลบเมื่อบัญชีไม่ได้ active

## Canonical logic, การสอบ และ persistence

`AppContext` ใช้ unfiltered catalog เพื่อตรวจสิทธิ์ผู้สอนและการชนกับอีก Section ผ่าน stable IDs การยืนยันตรวจ stale browser state, สถานะ actor/Section/Student, effective membership, cross-section conflicts และ unresolved legacy exam references อีกครั้ง สำหรับ CSV จะ resolve ไฟล์เดิมซ้ำและเทียบ Student IDs กับชุดที่แสดงก่อนบันทึก Teacher action เขียนเฉพาะ Courses, Exam snapshots และ Audit ตามความจำเป็น Student Master และชุดบัญชีอยู่ในขอบเขต Admin เดิม

ผลบวกสมาชิกถูก commit พร้อม snapshot ของ in-progress/completed ที่ยังไม่ได้ตรึงและ frontend audit ซึ่งระบุ actor, Section, Student IDs, manual/CSV และผลสำเร็จ เนื้อหา UI อัปเดตหลัง commit ผ่านเท่านั้น กรณีการเขียน collection ล้มหลังสร้าง journal ผู้ใช้จะเห็นข้อความว่ายืนยันไม่ได้ เมื่อเปิดใหม่ journal จะกู้ operation ตามพฤติกรรมเดิม การย้ายรายคนใช้ journal สำหรับ Courses และ Exam snapshots เดียวกัน

Explicit exam subset คง IDs เดิม Upcoming whole-Section คำนวณจาก live roster และมี workflow ตรวจผู้มีสิทธิ์ที่ยังไม่มีที่นั่ง ประวัติที่นั่งและการส่งคำตอบยังอ่านจากข้อมูลเดิม กติกา timing, BP06A, reopening, การตรวจเครื่อง และการส่งไฟล์เป็นไปตาม policy เดิม

## ไฟล์ที่เปลี่ยน

| ไฟล์ | ผล |
| --- | --- |
| [StudentGroupManager](src/components/teacher/StudentGroupManager.tsx), [SectionStudentAdditionDialog](src/components/teacher/SectionStudentAdditionDialog.tsx) | เอาตัวกรองที่มาของสมาชิกออกและแทนเนื้อหา modal เดิมด้วย manual selection / CSV |
| [courseState](src/services/courseState.ts), [rosterImport](src/services/rosterImport.ts), [sectionRosterImport](src/services/sectionRosterImport.ts) | ใช้ roster selectors, identity normalization, CSV header aliases, same-period conflict และคำสั่งเพิ่มสมาชิกชุดเดียวกัน |
| [AppContext](src/context/AppContext.tsx), [AuditLog](src/types.ts) | ตรวจสิทธิ์และ stale state ที่ยืนยัน บันทึก snapshot และ audit พร้อม roster |
| [Domain tests](src/services/courseState.test.ts), [Chromium E2E](e2e/teacherSectionStudentManagement.spec.ts) | เพิ่ม 2 domain tests และ 4 E2E tests ชุดเดิมอยู่ครบ |

หลักฐานกติกาเดิมจาก [AGENTS](AGENTS.md), [README](README.md), [FE-01 Progress](SECURELAB_FE01_PROGRESS.md), [FE-01.8 Roster](SECURELAB_FE01_8A_SECTION_ROSTER_REPORT.md), [FE-02.2 Exam Workflow](SECURELAB_FE02_2_EXAM_WORKFLOW_AREA_MANAGEMENT_REPORT.md), [FE-02.3 Cross-role Audit](SECURELAB_FE02_3_CROSS_ROLE_LOGIC_AUDIT.md), [FE-02.3.1 Closure](SECURELAB_FE02_3_1_CROSS_ROLE_ACCEPTANCE_CLOSURE_REPORT.md) และ [FE-02.4 Filtering](SECURELAB_FE02_4_TEACHER_ACADEMIC_PERIOD_FILTERING_REPORT.md).

## ภาพจาก Chromium

ภาพก่อนแก้ใช้ข้อมูลเดโม CS301 ส่วนภาพหลังใช้ fixture สังเคราะห์ FE025QA. ภาพ desktop ก่อนแก้ 1440 px และหลังแก้ 1280 px ส่วน mobile ใช้ 390 px.

| ขั้นตอน | หลักฐาน |
| --- | --- |
| รายชื่อตอนเรียน | [ก่อนเอา dropdown ออก](docs/verification/fe025/before-section-roster.png) · [หลังเอาออก](docs/verification/fe025/after-section-roster.png) |
| การเลือกหลายคน | [เปิด modal](docs/verification/fe025/add-student-modal.png) · [รายการที่เลือกพร้อมกัน](docs/verification/fe025/multiple-selection.png) |
| ไฟล์ CSV | [ดาวน์โหลด template](docs/verification/fe025/csv-template.png) · [preview และสมาชิกเดิม](docs/verification/fe025/csv-preview-existing-members.png) · [ผลตรวจรายการขัดแย้ง](docs/verification/fe025/csv-conflict.png) |
| การบันทึก | [รายชื่อหลังเพิ่มสำเร็จ](docs/verification/fe025/updated-roster.png) · [หลังเปิดใหม่](docs/verification/fe025/reload-roster.png) |
| มือถือ | [preview CSV ที่ 390 px](docs/verification/fe025/csv-responsive-390.png) |

## Functional Acceptance

หลักฐาน **Manual**, **CSV**, **Stale** และ **Recovery** คือสี่กรณีใน [Teacher Section roster E2E](e2e/teacherSectionStudentManagement.spec.ts). **Domain** คือชุด [Course State tests](src/services/courseState.test.ts).

| AC | ผล | หลักฐาน |
| --- | --- | --- |
| 01 | PASS | Manual ตรวจว่าไม่พบ membership-source dropdown |
| 02 | PASS | Manual พบสมาชิกเดิมทั้ง cohort และ inclusion ในรายการเดียว |
| 03 | PASS | Manual ค้นรหัสใน roster แล้วซ่อนแถวที่ไม่ตรงและคืนรายการเมื่อล้าง |
| 04 | PASS | Manual สลับ Section 1/2 และย้ายสมาชิกด้วย destination ID ตรวจทั้งต้นทางและปลายทาง |
| 05 | PASS | Manual เปิดด้วยแท็บค้นหาและมีแท็บ CSV |
| 06 | PASS | Manual ค้นรหัสแล้วเลือกสมาชิกได้ |
| 07 | PASS | Manual ค้นด้วยชื่อและอีเมลของคนที่เลือก |
| 08 | PASS | Manual เลือก 2 คนพร้อมกันด้วย Student IDs |
| 09 | PASS | Manual เปลี่ยนคำค้นแล้วรายการคง 2 คน |
| 10 | PASS | Manual ใช้เลือกทั้งหมดที่แสดงเพิ่มผู้สมัครจากคำค้นอีเมล |
| 11 | PASS | Manual นำออกหนึ่งคนจนเหลือ 1 แล้วล้างจนเหลือ 0 |
| 12 | PASS | Manual ตรวจ checkbox ที่ปิดสำหรับทั้ง cohort และ inclusion |
| 13 | PASS | Manual ตรวจไม่มี mutation ก่อนยืนยันและหลังยืนยันมี audit เดียวพร้อม IDs 2 คน |
| 14 | PASS | Manual กด Escape กลับ focus ที่ปุ่มเปิดและ roster คงเดิม |
| 15 | PASS | CSV ดาวน์โหลดจริงและตรวจ bytes ว่าได้ BOM, header และตัวอย่างรหัส |
| 16 | PASS | CSV ใช้ไฟล์ที่มีเฉพาะ student_id และ Domain ครอบคลุม alias/เลขศูนย์นำหน้า |
| 17 | PASS | CSV ยืนยันสมาชิกใหม่ 2 IDs แสดงใน roster และ audit |
| 18 | PASS | CSV preview จัด 2 สมาชิกเดิมและข้ามตอนบันทึก |
| 19 | PASS | CSV preview นับ 1 แถวซ้ำและสร้างหนึ่ง membership ต่อ ID |
| 20 | PASS | CSV แสดงรหัสไม่พบ ปุ่มยืนยันปิดและ Student Master bytes เท่าเดิม |
| 21 | PASS | CSV แสดง inactive, ข้อมูลผิด, ตัวตนและอีกตอนเรียนขัดแย้งพร้อมบล็อกทั้งชุด |
| 22 | PASS | CSV นำเข้าไฟล์เดิม พบสมาชิกเดิม 4, พร้อมเพิ่ม 0 และข้อมูลคงเดิม |
| 23 | PASS | CSV เทียบ 5 แถว, พร้อมเพิ่ม 2, สมาชิกเดิม 2, ซ้ำ 1 กับ 2 IDs ที่บันทึก |
| 24 | PASS | Manual และ CSV ได้ overrides ตาม stable IDs และ audit แยกที่มา Domain ปฏิเสธ batch ที่มีรายการผิด |
| 25 | PASS | CSV พบสมาชิกอีก Section และไม่ย้ายเอง Domain ตรวจ conflict กับ Section ที่ Teacher ไม่ได้รับมอบหมาย |
| 26 | PASS | Stale ใช้ Admin UI ถอน Co-Teacher ก่อนยืนยัน แล้วเพิ่มไม่สำเร็จและเปิด Section เดิมไม่ได้ Domain ตรวจคำสั่งของ Teacher ที่ไม่ได้รับมอบหมาย |
| 27 | PASS | CSV เปิดหน้า Admin ด้วยข้อมูลเดียวกันและอ่านสมาชิกทั้งใหม่และเดิมได้ |
| 28 | PASS | Recovery เทียบ explicit subset หลัง commit กับ Student ID เดิม |
| 29 | PASS | Recovery เปิด Seat Assignment เห็นผู้ยังไม่มีที่นั่งใน whole-Section แต่ไม่มีเพิ่มใน subset และที่นั่งเดิมคงเดิม |
| 30 | PASS | Recovery ตรวจ snapshot ของ completed และ in-progress ตัดสมาชิกที่เพิ่งเพิ่มออก และเทียบ submissions/seat records |
| 31 | PASS | Manual เปิดใหม่สมาชิกอยู่คนละ 1 แถว CSV reimport เป็น no-op |
| 32 | PASS | Recovery จำลอง QuotaExceededError ขณะเขียน Exam ไม่พบ success toast/audit ก่อนกู้ เปิดใหม่กู้รายการและ audit เพียงหนึ่ง event |
| 33 | PASS | ตรวจ default ปี/ภาคใน Manual และรันชุด FE-02.4 ครบทั้งสองหน้า |
| 34 | PASS | เทียบ Backend fingerprint และตรวจ working tree |

## Regression และผลคำสั่ง

- คำสั่ง domain scripts ตาม package.json ทุกตัว รัน `npm.cmd run test:<ชื่อ>` ผ่าน 277/277, 20 scripts, exit 0 ทุกชุด, fail/skip 0. academic 29, auth 23, courses 62, monitoring 13, exam-status 5, demo-time 5, student-demo 4, file-preview 11, archive-preview 9, final-confirmation 2, prepared-files 3, student-navigation 3, exam-wizard 25, exam-management 13, exam-detail 6, exam-roster 10, rooms 30, exam-commands 9, audit 2, persistence 13.
- `npm.cmd run lint`, `npm.cmd run check:persistence`, `npm.cmd run build` รันตามลำดับ และผ่านทั้งหมดด้วย exit 0. Build มีคำเตือน Vite เรื่อง chunk เกิน 500 kB ตาม baseline.
- `npm.cmd audit`, `npm.cmd audit --omit=dev`, `git diff --check` exit 0 ทั้งหมด. ทั้งสอง audit รายงาน 0 vulnerabilities ณ เวลาที่รัน. Git เตือนเรื่อง working-copy LF → CRLF.
- รอบ focused แรก Chromium ผ่าน 3/4 โดย locator ค้น label แบบ exact ขณะ label อยู่ใน cell เดียวกับคำอธิบาย จึงแยก markup ของ label รอบแก้ผ่าน 4/4. TypeScript รอบพัฒนาพบว่า JSX typing ของ repo ไม่รองรับ key บน component ที่ประกาศแบบ function จึงย้าย key ไปที่ React Fragment. Course domain รอบแรกผ่าน 57/62 และพบ legacy fixture ที่ไม่ได้ active จึงรักษา single-record contract และแยก active-only eligibility สำหรับ batch. Course suite รอบแก้ผ่าน 62/62.
- `npm.cmd run test:e2e -- --workers=4 --reporter=list,json --output="<temp>/run-N-results"` รันต่อกันบน origin 127.0.0.1:43121 แยก output directory และ browser context. ผลทั้งสามรอบบน fingerprint เดียวกันมีดังนี้

| รอบ | ผ่าน | Fail | Skip | Flaky | Retry | Reporter errors | Exit | วินาที |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 101/102 | 1 | 0 | 0 | 0 | 0 | 1 | 391.7 |
| 2 | 102/102 | 0 | 0 | 0 | 0 | 0 | 0 | 307.8 |
| 3 | 102/102 | 0 | 0 | 0 | 0 | 0 | 0 | 297.1 |

รอบ 1 พลาด assertion ข้อความปฏิเสธไฟล์ .zip ใน Student staging. Trace แสดงหน้ากำลังโหลดไฟล์ชั่วคราวก่อนเลือกไฟล์ไม่นานและไม่พบ toast ใน snapshots จึงมีข้อสังเกตเรื่องจังหวะโหลด IndexedDB. รอบ 2 และ 3 ผ่านเคสเดิมและทั้งชุดโดยคง source และ test files เดิม ไม่มี Playwright retry. Node เตือน FORCE_COLOR override NO_COLOR. ดูผลคำสั่งและ fingerprints รายรอบใน [Validation evidence](docs/verification/fe025/validation-evidence.json).
- Cross-role 20 สถานการณ์และข้อแก้ไขเดิม 6 ข้ออ้างหลักฐานใน [FE-02.3.1 matrix](SECURELAB_FE02_3_1_SCENARIO_EVIDENCE_MATRIX.md). ชุด maintained ผ่านครบในรอบ 2 และ 3 และ supplemental renumber, stale-area, roster-calendar ที่รันด้วย node_modules/.bin/tsx.cmd บน localhost:3000 exit 0 ทั้งสามชุด. เงื่อนไข FE-02.4 เดิมยังผ่านใน regression.

## Fingerprints และสถานะ Backend

| ขอบเขต | ก่อนแก้ | หลังแก้ |
| --- | --- | --- |
| Frontend | `6D830B70DDAF9B17EE135AD76F958001E556AB0F204E3E5FF0775DA9C1ACF162` | `269C6F19AD733E404B958E09538BDE95635663A6B59D761CB36B9AE1B5752166` |
| Backend | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` |

คำนวณ SHA-256 จากรายชื่อไฟล์เรียงและ hash เนื้อหาตาม convention ของ FE-02.4. Enumeration รวม tracked และ untracked ที่เกี่ยวข้อง ข้ามไฟล์ที่ย้าย/ลบจาก working tree ส่วน Backend ใช้ขอบเขตเดิมที่ยกเว้น backend/README.md. ตรวจ hash ก่อนและหลังครบทั้งสามรอบ ทุกค่าของ Frontend ตรงกับ revision สุดท้าย และ Backend ตรงกับ baseline ตลอด.

Frontend ตอบ HTTP 200 ที่ http://localhost:3000. ไม่พบ local TCP listener ที่พอร์ต WP21 15432 หรือ 18080 และไม่มีรายการเปลี่ยนแปลงใต้ backend/ ใน working tree. Backend ยัง ON_HOLD และไม่มีการเริ่ม WP22. Production Security, BP06A Runtime และ FE-01.7 AC-01 เดิมเป็น NOT_RUN. ไม่มีการอนุมัติ Owner Acceptance อัตโนมัติ. ดู [Backend Architecture Impact](SECURELAB_FE02_5_BACKEND_ARCHITECTURE_IMPACT.md).

## ข้อจำกัด

Teacher search แสดงผลได้ 30 รายการต่อคำค้นตามพฤติกรรมเดิม ปรับคำค้นได้โดยคง selections. CSV preview ปฏิเสธ batch ที่มีข้อผิดพลาดและข้ามเฉพาะสมาชิกเดิมกับแถวซ้ำที่ตรงกัน. หลักฐาน persistence คือ isolated browser และ redo journal ของ prototype. การกู้หลัง partial write อาจพบรายการที่กู้สำเร็จหลัง reload แม้คำสั่งครั้งแรกแจ้งว่ายืนยันการเขียนไม่ได้. Production จะต้องตรวจสิทธิ์และ revalidate ข้อมูลที่ Server.

## Completion Gates

| Gate | ผล |
| --- | --- |
| `MEMBERSHIP_SOURCE_FILTER_REMOVED` | YES |
| `EFFECTIVE_SECTION_ROSTER_PRESERVED` | YES |
| `MULTIPLE_STUDENT_SELECTION_VERIFIED` | YES |
| `SEARCH_SELECTION_PERSISTENCE_VERIFIED` | YES |
| `CSV_STUDENT_IMPORT_VERIFIED` | YES |
| `STUDENT_CODE_ONLY_CSV_VERIFIED` | YES |
| `DUPLICATE_MEMBERSHIP_PREVENTION_VERIFIED` | YES |
| `CSV_REIMPORT_IDEMPOTENCY_VERIFIED` | YES |
| `CROSS_SECTION_CONFLICT_PROTECTION_VERIFIED` | YES |
| `TEACHER_STUDENT_MASTER_AUTHORITY_UNCHANGED` | YES |
| `ADMIN_TEACHER_ROSTER_CONSISTENCY_VERIFIED` | YES |
| `EXAM_PARTICIPANT_LIFECYCLE_PRESERVED` | YES |
| `HISTORICAL_EXAM_DATA_PRESERVED` | YES |
| `PERSISTENCE_RECOVERY_VERIFIED` | YES |
| `ALL_34_ACCEPTANCE_ITEMS_PASSED` | YES |
| `PREVIOUS_20_CROSS_ROLE_SCENARIOS_PRESERVED` | YES |
| `FRONTEND_DOMAIN_REGRESSION_PASSED` | YES |
| `TWO_CONSECUTIVE_E2E_RUNS_PASSED` | YES |
| `FRONTEND_BUILD_PASSED` | YES |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES |
| `FE02_5_TECHNICAL_ACCEPTANCE_RECOMMENDED` | YES |
| `OWNER_FE02_5_ACCEPTANCE` | NOT_RUN · รอเจ้าของยืนยัน |

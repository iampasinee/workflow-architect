# SecureLab — รายงานวิศวกรรม V2

## 1. Executive summary

WP07–WP11 ผ่าน technical gates ใน frontend prototype บน Windows และ Chromium แยก origin ผลยืนยัน domain 238/238 และ E2E 33/33 สองรอบ พร้อมส่ง Backend Architecture Review และรอเจ้าของตรวจรับ

## 2–3. Baseline และสถานะ repository

เริ่มจาก main ที่ b37a28f44793c3ca899ca30634d02e5dc68f625e ผล git status สะอาด Node v24.18.0, npm 11.16.0 ใช้ lockfile เดิม เวลาจาก stopwatch เป็นเวลาคำสั่งรวม startup ส่วน Playwright แสดงเวลาภายในแยกต่างหาก

## 4. WP07 และข้อบกพร่องเดิม

AppContext เดิมแยก useEffect ตาม collection และเขียน migration marker ระหว่าง initialize ทำให้การจัดที่นั่งพร้อม audit หรือเปลี่ยน profile พร้อมบัญชีมีโอกาสค้างครึ่งชุด ตัวอ่านเดิม catch JSON error แล้วคืน seed ซึ่ง effect เขียนทับได้ทันที ตัวเขียนร่างเดิมมี fallback [] ที่ทำให้การบันทึกร่างใหม่ทับร่างเดิมเสียหาย

## 5. Storage inventory

ตารางใช้ชื่อ suffix หลัง securelab_ ยกเว้น IndexedDB collection ใน AppContext อ่านระหว่าง bootstrap และ persist ผ่าน journal เมื่อค่าเปลี่ยน โดย exam setup และ submission metadata ยืนยันผลการเขียนก่อนรายงาน success สถานะ role เริ่มใหม่ที่หน้า login เมื่อ refresh การรีเซ็ตการแสดงผลเก็บทุก collection และทุก blob

|เทคโนโลยีและ key/store|เจ้าของและผู้อ่าน/เขียน|schema / migration / ความสัมพันธ์|ข้อมูลที่ต้องจำกัดการเข้าถึง|
|---|---|---|---|
|LS academic_state, academic_schema_version|academicState + AppContext, Admin, Course/Student selectors|Faculty/Department/Major/ClassGroup + counters, schema 5, รับ programs/yearLevels แบบเก่า|ข้อมูลสังกัด|
|LS academic_mock_students_v1, cs301_teacher_demo_v1|AppContext bootstrap|marker complete อยู่ใน batch เดียวกับข้อมูลตัวอย่าง|ไม่มี credentials|
|LS students, teachers, admins|AppContext, Admin CRUD และ role projections|profile ตาม stable id, Student.majorId/admissionYear, Teacher affiliation|ชื่อ อีเมล การลงทะเบียน|
|LS mock_auth_users_v1|authState, AppContext, Login|provisioned seed + mock registration, เชื่อม profile|mock password plaintext|
|LS courses|courseState, Admin, Teacher portal|Course มี Section, cohorts, overrides, teacherIds, migrate legacy groupIds|สมาชิกและผู้สอน|
|LS room_state, rooms|roomState, fixedRoomCatalog, AppContext|v1→v2, rooms เป็น legacy input; floor→physicalRoom→examRoom→seat→device|IP/MAC, serial|
|LS exams|examWizard, sectionIdentity, AppContext, ทั้งสามบทบาท|sectionId, imported/snapshot IDs, policy, schedule, adjustment, grants, legacy resolution|สิทธิ์และเวลาเฉพาะคน|
|LS seat_assignments|AppContext, monitoring|examId + studentId + seatNo จัดพร้อม audit|ที่นั่งนักศึกษา|
|LS submissions, demo_submission_attempts_v1|AppContext, Student/Teacher|metadata ของการส่ง, uploadId เมื่อทราบ; demo retry แยกชุด|ชื่อไฟล์และผลการส่ง|
|LS violations, audit_log|AppContext, monitoring/Admin|event/legacy evidence, actor และ target ตามข้อมูลที่มี|พฤติกรรมและกิจกรรมผู้ใช้|
|LS security_rules|AppContext, Admin config|CheatDetectionRules; mock configuration|กฎสอบ|
|LS teacher_exam_drafts_v1|examWizard, Wizard และ CourseExamSessionManager|Draft id + teacherId + wizard state แยกจาก exam|ร่างรายชื่อและข้อกำหนดสอบ|
|LS language, legacy role|AppContext|ภาษาไทย, role เก่าไม่คืน session|preference|
|LS pending_commit_v1|browserPersistence|redo write-set ของ owned keys, replay ก่อน hydrate; quota/denial หยุด UI|อาจมีข้อมูลเดียวกับ payload|
|LS migration_originals_v1|browserPersistence|เก็บ raw source ของ key ที่ถูก normalize ใน startup ครั้งแรกสำหรับตรวจ migration|มีความอ่อนไหวเท่าต้นฉบับ|
|IDB securelab-staged-uploads / uploadsByUploadId|stagedUploadStorage, ExamSessionView|database v6, key uploadId, index sessionKey, Blob + question/status/names/sequence|คำตอบและชื่อไฟล์|
|IDB uploadSequenceCounters, legacy uploads|stagedUploadStorage|nextSequence ต่อ sessionKey; legacy cursor ใช้ตอน upgrade, รักษา id และ sequence|จำนวนไฟล์ต่อ attempt|
|หน่วยความจำและ URL hash|demoTime, role routing, AppContext|clock, checklist, persona, attempt id, route; เข้า attempt ใหม่ใช้ key ใหม่|ไม่มี persistent login|

## 6. Transaction และ failure semantics

เลือก explicit adapter + redo journal เพื่อให้ keys เดิมและ E2E/readers อ่านรูปแบบเดิมได้ การย้ายทั้งหมดลง IndexedDB ต้องเปลี่ยน synchronous bootstrap และ consumer จำนวนมาก ส่วน single snapshot ที่มีทั้ง mirror และ legacy reader จะสร้างสองแหล่งข้อมูล ขณะเปิดแอปจะ replay pending writes ให้ครบก่อนคืน state ขณะเขียนจะตรวจฐานข้อมูลเก่า เขียน journal ก่อน แล้วเขียนทุก key และนำ journal ออกเมื่อครบ การเขียน metadata ตอนส่งคืน success หลัง commit เสร็จ ส่วน action ใน provider ใช้ layout effect ก่อน paint จึงแสดง recovery screen แทน success UI หาก commit ล้มเหลว

Quota ที่เขียน journal ไม่ได้จะไม่เปลี่ยน collection หากเกิดหลังเขียน journal อาจมีบาง key เปลี่ยนแล้ว การ reload จะพยายามทำรายการเดิมให้ครบ ต้องมีพื้นที่พอสำหรับ journal และข้อมูล ระหว่าง recovery ห้ามใช้ legacy client แก้ข้อมูล มี stale-base detection สำหรับแท็บที่เขียนตามกัน แต่ LocalStorage ไม่มี compare-and-swap และผู้อ่านภายนอกอาจเห็น intermediate keys ใช้หนึ่งแท็บสำหรับแก้ไข ขอบเขตนี้ไม่ครอบคลุมการสูญเสียอุปกรณ์ การ eviction หรือ power loss

ร่างใช้ single-key write และเก็บไว้เมื่อการตรวจข้อมูลล้มเหลว การบันทึก exam กับการนำ draft ออกเป็นคนละ boundary ผู้ใช้ควรตรวจรายการสอบก่อนสร้างซ้ำเมื่อมี interruption การจัดเก็บ submission metadata กับสถานะ staged file ก็แยก storage กัน ไฟล์ถูกเขียนก่อน final submission หาก mark submitted ไม่สำเร็จจะแจ้งเตือนให้ตรวจประวัติ

## 7. Runtime validation

readCollection แยก key ที่ไม่มีออกจาก malformed JSON, root ผิดชนิด, duplicate id, field สำคัญผิดชนิด, room version และ academic schema ที่ไม่รองรับ ตรวจ foreign keys ใน hierarchy, course/section ownership, รูปแบบ exam time, individual adjustments และ reopening date ข้อมูล exam ที่ resolve section ไม่ได้ยังใช้ missing/ambiguous เดิม; legacy audit เก็บ raw evidence หน้า recovery ระงับการทำงานเมื่อ hydrate ไม่สำเร็จ ต้นฉบับที่ผิดไม่ถูกแทนด้วย seed ข้อมูลที่ผ่าน browser validation ยังต้องตรวจซ้ำที่ server

## 8. IndexedDB reliability

request success ใช้เก็บผลชั่วคราว; promise ของ transaction สำเร็จใน oncomplete และ reject เมื่อ abort (รวม unhandled request error) finally ปิด connection; versionchange ปิด connection และ blocked upgrade แจ้งผู้ใช้ rename เป็น read–modify–write ภายใน transaction เดียว, delete รอ commit, replacement หลายไฟล์ใช้ transaction เดียว การจองลำดับเป็นอีก transaction จึงอาจมีช่องว่างเมื่อยกเลิกการส่ง แต่ไม่ย้อน counter การทดสอบยกเลิก native transaction จาก success listener ของ request แล้วเปิดฐานจริงหลัง reload เพื่อตรวจ byte และ id

## 9. Reset isolation

เจ้าของอนุมัติให้คืนเฉพาะค่าจำลองและการแสดงผล ปิดแผงจำลองและคืนการแสดงผลภาษาไทย กลับเวลาเครื่องเมื่ออยู่นอกหน้าทำข้อสอบ ระหว่างทำข้อสอบรักษานาฬิกาปัจจุบันเพื่อป้องกัน reset ไปกระตุ้น autosubmit โดยไม่ตั้งใจ ไม่เรียก clear หรือ deleteDatabase และไม่เปลี่ยน attempt/account/roster/seat/submission/draft/blob

## 10. Legacy preservation

เก็บ adjustedMinutes ประวัติไว้เท่าเดิม ก่อน import PostgreSQL แยกระเบียนที่มีกลไกเปิดรับใหม่และยอดเดิม แต่ไม่มีเหตุการณ์ละเอียดเพียงพอเป็นรายการตรวจโดยมนุษย์ เก็บยอดต้นฉบับพร้อม source record และระดับความแน่นอน ห้ามสร้าง grant ย้อนหลังจากยอดรวมหรือถือว่าทุกนาทีเป็น extension ไม่มีการตรวจข้อมูลผู้ใช้จริง

## 11. WP08 — Canonical contracts และ documentation

`src/types.ts` เป็น runtime contract สำหรับ Course/Section และ ExamLayout ย้าย ExamLayout ออกจาก service เพื่อตัด type-only cycle ตรวจแล้ว CourseRecord/SectionRecord ไม่มี consumer จึงนำออกและเก็บ CourseInput/SectionInput เป็น write contracts ประวัติที่ไม่มี sectionId หรือมี ID เก่าที่ยัง resolve ไม่ได้ใช้ pathway เดิม โดย Section ที่อยู่ใน Course ใช้ owner จาก collection เดิมใน migration แทน redundant legacy field

ปรับ AGENTS.md และ README.md ให้ระบุ fixed catalog, cohort narrowing, stable exam identity, timing scopes, audit provenance, reset scope, npm ci และ Playwright เพิ่ม `npm.cmd run check:persistence` สำหรับ strict type check ของ browser persistence และ IndexedDB ทั้งคู่ผ่าน debt ที่เหลือคือ strict nullability, noImplicitAny และ React typing ระดับทั้ง repository

## 12. WP09 — Focus และ dependency

Modal มี initial focus ที่กำหนดได้, wrap Tab/Shift+Tab, focus containment, คืน focus และ Escape ใช้เฉพาะกล่องบนสุด ช่วงงานที่ dismiss ไม่ได้แสดง aria-busy และปิดปุ่ม close/cancel ที่เกี่ยวข้อง Browser case ตรวจกล่องซ้อน, forward/reverse Tab, programmatic focus และ Escape ในช่วง busy

## 13. Bundle measurements

|Output|Baseline kB|หลังแยกตามหน้า kB|
|---|---:|---:|
|Entry JS / gzip|1,025.41 / 245.94|712.01 / 183.63|
|CSS / gzip|81.82 / 14.13|81.82 / 14.13|
|PDF module / gzip|501.34 / 150.11|501.34 / 150.11|
|PDF worker (raw)|1,271.92|1,271.92|
|XLSX parser / gzip|65.27 / 19.23|65.27 / 19.23|
|CSV parser / gzip|19.39 / 7.21|19.39 / 7.21|
|Archive preview / gzip|131.20 / 59.29|131.20 / 59.28|

วัดจาก output Vite และ entry script ใน dist/index.html รอบสุดท้ายแยกหน้า จัดการสอบ, monitoring, repository, academic, course, user และ room ออกจาก entry ที่หน้า Login ต้องโหลด Entry ลดประมาณ 30.6% raw และ 25.3% gzip ส่วน role chunks โหลดเมื่อเปิดหน้า ตัวเลขนี้วัดขนาดไฟล์ ไม่ได้วัด latency Fonts ภายนอกไม่รวมในตัวเลข Vite

## 14. WP10 — Backend readiness

[Backend readiness](SECURELAB_BACKEND_READINESS_REPORT.md), [Domain inventory](SECURELAB_DOMAIN_MODEL_INVENTORY.md) และ [Server enforcement requirements](SECURELAB_SERVER_ENFORCEMENT_REQUIREMENTS.md) บันทึก transaction, migration, trust boundaries และข้อเสนอ finalized manifest/retrieval

## 15. Architectural decisions

ใช้ legacy keys เดิมร่วม startup replay, startup validation และ explicit commit ใน workflow สร้าง/แก้ exam และส่งคำตอบ Scoped strict TypeScript ช่วยตรวจ contract ใหม่บน repo ที่ยังใช้ TS settings เดิมเป็น baseline

## 16. Business-rule decisions

เจ้าของเลือกรีเซ็ตเฉพาะค่าจำลองและการแสดงผล เมื่ออยู่หน้า attempt จะคงเวลาจำลองไว้เพื่อหลีกเลี่ยงการส่งอัตโนมัติ การเข้า attempt ใหม่ยังให้ sessionKey ใหม่ตาม demo behavior จึงทดสอบการอ่าน blob เดิมด้วย key เดิมแยกจาก login ใหม่

## 17. Files changed

- Bootstrap และ persistence — `src/main.tsx`, `src/context/AppContext.tsx`, `src/services/browserPersistence.ts`, `academicState.ts`, `examWizard.ts`, `stagedUploadStorage.ts` และ dialog/manager ของ Teacher, Student, Simulation ที่ใช้ผลการเขียน
- Types, UI และ bundle — `src/types.ts`, `src/types/course.ts`, `src/services/examLayout.ts`, `src/App.tsx`, shared Modal และ affected Admin/Student/Teacher consumers
- Tests — browserPersistence.test.ts, storageFailures.spec.ts, dialog.spec.ts, dialogHarness.tsx, rosterFormats.spec.ts, roster PDF/XLSX fixtures และเพิ่ม assertions ใน student.spec.ts
- Configuration และเอกสาร — package.json, package-lock.json, AGENTS.md, README.md และรายงาน V2 ห้าฉบับ

## 18. Migration changes

Academic collection ที่ว่างโดยตั้งใจคงความว่างผ่าน migration เก็บ raw source สำหรับ startup normalization เฉพาะครั้งแรก in-origin ก่อนเขียนข้อมูลปรับรูป ค่า legacy timing ไม่เปลี่ยน IndexedDB schema คง v6 โดย upgrade ใช้ค่าลำดับสูงสุดระหว่าง counter ที่มีอยู่กับข้อมูลไฟล์ที่กู้ได้

## 19. Dependency changes

ตรวจ static/dynamic imports, config, scripts และ graph แล้วนำ @google/genai, dotenv, motion, autoprefixer และ direct esbuild ออก esbuild ยังอยู่ transitively ผ่าน Vite/tsx คง PDF worker, ZIP, CSV, XLSX และ Playwright ไว้ `npm.cmd ci --no-audit` ลง 100 packages สำเร็จ มี allow-scripts notice สำหรับ esbuild สองเวอร์ชัน ไม่มีการเปลี่ยน allowScripts policy

## 20. Security boundary assessment

Auth, device validation, audit และ security policy ใน browser เป็น mock การ preview ใช้ข้อความที่ escape และ metadata รูปแบบ allowlist ข้อมูลใน archive/PDF ใช้เพื่ออ่านเท่านั้น ห้าม execute ใน upload/preview/storage สิทธิ์ดาวน์โหลดจริง, digest และ immutable bytes เป็นสัญญาที่เสนอใน WP10

## 21. New regression tests

เพิ่ม nine domain cases ตรวจ parsing, schema, recovery, quota, access denial, sequential stale tab, draft และ nested legacy ownership เพิ่ม seven E2E cases ตรวจ IndexedDB หลัง request success, reset scoped history, startup validation, forced write failure/reload, shared modal และ roster PDF/XLSX เพิ่ม assertion ใน Student flow สำหรับ reset ขณะ attempt และ stable upload ID/sequence/bytes เมื่อแทนที่

## 22–23. Domain และ browser results

ดูตารางเปรียบเทียบ exact commands ท้ายรายงาน ทุก browser run ใช้ dedicated 127.0.0.1:43121 และ disposable contexts

## 24. Fault injection

Browser test aborts native transaction ของ delete, rename, replace, reserve จาก request success listener และตรวจ bytes กับ sequence หลัง reload อีกกรณี intercept Storage.setItem ให้ล้มหลังเขียน journal แล้วตรวจ recovery หลัง reload Unit tests ตรวจ rejected access, quota ก่อนเขียน collection, stale state และ invalid legacy input แยกกัน

## 25. Repeatability evidence

Fingerprint สร้างจากไฟล์ src และ e2e ที่ rg มองเห็น รวมกับ package.json, package-lock.json, playwright.config.ts, tsconfig.json, vite.config.ts, index.html เรียง path ด้วย PowerShell Sort-Object แต่ละบรรทัดเป็น relative path หลังเปลี่ยน backslash เป็น slash, space และ SHA256 ตัวพิมพ์ใหญ่ นำบรรทัดมาต่อด้วย LF และ hash UTF-8 ไม่มี newline ท้าย พิมพ์ SHA256 ตัวพิมพ์ใหญ่

## 26. Remaining risks

ใช้ editing tab เดียว ตรวจพบ sequential stale writes แต่ simultaneous race ระดับหลายแท็บ ทรัพยากรเต็มต่อเนื่อง browser eviction และ cross-store commit ต้องประเมินเพิ่ม Recovery ป้องกันการเขียน seed ทับและอาจต้องให้เจ้าของตรวจข้อมูลก่อนเปิดระบบ การ validate ครอบคลุม contract ที่ระบุในโค้ดต่อ collection ส่วน field และ referential checks ที่อาศัย legacy selectors ไม่เทียบเท่า DB constraints

## 27. Unresolved findings

การ resume attempt จาก login ใหม่เป็น policy ของ backend ในอนาคต WP07 ทดสอบ retrieval ที่ sessionKey เดิมและ separation จาก attempt ถัดไป นโยบายข้อมูลย้อนหลังของ grants, finalized revisions, retention, migration และระบบยืนยันตัวตน/เวลา/Agent อยู่ใน backend readiness report

## 28–29. Acceptance และ architecture review

พิจารณาผลตาม gates ท้ายรายงาน Owner acceptance ต้องเป็นการรับรองโดยเจ้าของ แนะนำใช้เอกสาร WP10 เพื่อวาง transaction และ data-retention policies ก่อนเลือก schema และ API จริง

## การตรวจรอบก่อนตรึงไฟล์

- Baseline ผล E2E เดิม 26/26 และ domain 229/229 ยืนยันจาก HEAD ปัจจุบันก่อนปรับโค้ด
- รอบทดลองแรก 27/27 ยังขาดสองเคสจากจำนวน baseline เพราะตั้งชื่อไฟล์ regression ใหม่ชนไฟล์เดิม คืนไฟล์เดิมด้วยเนื้อหาจาก HEAD และแยก fault cases ไป storageFailures.spec.ts รอบนี้ใช้วิเคราะห์เท่านั้น
- รอบ WP07 แรก 8/30 ผ่าน หลักฐานหน้า recovery ระบุ `securelab_courses` ค่า `courseId` ที่ซ้ำใน nested legacy Section เคยปรับจาก Course เจ้าของได้ แก้ validator ให้รองรับ pathway เดิมโดยไม่แก้ fixture รอบแก้แล้ว 30/30 ผ่าน
- รอบตรวจรับ V2 แรก 32/33 ผ่านใน 77.46 วินาที Student flow อยู่ที่ Suspense loading เกิน 5 วินาทีใน dev test คืน ExamSessionView เป็น eager import และเก็บ lazy imports ของหน้าหนักใน Teacher/Admin รัน cumulative ใหม่ทั้งชุดโดยไม่เปลี่ยน assertion หรือ timeout ของ Student case
- หลักฐาน CLI และ trace อยู่ใน `%TEMP%/securelab-v2-36b51728-a753-44d1-a511-e2ea56830ed9` โฟลเดอร์ `gate07-failures` และ `final-attempt1-artifacts`

## ผลตรวจรับบน revision สุดท้าย

Fingerprint `C61C0EF734B39B3E337CF6F5440E78E28875F98BDA1E270C7D05412766E51AAC` ตรงกันก่อนเริ่มและหลังสองรอบ **238/238 domain, 33/33 Chromium สองรอบ** (4 workers, retries 0 และไม่มี skip) รอบแรก 70.08 วินาทีและรอบสอง 59.22 วินาทีรวม startup Build รันต่อหลัง E2E ทั้งสองรอบ

|คำสั่งจริง|Baseline exit / เวลา / จำนวน|Final exit / เวลา / จำนวน|
|---|---|---|
| `npm.cmd run lint` | 0 13.7s | 0 20.94s |
| `npm.cmd run check:persistence` | — | 0 2.58s |
| `npm.cmd run test:academic` | 0 1.1s ℹ tests 26 | 0 1.31s ℹ tests 26 |
| `npm.cmd run test:auth` | 0 1.8s ℹ tests 23 | 0 1.59s ℹ tests 23 |
| `npm.cmd run test:courses` | 0 1s ℹ tests 46 | 0 1.07s ℹ tests 46 |
| `npm.cmd run test:monitoring` | 0 1.3s ℹ tests 13 | 0 1.72s ℹ tests 13 |
| `npm.cmd run test:exam-status` | 0 0.8s ℹ tests 5 | 0 1.01s ℹ tests 5 |
| `npm.cmd run test:demo-time` | 0 0.8s ℹ tests 5 | 0 0.86s ℹ tests 5 |
| `npm.cmd run test:student-demo` | 0 0.9s ℹ tests 4 | 0 0.88s ℹ tests 4 |
| `npm.cmd run test:file-preview` | 0 1.3s ℹ tests 11 | 0 1.36s ℹ tests 11 |
| `npm.cmd run test:archive-preview` | 0 3.9s ℹ tests 9 | 0 4.72s ℹ tests 9 |
| `npm.cmd run test:final-confirmation` | 0 2.4s ℹ tests 2 | 0 1.39s ℹ tests 2 |
| `npm.cmd run test:prepared-files` | 0 1.1s ℹ tests 3 | 0 1.13s ℹ tests 3 |
| `npm.cmd run test:student-navigation` | 0 1.3s ℹ tests 3 | 0 1.12s ℹ tests 3 |
| `npm.cmd run test:exam-wizard` | 0 1s ℹ tests 18 | 0 0.95s ℹ tests 18 |
| `npm.cmd run test:exam-management` | 0 0.9s ℹ tests 12 | 0 1.09s ℹ tests 12 |
| `npm.cmd run test:exam-detail` | 0 1.3s ℹ tests 6 | 0 1.34s ℹ tests 6 |
| `npm.cmd run test:exam-roster` | 0 1s ℹ tests 5 | 0 0.9s ℹ tests 5 |
| `npm.cmd run test:rooms` | 0 1.9s ℹ tests 28 | 0 1.06s ℹ tests 28 |
| `npm.cmd run test:exam-commands` | 0 0.9s ℹ tests 8 | 0 0.95s ℹ tests 8 |
| `npm.cmd run test:audit` | 0 0.8s ℹ tests 2 | 0 0.85s ℹ tests 2 |
| `npm.cmd run test:persistence` | — | 0 0.9s ℹ tests 9 |
| `npm.cmd run test:e2e` | 0 68.9s 26 passed (1.1m) | 0 70.08s 33 passed (1.1m) |
| `npm.cmd run test:e2e` | — | 0 59.22s 33 passed (57.8s) |
| `npm.cmd run build` | 0 7.1s | 0 6.8s |
| `git diff --check` | 0 (ไม่ได้จับเวลา) | 0 0.07s |
| `npm.cmd audit` | 0 (ไม่ได้จับเวลา) | 0 12.95s found 0 vulnerabilities |
| `npm.cmd audit --omit=dev` | 0 (ไม่ได้จับเวลา) | 0 1.9s found 0 vulnerabilities |

Baseline และ final audit ทั้งสองแบบรายงาน 0 vulnerabilities Final Vite build ภายใน 5.53 วินาที ยังเตือน chunk เกิน 500 kB และ git มี LF→CRLF notices Playwright runners แจ้งว่า FORCE_COLOR มีผลเหนือ NO_COLOR

Total minified JS รวม lazy chunks และ PDF worker ตามขนาด Vite 3,014.60 kB baseline และ 3,027.92 kB final Initial entry script + local stylesheet ลดจาก 1,107.23 เป็น 793.83 kB raw หรือ 260.07 เป็น 197.76 kB gzip ค่ารวมใช้ผลรวมขนาดไฟล์ที่ปัดเศษใน log แล้ว และไม่นับฟอนต์ภายนอก

|Gate|Status|Scope|
|---|---|---|
| WP07_PERSISTENCE_RELIABILITY_COMPLETED | YES | Controlled prototype; journal, validation, IDB และ reset |
| WP08_TYPE_DOCUMENTATION_COMPLETED | YES | Canonical types, docs และ scoped strict |
| WP09_UI_DEPENDENCY_OPTIMIZATION_COMPLETED | YES | Modal, dependency graph, build และ parser regressions |
| WP10_BACKEND_READINESS_REVIEW_COMPLETED | YES | เอกสาร design candidates สามฉบับ |
| WP11_CUMULATIVE_VERIFICATION_COMPLETED | YES | ชุดตรวจ frozen revision ครบ |
| F05_CANONICAL_CONTRACTS_VERIFIED | YES | Course/Section runtime และ input contracts |
| F06_LEGACY_COMPATIBILITY_PRESERVED | YES | Controlled schema, relationships และ legacy adapters |
| F07_DOCUMENTATION_CONSISTENCY_VERIFIED | YES | AGENTS.md และ README.md ตรงกับกฎที่อนุมัติในขอบเขต V2 |
| F08_PERSISTENCE_GUARANTEES_VERIFIED | YES | Single editing tab, recoverable write batch, explicit critical saves |
| F09_RUNTIME_STATE_VALIDATION_VERIFIED | YES | Malformed root/record, version, field และ selected relationship guards |
| F10_INDEXEDDB_COMMIT_VERIFIED | YES | Completion/abort และ byte verification |
| F17_DEPENDENCY_BUNDLE_REVIEW_COMPLETED | YES | Unused direct dependencies, audit และ build measurements |
| F18_TYPE_COUPLING_REVIEW_COMPLETED | YES | Layout type cycle removed, scoped strict check |
| F19_MODAL_ACCESSIBILITY_VERIFIED | YES | Controlled Chromium keyboard, nested focus และ busy state |
| F20_RESET_ISOLATION_VERIFIED | YES | Settings/display reset, unrelated key และ active attempt preservation |
| F13_SERVER_AUTH_REQUIREMENTS_DOCUMENTED | YES | University identity, scope, authority และ revocation |
| F15_UPLOAD_EXECUTION_BOUNDARY_PRESERVED | YES | Browser previews; untrusted bytes remain data |
| F16_FUTURE_RETRIEVAL_CONTRACT_DOCUMENTED | YES | Finalized manifest, retrieval, exports และ revision decisions |
| HISTORICAL_DATA_PRESERVED | YES | Controlled records, legacy timing source และ unresolved references |
| CONTROLLED_MIGRATION_VERIFIED | YES | Existing domain and browser fixtures |
| CONTROLLED_RELOAD_VERIFIED | YES | LocalStorage replay, timing, audit และ IndexedDB same-key reload |
| STORAGE_FAILURE_HANDLING_VERIFIED | YES | Native IDB abort, quota injection, stale/denied storage adapters |
| FULL_DOMAIN_REGRESSION_PASSED | YES | 238/238 รวม baseline 229 เดิม |
| TWO_CONSECUTIVE_E2E_RUNS_PASSED | YES | 33/33 สองรอบ default workers, retries 0 |
| TYPESCRIPT_PASSED | YES | lint และ check:persistence |
| PRODUCTION_BUILD_PASSED | YES | Vite build artifact |
| DEPENDENCY_AUDIT_REVIEWED | YES | Full + omit-dev |
| ACTUAL_USER_DATA_VERIFIED | NOT_RUN | ทดสอบด้วย fixture เท่านั้น |
| PRODUCTION_SECURITY_VERIFIED | NOT_RUN | Production enforcement อยู่นอกขอบเขต |
| OWNER_FINAL_ACCEPTANCE | NOT_RUN | รอเจ้าของ review |
| READY_FOR_BACKEND_ARCHITECTURE_REVIEW | YES | เอกสารพร้อมสำหรับ review |

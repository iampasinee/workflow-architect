# SecureLab FE-02.1 · ข้อกำหนดการส่งไฟล์รายข้อ

วันที่ 5 ธันวาคม 2569 · Frontend prototype · Backend ON_HOLD

## ตรวจสภาพก่อนแก้ไข

ตรวจ `AGENTS.md`, `README.md`, `package.json`, รายงาน FE-01.8 และหลักฐาน FE-01 รวมถึงเส้นทาง Exam Wizard → ExamSession → Student Rules → IndexedDB staging → Submission → Teacher Repository และกติกา authorization, timing, reopening, persistence และ preview ที่เส้นทางนี้ใช้

| ความสามารถ | สถานะก่อนแก้ไข | หลักฐาน |
| --- | --- | --- |
| จำนวนข้อสอบ ตัวเลือกข้อโดยคลิก การจัดชื่อไฟล์ การแทนที่ พรีวิว เปลี่ยนชื่อ ลบ | ALREADY_IMPLEMENTED | [Wizard](src/components/teacher/ExamCreationWizard.tsx), [Student session](src/components/student/ExamSessionView.tsx), [PreparedFileRow](src/components/student/PreparedFileRow.tsx) |
| ประเภทไฟล์ ขนาด จำนวนขั้นต่ำรอบสอบ ตรวจสิทธิ์ Section เวลาสอบและ Mock reopening | ALREADY_IMPLEMENTED | [Exam rules](src/services/examWizard.ts), [AppContext](src/context/AppContext.tsx) |
| Wizard และหน้ากติกาที่สรุปเงื่อนไข, ตรวจความครบก่อนส่ง, Teacher review | PARTIALLY_IMPLEMENTED | [Student Rules](src/components/student/ExamInfoRules.tsx), [Teacher review](src/components/teacher/AnswerFileRepository.tsx) |
| Finalization และ persistence รองรับผล incomplete และการกลับเข้า attempt หลัง reload ของรอบที่เปิดใช้ | REQUIRES_MODIFICATION | [AppContext](src/context/AppContext.tsx), [Staged storage](src/services/stagedUploadStorage.ts) |
| การตั้งรายข้อแบบอิสระ โหมดจำนวนไฟล์ รายการอนุญาต และจำนวนขั้นต่ำแยกชนิด | NOT_IMPLEMENTED | เพิ่มตัวเลือกใน Wizard เดิม และใช้ [Question submission service](src/services/questionSubmission.ts) |
| การตรวจสิทธิ์ เวลารับไฟล์ การล็อก policy และการปิด attempt แบบ authoritative | REQUIRES_FUTURE_BACKEND_ENFORCEMENT | [Backend impact](SECURELAB_FE02_1_BACKEND_ARCHITECTURE_IMPACT.md) |

## รูปแบบ policy และ workflow

- `ExamSession.questionCount` เป็นค่าหลัก ใช้ค่า fallback เดิมสำหรับข้อมูลเก่า `fileRequirements.questionRequirements` เป็น optional sparse list keyed ด้วย `questionNumber` เมื่อปิด ตัว field จะไม่ถูกบันทึก ตัวเลือกที่ว่างทั้งรอบใช้ค่า default ของรอบสอบ
- การเลือกจำนวนไฟล์และนามสกุลเป็นอิสระต่อกัน โหมด EXACT กำหนดทั้งขั้นต่ำและเพดาน MINIMUM กำหนดขั้นต่ำ และ MAXIMUM กำหนดเพดาน allowed extensions จำกัดรายชื่อของรอบสอบ ส่วน required extension quantities ในตัวเลือกขั้นสูงเป็นขั้นต่ำแยกชนิด เช่น `.py` 1 + `.pdf` 1
- ใช้จำนวนเต็มบวกที่ JavaScript เก็บได้อย่างแม่นยำ ตรวจเลขข้อซ้ำและเลขข้อนอกช่วง นามสกุลต้องอยู่ในรายการรอบสอบ ตรวจชนิดบังคับ ผลรวมที่เกินเพดาน และกรณีทุกข้อมีเพดานรวมต่ำกว่าจำนวนขั้นต่ำรอบสอบ คงขนาดต่อไฟล์และข้อจำกัดพื้นที่ของเบราว์เซอร์
- อาจารย์ใช้ Wizard เดิม ระบุจำนวนในขั้นข้อมูล เปิดตัวเลือกในขั้นตั้งค่าไฟล์ เปิดแต่ละข้อเมื่อต้องการ และอ่านตารางสรุปก่อนบันทึก การลดจำนวนข้อจะขอยืนยันเมื่อมีการตั้งค่าของข้อที่จะถูกตัด ส่วนข้อที่อยู่ในช่วงใหม่คงค่าร่างเดิม การปิดตัวเลือกทำให้ review และค่าที่บันทึกใช้เงื่อนไขทั่วไป
- นักศึกษาเห็นจำนวนข้อเดียวกันในหน้ากติกาและหน้าส่งไฟล์ ข้อที่เลือกแสดงจำนวนพร้อมส่งและข้อกำหนดที่ยังขาด ตรวจจากชื่อไฟล์เดิมและขนาดจริงใน browser ใช้รายการและเพดานตามข้อ ชื่อส่งมีนามสกุลเดิม ข้อที่ตั้งจำนวนหรือชนิดบังคับเพิ่มไฟล์ซ้ำนามสกุลได้และแทนที่แบบเลือกไฟล์ ส่วนข้อแบบเดิมใช้การยืนยันแทนที่เมื่อนามสกุลซ้ำ
- การแทนที่คง upload ID และ sequence ของรายการเดิม การลบคำนวณความครบใหม่ หน้าก่อนส่งรองรับ preview เดิม ตรวจ finalization ซ้ำจาก ready Blob ของ attempt นี้ และใช้ขนาดจาก Blob การส่งเองต้องครบ เมื่อหมดเวลาจะเก็บไฟล์พร้อมส่งที่รับเข้าตามกติกา ถึงแม้คำตอบยังไม่ครบ Teacher ที่มีสิทธิ์อ่านผลที่บันทึกไว้
- LocalStorage เดิมเก็บ exam metadata และ submission compliance ผ่าน journal เดิม IndexedDB เดิมเก็บ staged files และเพิ่ม admission metadata แบบ optional รอบที่เปิด policy ใช้ sessionStorage เพื่อหา attempt เดิมเมื่อรีโหลดแท็บและผ่านหน้ากติกา ข้อมูลเก่าที่ไม่มี field ใหม่ยังใช้ flow เดิม
- การแก้ข้อสอบตรวจสิทธิ์และสถานะอีกครั้งก่อน commit และปกป้องข้อสอบเมื่อเริ่มทำข้อสอบ มีไฟล์เตรียมส่ง มีประวัติส่ง หรืออยู่ในสถานะที่แก้ policy ไม่ได้ ผล compliance ถูกบันทึกพร้อม submission ของรอบที่เปิด policy เพื่อให้ Teacher อ่านผลเดิมในประวัติ
- กติกาเวลา prototype และ Mock reopening เดิมยังใช้ต่อไป Grace 10 วินาทีคงอยู่ และไม่เปลี่ยน BP06A 120 วินาทีของ Backend ที่อนุมัติไว้

## ไฟล์ของ FE-02.1

| ขอบเขต | ไฟล์ |
| --- | --- |
| Domain | [questionSubmission.ts](src/services/questionSubmission.ts), [examWizard.ts](src/services/examWizard.ts), [questionSubmission types](src/types/questionSubmission.ts), [types.ts](src/types.ts), [stagedUpload types](src/types/stagedUpload.ts) |
| State และ attempt | [AppContext.tsx](src/context/AppContext.tsx), [stagedUploadStorage.ts](src/services/stagedUploadStorage.ts), [studentDemoRetry.ts](src/services/studentDemoRetry.ts) |
| Teacher | [ExamCreationWizard.tsx](src/components/teacher/ExamCreationWizard.tsx), [QuestionSubmissionFields.tsx](src/components/teacher/QuestionSubmissionFields.tsx), [AnswerFileRepository.tsx](src/components/teacher/AnswerFileRepository.tsx) |
| Student และ Shared UI | [ExamInfoRules.tsx](src/components/student/ExamInfoRules.tsx), [ExamSessionView.tsx](src/components/student/ExamSessionView.tsx), [PreparedFileRow.tsx](src/components/student/PreparedFileRow.tsx), [QuestionRequirementsTable.tsx](src/components/common/QuestionRequirementsTable.tsx) |
| Tests | [examWizard.test.ts](src/services/examWizard.test.ts), [questionPolicy.spec.ts](e2e/questionPolicy.spec.ts) |
| เอกสาร | [README.md](README.md), [AGENTS.md](AGENTS.md), รายงาน FE-02.1, [FE-02 Progress](SECURELAB_FE02_PROGRESS.md), หลักฐานใน `docs/verification/fe021/` |

## หลักฐานหน้าจอ

| ขั้นตอน | ก่อน | หลัง |
| --- | --- | --- |
| จำนวนข้อสอบ | [จำนวนข้อเดิม](docs/verification/fe021/before-question-count.png) | [ใช้จำนวนข้อเดิมใน Wizard](docs/verification/fe021/teacher-question-count.png) |
| ตั้งค่าไฟล์ | [ตั้งค่ารอบสอบ](docs/verification/fe021/before-file-policy.png) | [ปิดข้อกำหนดรายข้อ](docs/verification/fe021/teacher-policy-disabled.png) · [โหมดจำนวน หลายนามสกุล และจำนวนขั้นต่ำแยกชนิด](docs/verification/fe021/teacher-policy-enabled.png) |
| Review / Rules | — | [Teacher review](docs/verification/fe021/teacher-review.png) · [Student Exam Rules](docs/verification/fe021/student-rules.png) |
| ส่งไฟล์ | — | [เลขข้อและไฟล์ที่ขาด](docs/verification/fe021/student-missing.png) · [นามสกุลที่ไม่อนุญาต](docs/verification/fe021/student-invalid-extension.png) · [แจ้งเมื่อเกินจำนวน](docs/verification/fe021/student-maximum.png) |
| ผลการส่งและมือถือ | — | [Teacher เห็น incomplete](docs/verification/fe021/teacher-incomplete.png) · [Student ที่ความกว้าง 390px](docs/verification/fe021/student-responsive.png) |


## Acceptance Matrix

เกณฑ์ตรวจในระดับ prototype ใช้ผล domain tests, Chromium และ code inspection ตามหลักฐานที่ระบุ

| AC | เกณฑ์ | หลักฐาน |
| --- | --- | --- |
| AC-01 | ใช้ questionCount หลัก | Teacher/Student E2E เปรียบเทียบค่าที่บันทึกกับตัวเลือก 5 ข้อ |
| AC-02 | สร้างสอบด้วยกติกาทั่วไป | Teacher canonical Wizard E2E |
| AC-03 | เปิดข้อกำหนดรายข้อ | Teacher policy E2E |
| AC-04 | เว้นข้อที่ไม่ตั้งเพิ่มเติม | Teacher review ข้อ 3 และ domain resolver |
| AC-05 | กำหนดเฉพาะจำนวน | Teacher policy ข้อ 2 และ 5 |
| AC-06 | กำหนดเฉพาะนามสกุล | Domain round-trip และ effective resolver |
| AC-07 | กำหนดจำนวนและนามสกุลร่วมกัน | Teacher/Student policy ข้อ 1 |
| AC-08 | EXACT | Teacher/Student ข้อ 1 และ domain |
| AC-09 | MAXIMUM | Teacher ข้อ 2 และ domain upper bound |
| AC-10 | MINIMUM | Teacher ข้อ 5, Student ข้อ 3 และ domain |
| AC-11 | หลายนามสกุลที่อนุญาต | Teacher เลือก .py และ .pdf |
| AC-12 | จำนวนขั้นต่ำรายชนิด | Teacher policy และ Student compliance |
| AC-13 | ปฏิเสธ policy ที่ขัดแย้ง | Teacher กดถัดไปขณะผลรวมขั้นต่ำเกิน EXACT และ domain aggregate |
| AC-14 | ลดจำนวนข้อและเก็บกติกาข้อที่เหลือ | Teacher ยกเลิก จากนั้นยืนยัน และตรวจ persisted rows |
| AC-15 | ปิด policy แล้วไม่มีเงื่อนไขซ่อน | Teacher default และ domain normalization ของ draft ที่ปิด |
| AC-16 | ตรวจ review ตามกติกาจริง | Teacher review แสดงทั้งข้อกำหนดและข้อ default |
| AC-17 | สร้างและแก้ไขด้วยสิทธิ์ที่ถูกต้อง | Teacher policy E2E ตรวจ persisted exam |
| AC-18 | จำนวนข้อฝั่ง Student ตรงกับรอบสอบ | Student policy E2E ตรวจ 5 ตัวเลือก |
| AC-19 | หน้ากติกาแสดงเงื่อนไข | Student Rules E2E และภาพ |
| AC-20 | หน้าส่งไฟล์แสดงรายข้อ | Student policy E2E และภาพสถานะข้อที่เลือก |
| AC-21 | เตรียมไฟล์ที่อนุญาต | Student policy .PY และ .pdf |
| AC-22 | ปฏิเสธนามสกุลนอก policy | Student policy ปฏิเสธ .zip สำหรับข้อ 1 |
| AC-23 | ปฏิเสธจำนวนเกิน | Student exact cap และ domain maximum cap |
| AC-24 | ระบุข้อที่ยังไม่ครบ | Student exact และ domain minimum |
| AC-25 | นับจำนวนขั้นต่ำรายชนิด | Student .py แทน .pdf ไม่ได้ |
| AC-26 | แยกรายการอนุญาตกับชนิดบังคับ | Domain และ Student ที่อนุญาต .zip ระดับรอบสอบแต่ไม่บังคับส่ง |
| AC-27 | แทนที่ไม่เพิ่มจำนวน | Student policy และ storage failure regression ตรวจว่าไฟล์เดิมยังคงเมื่อ transaction abort |
| AC-28 | ลบแล้วคำนวณความครบใหม่ | Student policy ตรวจจำนวนพร้อมส่งเปลี่ยน |
| AC-29 | เปลี่ยนชื่อข้ามนามสกุลไม่ได้ | Domain suffix mismatch และ Student legacy rename E2E |
| AC-30 | รีโหลดแล้ว staged files และกติกายังคงอยู่ | Student policy ใช้แท็บเดิมและผ่าน Rules อีกครั้ง |
| AC-31 | ปฏิเสธเลขข้อที่ไม่ถูกต้อง | Domain association test |
| AC-32 | คงข้อจำกัดรอบสอบ | Domain ตรวจขนาด นามสกุล และจำนวนขั้นต่ำรวม |
| AC-33 | ปิดการส่งเองเมื่อยังไม่ครบ | Student policy ตรวจปุ่มปิดจนส่งครบ |
| AC-34 | หมดเวลาเก็บไฟล์และผล incomplete | Auto Submission E2E ตรวจ manifest เดิมและผลที่ขาด .pdf |
| AC-35 | ใช้ข้อมูลสอบเก่าได้ | Domain legacy default และ Student legacy E2E |
| AC-36 | ปกป้องข้อสอบที่เริ่มและประวัติ | Teacher policy E2E ป้องกันแก้ record ที่มีประวัติ และตรวจเส้นทาง lock ตอนเข้า attempt |
| AC-37 | Teacher ที่มีสิทธิ์เห็นผล compliance | Auto Submission/Teacher Repository E2E |
| AC-38 | คง Teacher authorization | Domain assigned Sections, exam wizard authorization และ regression Teacher monitoring |
| AC-39 | คง preview แบบไม่รันไฟล์ | Student preview E2E แสดง source เป็นข้อความ และ domain file/archive preview |
| AC-40 | คง deadline และ reopening | Domain exam status/demo time และ E2E closure/timing เดิมร่วมกับ auto-submit ใหม่ |
| AC-41 | คง FE-01.8 roster และ room | Domain courses/rooms และ Chromium roster/flexible room suites |
| AC-42 | Backend fingerprint คงเดิม | SHA-256 แบบเดียวกับ FE-01.8 |



## ผลทดสอบและ fingerprint

ทดสอบด้วย Chromium contexts แยกและข้อมูลสังเคราะห์ Playwright ใช้ Vite แยกที่พอร์ต 43121 หลักฐานภาพเพิ่มจาก localhost:3000 ได้แก่ [ตัวเลือกครบ 5 ข้อ](docs/verification/fe021/student-question-selection.png), [กติกาที่ 390px](docs/verification/fe021/student-responsive-rules.png) และ [การส่งไฟล์ที่ 390px](docs/verification/fe021/student-responsive-submission.png).

| คำสั่ง | ผลที่ยืนยัน |
| --- | --- |
| `npm.cmd run lint` | exit 0 |
| `npm.cmd run check:persistence` | exit 0 |
| `npm.cmd run test:e2e -- --workers=3 e2e/questionPolicy.spec.ts e2e/student.spec.ts e2e/teacher.spec.ts` | ผ่าน 8/8, exit 0, 31.5 วินาที |
| `npm.cmd run build` | exit 0, Vite แจ้ง chunk เกิน 500 kB หลัง minification เช่นเดียวกับ baseline |
| `npm.cmd audit --json` และ `npm.cmd audit --omit=dev --json` | exit 0 ทั้งคู่, registry รายงาน dependency advisories 0 ในแต่ละขอบเขต |
| `git diff --check` | exit 0, Git แสดงคำเตือน LF/CRLF ใน working tree |
| `npm.cmd run dev -- --strictPort` และ `curl.exe` | Vite แยกทำงานที่พอร์ต 3000, HTTP 200 |

Domain suites ทั้ง 20 คำสั่งใช้รูปแบบ `npm.cmd run test:<ชื่อ>` และ exit 0 ทุกชุด ผ่าน 268/268 เทียบ baseline 265 รายการ โดยเพิ่ม 3 รายการใน `test:exam-wizard` ไม่มี failures, skips หรือ retries

| ชื่อ suite | ผ่าน | ชื่อ suite | ผ่าน |
| --- | ---: | --- | ---: |
| academic | 29 | auth | 23 |
| courses | 60 | monitoring | 13 |
| exam-status | 5 | demo-time | 5 |
| student-demo | 4 | file-preview | 11 |
| archive-preview | 9 | final-confirmation | 2 |
| prepared-files | 3 | student-navigation | 3 |
| exam-wizard | 21 | exam-management | 12 |
| exam-detail | 6 | exam-roster | 9 |
| rooms | 30 | exam-commands | 8 |
| audit | 2 | persistence | 13 |

ใช้เกณฑ์ SHA-256 เดียวกับ FE-01.8 จากรายชื่อไฟล์เรียงลำดับและ hash ของ bytes แต่ละไฟล์ Frontend ครอบคลุม `src/`, `e2e/`, package และ lockfile, TypeScript, Playwright, Vite และ entry HTML ส่วน Backend ครอบคลุม `backend/` ตามขอบเขตเดิมที่เว้น README

| ขอบเขต | ก่อน FE-02.1 | หลัง FE-02.1 |
| --- | --- | --- |
| Frontend | `4E8EBB6FA4D469486F89486D0DE070D070BE04A90B482F0E3F840A543E704E68` | `84CDBF9B8EDF52A460FA72220EA8D2F477760F41C8D44416ACC50A1C3674D44B` |
| Backend | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` |

## ข้อจำกัดและนโยบาย

การกลับเข้า attempt หลัง reload ของข้อสอบที่เปิดข้อกำหนดรายข้อจำกัดอยู่ที่แท็บเดิมและต้องผ่าน Rules อีกครั้ง สถานะจากหน้า Teacher และ Student ใช้ข้อมูล browser และ Mock Auth ผล compliance ระบุความครบของคำตอบตาม policy ความถูกต้องเชิงเข้ารหัส แหล่งที่มาของไฟล์ การตรวจ malware และการบังคับกติกาจาก Server เป็นคนละขอบเขตกับผลนี้

สำหรับการส่งเองใช้การบล็อกเมื่อยังไม่ครบ สำหรับการหมดเวลาเก็บเฉพาะไฟล์ที่พร้อมส่งและบันทึก incomplete ตามที่ตรวจได้ ไม่มี override สำหรับการส่งเองแบบไม่ครบในเฟสนี้ ประเด็นการกำหนดระบบ quota และวิธีแบ่ง version ย้อนหลังสำหรับ Backend อยู่ใน [Backend impact](SECURELAB_FE02_1_BACKEND_ARCHITECTURE_IMPACT.md).

ตรวจพบพอร์ต 3000 เปิดใช้งาน และไม่มี listener ของ WP21 ที่พอร์ต 15432 หรือ 18080 ในการตรวจครั้งนี้ ไม่เริ่ม WP22–WP26 และสถานะ FE-01.7 AC-01 เดิมยังเป็น NOT_RUN



## Chromium regression และผล Acceptance

ใช้ `npm.cmd run test:e2e -- --workers=4 --reporter=list,json` ต่อเนื่องสองครั้ง ค่า retries ใน config เท่ากับ 0 ทั้งสองรอบ reporter มี errors 0 และ fingerprints ตรงกันก่อนและหลังแต่ละรอบ

| รอบ | ผ่าน | Fail | Skip | Flaky | Retry | Exit | เวลา |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 86/86 | 0 | 0 | 0 | 0 | 0 | 178.7 วินาที |
| 2 | 86/86 | 0 | 0 | 0 | 0 | 0 | 182.9 วินาที |

คงชุดเดิม 83 รายการ เพิ่ม 3 กรณีของ FE-02.1 มีคำเตือน Node เรื่องตั้ง `NO_COLOR` และ `FORCE_COLOR` พร้อมกัน รัน `npm.cmd audit` และ `npm.cmd audit --omit=dev` แบบข้อความเพิ่มเติม ทั้งคู่รายงาน 0 vulnerabilities และ exit 0

AC-01 ถึง AC-42 ผ่านตามหลักฐานในตาราง โดยรวมผลการรันจริงกับการตรวจ code ในเกณฑ์ที่ระบุ Technical Acceptance แนะนำสำหรับ Frontend prototype ส่วน Owner Acceptance รอการยืนยันโดยตรง

| Gate | ผล |
| --- | --- |
| `EXISTING_QUESTION_COUNT_REUSED` | YES |
| `OPTIONAL_PER_QUESTION_CONFIGURATION_VERIFIED` | YES |
| `DEFAULT_SIMPLE_EXAM_WORKFLOW_PRESERVED` | YES |
| `INDEPENDENT_FILE_COUNT_SETTING_VERIFIED` | YES |
| `INDEPENDENT_EXTENSION_SETTING_VERIFIED` | YES |
| `EXACT_FILE_COUNT_VERIFIED` | YES |
| `MINIMUM_FILE_COUNT_VERIFIED` | YES |
| `MAXIMUM_FILE_COUNT_VERIFIED` | YES |
| `MULTIPLE_ALLOWED_EXTENSIONS_VERIFIED` | YES |
| `REQUIRED_EXTENSION_QUANTITIES_VERIFIED` | YES |
| `CONTRADICTORY_POLICY_REJECTION_VERIFIED` | YES |
| `TEACHER_REVIEW_POLICY_VERIFIED` | YES |
| `STUDENT_QUESTION_COUNT_CONSISTENCY_VERIFIED` | YES |
| `STUDENT_EXAM_RULES_UPDATED` | YES |
| `STUDENT_UPLOAD_POLICY_ENFORCED_IN_PROTOTYPE` | YES |
| `FILE_REPLACEMENT_COUNT_CORRECT` | YES |
| `QUESTION_COMPLIANCE_RECALCULATION_VERIFIED` | YES |
| `INCOMPLETE_SUBMISSION_HANDLING_VERIFIED` | YES |
| `AUTO_SUBMISSION_ANSWER_PRESERVATION_VERIFIED` | YES |
| `EXISTING_EXAM_COMPATIBILITY_VERIFIED` | YES |
| `HISTORICAL_EXAM_PROTECTION_VERIFIED` | YES |
| `TEACHER_AUTHORIZATION_PRESERVED` | YES |
| `UPLOADED_FILE_NON_EXECUTION_PRESERVED` | YES |
| `EXAM_TIMING_POLICY_UNCHANGED` | YES |
| `ALL_42_FUNCTIONAL_ACCEPTANCE_ITEMS_EXECUTED` | YES |
| `ALL_42_FUNCTIONAL_ACCEPTANCE_ITEMS_PASSED` | YES |
| `FRONTEND_DOMAIN_REGRESSION_PASSED` | YES |
| `TWO_CONSECUTIVE_E2E_RUNS_PASSED` | YES |
| `FRONTEND_BUILD_PASSED` | YES |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES |
| `FE02_1_TECHNICAL_ACCEPTANCE_RECOMMENDED` | YES |
| `OWNER_FE02_1_ACCEPTANCE` | NOT_RUN |
| `PRODUCTION_SECURITY_VERIFIED` | NOT_RUN |
| `BP06A_RUNTIME_VERIFIED` | NOT_RUN |


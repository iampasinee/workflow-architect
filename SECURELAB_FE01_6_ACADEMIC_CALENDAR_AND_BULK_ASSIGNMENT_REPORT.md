# SecureLab — FE-01.6 Academic Calendar, Section Roster & Bulk Teaching Assignment

## สรุป

FE-01.6 เพิ่มการนำเข้ารายชื่อนักศึกษาเข้าตอนเรียนจาก CSV, XLSX และ PDF ตารางข้อความ ระบบเพิ่มสมาชิกด้วย Student ID เดิมหรือสร้าง Student Master ใหม่เมื่อข้อมูลครบ เปลี่ยนปีการศึกษาและภาคเรียนให้คำนวณจากปฏิทิน Asia/Bangkok ลดตัวช่วยเปิดตอนเรียนเหลือสี่ขั้น และเพิ่ม **นำเข้าแผนการสอน** จาก CSV/XLSX พร้อมเสนอสร้างรายวิชาที่ขาดหลัง Admin อนุมัติ

ผลทั้งหมดใช้ข้อมูลสังเคราะห์ใน Chromium context ที่แยกไว้ Frontend เปิดที่ [localhost:3000](http://localhost:3000/) Backend คงสถานะ **ON_HOLD**

## Baseline และการจำแนกงานเดิม

ตรวจ AGENTS, README, package scripts, รายงาน FE-01.3 ถึง FE-01.5 และข้อกำหนด Backend เป้าหมาย เทียบ paths และผู้ใช้ Course, Student, Section และ Exam ก่อนแก้ที่ Git HEAD `3ce49ce` Frontend fingerprint ตรง FE-01.5 `1DCFB0F94FB83C89F5A08B5912A44758E5861EDC8762C691149A26217D345440` และ Backend ตรง WP21

| สิ่งที่ตรวจ | การจำแนกก่อนแก้ | การใช้งานใน FE-01.6 |
| --- | --- | --- |
| Student Master import, CSV/XLSX/PDF และ canonical identity | ALREADY_IMPLEMENTED | ใช้ตัวอ่านและการ normalize/ตรวจตัวตนเดิม Teacher roster import สำหรับ Exam ยังใช้สิทธิ์และเส้นทางเดิม |
| Section roster, cohort และ inclusion/exclusion | PARTIALLY_IMPLEMENTED | มีการจัดรายชื่อหลังเปิดตอนเรียน แต่ยังรวมสร้าง Student Master จากไฟล์กับเพิ่มสมาชิกไม่ได้ จึงต่อยอดด้วยคำสั่งรวม |
| Academic year, semester และ options | REQUIRES_MODIFICATION | เดิมปีปัจจุบัน/ปีวางแผนมาจากค่าที่ Admin บันทึก และมีตัวเลือกปีถัดไปล่วงหน้า เปลี่ยนเป็น recurring calendar และคง periods ที่บันทึกไว้ |
| ปุ่มตั้งปีและเพิ่มแผนเปิดสอน | REQUIRES_MODIFICATION | นำปุ่มออกจากจุดเดิม และให้ Existing Plan / Section แสดงเป็น Offering จากกฎเดียวกัน |
| Wizard และเลขตอนเรียน | PARTIALLY_IMPLEMENTED | เดิมมีหกขั้นและแก้เลขที่เสนอได้ ใช้ Teacher-first และตัวตรวจชนเดิม รวมรายวิชา/จำนวน/ผู้สอนร่วมเป็นตาราง และกำหนดเลขอ่านอย่างเดียว |
| Bulk Teaching Assignment | NOT_IMPLEMENTED | เพิ่ม workflow จาก CSV/XLSX โดยใช้ Course catalog, Section builder, stable ID และ journal เดิม |
| ข้อบังคับฐานข้อมูล สิทธิ์ production และนาฬิกาที่เชื่อถือได้ | REQUIRES_FUTURE_BACKEND_ENFORCEMENT | บันทึกแยกใน [ผลต่อสถาปัตยกรรม Backend](SECURELAB_FE01_6_BACKEND_ARCHITECTURE_IMPACT.md) |

## A · นำเข้ารายชื่อเข้าตอนเรียน

เส้นทาง **Admin → จัดการรายวิชาและตอนเรียน → ตอนเรียน → ⋮ → นำเข้ารายชื่อเข้าตอนเรียน** ใช้ไฟล์ CSV แบบ UTF-8, XLSX ชีตแรก หรือ PDF ตารางข้อความ สูงสุด 10 MB และมีตัวอย่าง CSV เลือก Major และปีที่เข้าศึกษาอย่างชัดเจนเมื่อมี Student ใหม่ ส่วน Class Group ไม่บังคับ หากมีเพียง Student เดิม ระบบใช้ข้อมูลทางวิชาการที่เคยบันทึกไว้

Preview แยกสร้าง Master พร้อม membership, เพิ่มจาก Master เดิม, สมาชิกเดิม, แถวซ้ำ, ตัวตนขัดแย้ง, ตอนเรียนขัดแย้ง และข้อมูลผิดกฎ ตรวจ normalized Student Code และอีเมลกับ Master ทั้งชุด โดยตรวจที่นั่งใน roster ของ Section อื่นใน Course และ period เดียวกัน ยึดข้อยกเว้นเดิม และใช้ explicit inclusions เมื่อ cohort ที่มีอยู่ยังไม่ครอบคลุมรายนั้น การย้ายตอนเรียนหรือปรับข้อยกเว้นทำผ่านคำสั่งเดิม

ทดสอบ CSV สี่แถว ได้หนึ่ง Master ใหม่และสองสมาชิกใหม่ สมาชิกเดิมหนึ่งคนและแถวซ้ำหนึ่งแถวถูกข้าม นำเข้าซ้ำได้เพิ่ม 0/0 Record เดิมคงค่าเดิม Student ใหม่ยังมีสถานะบัญชีจำลอง `registered: false` และ `faceEnrollmentStatus: not_started` และเข้าสู่ flow ลงทะเบียนเดิมได้ตาม Student Master ที่ตรงกับบัญชี

การยืนยันตรวจข้อมูลอีกครั้งและเขียน Students, Section roster และ Exam snapshots ที่เกี่ยวข้องผ่าน journal เดียว จาก XLSX และ PDF ทดสอบ quota ที่การเขียน Course หลังสร้าง journal แล้ว UI แจ้งล้มเหลวและไม่รายงานความสำเร็จ พอ reload ระบบ replay ค้างได้ครบโดยไม่เกิดข้อมูลซ้ำ รอบสอบที่มี frozen IDs คงข้อมูลเดิมทุก field ถ้า roster ของรอบสอบในอดีตยังไม่เคยตรึงและกำลังจะได้รับผลจาก cohort ระบบตรึงสมาชิกจากข้อมูลก่อนนำเข้า ตามกฎเดิม

[ตัวอย่างรายชื่อและผลตรวจ](docs/verification/fe016/section-roster-preview.png) · [Student Master ที่สร้าง](docs/verification/fe016/student-master-from-section.png)

## B และ C · ปฏิทินการศึกษาและตัวกรอง

| จุดเปลี่ยน Asia/Bangkok | ผล |
| --- | --- |
| 1 มิถุนายน เวลา 00:00 | เริ่มปีการศึกษาถัดไป ใช้ พ.ศ. เต็ม และเริ่มภาคเรียนที่ 1 |
| 1 ธันวาคม เวลา 00:00 | ปีการศึกษาเดิม ภาคเรียนที่ 2 |
| 1 เมษายน เวลา 00:00 | ปีการศึกษาเดิม ภาคฤดูร้อนถึงสิ้นเดือนพฤษภาคม |

`resolveAcademicCalendar` อ่านวันและเวลา Asia/Bangkok ผ่าน Intl พร้อมจุดฉีดเวลาใน unit tests ทดสอบก่อน-หลังขอบเขตระดับมิลลิวินาที วันที่ 1 มกราคม กุมภาพันธ์ปีอธิกสุรทิน และ host timezones Asia/Bangkok, Pacific/Auckland และ Pacific/Honolulu หน้าจอที่เปิดอยู่ใช้การแจ้งเตือนเที่ยงคืนและ refresh เมื่อ window focus หรือ visibility เปลี่ยน E2E ข้ามวันที่ 1 ธันวาคมโดยคง draft ภาคเรียนที่ 1 และหลังปิด draft หน้ารายการแสดงภาคเรียนที่ 2 ข้ามวันที่ 1 มิถุนายนแล้วปีถัดไปเข้ามาในตัวเลือกโดยไม่เปลี่ยนตัวกรองปี 2555 ที่ผู้ดูแลเลือกไว้

ค่าเริ่มต้นหน้า Offering, Sections, Wizard และ Bulk ใช้ปฏิทินเดียวกัน ปีถัดไปที่ยังไม่เริ่มจะไม่ถูกเพิ่มเป็นตัวเลือกใหม่ แต่ปีล่วงหน้าที่บันทึกอยู่เดิมยังเปิดดูได้ ตัวอย่าง E2E มีแผนเดิมปี 2574 และปุ่มเพิ่มตอนเรียนในแผนดังกล่าวไม่สามารถใช้สร้างตอนเรียนใหม่ก่อนปีนั้น Legacy keys `securelab_current_academic_year` และ `securelab_planning_academic_year` ยังอยู่และไม่มีผลต่อค่าปัจจุบัน Browser journal ยังอ่านค่าที่เคยเขียนได้ มิได้รีเซ็ต LocalStorage หรือ IndexedDB

นำ **ตั้งปีการศึกษา** และ **เพิ่มแผนเปิดสอน** ที่อยู่ข้างกันออก แต่รักษา `plannedTerms`, Course Catalog, ความสัมพันธ์เดิม และ Offering ที่ derive จาก Sections เมื่อถึงปีการศึกษาใหม่ Student year level ยังคำนวณจาก admissionYear เดิม โดยไม่มีการแก้ Student Code หรือสถานะนักศึกษา [ก่อนแก้](docs/verification/fe016/before-period-controls.png) · [หลังแก้](docs/verification/fe016/after-period-controls.png)

## D · เปิดตอนเรียนใหม่และทบทวนเลข

Wizard ใช้ **ภาคการศึกษา → อาจารย์ผู้สอนหลัก → รายวิชาและตอนเรียน → ตรวจสอบและยืนยัน** หัวบริบทแสดงปี ภาค และอาจารย์หลักเหนือส่วนที่เลื่อน ตารางรวมการค้น/เลือกวิชา จำนวน หมายเลขตอนเรียน ผู้สอนร่วมระดับวิชาและรายตอนเรียน และการนำวิชาออก มีหัวตาราง sticky และเลื่อนภายในกรอบได้ทั้งสองแนวบนจอแคบ

ระบบเสนอเลขหลังเลขสูงสุดของ Course และ period แบบอ่านอย่างเดียว เช่น 1, 2 เดิม ทำให้จำนวนใหม่ 2 ได้ 3, 4 การยืนยันตรวจซ้ำก่อน commit หากมีการจัดเลขจาก state อื่น ระบบไม่เขียนทับ และให้ผู้ใช้เก็บร่างชั่วคราวเพื่อโหลด state ล่าสุดแล้วเปิด Wizard ใหม่เพื่อทบทวนเลขที่เสนอ ใน E2E ร่างเดิมเสนอเลข 1 เมื่ออีก state จองเลข 1 แล้ว ร่างที่คืนเสนอเลข 2 และบันทึกได้หลังยืนยันใหม่

การเพิ่มตอนเรียนแบบ manual ยังใช้เพดาน 500 ตอนเรียนต่อ batch สร้าง stable Section IDs ผ่าน identity service ตอนเรียนทั้งหมดเริ่ม `pending` การแก้ไขตอนเรียนเดิมยังใช้ guard เดิม [ตาราง ขั้น 3 และผู้สอนร่วม](docs/verification/fe016/assignment-table.png) · [ขั้น 4 ก่อนบันทึก](docs/verification/fe016/batch-preview.png) · [ตารางบนจอ 390 พิกเซล](docs/verification/fe016/mobile-assignment-table.png)

## E · นำเข้าแผนการสอน

ปุ่ม **นำเข้าแผนการสอน** อยู่ใกล้ **เปิดตอนเรียนใหม่** เลือกปีการศึกษาและภาคเรียนครั้งเดียวสำหรับทั้งไฟล์

| คอลัมน์ | รูปแบบ |
| --- | --- |
| `courseCode` | ต้องมี เก็บเป็นข้อความ เช่น `00160` ตัดช่องว่างและใช้ normalization เดิม XLSX ที่เก็บรหัสเป็นตัวเลขถูกปฏิเสธ |
| `courseName` | ต้องมีและตรงกับชื่อใน Catalog เมื่อรหัสเดิมมีอยู่ |
| `sectionNumber` | ต้องเป็นจำนวนเต็มบวก ใช้เลขที่ระบุในไฟล์ |
| `primaryTeacherEmail` | ต้องมี ใช้อีเมลของ Teacher profile ที่ active และระบุได้เพียงหนึ่งบัญชี |
| `coTeacherEmails` | เว้นว่างหรือละคอลัมน์ได้ คั่นหลายอีเมลด้วยเครื่องหมายอัฒภาค ผู้สอนต้อง active และไม่ซ้ำกับอาจารย์หลัก |

CSV รองรับ UTF-8 และ BOM XLSX อ่านชีตแรก ขนาดสูงสุด 10 MB และไม่เกิน 500 แถว ตัวอ่าน workbook อ่านค่าเซลล์โดยไม่เรียกใช้ macro หรือคำนวณสูตร ตัวอย่าง CSV และ XLSX ดาวน์โหลดได้จากกล่องนำเข้าและผ่านการตรวจ headers และตัวอักษรศูนย์นำหน้า [ไฟล์ตัวอย่าง XLSX](public/teaching-assignment-template.xlsx)

เมื่อรหัสไม่พบใน Catalog ต้องเลือก **อนุมัติสร้างรายวิชาที่ยังไม่มีในระบบ** และเลือกคณะ จากนั้น preview แสดงว่ารายการใดจะสร้าง Course Master ภาควิชายังเป็นข้อมูลเสริม ผู้สอนที่ไม่พบจะถูกรายงานเป็นปัญหารายแถว รายการ Section ที่ตรงกับข้อมูลอยู่แล้วจะถูกข้ามและคง Teacher assignments, membership และ roster status ทั้งหมด คำสั่งบันทึกผ่าน Course Catalog key เดียวพร้อม Sections และ Offering period derive ตามเดิม

ชุด CSV สังเคราะห์สร้าง 1 Course, 1 Section และข้าม 2 แถว (Section เดิมและแถวซ้ำ) XLSX ชุดถัดไปสร้างอีก 1 Section ในวิชาเดิม ใช้เลข 6/7 ตามไฟล์ นำเข้าซ้ำเพิ่ม 0 Snapshot ของวิชาเดิมเท่ากันทั้งชุด มีทดสอบไฟล์ขัดแย้งและกรณี state เปลี่ยนหลัง preview การเขียนล้มเหลวระหว่าง journal และการกู้ได้เมื่อ reload [CSV ผสมรายการเดิม/ใหม่](docs/verification/fe016/teaching-csv-mixed.png) · [XLSX](docs/verification/fe016/teaching-xlsx-preview.png) · [ข้อขัดแย้ง](docs/verification/fe016/bulk-conflicts.png) · [สรุป Offering](docs/verification/fe016/bulk-offering-summary.png) · [สรุป Section หลังนำเข้า](docs/verification/fe016/bulk-section-summary.png)

## Acceptance matrix

| เกณฑ์ | ผล | หลักฐานที่รัน |
| --- | --- | --- |
| AC-01 | PASS | CSV ผสมสร้าง Student Master 1 คนผ่าน UI |
| AC-02 | PASS | เพิ่ม Student เดิมด้วย ID เดิมและเปรียบเทียบ Master เดิมทั้ง record |
| AC-03 | PASS | import CSV, XLSX และ PDF ซ้ำได้สมาชิกใหม่ 0 |
| AC-04 | PASS | CSV สี่แถว สร้าง Master 1 เพิ่มสมาชิก 2 ข้ามสมาชิกเดิมและแถวซ้ำ |
| AC-05 | PASS | Domain review แยกชื่อ/อีเมลขัดแย้งและ membership ใน Section อื่น |
| AC-06 | PASS | Mock Account ของ Student ใหม่มี registered false และ not_started |
| AC-07 | PASS | ฉีด quota ระหว่างเขียน Course แล้ว reload กู้ทั้ง Master และ roster ก่อน retry |
| AC-08 | PASS | Snapshot เดิมของ Exam ที่ตรึงแล้วเท่ากัน และ snapshot ที่เพิ่งตรึงไม่มี Student ใหม่ |
| AC-09 | PASS | ขอบเขต 31 พ.ค. ถึง 1 มิ.ย. โดยตรวจปี ภาค และกรณีหน้าเปิดอยู่ |
| AC-10 | PASS | ขอบเขต 30 พ.ย. ถึง 1 ธ.ค. โดยปีเดิมและภาคเปลี่ยน |
| AC-11 | PASS | ขอบเขต 31 มี.ค. ถึง 1 เม.ย. ได้ภาคฤดูร้อน |
| AC-12 | PASS | ทดสอบ 31 ธ.ค. ถึง 1 ม.ค. รวม leap-year February |
| AC-13 | PASS | ทดสอบ ISO instants ใน host timezone สามค่าและตรวจ Bangkok defaults ใน Chromium |
| AC-14 | PASS | เลือกปี 2555/2568 ได้และแผนเดิมยังแสดง |
| AC-15 | PASS | ปี 2570 ไม่อยู่ก่อน 1 มิ.ย. และปรากฏเมื่อข้ามวัน |
| AC-16 | PASS | Locator ยืนยันว่าปุ่มตั้งปีและเพิ่มแผนเปิดสอนหายจากหน้า |
| AC-17 | PASS | Legacy manual keys ยังอยู่แต่ไม่ override ปฏิทิน และปีล่วงหน้าที่มีข้อมูลยังเปิดดูได้ |
| AC-18 | PASS | Wizard UI แสดง 4 ขั้น |
| AC-19 | PASS | December/June defaults ในหน้ารายการ, Wizard และ Bulk โดย draft เดิมไม่เปลี่ยน |
| AC-20 | PASS | ค้นอาจารย์ด้วยอีเมล และเลือก active account ที่ตรง |
| AC-21 | PASS | ตารางขั้น 3 มี Course, จำนวน, เลข และผู้สอนร่วม |
| AC-22 | PASS | เพิ่มสองวิชา กันรายการซ้ำ และนำวิชาออกก่อนเพิ่มคืน |
| AC-23 | PASS | เลขหลัง 1/2 คือ 3/4 และ inputs เป็น readonly |
| AC-24 | PASS | จำลองอีก state จองเลข 1 แล้ว restore ร่างมาเสนอเลข 2 ก่อนยืนยันใหม่ |
| AC-25 | PASS | ตั้งผู้สอนร่วมทุกตอนเรียน แล้วแก้เฉพาะตอนเรียนที่ 4 |
| AC-26 | PASS | แสดงปี/ภาค/ผู้สอนหลักเหนือกรอบตารางและบนหน้าตรวจสอบ |
| AC-27 | PASS | จอ 390 px เลื่อนตารางได้ทั้งสองแนว และปุ่มถัดไปยังเห็น |
| AC-28 | PASS | ยืนยันสองวิชา/สามตอนเรียนและตรวจ stable IDs หลัง reload |
| AC-29 | PASS | CSV ผสมสร้าง Course และ Section หลังยินยอมชัดเจน |
| AC-30 | PASS | XLSX จริงเพิ่ม Section เลข 7 โดยคงรหัส 00160 |
| AC-31 | PASS | ดาวน์โหลดทั้งสอง template ตรวจ headers, BOM ของ CSV และชนิดข้อความ/ศูนย์นำหน้าใน XLSX |
| AC-32 | PASS | Domain และ UI ตรวจ Code/Name ทั้ง Catalog และแถวที่ชนกัน |
| AC-33 | PASS | ปิดการยืนยันวิชาที่ไม่รู้จักจนกว่าอนุมัติและเลือก Faculty |
| AC-34 | PASS | แถวที่ไม่มี Teacher หรือ Primary/Co ซ้ำถูกปฏิเสธ |
| AC-35 | PASS | CSV ผสมข้าม Section เดิมและแถวซ้ำ |
| AC-36 | PASS | Section ชนผู้สอนเดิมบล็อกทั้งชุดและ Courses ทั้งชุดเทียบเท่าเดิม |
| AC-37 | PASS | นำเข้า CSV และ XLSX เดิมซ้ำ สร้าง 0 Course และ 0 Section |
| AC-38 | PASS | Section ที่มาจาก bulk คง pending และไม่มี cohorts หรือสมาชิก |
| AC-39 | PASS | Bulk ตรวจ stale, quota, redo replay และ retry ไม่สร้างซ้ำ |
| AC-40 | PASS | Admin นำเข้าได้ ผู้สอนที่ได้รับมอบหมายเห็น pending และ Student ที่เข้าเกณฑ์ลงทะเบียนได้ สิทธิ์สอบไม่มาจาก pending Section |

## Regression และ fingerprint

| คำสั่ง | ผล |
| --- | --- |
| รัน domain scripts ตาม `package.json` ครบ 20 คำสั่ง | 261/261 ผ่าน · 0 fail, 0 skipped |
| `npm.cmd run test:e2e -- e2e/bulkAssignments.spec.ts e2e/teachingAssignment.spec.ts --workers=3` | 13/13 ผ่าน |
| `npm.cmd run test:e2e -- --workers=3` รอบส่งมอบ 1 | 77/77 ผ่าน · 160.7 วินาที |
| `npm.cmd run test:e2e -- --workers=3` รอบส่งมอบ 2 | 77/77 ผ่าน · 169.2 วินาที |
| `npm.cmd run lint`, `npm.cmd run check:persistence`, `npm.cmd run build`, `git diff --check` | ผ่าน |
| `npm.cmd audit`, `npm.cmd audit --omit=dev` | exit 0 ทั้งคู่ · 0 vulnerabilities |

สองรอบส่งมอบใช้ 3 workers, retries 0 และไม่มีกรณีข้าม ทั้งสองรอบเช็ก fingerprint เดียวกันก่อนและหลัง คำสั่ง domain ได้แก่ academic, auth, courses, monitoring, exam-status, demo-time, student-demo, file-preview, archive-preview, final-confirmation, prepared-files, student-navigation, exam-wizard, exam-management, exam-detail, exam-roster, rooms, exam-commands, audit และ persistence

แก้ assertion ที่เคยตั้งปีด้วย setter, คาดว่าปีถัดไปพร้อมวางแผนก่อน 1 มิ.ย., กดปุ่มเพิ่มแผนโดยตรง หรือต้องแก้เลขตอนเรียนใน New Section ตามข้อกำหนดใหม่ ทดสอบการคงแผนเดิม การสร้าง Offering จาก Section และเลข readonly แทน ส่วนชุดตรวจ manual edit, Course/Section collision และ canonical Exam references คงอยู่

รอบทดสอบเฉพาะงานครั้งแรกผ่าน 38/40 เคส โดยพบชุดควบคุมเวลาหยุด animation frame จน Playwright คลิกไม่ได้ และ assertion ของ Exam คาดว่า roster ที่ยังไม่ตรึงต้องคงว่างแม้มีการเปลี่ยนสมาชิก แก้การเดินเวลาใน harness และปรับ assertion ให้ตรวจ snapshot เดิมเท่ากัน ตรวจ field อื่นเท่ากัน และยืนยันว่า snapshot ที่เพิ่งตรึงไม่รวม Student ที่นำเข้าใหม่ คำเตือน Windows line endings, NO_COLOR/FORCE_COLOR และ Vite bundle chunk ยังคงปรากฏใน logs ที่ `%TEMP%\securelab-fe016`

- Frontend `5D63476C5DD278860F9360594AA3B5A9FE96093F07B377985A0E954D713C4DFB` เหมือนกันก่อนและหลังทั้งสองรอบในขอบเขต fingerprint เดิมของ FE-01.5 ตรวจ checksum ของ XLSX template เพิ่มแยกต่างหาก `7A97DFF19AF209EDF267F78DA725D53FE80D57CE199A74D67D35914F6401F6EE`
- Backend `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` ตรง baseline WP21 และไม่มี diff ใน `backend/` การทดสอบใช้ Vite standalone ไม่ได้เริ่มบริการ Backend
- Chromium context แยกที่ `localhost:3000` ยืนยัน HTTP 200, ค่าเริ่มต้นภาคเรียนที่ 2 สำหรับวันที่ทดสอบเดือนธันวาคม, นำเข้าตอนเรียน pending และอาจารย์ที่ได้รับมอบหมายมองเห็นรายวิชาในหน้า Teacher
- ตรวจพอร์ต 3000 เป็น listener ของ Frontend ไม่พบ listener ที่พอร์ต dev 18080/15432 ของ WP21

### ขอบเขตไฟล์

- Calendar และ period ใน `src/utils/` และผู้ใช้งานปีการศึกษากลางใน `src/services/academicState.ts`
- Domain และคำสั่ง persistence ใน `rosterImport.ts`, `sectionRosterImport.ts`, `courseState.ts`, `teachingAssignment.ts`, `teachingImport.ts` และ `src/context/AppContext.tsx`
- UI Admin ใน `CoursesAndSectionsPage.tsx`, `TeachingAssignmentDialog.tsx`, `SectionRosterImportDialog.tsx` และ `TeachingImportDialog.tsx` พร้อม shared `src/components/common/ImportFilePicker.tsx`
- Academic/Course domain tests, Playwright สำหรับการนำเข้าและ regression เดิมใน `e2e/`, เทมเพลต XLSX ใน `public/`, รายงานและภาพหลักฐานใน `docs/verification/fe016/` และการปรับ README/AGENTS ให้ตรง workflow

### ข้อจำกัดและการตรวจรับของเจ้าของ

PDF รับเฉพาะตารางข้อความที่ตัวอ่านเดิมรองรับ แหล่งเวลาของ prototype มาจาก browser จึงขึ้นกับความถูกต้องของนาฬิกาเครื่อง การบันทึกผ่าน browser journal รองรับการกู้การเขียนค้างและตรวจพบ state เปลี่ยนก่อนเขียน แต่มีข้อจำกัดเมื่อใช้งานหลายแท็บพร้อมกัน สถานะ Owner acceptance, owner-browser verification และ production security คือ **NOT_RUN**

เจ้าของสามารถเปิด [Frontend](http://localhost:3000/) เข้า **จัดการรายวิชาและตอนเรียน** แล้วตรวจปี/ภาคที่แสดง ทดสอบเปิดตอนเรียนหลายวิชา ดาวน์โหลด template สำหรับนำเข้าแผน และใช้เมนูของ Section เพื่อนำเข้ารายชื่อผสม จากนั้นตรวจ Student Master และสิทธิ์สอบในบัญชีที่เกี่ยวข้อง

## Mandatory Gates

| Gate | ผล |
| --- | --- |
| `EXISTING_IMPLEMENTATION_REUSED` | YES |
| `STUDENT_MASTER_CREATION_FROM_SECTION_IMPORT_VERIFIED` | YES |
| `EXISTING_STUDENT_IDENTITY_PRESERVED` | YES |
| `DUPLICATE_STUDENT_PREVENTION_VERIFIED` | YES |
| `DUPLICATE_SECTION_MEMBERSHIP_PREVENTION_VERIFIED` | YES |
| `COMBINED_STUDENT_ROSTER_PERSISTENCE_VERIFIED` | YES |
| `HISTORICAL_EXAM_ROSTERS_PRESERVED` | YES |
| `AUTOMATIC_ACADEMIC_CALENDAR_IMPLEMENTED` | YES |
| `JUNE_YEAR_ROLLOVER_VERIFIED` | YES |
| `DECEMBER_SEMESTER_ROLLOVER_VERIFIED` | YES |
| `APRIL_SUMMER_ROLLOVER_VERIFIED` | YES |
| `ASIA_BANGKOK_CALENDAR_BOUNDARIES_VERIFIED` | YES |
| `AUTOMATIC_DEFAULT_PERIOD_VERIFIED` | YES |
| `MANUAL_ACADEMIC_YEAR_SETTINGS_REMOVED` | YES |
| `ADJACENT_ADD_TEACHING_PLAN_ACTION_REMOVED` | YES |
| `HISTORICAL_ACADEMIC_PERIODS_PRESERVED` | YES |
| `FOUR_STEP_WIZARD_VERIFIED` | YES |
| `COMBINED_SPREADSHEET_ASSIGNMENT_STEP_VERIFIED` | YES |
| `AUTOMATIC_READONLY_SECTION_NUMBERS_VERIFIED` | YES |
| `PROMINENT_TEACHING_CONTEXT_HEADER_VERIFIED` | YES |
| `SCROLLABLE_ASSIGNMENT_TABLE_VERIFIED` | YES |
| `COURSE_AND_SECTION_CO_TEACHERS_VERIFIED` | YES |
| `TEACHING_ASSIGNMENT_CSV_IMPORT_VERIFIED` | YES |
| `TEACHING_ASSIGNMENT_XLSX_IMPORT_VERIFIED` | YES |
| `CSV_AND_XLSX_TEMPLATES_VERIFIED` | YES |
| `COURSE_CODE_AND_NAME_VALIDATION_VERIFIED` | YES |
| `EXPLICIT_MISSING_COURSE_CREATION_VERIFIED` | YES |
| `UNKNOWN_TEACHER_REJECTION_VERIFIED` | YES |
| `DUPLICATE_TEACHING_ASSIGNMENT_PREVENTION_VERIFIED` | YES |
| `EXISTING_SECTION_RECORDS_PRESERVED` | YES |
| `BULK_IMPORT_IDEMPOTENCY_VERIFIED` | YES |
| `PENDING_ROSTER_ELIGIBILITY_PROTECTION_VERIFIED` | YES |
| `PERSISTENCE_AND_MIGRATION_VERIFIED` | YES |
| `CROSS_ROLE_COMPATIBILITY_VERIFIED` | YES |
| `ALL_40_FUNCTIONAL_ACCEPTANCE_ITEMS_EXECUTED` | YES |
| `ALL_40_FUNCTIONAL_ACCEPTANCE_ITEMS_PASSED` | YES |
| `FRONTEND_DOMAIN_REGRESSION_PASSED` | YES |
| `TWO_CONSECUTIVE_E2E_RUNS_PASSED` | YES |
| `FRONTEND_BUILD_PASSED` | YES |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES |
| `FE01_6_TECHNICAL_ACCEPTANCE_RECOMMENDED` | YES |
| `OWNER_FE01_6_ACCEPTANCE` | NOT_RUN |

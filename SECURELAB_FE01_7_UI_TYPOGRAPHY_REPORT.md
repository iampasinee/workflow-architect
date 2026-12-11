# SecureLab FE-01.7 — Course Management UI และ Typography

ตรวจวันที่ 4 ธันวาคม 2569 ตามเวลา Asia/Bangkok

## สรุปงาน

ปรับหน้าจัดการรายวิชาและตอนเรียนให้มีส่วนหัวกะทัดรัด และลดขั้นตอนเปิดตอนเรียนจากสี่เหลือสามขั้น ร่างยังใช้ `TeachingAssignmentInput` และยืนยันผ่าน `saveTeachingAssignment` เดิม ตั้ง Sarabun และ IBM Plex Mono จาก WOFF2 ที่เสิร์ฟพร้อม Frontend โดยใช้ Noto Sans Thai เป็น fallback

## การตรวจ Repository และภาพอ้างอิง

ฐานก่อนแก้ใช้ Google Fonts จาก `index.html` ผ่านเครือข่ายภายนอก และตั้ง Noto Sans Thai/Inter ใน `src/index.css` ส่วน Wizard แยกปี/เทอมกับ Primary Teacher คนละขั้น ส่วนหัวและแถบค้นหามีปุ่มเปิด Dialog ซ้ำกัน ตรวจ `App.tsx`, `main.tsx`, Modal, ตัวเลือกปี/เทอม, Dialog นำเข้าทั้งสามแบบ, ตารางเดิม, services และ Playwright ก่อนแก้ ตรวจร่วมกับ AGENTS, README, บันทึก FE-01 และรายงาน FE-01.6 ทั้งสองฉบับ

เอกสารแนบอธิบายส่วนหัวและ Wizard ชัดเจน โฟลเดอร์เอกสารแนบมี `Pasted text.txt` เพียงไฟล์เดียว จึงประเมินส่วนหัวและ Wizard จากข้อกำหนดที่เขียนไว้ และบันทึกผลเทียบไฟล์ภาพอ้างอิงโดยตรงเป็น NOT_RUN

| หลักฐาน | ก่อน | หลัง |
| --- | --- | --- |
| ส่วนหัว | [หน้า Course Management](docs/verification/fe017/before-course-header.png) | [1440px](docs/verification/fe017/after-header-1440.png) · [390px](docs/verification/fe017/after-header-390.png) |
| Wizard | [Stepper สี่ขั้น](docs/verification/fe017/before-wizard.png) | [Stepper สามขั้น](docs/verification/fe017/after-wizard-1440.png) · [มือถือ](docs/verification/fe017/after-wizard-390.png) |
| ตารางและ Review | — | [ตาราง Desktop](docs/verification/fe017/after-table-1440.png) · [ตารางมือถือ](docs/verification/fe017/after-table-390.png) · [Review](docs/verification/fe017/after-review-1440.png) |

## ส่วนหัวและ Workflow สามขั้น

ส่วนหัวใช้ไอคอนหนังสือ และเรียงปุ่ม **นำเข้าแผนเปิดสอน (.csv / .xlsx)** สีเขียว, **เพิ่มรายวิชา** สีกลาง, และ **เปิดตอนเรียนใหม่** สีน้ำเงิน คงปุ่ม **นำเข้ารายวิชา** ใน Course Catalog และ action เฉพาะตอนเรียนในเมนูของแถวนั้น

1. **ภาคการศึกษา** รวมปี พ.ศ. เทอม และ Primary Teacher ที่ค้นหาด้วยชื่อ อีเมล หรือรหัสเดิม ค่าเริ่มต้นอิงปฏิทิน Bangkok และตรวจความพร้อมก่อนเดินหน้า
2. **ตารางรายวิชาและตอนเรียน** แยกบริบทปี/เทอมและชื่อผู้สอนเหนือพื้นที่ตาราง ค้นจาก Catalog เดิม เพิ่มได้หลายรายวิชา เลือกซ้ำไม่ได้ และแสดงสถานะพบวิชาหลังเลือกวิชาที่เปิดใช้งาน คอลัมน์ A แสดงรหัสกับชื่อ คอลัมน์ B ใช้ช่องจำนวนและป้ายเลขตอนเรียนอ่านอย่างเดียว คอลัมน์ C ใช้ตัวเลือก Co-Teacher เฉพาะตอน พร้อมตัวเลือกใช้ชุดผู้สอนร่วมกับทุกตอนของวิชานั้น
3. **ตรวจสอบและยืนยัน** แสดงผลรวม รายวิชา เลขตอนเรียน ผู้สอนร่วม และสถานะรอจัดรายชื่อ ย้อนกลับไปแก้ได้ ยืนยันผ่านคำสั่งเดิม และต้องตรวจใหม่เมื่อหมายเลขเปลี่ยนจากร่างที่เคยตรวจ

ตารางใช้ sticky header และเลื่อนภายในทั้งสองแกนตามพื้นที่ หน้าต่าง Step 1 ใช้ขนาดเล็กกว่าสองขั้นที่มีตาราง Footer อยู่ในขอบเขต Modal โครงร่างข้อมูล ลำดับเลขต่อจากเลขสูงสุด ขีดจำกัด 500 ตอนต่อชุด Co-Teacher ID, journal, roster และ stale recovery ใช้กฎเดิม

## Typography และการโหลดฟอนต์

| บริเวณ | ขนาดและน้ำหนัก |
| --- | --- |
| Body | 16px, line-height 1.6 และ regular 400 |
| ข้อความ ตาราง และฟอร์มทั่วไป | 12–14px ป้ายเน้น 500 หัวตารางและปุ่ม 600 |
| คำอธิบายรองและสถานะ | 10–11px รวม token `text-caption` 11px |
| Card และ Modal | 16–18px, 600 |
| หัวข้อหน้าหลัก | 20–24px, 700 |
| บริบทการสอน | 24–30px, 700 |
| Landing | 30–48px, 700 โดย Browser วัด 30 และ 36px ตาม viewport |
| รหัส โค้ด และตัวเลข | IBM Plex Mono 400–600 พร้อม fallback Sarabun และ system mono |

`font-sans` เรียง Sarabun, Noto Sans Thai, ระบบ Apple, Segoe UI, Roboto และ sans-serif ส่วน `font-mono` ใช้ IBM Plex Mono ก่อน Sarabun และ system mono ใช้ monospace ที่ตัวรหัส เช่น Student Code, Course Code, Class Group, หมายเลขเครื่องและตัวเลขสถิติ คงคำอธิบายภาษาไทยและชื่อที่อยู่ร่วมกันเป็น sans serif หัวข้อย่อยและปุ่มเด่นบางจุดยังใช้ขนาดตามบทบาทของ UI

| ฟอนต์ | แหล่งและชุดที่เก็บ | ใบอนุญาต |
| --- | --- | --- |
| Sarabun | Google Fonts v17 ผ่าน Fontsource 5.3.0, Thai และ Latin ที่ 400/500/600/700 | [OFL 1.1 ในโปรเจกต์](public/fonts/sarabun-OFL.txt) · [ต้นทาง Google Fonts](https://github.com/google/fonts/blob/main/ofl/sarabun/OFL.txt) · [Sarabun Project](https://github.com/cadsondemak/Sarabun) |
| IBM Plex Mono | Google Fonts v20 ผ่าน Fontsource 5.3.0, Latin ที่ 400/500/600 | [OFL 1.1 ในโปรเจกต์](public/fonts/ibmplexmono-OFL.txt) · [ต้นทาง Google Fonts](https://github.com/google/fonts/blob/main/ofl/ibmplexmono/OFL.txt) · [IBM Plex](https://github.com/IBM/plex) |
| Noto Sans Thai | Google Fonts v29 ผ่าน Fontsource Variable 5.3.0, Thai และ Latin ที่ 100–900 | [OFL 1.1 ในโปรเจกต์](public/fonts/notosansthai-OFL.txt) · [ต้นทาง Google Fonts](https://github.com/google/fonts/blob/main/ofl/notosansthai/OFL.txt) · [Noto Thai](https://github.com/notofonts/thai) |

ใช้ WOFF2 จากแพ็กเกจ Fontsource เพราะการดึงไฟล์จาก `fonts.gstatic.com` โดยตรงพบ TLS handshake failure ในเครื่องนี้ ตรวจ `metadata.json`, ผู้ถือลิขสิทธิ์และ OFL 1.1 เทียบกับต้นทาง เก็บเฉพาะไฟล์ฟอนต์กับใบอนุญาต โครงการไม่ต้องเพิ่ม dependency หรือร้องขอ Fontsource ที่ runtime

Chromium ปิดทางออก HTTP(S) ภายนอก บันทึก `FontFaceSet`, HTTP status กับ MIME ของ WOFF2 และ glyph count ผ่าน CDP ที่หัวข้อภาษาไทย ชื่อวิชาภาษาอังกฤษ Course Code และตัวเลขสถิติ ผลนี้ครอบคลุมการใช้ฟอนต์ใน LAN [หลักฐาน runtime](docs/verification/fe017/font-runtime.json)

## การตรวจหน้าจอและ Responsive

| บทบาท | พื้นผิวที่ตรวจ |
| --- | --- |
| Public | Landing, Login, Student และ Teacher Registration ถึงหน้าข้อมูลตามบทบาท |
| Admin | Dashboard, Student/Teacher/Administrator Management, โครงสร้างคณะ, Catalog, Offering, Section, Wizard, นำเข้า Student/Course/Teaching Plan, ห้องและเครื่อง, ใบหน้า, ความปลอดภัย, Audit และ Profile |
| Teacher | Dashboard, รายวิชา, จัดการสอบ, สร้างการสอบ, ติดตามสอบ และคลังคำตอบ |
| Student | ยืนยันใบหน้า ข้อมูลรายวิชา/รอบสอบพร้อมกติกา Exam Session, เตรียมไฟล์, ยืนยันส่ง และใบรับผล ST7 |

ตรวจตำแหน่งส่วนหัว ปุ่มและการตัดบรรทัด modal ขอบเขตตาราง footer และหัวตารางที่ 1920, 1440, 1280, 1024, 768 และ 390px ทุกขนาดมีภาพส่วนหัวและ Step 2 บันทึกผลตรวจ 33 พื้นผิวที่ 1440/390px รวมทั้งผลเปิดเมนูของ Section บนมือถือ เปิด Import Dialog และตรวจข้อมูลยาวในตาราง [ภาพทั้งหมด](docs/verification/fe017/) · [ผลวัดหน้าต่าง ๆ](docs/verification/fe017/role-layout-runtime.json) · [ผลตรวจข้อมูลยาว](docs/verification/fe017/long-content-runtime.json)

`App.tsx` มี Student Flow แบบ ST1–ST7 และหน้ากติกาที่แสดงข้อมูลรายวิชาและรอบสอบ ไม่มี Dashboard, History หรือ Profile แยกสำหรับ Student ให้ตรวจใน revision นี้ ใช้ Chromium context ใหม่และ mock fixtures สำหรับการตรวจครั้งนี้

## Functional Acceptance

| ID | ผล | หลักฐาน |
| --- | --- | --- |
| AC-01 | NOT_RUN | ส่วนหัวตรงกับรายละเอียดที่เขียนไว้ หลักฐานเป็นภาพก่อนและหลังจากระบบเอง ขาดไฟล์ภาพอ้างอิงทั้งสองสำหรับเทียบโดยตรง |
| AC-02 | PASS | E2E เปิด Teaching Import, Add Course และ Open New Section จากส่วนหัว |
| AC-03 | PASS | Course Layout ตรวจลำดับปุ่มและขอบเขตคอนเทนเนอร์ครบหกขนาด |
| AC-04 | PASS | Course Import E2E ดาวน์โหลดเทมเพลตและนำเข้า CSV |
| AC-05 | PASS | Browser นับสามขั้นและตรวจชื่อปุ่มเดินหน้า |
| AC-06 | PASS | Step 1 มีปี เทอม และการค้นหาอาจารย์หลักพร้อมกัน |
| AC-07 | PASS | Calendar test ข้ามขอบเขต Bangkok ทั้งสามวัน และ Browser ค่าเริ่มต้น 2569/2 วันที่ 4 ธันวาคม 2569 |
| AC-08 | PASS | ค้นหาด้วยอีเมลและเลือก canonical Teacher ที่เปิดใช้งาน |
| AC-09 | PASS | ตรวจตารางห้าคอลัมน์ หัวตารางติดด้านบน และภาพ Step 2 |
| AC-10 | PASS | Teaching Assignment E2E เพิ่ม ลบ และเพิ่มรายวิชากลับเข้าไป |
| AC-11 | PASS | ค้นรายวิชาตามชื่อและรหัส ปุ่มเลือกรายวิชาซ้ำถูกปิด |
| AC-12 | PASS | ตั้งจำนวนและตรวจเลข 3, 4 เมื่อเลข 1, 2 มีอยู่แล้ว ค่าเลขแก้ไม่ได้ |
| AC-13 | PASS | ตรวจการใช้ผู้สอนร่วมทุกตอนและปรับเฉพาะตอนใน E2E |
| AC-14 | PASS | Step 2 และ 3 แสดงปี เทอม และชื่อ Primary Teacher เดียวกัน |
| AC-15 | PASS | ทดสอบ 20 ตอนเรียน เลื่อนในตาราง หัวตารางติดที่เดิมและ footer อยู่ใน viewport |
| AC-16 | PASS | ย้อนจาก Review ไปตารางและ Step 1 ตรวจจำนวนและอาจารย์เดิม |
| AC-17 | PASS | Review แสดงจำนวน วิชา เลขตอนเรียน ผู้สอนร่วม และสถานะรายชื่อ |
| AC-18 | PASS | ยืนยันและตรวจ stable IDs, Course Offering และ pending Section ที่บันทึกจริง |
| AC-19 | PASS | อ่าน securelab_courses ก่อนและหลังยกเลิกแล้วได้ค่าเดิม |
| AC-20 | PASS | ทดสอบ stale draft, recompute/review และป้องกันบันทึกบางส่วน |
| AC-21 | PASS | ตรวจ canonical font-sans และ computed style |
| AC-22 | PASS | Chromium CDP พบ glyph ของ Sarabun ทั้งหัวข้อไทยและชื่อวิชาอังกฤษ |
| AC-23 | PASS | Chromium CDP พบ glyph ของ IBM Plex Mono ใน Course Code และตัวเลขสถิติ |
| AC-24 | PASS | Browser ตรวจ Student Code, Course Code และชิ้นส่วนตัวเลขของหน้ารับรองส่งไฟล์ |
| AC-25 | PASS | Browser วัด body 16px และ line-height 25.6px |
| AC-26 | PASS | วัดแถวตารางและฟอร์ม Wizard ที่ 12–14px และข้อความรอง 11px |
| AC-27 | PASS | ตัวอย่าง Page 20–24px, Modal 18px, Card 16–18px และบริบทการสอน 24–30px |
| AC-28 | PASS | Landing heading 30px บนมือถือและ 36px บน Desktop |
| AC-29 | PASS | ตรวจการสืบทอด Sarabun ที่ฟอร์ม เมนู Dialog และ Toast ในหน้าตัวอย่าง |
| AC-30 | PASS | Body FontFaceSet และ network log ยืนยัน WOFF2 จาก same origin |
| AC-31 | PASS | Playwright route ปฏิเสธ HTTP(S) ภายนอกขณะตรวจฟอนต์และ glyph จริง |
| AC-32 | PASS | ตรวจขอบเขตหน้า ตาราง เลขนักศึกษา อีเมล ชื่อวิชายาว และเมนูแถวที่ 390px |
| AC-33 | PASS | ตรวจ 33 จุดต่อ viewport ที่ 1440 และ 390px ใน Public, Admin, Teacher และ Student |
| AC-34 | PASS | Course CSV, Teaching Plan CSV/XLSX, Section roster และ migration E2E |
| AC-35 | PASS | Student Master CSV/XLSX/PDF, identity, Section roster และ eligibility |
| AC-36 | PASS | ทดสอบ Historical Exam snapshot, legacy migration และ journal recovery |
| AC-37 | PASS | HTTP 200 ที่ :3000 และ workflow ทั้งสามบทบาทเมื่อพอร์ต WP21 ไม่มี listener |
| AC-38 | PASS | Backend fingerprint ตรงค่า FE-01.6 และ WP21 |

## Regression และคำสั่งที่รัน

ทดสอบ Domain 20 scripts ผ่าน 261/261 โดยมี failure และ skipped เท่ากับ 0 ทุกคำสั่งออกด้วยรหัส 0

| คำสั่ง | ผ่าน | Fail | Skip | Exit |
| --- | ---: | ---: | ---: | ---: |
| `npm.cmd run test:academic` | 29 | 0 | 0 | 0 |
| `npm.cmd run test:auth` | 23 | 0 | 0 | 0 |
| `npm.cmd run test:courses` | 59 | 0 | 0 | 0 |
| `npm.cmd run test:monitoring` | 13 | 0 | 0 | 0 |
| `npm.cmd run test:exam-status` | 5 | 0 | 0 | 0 |
| `npm.cmd run test:demo-time` | 5 | 0 | 0 | 0 |
| `npm.cmd run test:student-demo` | 4 | 0 | 0 | 0 |
| `npm.cmd run test:file-preview` | 11 | 0 | 0 | 0 |
| `npm.cmd run test:archive-preview` | 9 | 0 | 0 | 0 |
| `npm.cmd run test:final-confirmation` | 2 | 0 | 0 | 0 |
| `npm.cmd run test:prepared-files` | 3 | 0 | 0 | 0 |
| `npm.cmd run test:student-navigation` | 3 | 0 | 0 | 0 |
| `npm.cmd run test:exam-wizard` | 18 | 0 | 0 | 0 |
| `npm.cmd run test:exam-management` | 12 | 0 | 0 | 0 |
| `npm.cmd run test:exam-detail` | 6 | 0 | 0 | 0 |
| `npm.cmd run test:exam-roster` | 9 | 0 | 0 | 0 |
| `npm.cmd run test:rooms` | 28 | 0 | 0 | 0 |
| `npm.cmd run test:exam-commands` | 8 | 0 | 0 | 0 |
| `npm.cmd run test:audit` | 2 | 0 | 0 | 0 |
| `npm.cmd run test:persistence` | 12 | 0 | 0 | 0 |

| คำสั่ง | รอบ | ผล | Fail | Skip | Retry | Exit |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| `npm.cmd run test:e2e -- --workers=4 --reporter=list,json` | 1 | 79/79 ผ่าน (177 วินาที) | 0 | 0 | 0 | 0 |
| `npm.cmd run test:e2e -- --workers=4 --reporter=list,json` | 2 | 79/79 ผ่าน (188 วินาที) | 0 | 0 | 0 | 0 |
| `npm.cmd run lint` | TypeScript | PASS | — | — | — | 0 |
| `npm.cmd run check:persistence` | Strict persistence | PASS | — | — | — | 0 |
| `npm.cmd run build` | Vite production | PASS | — | — | — | 0 |
| `npm.cmd audit` | Full | 0 vulnerabilities | — | — | — | 0 |
| `npm.cmd audit --omit=dev` | Production deps | 0 vulnerabilities | — | — | — | 0 |
| `git diff --check` | Working tree | PASS | — | — | — | 0 |

ยืนยันผลด้วย `npm.cmd run test:e2e -- --workers=4 --reporter=list,json` สองรอบตามลำดับ พร้อม checksum ก่อนและหลังทุกรอบ ชุด 77 เคสของ FE-01.6 ยังอยู่ครบ เพิ่ม Course Layout และ Chromium Typography อย่างละหนึ่งเคส ตัวเลือกปุ่มและจำนวนขั้นปรับตาม UI สามขั้น ส่วน assertions ของเลขตอนเรียน ผู้สอนร่วม การบันทึกร่าง ข้อมูลค้าง และ recovery คงอยู่ รอบ focused เดิม 23/23 ใช้ประกอบการวิเคราะห์

Vite รายงาน warning เดิมเรื่อง chunk หลัง minify เกิน 500 kB Playwright แสดงคำเตือนลำดับความสำคัญ `NO_COLOR` และ `FORCE_COLOR` ในบางรอบ การทดลองเรียก script headed พร้อม focused suite พบพอร์ต test 43121 ถูกใช้อยู่ จึงใช้การรันเต็มแบบลำดับทีละชุด รอบทดสอบระหว่างแก้ UI และฟอนต์ไม่ถูกนับเป็นรอบส่งมอบ

## Build และ Font Asset Inventory

| ขนาดดิบ | ก่อน (bytes) | หลัง (bytes) | ผลต่าง |
| --- | ---: | ---: | ---: |
| `dist/` ทั้งหมด | 3,216,593 | 3,426,229 | +209,636 |
| `index.html` | 2,197 | 1,829 | −368 |
| CSS | 83,580 | 88,273 | +4,693 |
| Course และ Section chunk | 83,253 | 86,362 | +3,109 |
| WOFF2 และ OFL | 0 | 201,979 | +201,979 |

WOFF2 มี 13 ไฟล์ รวม 188,756 bytes และ OFL มี 3 ไฟล์ รวม 13,223 bytes ในการทดสอบแบบบังคับโหลด Thai/Latin และ weights Chromium ขอ 12 ไฟล์จาก origin เดียว ทุกไฟล์ตอบ HTTP 200 และ MIME `font/woff2` ไม่พบ font decoding, MIME หรือ CORS error การโหลดจริงขึ้นกับ glyph และน้ำหนักที่หน้าจอใช้

| ไฟล์ใน `public/fonts/` | Bytes | SHA-256 |
| --- | ---: | --- |
| `ibm-plex-mono-latin-400-normal.woff2` | 14,708 | `08949F728DC52D528E69B1667D15C89A5686A4EE9A296FF90983985F99C380F7` |
| `ibm-plex-mono-latin-500-normal.woff2` | 14,888 | `01D285447409C8A588692162439A038B8CBD7871309EE20267B0D2D91C6E8E22` |
| `ibm-plex-mono-latin-600-normal.woff2` | 15,620 | `0D1F0B8D0722224E32E9F28261BDC86C79115BE73444AE5ECEB73976A1BCDF83` |
| `ibmplexmono-OFL.txt` | 4,456 | `7E6B2818EDBD8F6A01AE80641CC8F16A51080D08FB4E532BE3A0B6F74ADB07DA` |
| `noto-sans-thai-latin-wght-normal.woff2` | 30,748 | `1A66F268C8D76575807979309CBBAC3AFF7B61919F59EA19FDC821D92FB407F3` |
| `noto-sans-thai-thai-wght-normal.woff2` | 26,924 | `1F5A173641BBCB3CA4FB0A986858B6B07F8CD5DD2ED61236B40548C7A3C7292F` |
| `notosansthai-OFL.txt` | 4,380 | `2E98FD23A52D253DB8612CD5942C8F2FF4111B21D2367050FDCA91D8CCC374A0` |
| `sarabun-latin-400-normal.woff2` | 11,396 | `04548534510686923239AEDA26DD40FA57BF6CC55166204EF52B483BCF9E4228` |
| `sarabun-latin-500-normal.woff2` | 11,704 | `80C1649BBFAC337DF5DE4E3425EAB4DFC003AA6E60AD86764F0F8FC2F12A2C94` |
| `sarabun-latin-600-normal.woff2` | 11,720 | `F7CE52775A10EA90309B40BF081C4ED53C173CEA99DDF14EEF003493376F8591` |
| `sarabun-latin-700-normal.woff2` | 11,596 | `B7E814F0F8A07648C77837917FF896C819D44ED4688A83F49B9CB29FDF7898FB` |
| `sarabun-OFL.txt` | 4,387 | `B26CAE1321380296BA8311B632A397D5EAC11B47197F9D0AA0B9310F1531AD60` |
| `sarabun-thai-400-normal.woff2` | 9,868 | `444CCFFFC6E9201B86993A233A42481BEE7FE485FE5F330D956F22356249B392` |
| `sarabun-thai-500-normal.woff2` | 9,900 | `0EF473CFF022A55FBDCDE6FD1F6387DAF5E3B4E05F27F140F668DD24F1BB6B55` |
| `sarabun-thai-600-normal.woff2` | 9,872 | `5F2B031BAB773053D48352FD5B8FCE67A556B88AEBD183AEF86C8FE4E7388311` |
| `sarabun-thai-700-normal.woff2` | 9,812 | `1CA031C8D598E7435F653E44F592FE0AC64E9E402066719FE061FDFE833CCA1E` |

## ไฟล์ที่เปลี่ยนใน FE-01.7

- ส่วนหัวและ Wizard ใน `src/components/admin/CoursesAndSectionsPage.tsx`, `TeachingAssignmentDialog.tsx` และ `AcademicPeriodFields.tsx`
- ฟอนต์ร่วมใน `src/index.css`, `index.html` และ `public/fonts/`
- ปรับ hierarchy ของหัวข้อหรือ style ของรหัสที่พบจากการตรวจใน `AdminDashboard.tsx`, `FacultiesAndGroupsPage.tsx`, `StudentManagement.tsx`, `StudentGroupManager.tsx`, `MockRegistrationFlow.tsx` และ `ExamSessionView.tsx`
- ปรับ locator และการเดิน Wizard ใน `e2e/bulkAssignments.spec.ts`, `closure.spec.ts`, `teachingAssignment.spec.ts` และ `teachingAssignmentSupport.ts` เพิ่ม `courseLayout.spec.ts` กับ `typography.spec.ts`
- ปรับ `README.md`, `AGENTS.md`, `SECURELAB_FE01_PROGRESS.md` และเพิ่มหลักฐานใน `docs/verification/fe017/` เก็บ working tree ของ FE-01.6 และรายงานเดิมไว้

## Standalone และ Backend Isolation

| ขอบเขต | Fingerprint ก่อน | Fingerprint ที่ส่งมอบ |
| --- | --- | --- |
| Frontend | `5D63476C5DD278860F9360594AA3B5A9FE96093F07B377985A0E954D713C4DFB` | `EA2C0682D03F2B6DA891125BC9C7E4B13411642E00F756162BDCA7AB5E9E4280` |
| Backend WP21 | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` |

Frontend เปิดบน `localhost:3000` และตอบ HTTP 200 ส่วนพอร์ต FastAPI 18080 และ PostgreSQL 15432 ไม่มี listener ขณะตรวจ Docker Engine ไม่พร้อมเชื่อมต่อ การตรวจสถานะ WP21 ในรอบนี้อิง listener และ fingerprint ไม่มีการเปิดบริการ Backend หรือแก้ source, schema, dependency, WP22–WP26 หรือ BP06A

## Mandatory Acceptance Gates

| Gate | ผล |
| --- | --- |
| `COURSE_MANAGEMENT_HEADER_REFINED` | YES |
| `VISUAL_REFERENCE_LAYOUT_VERIFIED` | NOT_RUN |
| `EXISTING_HEADER_ACTIONS_PRESERVED` | YES |
| `THREE_STEP_WIZARD_VERIFIED` | YES |
| `PERIOD_AND_PRIMARY_TEACHER_COMBINED` | YES |
| `SPREADSHEET_ASSIGNMENT_TABLE_VERIFIED` | YES |
| `PROMINENT_TEACHING_CONTEXT_VERIFIED` | YES |
| `INTERNAL_TABLE_SCROLL_VERIFIED` | YES |
| `EXISTING_CO_TEACHER_CAPABILITIES_PRESERVED` | YES |
| `AUTOMATIC_SECTION_NUMBERING_PRESERVED` | YES |
| `WIZARD_DRAFT_PRESERVATION_VERIFIED` | YES |
| `GLOBAL_SARABUN_FONT_VERIFIED` | YES |
| `GLOBAL_IBM_PLEX_MONO_FONT_VERIFIED` | YES |
| `THAI_AND_ENGLISH_TYPOGRAPHY_VERIFIED` | YES |
| `APPROVED_TYPOGRAPHY_SCALE_VERIFIED` | YES |
| `FONT_LICENSES_VERIFIED` | YES |
| `SELF_HOSTED_FONT_LOADING_VERIFIED` | YES |
| `FONT_LOADING_WITHOUT_EXTERNAL_NETWORK_VERIFIED` | YES |
| `GLOBAL_ROLE_TYPOGRAPHY_VERIFIED` | YES |
| `RESPONSIVE_LAYOUT_VERIFIED` | YES |
| `EXISTING_FE016_BUSINESS_RULES_PRESERVED` | YES |
| `ALL_38_FUNCTIONAL_ACCEPTANCE_ITEMS_EXECUTED` | NO |
| `ALL_38_FUNCTIONAL_ACCEPTANCE_ITEMS_PASSED` | NO |
| `FRONTEND_DOMAIN_REGRESSION_PASSED` | YES |
| `TWO_CONSECUTIVE_E2E_RUNS_PASSED` | YES |
| `FRONTEND_BUILD_PASSED` | YES |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES |
| `FE01_7_TECHNICAL_ACCEPTANCE_RECOMMENDED` | NO |
| `OWNER_FE01_7_ACCEPTANCE` | NOT_RUN |

ผล Functional Acceptance ผ่าน 37 รายการ และ AC-01 อยู่ที่ NOT_RUN สำหรับการเทียบกับไฟล์ภาพเจ้าของ จึงยังไม่แนะนำปิด Technical Acceptance ครบทุก gate การตรวจ fault ของ Browser เจ้าของ, การรับรองระบบ Offline ทั้งระบบ, การทดสอบ BP06A ที่ runtime และ Production Security อยู่นอกหลักฐานการตรวจรอบนี้

## ขั้นตอนสำหรับเจ้าของตรวจรับ

เปิด [SecureLab](http://localhost:3000/) ในบริบททดสอบ เลือกผู้ดูแลระบบและเปิด **จัดการรายวิชาและตอนเรียน** ตรวจส่วนหัวกับภาพอ้างอิงของเจ้าของ จากนั้นเปิด **เปิดตอนเรียนใหม่** เลือกภาคการศึกษากับอาจารย์หลัก เพิ่มรายวิชา กำหนดจำนวนตอนและผู้สอนร่วม แล้วเปรียบเทียบหน้าตรวจสอบก่อนกดยืนยัน หากต้องการตรวจเฉพาะการนำทาง ให้กดยกเลิกจาก Review ผลที่คาดคือ Catalog และ Section คงค่าเดิม

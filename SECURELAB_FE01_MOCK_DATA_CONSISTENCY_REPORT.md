# SecureLab FE-01 — ความสอดคล้องของข้อมูลจำลอง

## ก่อนและหลัง

| ขอบเขต | ก่อน FE-01 | หลัง FE-01 สำหรับ fresh demo |
| --- | --- | --- |
| Student Master | รหัสตัวอย่างบางรายการขึ้นต้นด้วย 64 หรือ 66 ขณะที่ cohort เป็นปี 2567 หรือ 2568 อีเมลใช้โดเมนเดโมคนละรูปแบบกับ Mock Login | ใช้รหัสและอีเมลมหาวิทยาลัยสังเคราะห์แบบตรงกันทุก Student เก็บ `admissionYear` แยก และคำนวณชั้นปีจากปีการศึกษากลาง |
| ตัวตนของ demo | `auth_student_new` ใช้อีเมลตัวอย่างปี 67 แต่ `std_0001` ยังใช้รหัสปี 64 และฟอร์มลงทะเบียนแก้ Master ได้ | `std_0001` ใช้ `6701011500167` ตามบัญชีเดโมเดิม ส่วน `std_0002` ใช้ `6710123457` ตาม cohort พร้อมคง auth ID และ Student ID |
| โครงสร้างวิชาการ | มีภาควิชาและสาขาเดโมอื่น และชื่อ INE/INET คลาดจากชุดที่ต้องการ | คณะและภาควิชา IT อย่างละหนึ่ง มีสาขา IT, ITI, INE, INET, ITT ตามชื่อที่อนุมัติ `FAC01` เป็นรหัสภายในตัวอย่าง |
| นักศึกษา/อาจารย์ที่อ้างอิงภาควิชาเดิม | `std_0003` และ `tch_0002` อ้างอิงภาควิชาวิทยาการคอมพิวเตอร์ | ใน fresh demo เท่านั้น `std_0003` อยู่ IT ปี 2568 กลุ่ม `group_005` และ `tch_0002` สังกัดภาควิชา IT การมอบหมายสอนเดิมใช้ Teacher ID เดิม |
| Course และ Section | Ownership ของ fresh Course ใช้ชื่ออังกฤษ legacy และได้ ID จาก fallback มี `studentCount` ตัวอย่างคงที่ | กำหนด Faculty/Department IDs ใน fresh Course, ใช้ปี พ.ศ. และใช้ roster count ที่คำนวณจาก Student/Section |
| บัญชีและใบหน้า | หน้า Admin อิง URL รูปอ้างอิงบางจุด Dashboard แสดงจำนวนนักศึกษาทั้งหมดเป็นผู้ลงทะเบียน | สถานะลงทะเบียนและใบหน้าจำลองของหน้า Student Management มาจาก Mock Account แยกจากสถานะ Master และรูปเดโมใน flow การสอบ |
| ข้อมูลการสอบ | มี historical filenames, violation ข้อมูลอ้างอิง และการจัดที่นั่งจำลอง | เก็บชื่อไฟล์เดิมไว้เป็นหลักฐาน ไม่เปลี่ยน Exam, Student, Room หรือ submission IDs ในประวัติ |

## กติกาและการเก็บข้อมูลเดิม

- ชุด Student ใหม่มี 22 Master records ใช้ internal IDs เดิมทั้งหมด ตัวอย่างที่อยู่ cohort เดิมใช้รหัสสังเคราะห์ prefix ตามปีที่เข้าศึกษาของ cohort ส่วน `std_0003` ใช้ group เดโม IT ในชุดใหม่ ค่า Student Code เป็น string และคงเลขศูนย์นำหน้าเมื่ออยู่ใน CSV/XLSX text cell
- Mock Account เดโมที่ลงทะเบียนแล้วเชื่อมกับ `std_0002` และมีสถานะ `verified_mock` ตัวอย่าง unregistered และ suspended ยังคงมีให้ตรวจ โดยมีบัญชีจำลองสำหรับกรณีไม่มี Student Master แยกเพื่อทดสอบการปฏิเสธ
- ข้อมูลที่บันทึกไว้ก่อน FE-01 ใช้ stable ID และค่าที่เก็บไว้เดิม Legacy hierarchy และ alias ยังใช้เพื่ออ่านประวัติ การแปลงข้อมูลเดโมเดิมให้เหมือน fresh seed ทำได้เมื่อเจ้าของยืนยัน mapping หรือแก้ Master รายคน หาก Student เก่าใช้อีเมลนอกโดเมนหรืออีเมลกับรหัสไม่ตรง ให้ Admin ตรวจและแก้ก่อนลงทะเบียน
- เก็บ `studentCount` เก่าไว้เฉพาะ legacy compatibility ของตัวระบุ seed CS301 ที่ยังไม่ถูกแก้ และทดสอบ fixture นั้นแยกจาก fresh Course
- Fixture ทดสอบ Section หมายเลขซ้ำ, missing canonical reference, stale state และ storage corruption ยังคงแยกจาก seed ปกติ ชื่อไฟล์ส่งเก่าที่มีเลข 64 อยู่ในประวัติการส่งเป็นข้อมูลตัวอย่างที่ต้องคงค่า ไม่ได้ใช้ระบุตัวตน
- Floor 4, Room/Seat/Computer catalog, demo audit payloads และ violation fixtures ใช้โมเดลเดิม งานนี้ตรวจ foreign references ของ Exam, Seat, Submission และ Violation ใน seed และใช้ room regression เดิม ส่วนข้อความตัวอย่างที่จำลองสุขภาพโครงสร้างพื้นฐานอยู่นอกตัวชี้วัดวิชาการของ FE-01

แหล่งอ้างอิง [ข้อมูลตัวอย่าง](src/data/initialData.ts) · [สคีมาวิชาการ](src/services/academicState.ts) · [Legacy hierarchy lookup](src/data/academicStructure.ts) · [Mock Account](src/services/authState.ts) · [ข้อกำหนด Student Master](src/services/studentMaster.ts) · [รายงานทดสอบและตรวจรับ](SECURELAB_FE01_ADMIN_ACADEMIC_STUDENT_REPORT.md)

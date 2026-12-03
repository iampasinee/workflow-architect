# SecureLab FE-01.5 — ผลต่อสถาปัตยกรรม Backend ในอนาคต

WP21 คงสถานะ **ON_HOLD** ข้อเสนอนี้บันทึกความต่างระหว่าง workflow Frontend ที่อนุมัติใน FE-01.5 กับสัญญา Backend เป้าหมาย เพื่อใช้พิจารณาเมื่อได้รับอนุมัติให้ทำงาน Backend ต่อ [ฐานงาน WP21](SECURELAB_WP21_CLOSURE_REPORT.md) · [Data Dictionary เป้าหมายเดิม](docs/architecture/05_DATA_DICTIONARY.md)

| ขอบเขต | ผลต่อการออกแบบเป้าหมาย |
| --- | --- |
| Course Catalog | เปลี่ยนจาก Faculty ที่ derive ผ่าน Department ใน target เดิมเป็น `course.faculty_id NOT NULL` และ `course.department_id NULL` ใช้ FK ไป Faculty โดยตรง และ composite FK `(department_id, faculty_id)` เมื่อระบุภาควิชา คงสังกัดเดิมที่ยืนยันได้ และส่งกรณี legacy ที่คลุมเครือให้ตรวจแทนการเดาค่า |
| ความซ้ำของ Course CSV | บังคับ normalized Course Code เป็น string ที่ unique ทั้ง Catalog รวมทุกคณะและทุกสถานะ เทียบเฉพาะค่าที่ไฟล์และ scope ส่งมา ถ้าไฟล์ไม่ระบุ Department ให้คงค่าเดิมของรายการที่ตรง ตรวจข้อมูลซ้ำก่อน commit และส่งสถานะรายแถวพร้อมจำนวนที่บันทึกจริง |
| Academic Period Settings | เก็บปีการศึกษาปัจจุบัน พ.ศ. แบบเต็มในค่ากลางที่ Admin มีสิทธิ์แก้ เพิ่มค่าปีวางแผนเพิ่มเติมแบบ optional และคำนวณตัวเลือกจากค่ากลาง ปีถัดไป และ periods ที่เก็บจริง ตัวกรองเป็น view state และการเลื่อนปีอัตโนมัติต้องมีนโยบายปฏิทินสถาบันที่อนุมัติก่อน |
| Period และ Section uniqueness | คง unique `course_id + academic_year + semester` บน Course Period และ `period_id + section_number` บน Section ใช้ semester 1, 2, summer สำหรับการเขียนใหม่ เก็บ raw legacy terms ไว้ตรวจ ป้องกันการย้าย Section ข้าม Course หรือ period ที่ถูก Exam อ้างอิง |
| Batch Teaching Assignment | ให้ Admin ส่ง period, Primary Teacher ID และชุด Course/Section ที่มีหมายเลขกับ Co-Teacher IDs ต่อ Section ตรวจสิทธิ์ สถานะ และความสัมพันธ์ใหม่ใน transaction เดียว ใช้ Period เดิมเมื่อมี สร้าง Period เมื่อขาด และเขียนทุก Section หรือ rollback ทั้งชุด Backend ต้องใช้ unique constraint และกลไก retry/idempotency สำหรับคำขอพร้อมกัน |
| Roster lifecycle | เก็บสถานะ `pending` / `configured` แยกจากจำนวนนักศึกษาที่ derive จาก cohort และ overrides `configured` อาจมี 0 คนได้ ระบบต้องปฏิเสธสิทธิ์สอบเมื่อยังไม่มีผู้มีสิทธิ์สอบจริง และรักษาความหมาย cohort ที่ไม่จำกัด Class Group ให้ครอบคลุมทั้ง Major + admission year |
| การตรวจสิทธิ์ | สิทธิ์ Teacher มาจาก Primary/Co-Teacher ของ Section โดยไม่อิง Faculty ของโปรไฟล์ สิทธิ์ Student มาจากรายการที่จัดแล้วและเงื่อนไข Exam เดิม การตรวจสิทธิ์ด้านบุคคลและความซ้ำใน Catalog ต้องทำฝั่ง server ก่อนเขียน |
| ประวัติสอบและ Migration | Backfill `configured` จาก cohort หรือ override ที่ตรวจสอบได้ แยกกรณี legacy ที่ไม่มีหลักฐานเพื่อให้ตรวจสอบ รักษา stable IDs, FK, snapshots, seat mappings และ submissions ก่อนเปลี่ยน roster ของตอนเรียนที่อ้างอิงการสอบ คง frozen membership ของการสอบที่ตรึงแล้ว และบันทึก snapshots ใน transaction เดียวกับ roster edits |

Frontend ใช้ LocalStorage และ redo journal สำหรับ mock persistence ซึ่งรองรับการกู้การเขียนค้างและตรวจพบข้อมูลเปลี่ยนจากอีกแท็บในบางจังหวะ Backend ต้องใช้ transaction และข้อกำหนดฐานข้อมูลเพื่อค้ำประกันความสอดคล้องเมื่อมีหลายคำขอ บัญชีจำลองและ FE-01.5 ยังทำงานแบบ standalone ตามเดิม

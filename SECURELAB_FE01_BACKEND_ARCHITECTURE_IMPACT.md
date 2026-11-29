# SecureLab FE-01 — ผลต่อสถาปัตยกรรม Backend ในอนาคต

WP21 ยังเป็น foundation แบบแยกจาก Frontend งาน Backend ถัดไปอยู่ในสถานะ **ON_HOLD** เอกสารนี้บันทึกผลต่อ target design จาก frontend workflow เพื่อให้เจ้าของตรวจในการทบทวนรอบถัดไป [สถานะ WP21](SECURELAB_WP21_CLOSURE_REPORT.md) · [Data Dictionary เดิม](docs/architecture/05_DATA_DICTIONARY.md)

| แนวคิด | ผลที่ต้องพิจารณาเมื่อได้รับอนุมัติ |
| --- | --- |
| Student Master / Account | แยก master profile จาก lifecycle บัญชี ให้ account อ้างอิง Student ด้วย immutable internal ID เก็บ Student Code เป็น string และกำหนดวิธีแก้ identity ที่มีบัญชีผูกอยู่ |
| Identity uniqueness | ตรวจ normalized code และ university email ด้วยข้อกำหนด uniqueness ฝั่งข้อมูล รวม active/inactive ตรวจ role/issuer ของ identity จากหลักฐานที่เชื่อถือได้เมื่อเชื่อม identity provider จริง |
| Import | API ควรส่งผลตรวจรายแถวและ summary คงการข้ามรายชื่อที่ตรงและแถวซ้ำเหมือนกัน ตรวจ canonical batch ซ้ำใน transaction ก่อนเขียน บันทึก idempotency และจำนวนที่ commit จริง ป้องกัน competing requests ผ่าน constraint และ transaction เดียว |
| Registration eligibility | ตรวจ Master, สถานะ active, email/code alignment, role และ academic path ก่อนเริ่ม และตรวจซ้ำขณะ commit กันบัญชีซ้ำด้วย canonical Student ID การแก้ข้อมูล Master ผ่าน Admin-authorized workflow |
| Face Enrollment projection | แสดงวงจรบัญชี สถานะการเปิดใช้งาน และ enrollment แยกกัน นิยามสถานะจากแหล่งข้อมูลที่ได้รับอนุญาตและตรวจตาม policy โดยสถานะ `verified_mock` ใช้สำหรับ prototype |
| Academic structure | Faculty → Department → Major เป็น path หลัก Class Group ผูก `majorId + admissionYear` การ deactivate คง foreign references และแยก current academic year ออกจาก term filter |
| Course Catalog | คง Course Master และ unique code ตามขอบเขตที่อนุมัติ Ownership แยกจากสิทธิ์ผู้สอน สร้างได้ก่อนมี teaching assignment |
| Course Period / Section | เมื่อย้ายเข้า Backend ให้ term identity ใช้ Course ID + academic year + semester และวางแผนก่อนมี Section ได้ตาม `course_period` ของ V4.1 นำเข้า `plannedTerms` และ term จาก Sections แบบรวม key เดียว ผู้สอนและ roster overrides อยู่ใน Section |
| Exam history | ถอด `ExamSession.sectionId` ไปยัง FK ที่คง stable identity ห้าม reparent Section ที่มี Exam อ้างอิง Resolve legacy เฉพาะกรณีระบุแน่ชัด เก็บ `missing` และ `ambiguous` ไว้ตรวจสอบ ตรึงรายชื่อก่อนเปลี่ยน membership ตาม lifecycle |
| API contracts และ authorization | ใช้ server-side authorization แยก Admin identity/academic write, Teacher access ตาม Section assignment และ Student access ตาม eligibility Return roster counts, course offering totals และ account status เป็น projections ตรวจ permission ทุก mutation และหลีกเลี่ยงข้อมูลส่วนบุคคลใน error หรือ audit ที่ไม่จำเป็น |
| Migration | Dry-run identity collision, legacy academic path, registered account linkage และ Section reference ก่อนย้าย เก็บ source evidence ใช้ explicit mappings ที่อนุมัติและมี rollback plan ทำซ้ำได้และไม่รวม demo credentials หรือ URL รูปเดโมใน production import |

ข้อมูลใน browser มีไว้สำหรับ mock development ข้อกำหนดเดิมเรื่อง Original File Provenance, immutable submissions และ server-authoritative timing ยังมีผลกับ target design Frontend ใช้ grace เดิม 10 วินาที และ BP06A เป้าหมาย 120 วินาทียังคงเป็นนโยบายที่อนุมัติ ผลตรวจ BP06A runtime และ production security อยู่ที่ `NOT_RUN` [Backend API target](docs/architecture/08_API_CONTRACTS.md) · [Migration Strategy](docs/architecture/14_MIGRATION_STRATEGY.md) · [BP06A](docs/architecture/18_DEADLINE_UPLOAD_COMPLETION_POLICY.md)

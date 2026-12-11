# SecureLab FE-02.2 · ผลต่อสถาปัตยกรรม Backend

5 ธันวาคม 2569 · Backend ON_HOLD

## Academic period, สิทธิ์ผู้สอน และรายชื่อ

- Backend ควรคำนวณช่วงปัจจุบันจากเวลา Server ใน Asia/Bangkok ตามขอบเขตที่กำหนดไว้ 1 มิถุนายน 1 ธันวาคม และ 1 เมษายน คำสั่งสร้างรอบต้องตรวจ Course และ Section จาก canonical IDs พร้อมบทบาท Primary Teacher หรือ Co-Teacher ณ เวลาบันทึก คำสั่งแก้ไขต้องอ่าน Academic Period จาก Section เดิมและตรวจการอ้างอิงเดิมก่อนรับข้อมูลใหม่
- กรณีเลือกทั้งตอนเรียนให้เก็บวิธีอ่าน effective Section roster ตามที่อนุมัติไว้ ส่วนเลือกเองกับนำเข้าใช้ explicit participant subset แบบเดียวกัน เช่นตารางเชื่อม `exam_id + student_id` พร้อม constraint กันซ้ำ แยก explicit empty จาก all Section ที่ command boundary และปฏิเสธ explicit empty ตอนเผยแพร่ ตรึง eligible snapshot ตาม lifecycle ที่ออกแบบไว้ การนำเข้าจะอ่าน Student Master และ Section roster เพื่อ resolve identity โดยไม่มีสิทธิ์แก้ข้อมูลสองชุดนั้น
- ตรวจ roster version และ authorization อีกครั้งตอน publish/แก้ไข เก็บข้อมูลที่จำเป็นต่อ history และ audit ด้วย stable IDs

## Reservation และการจัดที่นั่ง

- Ordinary creation ต้อง revalidate ว่าห้องไม่ถูกจองตลอด interval แบบครึ่งเปิด `[start, end)` ไม่ว่าจะจองบางส่วนหรือทั้งหมด ใน transaction เดียวให้สร้าง exam, full-envelope reservation และ initial seat assignments ที่อ้าง Physical Seat และ Computer IDs เดิม การเลือกห้องใน UI เป็นเพียงภาพ ณ เวลาหนึ่ง จึงต้องตรวจซ้ำขณะ commit
- Existing shared-room reservations ยังมีความหมายเดิมคือช่วงแถวที่ไม่ทับกันใช้ห้องร่วมกันได้ การแก้พื้นที่หลังสร้างใช้ geometry เดิมและตรวจความจุในพื้นที่เสนอ การลดพื้นที่ทำให้ส่วนที่ออกจากการจองว่างตาม model แถว แต่ ordinary creation ยังคงต้องการห้องว่างทั้งห้อง การเปลี่ยน workflow สร้างรอบแบบแบ่งพื้นที่เป็นข้อกำหนดในอนาคตที่ต้องอนุมัติแยก
- ป้องกันการจองแข่งกันด้วย transaction isolation, lock ต่อห้องหรือ exclusion constraint ที่เหมาะกับทั้งช่วงเวลาและช่วงแถว ตรวจ capacity จาก ready devices ตามจริง รักษาที่นั่งเดิมที่ยังใช้ได้ ป้องกันการเปลี่ยนผลการจัดที่นั่งระหว่าง review และ commit ด้วย revision/compare-and-swap บันทึก reservation, assignments และ audit พร้อมกัน
- ตรวจ lifecycle/authorization และรหัสผู้กระทำทั้งก่อน preview และตอน commit เก็บพื้นที่ก่อนและหลัง เหตุผล seat/device ต้นทางและปลายทางของผู้ที่ย้าย timestamp จาก Server และผลลัพธ์ รักษา active-exam seat movement เป็นคำสั่งแยก การเปิดรับส่งใหม่หรือ transport grace ไม่ขยาย room working interval โดยอัตโนมัติ
- การขยาย working time อาจกระทบรอบต่อไปแม้เดิมจองแบบคาบติดกัน Production ต้องกำหนดวิธีจัดการ conflict ที่เกิดภายหลังโดยชัดเจน เช่น ตรวจและส่งต่อให้ผู้มีสิทธิ์แก้ตาราง กติกาการอนุมัติเวลาที่ใช้อยู่และ BP06A 120 วินาทีคงตามที่อนุมัติไว้

## Question Policy และขอบเขต prototype

`ExamSession.questionCount` กับ policy จาก FE-02.1 ยังคงเป็น contract ชุดเดิม การย้าย input เป็นการปรับ Wizard เท่านั้น Production ต้องให้ Student Rules, staging, finalization และ Teacher review อ้าง version เดียวกันตาม [FE-02.1 Backend Impact](SECURELAB_FE02_1_BACKEND_ARCHITECTURE_IMPACT.md).

Frontend ตรวจ stale browser state และใช้ redo journal เพื่อกู้ logical commit ของ LocalStorage ส่วน database transaction, บังคับสิทธิ์จาก Server, Production security และ BP06A runtime ยังเป็น NOT_RUN. ดูหลักฐาน Frontend ใน [FE-02.2 Engineering Report](SECURELAB_FE02_2_EXAM_WORKFLOW_AREA_MANAGEMENT_REPORT.md).

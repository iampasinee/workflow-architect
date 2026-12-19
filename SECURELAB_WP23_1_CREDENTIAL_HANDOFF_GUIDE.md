# SecureLab WP23.1 · Protected Credential Handoff

ไฟล์ที่สร้างเมื่อมีการเตรียม credential จริงอยู่ที่ %LOCALAPPDATA%\SecureLab-WP23-24bc91e7\initial-admin.json ภายใต้ profile ของ Windows operator. โฟลเดอร์ใช้ protected NTFS DACL สำหรับ SID ปัจจุบัน มีการตรวจเจ้าของไฟล์และ access rules ก่อนส่งข้อมูลผ่าน stdin. ใช้ CreateNew และ flush ก่อนถึงขั้นสั่ง commit. ไม่ใช้ test secrets หรือ secrets ของ PostgreSQL service ในการส่งมอบ.

เมื่อ [รายงาน commissioning](SECURELAB_WP23_1_FINAL_COMMISSIONING_REPORT.md) ยืนยันว่ามี handoff จริง ให้เปิดไฟล์บนเครื่องโดยใช้ Windows user คนเดียวกับที่สั่งงานและไม่มีการแชร์หน้าจอ. เก็บ credential ในที่จัดการรหัสผ่านสำหรับ operator ตามนโยบายของหน่วยงาน. หลีกเลี่ยงการคัดลอกลง chat, terminal transcript, Git หรือหลักฐานทดสอบ. ไฟล์เป็นข้อมูล plaintext ที่จำกัด ACL ระดับ host. Local administrators ที่มีสิทธิ์ takeover และผู้ที่เข้าถึง Windows session ของ operator ยังคงอยู่ใน trust boundary.

หากบริการขาดการเชื่อมต่อ ให้รักษาไฟล์ไว้และรัน automation ด้วยอีเมลเดิมเพื่อให้ระบบตรวจความตรงกันกับ credential ที่ commit แล้ว. ระบบใช้ไฟล์เดิมและไม่สร้างรหัสผ่านใหม่. หากไฟล์เขียนไม่จบหรือ ACL ผิด ให้หยุดและตรวจสถานะฐานข้อมูลก่อนที่ authorized operator จะจัดการไฟล์ตามขั้นตอนของหน่วยงาน. การเรียก interactive bootstrap ขณะมี handoff ที่ไม่ทราบผลอาจทำให้ credential สองชุดสับสน.

CLI ของ WP23 เก็บ Argon2id encoded hash. การ login จริง, session และกติกาบังคับเปลี่ยนรหัสผ่านชั่วคราวก่อนใช้สิทธิ์ Admin เป็นเงื่อนไขของ WP24. หน้าเว็บต้นแบบยังใช้ Mock Login.

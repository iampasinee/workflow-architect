# SecureLab V7 · Real data integration

ฐาน application `securelab_v6_clean_24bc91e7` เปิดใช้งานถึง `0006_wp26_lifecycle` เมื่อ 12 ธันวาคม 2569 ใช้ Docker project, PostgreSQL container และ volume เดิม ฐานมี 20 tables ไม่นับ Alembic ก่อนและหลัง rollout เปรียบเทียบ First Admin, Argon2id credential, Bootstrap marker, reference records 15 รายการ, Class Groups และ Audit 11 เหตุการณ์ใน memory

หน้า `#/admin/faculties-and-groups` อ่านและเขียน same-origin API ผ่าน `RealAcademicPage` และแสดงผลด้วย Academic view, cascade, dialogs และ Wizard เดิม Preview เลขกลุ่มอิง persisted counter การยืนยันใช้เลขจาก server ใน transaction ที่เขียน Audit พร้อมกัน ข้อมูลจริงที่ rollout เริ่มจาก 0 Class Groups

Chromium ใช้ Admin สังเคราะห์บนฐานแยกเพื่อยืนยันการเปลี่ยนสถานะและลบ Faculty, Wizard เพิ่ม `IT-RA` และ `IT-RB`, persistence หลัง reload รวมถึงไม่สร้าง browser storage ฐาน application ตรวจแบบ read-only และตรวจ HTTP readiness ผ่าน proxy

WP26 เชื่อมหน้าจัดการนักศึกษา อาจารย์ และผู้ดูแลระบบเดิม ทดสอบบน PostgreSQL แยกก่อนเปิดใช้กับฐานจริง Student ใช้ server filtering ก่อน pagination และนับยอดตามเงื่อนไข กลุ่มเรียนตรวจ Major กับ Admission Year ก่อนบันทึกพร้อมกันทั้งชุด Teacher ใช้การสร้างด้วยฟอร์มเดิม โดย prototype ไม่มี Teacher file import ในหน้าจอนี้

Student Import รองรับ CSV UTF-8, XLSX ชีตแรก และ PDF ตารางข้อความตามรูปแบบเดิม ผู้ใช้เลือกบริบทวิชาการ ตรวจผล และยืนยันก่อนเขียนข้อมูล API ข้ามข้อมูลที่ตรงกันและรายการซ้ำที่เหมือนกัน ยกเลิกทั้งชุดเมื่อพบข้อมูลขัดแย้งหรือข้อมูลผิด และตรวจ version ของ records ที่เกี่ยวข้องซ้ำตอนบันทึก PDF แบบรูปภาพและ OCR อยู่นอกขอบเขต

บัญชี Student และ Teacher เริ่มจาก Master ID จริง ผู้มีสิทธิ์จัดเตรียมและส่งมอบข้อมูลเปิดใช้งานแบบใช้ครั้งเดียว ผู้รับตั้งรหัสผ่านและเข้าสู่ระบบด้วยโมดูล WP24 โดยตรง Browser test ยืนยัน session หลัง reload, logout, cross-role denial และไม่สร้าง LocalStorage, SessionStorage หรือ IndexedDB ใน real mode ของ fixture

WP28 ใช้ same-origin API สำหรับแก้ไขตอนเรียนและจัดรายชื่อบน disposable PostgreSQL หน้ารายชื่อ Admin กับ Teacher ใช้ข้อมูลจาก membership view เดียวกัน บันทึก stable Student ID และ Section ID การนำเข้าและการย้ายใช้ transaction ที่ตรวจสิทธิ์และอัปเดต Audit พร้อมกัน การเปิดใช้บนฐาน application ยังอยู่ระหว่างตรวจรับ

WP29 เชื่อมหน้าผังห้องและเครื่องผ่าน same-origin API ในฐานทดสอบ จากทะเบียนห้องชั้น 4 เดิม การขึ้นทะเบียนเครื่องและการเปลี่ยนสถานะสะท้อนในความจุของฐานข้อมูลทันที ส่วน WP30 เพิ่มร่างส่วนตัวบน PostgreSQL และยืนยันสิทธิ์ของ Teacher เจ้าของร่าง การเชื่อม Wizard เดิมและการจองห้องเป็นส่วนถัดไป

[WP26 rollout](docs/verification/v7/wp26-app-rollout.json) · [WP26 Chromium](e2e-real/wp26-directory.spec.ts) · [Progress](SECURELAB_AUTONOMOUS_V7_PROGRESS.md)

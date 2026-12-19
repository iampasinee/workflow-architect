# SecureLab V7 · Role authorization

| ขอบเขต | Anonymous | Admin first-use | Active Admin | Teacher / Student |
| --- | --- | --- | --- | --- |
| Login / supervised token consumption | ยืนยัน credential ตาม WP24 | ใช้ session หรือ token ตาม action ที่กำหนด | ตาม D04/D05 | WP26 disposable ยืนยัน Master ID, role และสถานะจาก server |
| Password change / Logout | Session required | เปิดตาม WP24 | เปิดตาม WP24 | ใช้โมดูล WP24 เดียวกันใน WP26 disposable |
| `/me/profile` | 401 | 403 | โปรไฟล์ตนเอง | WP26 อ่านเฉพาะ Master Profile ของ session |
| WP25 Academic reads | 401 | 403 | อ่านทุก hierarchy tier ใน Admin scope | ไม่มี Academic Admin access |
| WP25 Academic writes | 401 หรือ Origin/CSRF guard ปฏิเสธ | 403 | session, Origin, CSRF, If-Match หรือ Idempotency-Key ตาม command | ไม่มี Academic Admin access |
| WP26 Master CRUD/membership และ import ใน disposable | 401 | 403 | Admin และ session/Origin/CSRF สำหรับ writes | Student และ Teacher ได้ 403 ในการทดสอบ |
| WP26 Account provisioning และ supervised issue/revoke ใน disposable | 401 | 403 | ต้องมี `canProvision` และตรวจ Master linkage ตามบทบาท | ปฏิเสธก่อนเขียน |
| WP27–WP28 Course และ Section roster | 401 | 403 | Admin จัด Catalog, Cohort, exceptions, Section และการนำเข้าที่สร้าง Master ได้ | Teacher อ่านตาม assignment และเขียนเฉพาะ roster ที่ได้รับมอบหมาย Teacher CSV ใช้ Master เดิม Student ถูกปฏิเสธ |
| WP29 Rooms, Seats และ Devices | 401 | 403 | Admin ตั้งค่าห้องและเครื่องจาก Physical Room catalog ของชั้น 4 | Teacher อ่านห้องที่มีความจุตามทะเบียนและที่นั่ง Student ถูกปฏิเสธ |
| WP30 private Exam Draft | 401 | 403 | 403 สำหรับ Admin ทั่วไป เพราะร่างเป็นข้อมูลส่วนตัวของผู้สอน | Teacher อ่านและเขียนเฉพาะร่างของตนเอง การเขียนตรวจ Section และนักศึกษาตามสิทธิ์ปัจจุบัน |
| Exam, file และ Audit reader | อยู่ในแผน V6 | — | ตามสิทธิ์ของแต่ละ module | ต้องผ่าน object scope ของแต่ละ module |

Runtime application เปิดถึง WP26 ผลการเปิดใช้งาน Student และ Teacher มาจาก PostgreSQL แยกและ Chromium ที่ใช้ข้อมูลสังเคราะห์ ฐานจริงเริ่มโดยไม่มี Student หรือ Teacher ที่สร้างโดยชุดทดสอบ

[Authentication service](backend/app/wp24_auth.py) · [Academic authorization](backend/app/wp25_routes.py)

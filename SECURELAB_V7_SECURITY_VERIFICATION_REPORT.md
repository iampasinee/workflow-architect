# SecureLab V7 · Security verification

| ตรวจแล้ว | หลักฐาน |
| --- | --- |
| WP24 owner commissioning | Account, profile, credential และ Bootstrap marker อ้างบัญชีตรงกัน Active, Can Provision, Argon2id และ `must_change_password=false` Audit login #7, first-use change #9 และ issuance #8/#11 |
| Audit chain | ทวน digest chain จริง 11 เหตุการณ์ และยืนยัน prefix เดิมระหว่าง migration |
| Protected WP24 recovery on WP25 | พบ CLI จำกัด revision เดิม ปรับให้รับ revision WP25 ที่ตรวจแล้ว ทดสอบ issue บน disposable PostgreSQL และยืนยัน Audit event การทดสอบใช้ recovery token สังเคราะห์ |
| Academic authorization | Anonymous/first-use/CSRF denial จาก real PostgreSQL integration |
| Mutation integrity | Race คนละ command ได้ sequence ต่างกัน, ลบแล้ว sequence ถัดไปเพิ่ม, idempotency replay ไม่ทำ business write ซ้ำ, If-Match ปฏิเสธ stale version |
| Dependency integrity | Parent ถูกอ้างอิงลบไม่ได้, inactive ancestry ป้องกันการ assign ใหม่, Wizard rollback ทั้งรายการ |
| Data isolation | Chromium ของ real Academic ใช้ disposable database และไม่สร้าง LocalStorage, SessionStorage หรือ IndexedDB |
| WP26 role isolation | Student และ Teacher ที่เปิดใช้งานจริงใน fixture อ่าน profile ของตนเอง ส่วน Admin APIs ตอบ 403 การระงับตัด session และการเข้าสู่ระบบ |
| WP26 supervised lifecycle | PostgreSQL ตรวจอายุ 24 ชั่วโมง, single use, reissue, revocation และ privilege ของ provisioner รวมทั้งการสงวน Bootstrap Admin |
| WP26 imports | ทดลอง conflict, invalid row และ preview เก่าใน PostgreSQL ข้อมูลที่ต้องบันทึกถูกตรวจใหม่ใน transaction เดียวกับการเขียน Audit |
| WP26 concurrent directory read | Chromium พบ `503` จาก `REPEATABLE READ` ระหว่าง session refresh ปรับให้ใช้ transaction lock เดิมกับ `READ COMMITTED` และทดสอบคำขอขนาน 15 รายการผ่าน |
| WP26 application integrity | ตรวจภาพรวมก่อนและหลัง migration จาก `0004_wp25` เป็น `0006_wp26_lifecycle` หลักฐาน Admin, credential, references และ Audit prefix ตรงกัน |
| WP28 roster scope และ atomicity | PostgreSQL และ Chromium ตรวจสิทธิ์ผู้สอนทั้งต้นทางและปลายทาง, การถอนสิทธิ์, version conflict, import token ผูกกับผู้ดำเนินการและตอนเรียน, การเพิ่ม Master จำกัดเฉพาะ Admin และบันทึก Audit หลัง mutation สำเร็จใน transaction เดียวกัน |
| WP29 Room/Device scope | PostgreSQL ตรวจ Teacher ได้เฉพาะห้องที่มีความจุตามทะเบียน Admin จัดการ IPv4, MAC และ Serial ได้ API ปฏิเสธ version เก่า, device identity ซ้ำ และลดผังเมื่อมีเครื่องผูกกับที่นั่ง ค่า `managed` เริ่มเป็น false และไม่มีช่องให้แก้ผ่าน API นี้ |
| WP30 private draft | PostgreSQL ตรวจ Teacher เจ้าของร่าง, การข้ามบัญชี, Assignment และ Section mismatch, สมาชิกที่อยู่นอก roster, stale write และ replay โดยใช้เฉพาะ draft ID ใน idempotency record |
| Backup | Protected custom archive ตรวจ catalog และกู้คืนใน PostgreSQL ที่ไม่มี network/host port |

การยืนยันนี้ครอบคลุม local deployment และ account isolation ของ WP26 ส่วน object scope ของการสอบ, D07, BP05, BP06A, private file durability และ production security ยังรอ Work Package ที่เกี่ยวข้อง

[Owner evidence](docs/verification/v7/wp24-owner-commissioning.json) · [WP26 tests](backend/tests/test_wp26_lifecycle.py) · [WP26 backup evidence](docs/verification/v7/wp26-backup-restore.json)

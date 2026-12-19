# SecureLab V7 · Backup และ recovery

สำรองฐาน `securelab_v6_clean_24bc91e7` ก่อน WP25 ด้วย PostgreSQL custom archive ใน `%LOCALAPPDATA%\SecureLab-WP23-24bc91e7` ซึ่ง Windows ACL จำกัดให้ operator คนเดียว ตรวจชื่อฐาน, Compose project, service label และ volume ก่อน dump และตรวจ archive catalog ด้วย `pg_restore --list` เก็บ secrets แยกจากไฟล์สำรอง

ทดสอบ restore archive ใน PostgreSQL image รุ่นเดียวกันด้วย `--network none`, storage แบบ tmpfs และไม่มี host port ตรวจแล้วว่า snapshot มี `0003_wp24`, Admin ที่ผ่าน commissioning 1 บัญชี, Reference Data 15 รายการ และ Audit 11 เหตุการณ์ การ rehearsal ใช้ `--no-owner --no-privileges` จึงครอบคลุมเนื้อหา DB ส่วนการกู้คืน production ownership และ grants ยังต้องทดสอบแยก

ก่อน WP26 ได้สร้าง archive ใหม่จาก `0004_wp25` และยืนยัน Windows ACL ทั้งโฟลเดอร์และไฟล์ กู้คืนด้วย PostgreSQL image เดิมบน network none และ tmpfs แล้วเทียบ revision, Admin และ credential, reference records, Class Groups และ Audit กับต้นทาง ผลตรวจตรงกัน การทดสอบ WP26 ครอบคลุมเนื้อหา PostgreSQL ส่วน ownership และ grants ยังไม่ได้ rehearsal ใน recovery container

ก่อนกู้ข้อมูลจริง ให้จัดเตรียม recovery target ที่ตรวจ identity และ volume แยกจากฐานที่ใช้งาน กู้ role/permission จาก pinned initialization scripts ใน target แยก ตรวจ migration revision, row counts, FK, canonical identifiers และ Audit Hash Chain จากนั้นตรวจ liveness/readiness และ protected session behavior ก่อนให้เจ้าของอนุมัติการสลับ target

Service manifests และ secret mounts ปัจจุบันอิง `%TEMP%\securelab-wp23-24bc91e7` การล้าง temporary directory อาจทำให้ restart ไม่ได้ ตำแหน่งระยะยาวที่เสนอคือ operator-only directory ใต้ `%LOCALAPPDATA%\SecureLab` โดยยืนยัน ACL, mount, start/stop และ recovery ก่อนย้ายจริง

ข้อมูล archive และผลตรวจ [WP26 backup verification](docs/verification/v7/wp26-backup-restore.json) · [WP25 backup verification](docs/verification/v7/wp25-backup-restore.json)

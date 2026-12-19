# SecureLab WP24 · Real Authentication Report

FastAPI ใช้ canonical Account, Argon2id credential, Admin Profile และ Bootstrap Installation เดิม. Login ใช้ normalized email, account state, role/profile eligibility, password verification และ server-side policy. ไม่ใช้ข้อมูล identity จาก browser. Student และ Teacher login ยังขึ้นกับ Master link จาก WP26.

| Endpoint ใน /api/v1 | พฤติกรรม |
| --- | --- |
| POST /auth/login | ใช้ email/password, browser origin guard, session conflict 409 และ generic 401 |
| GET /auth/session | Restore session จาก cookie; ส่ง role, passwordChangeRequired และ CSRF proof ที่ผูกกับ session |
| POST /auth/logout | ตรวจ Origin/CSRF และ revoke session |
| POST /auth/password/change | ตรวจ session/Origin/CSRF และ current password; เปลี่ยน Argon2id แบบ atomic และ rotate session |
| GET /me/profile | Admin profile ของบัญชีปัจจุบัน. Restricted session ได้ 403 |
| POST /auth/activate | Consume activation ticket ครั้งเดียวและบันทึก credential, เฉพาะ eligible provisioned Admin |
| POST /auth/password/reset | Consume recovery ticket ครั้งเดียวและ revoke sessions, ไม่มี account lookup endpoint |

Activation และ recovery issuance ใช้ operator path บน app target ที่ตรวจ identity แล้ว. ผู้ดำเนินการใช้บัญชีและ authorized Admin issuer ที่ตรวจสอบ identity แล้ว. Bootstrap recovery ใช้ canonical marker เพื่อออก ticket แก่ Admin คนแรกโดยไม่ต้องเปิด HTTP issuance หรือใช้รหัสผ่านเดิม. Credential ส่งผ่าน protected stdin และช่องทางส่งมอบที่อนุมัติ. การเพิ่มบัญชี Admin จริงเป็นการดำเนินงานแยกและไม่มีการสร้างเพิ่มใน WP24. Student/Teacher provisioning ยังไม่เปิด.

Password change, reset, activation และ duplicate prevention ใช้ transaction และ WP23 advisory lock ร่วมกับ audit append. Session expiry ใช้ PostgreSQL clock. Ticket expiry และ HMAC rate buckets ใช้เวลาจาก server.

[Policy](SECURELAB_WP24_AUTHENTICATION_POLICY_MANIFEST.md) · [Security verification](SECURELAB_WP24_SECURITY_VERIFICATION_REPORT.md).

# SecureLab WP24 · Authentication Policy Manifest

Owner ตรวจรับ WP23/WP23.1 และอนุมัติเริ่ม WP24 ผ่านคำสั่ง WP24. Owner ยืนยันค่าต่อไปนี้ผ่านคำตอบสามรายการในงานนี้.

| Decision | Result | Approved values |
| --- | --- | --- |
| D04 · Initial activation | APPROVED | Single-use 24 ชั่วโมง, revoke ก่อนออกใหม่, ส่งมอบโดยผู้ดูแลผ่านช่องทางตรงที่อนุมัติ. Student และ Teacher รอ Master linkage ใน WP26 |
| D05 · Session | APPROVED | Idle 30 นาที, absolute 12 ชั่วโมง, active session เดียว, ปฏิเสธ login ซ้ำ. Logout revoke และ password change rotate |
| D05 · Recovery | APPROVED | Single-use 15 นาที, Admin ตรวจ identity, Bootstrap Admin ใช้ local operator process |
| Auth rate limiting | APPROVED | ช่วง 15 นาที. Login failure 10 ครั้งต่อ normalized account และ 60 ต่อ source. Activation/Recovery อย่างละ 20 attempts ต่อ source |
| Existing password policy | PRESERVED | 8–256 UTF-16 code units, English letters และ digits, ไม่มี whitespace ที่ขอบ. Argon2id เดิม |
| Actual owner password change | OWNER ACTION | Owner เปลี่ยนรหัสชั่วคราวในเว็บไซต์จริง. Automation ใช้ synthetic identities เท่านั้น |
| WP25 และงานหลังจากนั้น | NOT AUTHORIZED | Student/Teacher operational linkage, agent, face, Google OIDC และ offline authority อยู่ในขั้นที่เกี่ยวข้อง |

Local real mode ใช้ frontend http://127.0.0.1:3001 และ same-origin proxy ไปยัง API 127.0.0.1:28083. Chromium real-mode regression ใช้ 43122 กับ isolated API 28084. ตัวเลือก HTTPS ใน application settings ใช้ Secure และ __Host- cookie. ยังไม่มีการเปิด deployment HTTPS.

[ผลตรวจ WP24](SECURELAB_WP24_CLOSURE_REPORT.md).

# SecureLab WP24 · Security Verification

- Session cookie เป็น HttpOnly, host-only และ SameSite=Lax. ใช้ Path=/ ตาม __Host- contract. HTTP loopback ใช้ชื่อ cookie สำหรับ local development และไม่ใช้ Secure. HTTPS configuration ใช้ Secure และชื่อ __Host-securelab. ทดสอบจริงใน Chromium เฉพาะ HTTP loopback.
- Authenticated mutations ใช้ strict Origin และ HMAC proof ที่ผูกกับ cookie. Login, activation และ password reset ตรวจ Origin และ custom same-origin header ด้วย. JSON body ถูกจำกัดที่ 8192 bytes. Validation errors และ audit metadata ไม่ส่งกลับ password, raw token หรือ credential hash.
- PostgreSQL ใช้ digest สำหรับ session/ticket และ HMAC สำหรับ rate keys. Buckets หมดอายุตาม policy และล้างเป็นชุด. Source ใช้ peer address ที่ backend มองเห็น. ใน local dev proxy อาจเป็น peer เดียวสำหรับหลาย requests. การเปิดใช้ trusted proxy/source mapping กับ topology ของหน่วยงานต้องทบทวนแยก.
- Runtime role ใช้ read/write ตามกิจกรรม auth เท่าที่จำเป็น. ไม่มี schema ownership, audit rewrite, marker write หรือ role changes. Account status update ถูก trigger จำกัดให้เปิด eligible provisioned Admin ที่มี consumed activation ticket. Operator เท่านั้นที่ถือ migrator/issuance credentials. เครื่องที่ถือ DB service secrets อยู่ใน trust boundary.
- Audit canonical serialization และ local genesis ของ WP23 คงเดิม. WP24 ใช้ append transaction เดิมและอนุญาต metadata ตาม command. Mechanism นี้ตรวจ local integrity. External checkpoint และ privileged history rewriting ยังเป็นข้อจำกัด.
- Backend integration ตรวจ concurrent login, first-use direct denial, replay, rate expiry, runtime permissions และ real PostgreSQL credentials. Chromium ทดสอบ real-mode outage โดยหยุด API ชุดแยกจริง. Readiness restart ของ WP23.1 เคยคืน 503 ระหว่าง suite พร้อม Chromium และยังไม่มี root cause ที่ยืนยัน. WP24 จึงรัน Backend และ Chromium คนละช่วง.

[ผลทดสอบ](SECURELAB_WP24_CLOSURE_REPORT.md).

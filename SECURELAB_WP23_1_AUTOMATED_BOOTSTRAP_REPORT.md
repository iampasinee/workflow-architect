# SecureLab WP23.1 · Automated Bootstrap Report

WP23.1 เพิ่มการ commissioning แบบสั่งงานครั้งเดียวโดย operator จาก Windows PowerShell. ใช้ exact WP23 Compose app target และ private migrator role. หน้าเว็บและการเริ่ม API ปกติไม่มีการเรียก Bootstrap. คำสั่ง interactive เดิมยังใช้ Terminal แบบ no-echo. Automation แยกรหัสผ่านออกจาก arguments และส่ง payload ไป one-shot container ผ่าน stdin.

1. ตรวจ image ID จากหลักฐาน provenance, ชื่อ Compose project, network, DB binding, volume, exact role/database และ Alembic revision.
2. อ่านสิบตาราง, ตรวจ stable reference UUIDs และ canonical names ผ่าน seed verifier แบบ read-only, ตรวจ Audit Hash Chain และความสอดคล้องของ bootstrap marker.
3. สร้าง handoff ที่จำกัด ACL ก่อนเปิด transaction สำหรับ bootstrap. ใช้ CSPRNG 32 bytes และ Base64 ที่มีตัวอักษรและตัวเลข.
4. เรียก domain service เดิมภายใต้ transaction และ advisory lock เดียวกับ WP23. ตรวจ hash ที่เขียนด้วย Argon2id และอ่านสถานะหลัง commit ผ่าน connection ใหม่.
5. ถ้า transport ขาดตอนหลังเตรียมไฟล์ ให้ใช้ handoff เดิม. เมื่อมี account อยู่แล้ว ให้ตรวจว่าไฟล์เดิมตรงกับ credential โดยไม่แก้ email, profile หรือ hash. หาก handoff ไม่ตรงหรือ state ไม่สมบูรณ์ ให้หยุดเพื่อทบทวนโดยรักษาข้อมูล.

## Source ที่เปลี่ยน

| Path | งาน |
| --- | --- |
| backend/app/wp231_commission.py | ตรวจสถานะ, อ่าน payload และเชื่อมต่อ canonical bootstrap |
| backend/app/wp23_cli.py | เพิ่ม commissioning-status และ bootstrap-automated |
| backend/app/wp23_initialization.py | แชร์ reference initializer กับ verify-only path |
| backend/compose.wp23.yaml | เลือก verified operator image เฉพาะ workload migrate ผ่าน scoped environment override |
| backend/scripts/commission_wp23.ps1 | ตรวจ exact app topology และเรียก operator CLI |
| backend/scripts/wp23_handoff.ps1 | CSPRNG, protected NTFS ACL, exclusive file creation และ recovery |
| backend/tests/test_wp231.py | Windows ACL/retry tests และ disposable PostgreSQL integration |

ไม่มี Alembic revision เพิ่มและไม่มี dependency ใหม่. Audit Hash Chain ใช้ local fixed genesis และ append ภายใน transaction เดิม. การรับรอง privileged rewrite หรือ tail truncation ต้องอาศัย external checkpoint ซึ่งยังไม่ได้เปิดใช้.

[คู่มือส่งมอบ](SECURELAB_WP23_1_CREDENTIAL_HANDOFF_GUIDE.md) · [ผล commissioning](SECURELAB_WP23_1_FINAL_COMMISSIONING_REPORT.md).

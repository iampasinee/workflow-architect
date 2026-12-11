# SecureLab WP23 · Bootstrap Operator Guide

## ผู้รับผิดชอบและเป้าหมาย

SecureLab Project Owner หรือ Authorized System Operator ดำเนินการที่ Terminal ของเครื่องที่ใช้ Docker Desktop context desktop-linux. เป้าหมายคือ Compose project securelab-wp23-app-24bc91e7 และ PostgreSQL database securelab_v6_clean_24bc91e7 ภายในที่อยู่ db:5432. ใช้ไฟล์ app.env และ service secrets ของ app จาก Environment Manifest.

## คำสั่งจาก root ของ repository

```powershell
$wp23 = @(
  '--context', 'desktop-linux',
  'compose', '--project-name', 'securelab-wp23-app-24bc91e7',
  '--env-file', "$env:TEMP/securelab-wp23-24bc91e7/app.env",
  '-f', 'backend/compose.yaml',
  '-f', 'backend/compose.wp23.yaml'
)
docker @wp23 up -d --no-build --wait db
docker @wp23 run --rm --no-deps -T migrate python -m app.wp23_cli check
docker @wp23 run --rm --no-deps migrate python -m app.wp23_cli bootstrap
docker @wp23 run --rm --no-deps -T migrate python -m app.wp23_cli check
docker @wp23 run --rm --no-deps -T migrate python -m app.wp23_cli verify-audit
```

1. ตรวจผล check ครั้งแรกว่าระบุชื่อฐานข้อมูลตามข้างต้นและ revision 0002_wp23. ค่า bootstrapped: false หมายถึงพร้อมสร้าง Admin คนแรก. ค่า true หมายถึงมี bootstrap marker อยู่แล้ว.
2. ป้อนอีเมลสถาบันโดเมน @itm.kmutnb.ac.th, Admin Code และชื่อ-นามสกุล. ป้อนรหัสผ่านกับการยืนยันใน prompt แบบ no-echo. รหัสผ่านใช้ 8–256 UTF-16 code units มีตัวอักษรภาษาอังกฤษและตัวเลข และเว้นขอบด้านหน้าและท้ายไม่ได้.
3. หลัง CLI แสดง Bootstrap committed ให้บันทึกเฉพาะผลและ correlation ID. ตรวจค่า bootstrapped: true พร้อมผล verify-audit แล้วแจ้งผลกับเจ้าของโครงการ. รหัสผ่านต้องอยู่ใน Terminal เท่านั้น.
4. หาก CLI แจ้ง Already initialized ระบบรักษา credential เดิม. หากคำสั่งล้มเหลว ให้บันทึก correlation ID และตรวจ check เพื่อยืนยันสถานะก่อนลองซ้ำ.

Bootstrap สร้าง Account ที่ active และให้สิทธิ์ provisioning พร้อม Admin Profile, Argon2id credential, singleton marker และ AuditEvent ใน transaction เดียว. หน้าเว็บยังใช้ Mock Authentication. การเปิด real Login และ ordinary-user activation ต้องมีการอนุมัติ WP24 แยกต่างหาก.

[Environment Manifest](SECURELAB_WP23_ENVIRONMENT_MANIFEST.md) · [Decision Manifest](SECURELAB_WP23_INITIAL_DATA_DECISION_MANIFEST.md).

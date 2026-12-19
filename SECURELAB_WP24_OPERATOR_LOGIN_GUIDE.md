# SecureLab WP24 · Operator Login Guide

## เจ้าของบัญชี Admin

เปิด http://127.0.0.1:3001 บนเครื่องที่รัน SecureLab. ใช้ admin@itm.kmutnb.ac.th และรหัสชั่วคราวใน protected file ที่ %LOCALAPPDATA%\SecureLab-WP23-24bc91e7\initial-admin.json โดยใช้ Windows user เดิม.

หลังเข้าสู่ระบบ หน้าเปลี่ยนรหัสผ่านจะขึ้นก่อนเมนู Admin. ใส่รหัสชั่วคราวเดิมในช่องรหัสปัจจุบัน แล้วตั้งและยืนยันรหัสใหม่. รหัสใหม่ใช้ 8–256 UTF-16 code units มีตัวอักษรภาษาอังกฤษและตัวเลข และไม่มี whitespace ที่ขอบ. ตรวจข้อมูลผู้ดูแลระบบว่ารหัส ADM001 และชื่อผู้ดูแลระบบถูกต้อง. เมื่อยืนยันว่ารหัสใหม่ใช้งานได้ เจ้าของจึงจัดการไฟล์ handoff เดิมตามขั้นตอนเก็บและทำลาย credential ที่อนุมัติ.

## เปิดบริการท้องถิ่นอีกครั้ง

รันจาก root ของ repository ใน Windows PowerShell.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-wp24-real.ps1
```

คำสั่งตรวจ Docker desktop-linux และ exact WP24 project, volume และ image. เปิด DB และ API containers เดิมเมื่อหยุดอยู่ รอ readiness แล้วเปิด Vite real mode พร้อมตรวจ proxy. ใช้ localhost:3000 สำหรับ prototype workflow ตามเดิม.

สำหรับคำสั่ง operator-only ในหัวข้อถัดไป ให้กำหนด Compose args ของ app หลังเปิดบริการ.

```powershell
$env:WP24_AUTH_ORIGIN = 'http://127.0.0.1:3001'
$wp24 = @(
  '--context', 'desktop-linux',
  'compose', '-p', 'securelab-wp23-app-24bc91e7',
  '--env-file', "$env:TEMP/securelab-wp23-24bc91e7/app.env",
  '-f', 'backend/compose.yaml',
  '-f', 'backend/compose.wp23.yaml',
  '-f', 'backend/compose.wp24.yaml'
)
```

ไฟล์ auth key อยู่ใน approved app service-secrets directory และแยกจาก temporary Admin credential.

## Operator-supervised recovery

กรณี Admin คนแรกเข้าไม่ได้ ผู้ที่ควบคุม app Compose project และ migrator secret ต้องตรวจ identity ของเจ้าของนอกระบบก่อน. ใช้คำสั่ง operator-only python -m app.wp24_operator bootstrap-recovery ผ่าน migrate one-shot service ของ approved app project. CLI ตรวจ app DB role, exact target, revision และ bootstrap marker. เตรียม credential แบบสุ่ม 32 bytes เข้ารหัส base64url โดยตัด padding แล้วส่งผ่าน stdin จากไฟล์ที่จำกัดสิทธิ์ OS user. จัดส่งผ่านช่องทางตรงที่อนุมัติ. ไม่มีการรับ token เป็น argument หรือพิมพ์ค่าใน output.

สำหรับ authorized non-Bootstrap Admin ที่มี profile ตามเกณฑ์ คำสั่งใช้ activation หรือ recovery พร้อม Account UUID และ issuing Admin UUID ที่ได้จากกระบวนการตรวจตัวตน. ไม่เปิด issuance ทาง HTTP และไม่เปิด Student/Teacher activation. การบริหาร operator access, การคืนสิทธิ์บัญชีที่ถูกระงับ และการขยายการตรวจตัวตนของหน่วยงานต้องหารือก่อนเปิดใช้งานนอก environment นี้.

[ผลตรวจบัญชีและเงื่อนไข WP25](SECURELAB_WP24_CLOSURE_REPORT.md).

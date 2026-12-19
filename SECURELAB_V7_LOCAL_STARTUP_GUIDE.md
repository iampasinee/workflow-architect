# SecureLab V7 · Local startup

เริ่มจาก root ของ repository บน Windows โดยเปิด Docker Desktop และใช้ approved app environment เดิม

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/start-wp24-real.ps1 -Release WP26
```

คำสั่งตรวจ Docker context `desktop-linux`, project `securelab-wp23-app-24bc91e7`, ฐาน `securelab_v6_clean_24bc91e7`, volume เดิม, image provenance, Alembic revision `0006_wp26_lifecycle`, API readiness และ anonymous auth, Academic และ Student API ผ่าน Vite จากนั้นเปิด `http://127.0.0.1:3001/` โดยใช้บัญชีจริงที่ผ่าน commissioning หรือ activation

ถ้า script แจ้ง manifest, image หรือ database mismatch ให้ตรวจ [V7 Progress](SECURELAB_AUTONOMOUS_V7_PROGRESS.md) และ provenance ของ revision นั้นก่อนเริ่ม service หาก port 3001 มี listener อยู่ คำสั่งตรวจ proxy และปล่อยให้ operator ตรวจเมื่อพบ listener อื่น การ startup ไม่รัน migration อัตโนมัติ

Prototype สำหรับ regression เปิดแยกด้วย `npm.cmd run dev` ที่ port 3000 และใช้ browser profile สังเคราะห์สำหรับการทดสอบ ตั้ง secure cookies และ reverse proxy ที่รองรับ HTTPS เมื่อ governance อนุมัติ deployment สถาบัน

Protected operator recovery ของ WP25 ใช้ verified WP25 migration image และ Compose overlays เดียวกับรันไทม์ โดยใช้ `backend/compose.wp25.yaml` ต่อจาก WP24 โอน credential ผ่าน protected stdin ตามนโยบาย WP24 และตรวจ Audit ภายหลัง

[Startup script](scripts/start-wp24-real.ps1) · [WP26 image verification](docs/verification/v7/wp26-image-provenance.json)

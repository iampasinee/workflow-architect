# SecureLab WP24 · Frontend Authentication Integration

Prototype mode ใช้ npm.cmd run dev บน localhost:3000 และเก็บ Mock Authentication, Persona, AppContext และ browser fixtures เดิม. Real mode ใช้ npm.cmd run dev:real บน 127.0.0.1:3001. เลือก mode ตอนเริ่ม Vite หรือ build และไม่มี runtime toggle.

Real mode แสดง Login, loading/invalid credentials/backend unavailable/session conflict, first-use password change และ Admin self-profile. ใช้ brand header, Sarabun, IBM Plex Mono และ Admin sidebar ที่แชร์กับ prototype. หน้า Admin ที่ยังไม่มี API คง navigation และแสดงสถานะยังไม่เชื่อมต่อ. ไม่ mount prototype AppContext หรือเรียก local mock seeds ใน real mode. Authentication state อยู่ใน memory และ HttpOnly cookie. หน้า reload ตรวจ Backend session. Logout revoke จาก Backend.

Real-mode Chromium ใช้ synthetic Admin และ PostgreSQL ชุดแยก. ตรวจ invalid password, restricted session, direct API denial, password rotation, profile จริง, reload, duplicate login, logout/revocation, expiry, outage และ empty LocalStorage/SessionStorage/IndexedDB สำหรับ auth. ปิด browser artifacts ที่อาจเก็บ synthetic credentials.

[Operator Guide](SECURELAB_WP24_OPERATOR_LOGIN_GUIDE.md) · [Closure](SECURELAB_WP24_CLOSURE_REPORT.md).

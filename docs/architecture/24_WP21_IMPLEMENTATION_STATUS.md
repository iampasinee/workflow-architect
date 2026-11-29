# SecureLab — WP21 implementation status

เจ้าของอนุมัติทิศทาง V4.1 เฉพาะ Backend Foundation ผ่าน V5. ขอบเขตด้านล่างแยกสิ่งที่รันแล้วออกจาก target design. [Backend README](../../backend/README.md) · [Foundation report](../../SECURELAB_WP21_BACKEND_FOUNDATION_REPORT.md)

|Architecture component|สถานะ|หลักฐานหรือข้อจำกัด|
|---|---|---|
|FastAPI composition, `/health/live` และ `/health/ready`|VERIFIED|HTTP กับ Uvicorn container จริงและ API-level Pytest|
|Runtime OpenAPI|VERIFIED|สร้างจาก factory แล้ว validate แยกจาก [target V4.1](openapi.yaml) ซึ่งยังเป็น design candidate|
|Typed settings, redaction, request correlation, structured logging|VERIFIED|validated settings, safe exception tests และ container log evidence|
|SQLAlchemy/Psycopg sessions และ bounded readiness|VERIFIED|PostgreSQL 17.12, synthetic commit/rollback/locks/failure recovery|
|Bootstrap/migration/runtime roles และ Alembic baseline|VERIFIED|migration role เป็น schema owner, API role ถูกปฏิเสธ DDL และ role escalation. มีเฉพาะ version table|
|Compose dev+isolated test, named volume|VERIFIED|private DB network, loopback API/test-only DB port, controlled recreate proof|
|Future `/api/v1` router namespace|IMPLEMENTED|สงวน namespace โดยไม่มี domain routes|
|BP01–BP11 และ BP06A|DESIGN_ONLY|อ้างอิง [policy register](16_ARCHITECTURE_DECISIONS.md) และ [deadline policy](18_DEADLINE_UPLOAD_COMPLETION_POLICY.md) โดยคง 120 วินาทีตามอนุมัติ|
|Domain PostgreSQL constraints / T01–T19|DESIGN_ONLY|foundation fixtures ทดสอบหลักการ PostgreSQL เท่านั้น|
|WP22–WP26, OIDC/auth, Attempt, Revision, upload, audit, Agent, Face, Offline runtime|DEFERRED|ยังไม่มีคำอนุญาต implement|
|Actual user data, production security and deployment|NOT_RUN|development/test synthetic verification เท่านั้น|

WP21 readiness ให้พิจารณาได้เฉพาะ WP22 review. WP22 implementation ต้องได้รับอนุญาตใหม่.

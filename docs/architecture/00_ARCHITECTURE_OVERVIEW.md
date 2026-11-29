# SecureLab V3 — Backend Architecture Review

**V4.1 policy-integrated design candidate.** BP01–BP11 และ BP06A ได้รับอนุมัติแล้ว กลไกและการอนุมัติสถาปัตยกรรมรวมยังรอ review. Central เป็น writer สำหรับ Online และ prepared Local LAN สำหรับ Offline. Locked admission A≤D, C=D+120 s scheduled maximum, B≤C. Reopening ใช้ A<R และ B<R โดยไม่มี completion เพิ่ม. Revisions immutable, latest successful current.

เสนอ Modular Monolith บน Python/FastAPI ให้ React/TypeScript ใช้ API ผ่าน origin เดียวกัน ใช้ PostgreSQL สำหรับ identity, roster, schedule และธุรกรรมสอบ ใช้ SQLAlchemy สำหรับ unit of work, Alembic สำหรับ schema evolution, Pydantic สำหรับ DTO, Docker Compose สำหรับ dev และ Pytest + Playwright สำหรับการตรวจรับ แยก File Storage เป็น port เดียวกันทั้ง central และห้องสอบ LAN ใช้ authoritative node เพียงหนึ่งต่อ exam และคง API contract เดียวกัน

```mermaid
flowchart LR
  ui["React Student / Teacher / Admin"] --> api["FastAPI on assigned exam node"]
  oidc["University Google OIDC"] --> api
  agent["Future Windows Agent"] --> api
  api --> db["PostgreSQL domain and audit"]
  api --> files["Private file storage"]
  local["Local exam node"] -. "signed, scoped replication of final results" .-> central["Central import"]
```

|ทางเลือก|เหตุผลที่เสนอ|ค่าแลกเปลี่ยน|
|---|---|---|
|Modular Monolith + PostgreSQL|การสร้าง exam, ที่นั่ง และ audit อยู่ธุรกรรมเดียว ติดตั้ง LAN ได้เป็นชุดเดียว|ขอบเขตโมดูลต้องตรวจด้วย dependency tests และ load test ก่อนเพิ่ม instances|
|แยก Microservices|มีประโยชน์เมื่อภาระหรือ isolation ที่วัดได้ต้องแยก deployment|สร้าง distributed consistency, operational overhead และเงื่อนไขออฟไลน์เพิ่ม|
|SQLite เป็นฐานข้อมูลหลัก|ติดตั้งง่ายสำหรับ single-node demo|ต้องออกแบบ concurrency/room overlap ใหม่ PostgreSQL ตรงกับ transactional constraints ที่ต้องการ|
|Redis, broker, Kubernetes|ทบทวนเมื่อมีมาตรวัด queue lag, throughput หรือความต้องการ HA|รอบแรกใช้ PostgreSQL durable jobs และ reverse proxy ได้|

รุ่นของ production stack จะกำหนดที่ foundation หลังตรวจ supported Python, PostgreSQL major, driver และ matrix FastAPI/Pydantic/SQLAlchemy/Alembic รวมทั้งทดสอบ lockfile และ image ด้วย CI ไม่กำหนด pin ในเอกสารนี้ PostgreSQL มี policy รองรับ major 5 ปี FastAPI แนะนำ pin รุ่นที่ผ่าน tests โดยตรง Compose ใช้ใน dev ส่วน offline production ต้องประเมิน backup, power, TLS และเจ้าของระบบห้องสอบ. [PostgreSQL support](https://www.postgresql.org/support/versioning/) · [FastAPI version guidance](https://fastapi.tiangolo.com/deployment/versions/) · [Compose](https://docs.docker.com/compose/) · [SQLAlchemy transactions](https://docs.sqlalchemy.org/en/20/orm/session_transaction.html)

## แผนที่เอกสาร

- ข้อกำหนดและโมดูล [Traceability](01_REQUIREMENTS_TRACEABILITY.md) · [Domain](02_DOMAIN_ARCHITECTURE.md)
- รูปแบบข้อมูล [PostgreSQL](03_POSTGRESQL_DATA_MODEL.md) · [ERD](04_DATABASE_ERD.md) · [Dictionary](05_DATA_DICTIONARY.md) · [Transactions](06_TRANSACTION_CONCURRENCY_MATRIX.md)
- ระบบและสัญญา [Backend modules](07_BACKEND_MODULES.md) · [API](08_API_CONTRACTS.md) · [OpenAPI](openapi.yaml) · [Authorization](09_AUTHORIZATION_MATRIX.md)
- ความปลอดภัยและการสอบ [Security](10_SECURITY_ARCHITECTURE.md) · [Files](11_FILE_SUBMISSION_ARCHITECTURE.md) · [Offline](12_ONLINE_OFFLINE_ARCHITECTURE.md) · [Agent](13_AGENT_INTEGRATION_BOUNDARIES.md)
- การนำไปใช้ [Migration](14_MIGRATION_STRATEGY.md) · [Testing](15_TESTING_STRATEGY.md) · [ADR](16_ARCHITECTURE_DECISIONS.md) · [Roadmap](17_IMPLEMENTATION_ROADMAP.md)

## V4.1 architecture closure

- [Deadline, locked commitment and completion](18_DEADLINE_UPLOAD_COMPLETION_POLICY.md) · [Offline credential and authority](19_OFFLINE_CREDENTIAL_AND_AUTHORITY_LIFECYCLE.md) · [Attempt, rebind and recovery](20_ATTEMPT_RESUME_REBINDING_AND_RECOVERY.md)
- [Invariant verification](21_ARCHITECTURE_INVARIANT_VERIFICATION_MATRIX.md) · [Scenario review](22_ARCHITECTURE_SCENARIO_REVIEW.md) · [Validation evidence](23_ARCHITECTURE_VALIDATION_EVIDENCE.md)

## WP21 Backend Foundation

V5 อนุมัติขอบเขต Foundation แบบจำกัดแล้ว ดู [implementation status](24_WP21_IMPLEMENTATION_STATUS.md) สำหรับ endpoints ที่รันจริงและสถานะตรวจรับ. V4.1 business API และนโยบายด้านข้อสอบยังเป็น target design สำหรับเฟสที่ต้องขออนุญาตต่อไป.

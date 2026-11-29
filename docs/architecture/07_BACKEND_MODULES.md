# WP14 — Backend modules และ integration style

**Design candidate.** Proposed directory layout สำหรับ review

```text
backend/
  app/
    main.py                        # composition root and app factory
    api/v1/                        # routers and common HTTP errors
    config/                        # typed settings, secret references
    infra/                         # db session, storage implementations, clock
    identity/ users/ academic/ courses/ roster/
    rooms/ exams/ attempts/ timing/ submissions/ audit/ monitoring/
    agent/                         # future interface boundary
  migrations/                      # planned Alembic location
  tests/{unit,integration,contract,concurrency,migration}/
```

แต่ละโมดูลมี command/query handlers, domain rules, Pydantic write/read schemas, SQLAlchemy mappings และเฉพาะ repository ports ที่แยก infra ได้ การใช้ Pydantic DTO ด้าน API ช่วยตัด internal columns, secrets, device material และ audit payload ที่ไม่จำเป็นออก Composition root รับ auth verifier, Clock, UoW และ FileStorage adapters ผ่าน FastAPI dependencies

หนึ่ง mutation use case เปิด transaction boundary หนึ่งครั้งตาม matrix Repository flush เพื่อใช้ PK/constraint และไม่ commit เอง Pydantic ตรวจ request shape ก่อนเข้า use case service ตรวจ permission/relationships/time ซ้ำแล้วแปลง error เป็น RFC-style problem response Transaction rollback เมื่อข้อใดผิด มี durable job ที่ claim ใน PostgreSQL สำหรับ timeout/export/reconciliation ใช้ lease และ retry แบบมีเพดาน ถ้า worker ตายให้ reclaim lease แล้วดำเนินการแบบ idempotent

FileStorage port candidate มี putTemp(stream,limits), seal(temp,expectedDigest), inspectVersion(ref), openVersion(ref) และ deleteUnreferenced(ref) โดย seal คืน location, immutable version, size, digest และ write evidence ไม่มี URL จาก client ที่ server ไปดึงเอง Logout/revocation อยู่ Identity middleware และ object authorization อยู่ใน query/use case ตาม matrix

ใช้ same-origin reverse proxy สำหรับ React/API สร้าง versioned router /api/v1 แยก health/readiness สำหรับ operator ตรวจ db, storage และ clock state ไม่คืน metadata ที่ไวต่อ security ใช้ environment variables สำหรับ non-secrets และ secret store/permissions ของ deployment สำหรับ credentials ปรับ TLS, proxy trust, CSP, request size/time, logs redaction และ backups ก่อน pilot

## V4.1 module updates

Identity adds OIDC continuation/password, exam-only scoped authorization and offline handshakes. Exam scheduling owns working occupancy claims, versioned time and local authority port. Submission separates mutable stage, locked admission, transfer proof and automatic finalizer services. Clock and durability adapter returns signed/qualified observation evidence, with separate pending states for uncertain ACK. No network/storage I/O in locked database transaction. Evidence/verifier and protected recovery adapters are explicit dependencies when provenance is required; missing providers fail closed. Retention runs scoped workers with holds/ref checks. Central/PostgreSQL jobs are adequate design candidates, no new broker required.

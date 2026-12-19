# SecureLab V7 · แผนดำเนินงาน

ฐานอ้างอิง UI คือ FE-02.6 ส่วนฐานปฏิบัติการคือ PostgreSQL ของ WP23 และ real authentication ของ WP24 ใช้คอมโพเนนต์เดิมและเชื่อม data/command adapters ตามขอบเขตของแต่ละเส้นทาง ใช้ชุดทดสอบ prototype เดิมควบคู่กับ disposable PostgreSQL และ Chromium สำหรับ real mode

| ลำดับ | ผลส่งมอบ | เงื่อนไขก่อนเปิดใช้งาน |
| --- | --- | --- |
| WP24 | ยืนยัน First Admin และ Audit Hash Chain จากฐานจริง | หลักฐาน linked account, login, first-use change, session และ connectivity |
| WP25 | Academic Hierarchy, Calendar, Class Groups และ Wizard | Migration additive, allocation concurrency, UI parity, protected backup และ restore rehearsal |
| WP26 | Student/Teacher Master, Admin provisioning และ Activation | Academic FK, validation/import, role-linked Master, account/session lifecycle |
| WP27–WP28 | Course, Teaching Plan, Sections, assignments และ rosters | Canonical Master IDs, scoped composite keys, effective membership และ snapshot prerequisites |
| WP29 | Physical/Exam Room, Computer และ readiness | Floor 4 คงเดิม ใช้ approved survey ก่อนประกาศพร้อมสอบ |
| WP30–WP31 | Exam configuration, schedule/reservations, participants และ seats | Section roster policy, no overlapping resources, publication rules |
| WP32 | Attempt, authoritative timing, adjustments และ reopening | Stable exam, account, allocation and authority links |
| WP33–WP34 | Private staged files, exact manifests, BP06A และ immutable submission | D07, durable storage proof, D/C boundaries, then immutable revision |
| WP35 | Retrieval/exports, Audit, retention and holds | Scope and receipt verification, D09 ตาม category |
| WP36 | Security, concurrency and failure tests | ทำคู่กับทุก slice และรัน final Backend suites สองรอบติดกันจาก fingerprint เดียว |
| WP37 | Cross-role E2E, compatibility, restart, recovery และ acceptance | หลักฐานทุกรอบ และ release gates แยก Local, Pilot, Production |

อ้างอิง [V6 Roadmap](docs/architecture/v6/21_IMPLEMENTATION_ROADMAP.md) และ [Dependency Matrix](SECURELAB_V6_1_MIGRATION_DEPENDENCY_MATRIX.md) สถานะปัจจุบันอยู่ใน [V7 Progress](SECURELAB_AUTONOMOUS_V7_PROGRESS.md)

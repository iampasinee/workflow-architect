# WP12 — Domain modules

**Design candidate.** หนึ่ง module เป็นเจ้าของการเขียนของตารางใน [dictionary](05_DATA_DICTIONARY.md) โมดูลอื่นเรียก public command/query services Application service ประกอบธุรกรรมข้ามโมดูลด้วย unit of work เดียว ห้าม repository อื่นเขียนข้าม ownership

|Module|ข้อมูลและความรับผิดชอบ|อ่าน/ใช้ contract|
|---|---|---|
|Identity & Authentication|provider identities, app sessions, credential lifecycle, registration proof|อ่าน status/role จาก Users; orchestration activate แยกจาก token verification|
|Users & Roles|accounts และ Student/Teacher/Admin profiles, provisioning/suspension|Academic ตรวจ major/cohort; Identity session revoke ผ่าน application workflow|
|Academic|faculty/department/major/group, sequence allocator, authoritative Current Academic Year and derived BE year|อนุญาตลบตาม FK และ guards ของ Consumers|
|Course & Section|Course/Section, teacher assignment, stable lookup|Users, Academic active relationships|
|Cohorts & Roster|cohort selectors, exceptions, candidate roster, freeze สำหรับ Exam|Course & Section, Users; Exam เรียก freezeผ่าน application service|
|Room & Device|fixed catalog, layout/seat availability, computer bindings|reads reservation guard ผ่าน scheduling orchestration|
|Exam Configuration|draft, policy versions, question metadata|Course, Room, validation templates|
|Exam Scheduling|authority, room reservation, exam and seat assignment snapshots|Config, Room, Roster; update all in same tx|
|Attempt|exam admission, exclusive attempt session and history of binding epochs, resume/rebind|Identity, Exam, Roster, Timing; trusted clock/node|
|Timing|extension events, occupancy conflict guard, reopening grants and D/R snapshots|Exam, roster scope, clock|
|Submission|staged slots, immutable T14 commitments, T15 receipts and verified T11 revisions|Attempt, Timing, File Storage; audit via transaction hook|
|File Storage|object/part metadata, durable staging, sealed private version, constrained GC|port + verification receipt; no reverse dependency on submission|
|Audit|append success/deny, authorized view/export, approved retention orchestration|actor/reference IDs snapshot; no callbacks into commands|
|Violation Monitoring|evidence projection, review/acknowledgement, risk views|Exam scope, Audit/Agent ingress; provenance required|
|Agent Enrollment & Evidence (future)|device credentials, heartbeat, signed sequence, policy/manifest evidence|Room & Device, Attempt and Violation via narrow interfaces|

Dependency direction stays from use cases to contracts, domain rules and ports. SQL adapters and routers call through composition root. Generic audit target and correlation IDs are historical references with typed target kind. Referential invariants for active commands live in relational columns alongside immutable event payloads.

### Cross-module workflows

- Provision Student → register with verified provider identity → activate once approved conditions hold → show eligible exam via stable Section ID → create/resume attempt only under node authority.
- Define Course period and Section targeting → resolve eligible roster → validate room/reservation → create exam, policy revision, seat plan and audit in a single transaction. Roster change freezes impacted in-progress/completed snapshots before membership updates.
- Device move updates room/seat association and emits separate authorized audit. Attempt rebind must verify policy and revoke old binding.
- Attempt creates a staged file slot → storage verifies an immutable object generation → finalization selects ready generations → freezes a revision and logs it. Teacher export uses finalized revisions with policy-approved visibility.

Authority & Offline owns delegation/current writer, credential challenge and signed checkpoint/ingestion under BP02/10. Retention owns versioned categories, authorized actions and holds under BP11. Live binding module is part of initial model, credential and Agent/face enforcement dependencies are explicitly phased. T14–T19 compose cross-module commands with same lock and audit rules. See [transaction matrix](06_TRANSACTION_CONCURRENCY_MATRIX.md).

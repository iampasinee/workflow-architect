# SecureLab V4.1 — Architecture Acceptance Closure

## 1. Executive Summary

WP19–WP20 ปิดงานออกแบบและตรวจเอกสารครบตามขอบเขต V4.1. อนุมัติแล้วเฉพาะนโยบาย BP01–BP11 และ BP06A. แบบกำหนด manifest ที่ล็อกก่อนหรือที่ D และรับ bytes เดิมได้ถึง C=D+120 วินาทีในช่วง scheduled. พร้อมส่งให้เจ้าของตรวจแบบและพิจารณา WP21 แบบจำกัด. การอนุมัติ Backend implementation ยังไม่เกิดขึ้น.

## 2. Initial Repository Baseline

เริ่มที่ HEAD `b37a28f44793c3ca899ca30634d02e5dc68f625e` พร้อม V2/V3 working tree เดิม. ตรวจ repository status, 20 domain scripts, lockfile v3, runtime readers, exam timing, และ prototype upload timer ที่ `ExamSessionView.tsx:788–800`.

## 3. Historical Architecture Baseline

V3 รายงาน 49 entities, 76 FK, 87 operations, 68 paths, 73 schemas. การตรวจ full OpenAPI และ Mermaid rendering ของ V3 ยังไม่รัน. คงรายงาน V1–V3 เป็นหลักฐานเดิม.

## 4. Approved Business Policies

BP01 OIDC + password, BP02 offline credential, BP03 same Attempt, BP04 supervised rebind, BP05 verified recovery/provenance, BP06 time, BP06A locked completion, BP07 immutable revision, BP08 reopening scope, BP09 physical conflicts, BP10 sole authority, BP11 retention. [Policy register](docs/architecture/16_ARCHITECTURE_DECISIONS.md)

## 5. ADR Integration

รักษา ADR-01–17 เดิมและแยก status ของนโยบายอนุมัติออกจาก mechanism. เพิ่ม ADR-18/19 สำหรับ evidence/recovery และ transfer protocol. ประเด็นที่ปิดแล้วรวม password, attempt resume, latest-current revision, room conflict และ single-authority.

## 6. Approved BP06A Decision

การรับข้อมูลหลัง D จำกัดให้เฉพาะ Admission และ manifest ที่ durable แล้วก่อนหรือที่ D. สิทธิ์นี้เป็นสิทธิ์ส่ง bytes ที่ตรึงไว้และแยกจากการทำข้อสอบ เลือก authorization basis ต่อ admission และตรึงผล.

## 7. Scheduled 10-second Policy Supersession

กำหนด 10 วินาทีตาม V1–V3 เป็น historical prototype behavior. Source/test ปัจจุบันคงเดิม. Target ไม่บวก 10 วินาทีกับ W. งานแทน mock timer อยู่ WP26.

## 8. Approved 120-second Upload Completion

ค่าเริ่มต้นและเพดาน W=120 วินาที. D แยกตาม Student, C=D+W. Retry, refresh, restart หรือ token renewal ไม่สร้าง C ใหม่.

## 9. File Commitment and Manifest Locking

T14 ผูก Attempt/Session/Binding/authority/policy, identity, generation, คำถาม, ชื่อและ digest/bytes ที่ระบุ. หลังล็อกปฏิเสธ add/remove/rename/replace/content change. Part candidate ผูก digest และขอบเขต exact bytes เพื่อตรวจ retry.

## 10. Durable Admission

เสนอหลักฐาน post-ACK จาก authority หลัง synchronous DB flush. Arrival, reservation และ transaction-start time ไม่เพียงพอ. Candidate ที่ยังไม่มี timely proof ไม่ออก transfer authorization. Late/uncertain ACK fail closed โดยอาจปฏิเสธใกล้ boundary จึงต้อง fault test ก่อนใช้งานจริง.

## 11. Timing Boundary Matrix

Scheduled ใช้ A≤D และ B≤C; reopening ใช้ A<R และ B<R. ตัวอย่าง D 12:00:00 ให้ C 12:02:00. B=12:02:00 ผ่านด้านเวลา, B=12:02:01 ไม่ผ่าน. Independent scheduled scope เท่านั้นที่ใช้ C. [Deadline matrix](docs/architecture/18_DEADLINE_UPLOAD_COMPLETION_POLICY.md)

## 12. Upload Completion and Finalization

T15 ต้องรับ bytes ครบและ freeze สิทธิ์เขียนก่อนหรือที่ C. T11 server worker ใช้ proof ที่รับทันเวลาเพื่อ verify/seal/finalize ภายหลังได้. บันทึก receipt time ตามการตัดสินจริงและแสดงหลัง commit.

## 13. Retry and Recovery Architecture

Retry ผูก exact Admission, transfer part, manifest, file/content, epoch, session และ C. Rebind ต้อง revoke เดิม รับ recovery เฉพาะหลักฐานที่อนุมัติ. Receipt replay คืออ่านผลเดิม. [Attempt and recovery](docs/architecture/20_ATTEMPT_RESUME_REBINDING_AND_RECOVERY.md)

## 14. File Provenance Limitations

SHA-256 และ signature ช่วยยืนยัน bytes/ผู้รายงานตาม scope. Origin ยังต้องมี workspace lineage, device + session evidence และ policy. Copy, telemetry loss และ TOCTOU ทำให้ attribution ไม่ครบ. Acceptance ที่ไม่มี mandatory evidence ถูกปฏิเสธ.

## 15. Database Architecture Corrections

แก้ composite Session↔Account↔Student, Course Period reparent bypass, canonical academic year, one Attempt across states, live Device/Seat uniqueness, managed IPv4/MAC/global uniqueness และ exact sealed-version ownership.

## 16. Updated Entity and Foreign Key Counts

66 tables และ 116 FKs, เพิ่ม 17 tables จาก V3 สำหรับ settings, resources/authority, credentials/challenge, session/commitment/part/receipts/provenance/recovery/retention. [Dictionary](docs/architecture/05_DATA_DICTIONARY.md)

## 17. Constraint Matrix

18 invariant rows ระบุ PK/unique/composite FK/check, MATCH SIMPLE nullable scopes, overlap exclusion, service authorization และ runtime tests. [Invariant matrix](docs/architecture/21_ARCHITECTURE_INVARIANT_VERIFICATION_MATRIX.md)

## 18. Concurrency and Transaction Architecture

T01–T19 ใช้ explicit locks, deterministic order, optimistic versions, constrained writes และ scoped replay. วัด contention และ race ใน PostgreSQL จริงเมื่ออนุมัติ. [Transaction matrix](docs/architecture/06_TRANSACTION_CONCURRENCY_MATRIX.md)

## 19. Authentication Architecture

Google issuer+subject verification และ password เป็นข้อกำหนด. Argon2id, session rotation/revoke, CSRF และ approved recovery. Admin provisioning แยก role และไม่อ้าง independent MFA.

## 20. Offline Credential Architecture

เตรียม scoped credential ก่อนตัด WAN. Candidate ใช้ signed exam-scoped grant และ one-time user proof แยกจาก device proof. Revocation ทันทีจะรับรองไม่ได้เมื่อ Local ถูกตัดจาก Central. [Offline lifecycle](docs/architecture/19_OFFLINE_CREDENTIAL_AND_AUTHORITY_LIFECYCLE.md)

## 21. Attempt Resume and Device Rebinding

Reauth, check same identity/eligibility/device/authority/time, rotate exclusive session. T16 Teacher validate ทั้งต้นทางและปลายทาง, revoke old epoch และบันทึกเหตุผลโดยรักษา Attempt/timing/history.

## 22. Room Reservation Conflicts

T09 ปฏิเสธ extension ที่ทับแถว/ที่นั่ง/เครื่องของรอบอื่น. Post-D transfer ไม่ต่อเวลา occupancy. จัด handover/pre-stage และ verified recovery เฉพาะภายใน C.

## 23. Authority and Offline Recovery

Local ที่เตรียมพร้อมยังทำงานใน LAN เมื่อ WAN ขาด. Local/LAN ขัดข้องใช้ recovery ที่มีหลักฐานและ fencing. Epoch ใหม่อย่างเดียวไม่หยุด writer เดิมที่ disconnected. Sync validate signed sequence, exact object hashes, duplicate/conflict quarantine.

## 24. Submission Revision Architecture

T11 append immutable revision และ receipt, current คือ ordinal ล่าสุดที่สำเร็จ. Reopening เปลี่ยน staged set สำหรับ revision ใหม่ของ Attempt เดิม. default current retrieval/export, grading ระบุ revision ที่ตรวจและไม่เปลี่ยนคะแนนโดยอัตโนมัติ.

## 25. Audit and Retention Architecture

Atomic success audit กับ mutation, denial ใช้ durable path ตาม policy. Retention version แยกประเภท, hold และ approved purge/backup. Audit DB permissions, externally anchored hash chain และ WORM มีข้อจำกัดต่างกัน. ยังไม่กำหนด institutional durations.

## 26. API and OpenAPI Changes

106 operations, 86 paths, 102 schemas. ตรวจ actor/TX/path/headers/error labels. เพิ่ม scoped admissions/parts/receipts, password/offline, rebind/recovery, current revision, authority และ retention. นำ public Student finalize candidate ของ V3 ออกใช้ worker. [API](docs/architecture/08_API_CONTRACTS.md)

## 27. Full OpenAPI Validation Results

OpenAPI 3.1 ใช้ local openapi-spec-validator 0.9.0 ผ่าน full structural check. Schema probes 10/10. แก้ missing provenance schema reference เป็น explicit const แล้ว rerun. [Validation evidence](docs/architecture/23_ARCHITECTURE_VALIDATION_EVIDENCE.md)

## 28. Mermaid Rendering Results

เรนเดอร์ครบ 12/12 ด้วย Mermaid 12.4.0 และ Chromium 159.0.8154.6. ปรับความสัมพันธ์ room reservation และ durable upload receipt ให้ 0..1 ตาม unique key แล้วเรนเดอร์ซ้ำ.

## 29. Cross-document Verification

Node ตรวจ 1,285 schema references, PK/FK type และ target uniqueness, ERD edges, API/TX IDs, approved policy status, error registry, timing grammar และ whitespace. ใช้ validator scripts ภายใต้ `docs/architecture/validation/`.

## 30. Architecture Scenario Review

ทบทวน 122 แบบ tabletop รวม 40 BP06A covers D/C/R, ACK, byte evidence, replay, Device rebind, LAN/authority, immutable revisions และ holds. [Scenario review](docs/architecture/22_ARCHITECTURE_SCENARIO_REVIEW.md)

## 31. Frontend Preservation Verification

Fingerprint ตรง V3 `C61C0EF734B39B3E337CF6F5440E78E28875F98BDA1E270C7D05412766E51AAC`. ไม่มีการเปลี่ยน frontend source, tests, dependencies หรือ config. Working tree เดิมยังอยู่.

## 32. Frontend Regression Results

238/238 domain, 33/33 E2E หนึ่งรอบ (4 workers, retries 0, 57.2 s command), lint, scoped strict persistence และ frontend production build ผ่าน. V2 สองรอบเป็นหลักฐานย้อนหลังแยกกัน. รายละเอียดรายคำสั่งอยู่เอกสาร 23.

## 33. Dependency Audit Results

npm audit และ npm audit --omit=dev exit 0 และ 0 vulnerabilities ในรอบนี้. Build warning เดิมคือ chunk >500 kB. เครื่องมือตรวจเอกสารติดตั้งใน temp โดยไม่เปลี่ยน package manifests.

## 34. Files Changed

ปรับเอกสาร 00–17 และ `openapi.yaml`. เพิ่มเอกสาร 18–23 และ scripts ตรวจ 3 ไฟล์ใน `docs/architecture/validation/`. เพิ่ม checkpoint และ closure report. รายงาน V1–V3 คงเดิม.

## 35. Remaining Owner Decisions

ดูตารางด้านล่าง. ค่า 120 วินาทีและ BP01–BP11/BP06A ปิดการตัดสินแล้ว. การอนุมัติกลไกและ deployment เป็นงานแยก.

## 36. Known Limitations

Post-ACK observation เป็น upper bound ที่ conservative และอาจปฏิเสธ near-cutoff เมื่อหลักฐานไม่ครบ. Cross-store durability ไม่มี atomic commit. Safe recovery เมื่อไม่รู้สถานะ writer เดิมต้องหยุด affected exam. Backend/PostgreSQL runtime และ actual user data ยังไม่ได้ตรวจ.

## 37. Remaining Security Risks

ต้องทดสอบ clock integrity, partial durability/ACK loss, privileged audit alterations, compromised Agent/Local, privacy scopes, key lifecycle, recovery evidence และ backup/restore. Block deployment ที่ยังพิสูจน์ mandatory origin ไม่ได้.

## 38. Future Benchmark Requirements

วัด turnaround/throughput, duration/timeout rejection, bytes durability และ false rejection ขณะ contention ทั้ง LAN/Online. ใช้หลาย file sizes, Student concurrency และ crash recovery. ยังไม่มีผล performance ของ production.

## 39. Backend Implementation Roadmap

WP21 Foundation สามารถแยกขออนุมัติได้สำหรับ isolated tooling, DB role/migration/test pattern และ health. WP22–WP26 staged rollout ตาม contract; Agent/Face/Offline production แยก approval. [Roadmap](docs/architecture/17_IMPLEMENTATION_ROADMAP.md)

## 40. Final Architecture Acceptance Recommendation

ส่งให้ owner review แบบและข้อเสนอ WP21 จำกัด. `READY_FOR_BACKEND_IMPLEMENTATION=NO`. `READY_FOR_LIMITED_BACKEND_FOUNDATION_REVIEW=YES`. Owner architecture acceptance และ runtime security คง `NOT_RUN`.

## ตารางประเด็นคงเหลือ

|Decision และเหตุผล|ข้อเสนอ / ทางเลือก|ผลต่อ gate|งานที่พิจารณาแยกได้หลังอนุญาต|
|---|---|---|---|
|อนุมัติ architecture baseline และ WP21 scope/stack, versions, local DB/driver compatibility|เริ่ม Modular Monolith isolated dev; alternative defer stack จนมี deployment constraint|บล็อก implementation ทุก work package จนได้ explicit authorization|review WP21 และตั้ง acceptance criteria ก่อนลงมือ|
|วิธี reverify account recovery, no-camera และ biometric governance|reverified same institutional subject + supervised exception; candidate identity provider/local verifier ต้องผ่าน evaluation|บล็อก recovery/real identity rollout ใน WP22/Future verification|ออกแบบ foundation, domain tests และ interface กับ dummy fixtures|
|กลไก Offline user PoP, clock drift thresholds, operator fencing and restart/recovery|signed scoped grant + challenge, approved same-node restore; alternate supervised provisioned proof, no auto split-brain|บล็อก production Offline rollout|secure online foundation และ immutable contracts|
|วิธีพิสูจน์ provenance/Agent และ handover เมื่อเครื่องถูกส่งต่อก่อน C|pre-stage and finalize server-side; verified authorized recovery ขณะมีเวลา, no extra occupancy|บล็อก production submission certification ของ managed exams|availability test harness และ storage contracts บน synthetic data|
|Limits/adapter after benchmark และ conservative ACK latency near D/C|private filesystem LAN/compatible central storage, record bounded quotas and hold proof; capacity review before numeric production choices|บล็อก pilot sizing/policy publication WP25; W=120 approved|foundation, fixture-based proof model tests once approved|
|Revision access, grading lock/publication and retention by separate category|current default and restricted historical access, grade pins version; hold approval before purge. Alternative institutional read/publish windows|บล็อก real grading/export visibility หรือ automated purge, ไม่บล็อก core revision design|immutable manifests/history and policy contracts|
|สิทธิ์ actual browser export/legacy quarantine disposition|read-only signed inventory and dry run, manual matches; alternative retain read-only legacy history|บล็อก actual import/cutover|synthetic migration rehearsals|

## Mandatory final gates

|Gate|Status / value|Verification scope|
|---|---|---|
| WP19_BUSINESS_POLICY_INTEGRATION_COMPLETED | YES | Policy register และ traceability ครบ |
| BP01_TO_BP11_APPROVED_POLICIES_INTEGRATED | YES | เชื่อม BP01–BP11 กับ ADR, invariants, API และ scenarios |
| BP06A_OWNER_APPROVED | YES | อนุมัติโดยข้อความ V4.1 |
| UPLOAD_COMPLETION_LIMIT_APPROVED | YES | initial scheduled hard ceiling |
| UPLOAD_COMPLETION_LIMIT_SECONDS | 120 | exact approved initial seconds |
| PREVIOUS_SCHEDULED_GRACE_SUPERSEDED | YES | target 120 s แทน historical 10 s; prototype คงเดิม |
| LOCKED_FILE_COMMITMENT_REQUIRED | YES | immutable manifest header + entries + exact parts |
| SERVER_DURABLE_ADMISSION_REQUIRED | YES | authorized node proof หลัง synchronous acknowledgment |
| REOPENING_GRACE_UNCHANGED | YES | expiry exclusive, extra = 0 s |
| INDIVIDUAL_TIMING_ISOLATION_PRESERVED | YES | D คำนวณ room + individual ของคนเดียว |
| LATEST_VALID_GRANT_WINS_PRESERVED | YES | max expiry เฉพาะ grant ที่ยังมีสิทธิ์และไม่ถูก revoke |
| RESERVATION_CONFLICT_POLICY_PRESERVED | YES | BP09 ตรวจ row/seat/device conflict ใน T09 |
| SINGLE_AUTHORITY_POLICY_PRESERVED | YES | Central Online, Local Offline; transfer requires fencing |
| DEADLINE_BOUNDARY_CONSISTENCY_VERIFIED | YES | schedule A≤D / B≤C, reopen A<R / B<R ทั้ง policy และ contract |
| DURABLE_ADMISSION_DESIGN_VERIFIED | YES | Post-ACK upper bound และ deny ถ้าขาดหลักฐาน |
| MANIFEST_COMMITMENT_DESIGN_VERIFIED | YES | exact generation/name/size/hash/parts |
| UPLOAD_COMPLETION_CUTOFF_VERIFIED_IN_DESIGN | YES | C=D+120 s, incomplete/after C denied |
| UPLOAD_RETRY_DEADLINE_PRESERVED_IN_DESIGN | YES | same manifest, cutoff, epoch and proof |
| FINALIZATION_TIMESTAMP_SEMANTICS_DOCUMENTED | YES | byte/stage/seal/finalize/acceptance timestamps แยกกัน |
| REOPENING_EXPIRY_SEMANTICS_PRESERVED | YES | exclusive R ไม่มี BP06A window |
| PHYSICAL_RESOURCE_CONFLICTS_ASSESSED | YES | actual occupancy, supervised handover, no automatic 120 s reservation |
| SUBMISSION_REVISION_ARCHITECTURE_COMPLETED | YES | immutable revisions, latest successful current |
| AUTHORIZED_FILE_RECOVERY_ARCHITECTURE_COMPLETED | YES | T18 source/epoch/generation and verified provenance |
| TRUSTED_FILE_COMMITMENT_LIMITATIONS_DOCUMENTED | YES | hash/signed evidence limitations and TOCTOU |
| ORIGINAL_FILE_PROVENANCE_REQUIREMENT_PRESERVED | YES | fails closed on insufficient origin evidence |
| OFFLINE_CREDENTIAL_ARCHITECTURE_COMPLETED | YES | scope and prepared challenge/PoP lifecycle documented |
| ATTEMPT_RESUME_ARCHITECTURE_COMPLETED | YES | same Attempt, reauth, no retake/clock reset |
| DEVICE_REBINDING_ARCHITECTURE_COMPLETED | YES | historical epoch, old revoke, Teacher approval |
| AUTHORITY_RECOVERY_ARCHITECTURE_COMPLETED | YES | restore, fenced transfer, import dedupe and quarantine |
| RETENTION_ARCHITECTURE_COMPLETED | YES | versioned categories, holds, purge and backup; periods pending |
| DATABASE_INVARIANTS_DOCUMENTED | YES | 18 invariants with proposed constraints and test plans |
| TRANSACTION_BOUNDARIES_DOCUMENTED | YES | T01–T19 |
| CONCURRENCY_STRATEGIES_DOCUMENTED | YES | lock order, unique/exclusion, bounded retry, idempotency |
| ERD_RELATIONSHIPS_VERIFIED | YES | 66 tables and 116 typed FK references/cardinalities |
| API_CONTRACT_CONSISTENCY_VERIFIED | YES | 106 operations and cross-document contract/error checks |
| AUTHORIZATION_MATRIX_VERIFIED | YES | object/actor state, time, device and authority guards |
| FILE_EXECUTION_BOUNDARY_PRESERVED | YES | Upload/Preview/Storage never execute |
| ARCHITECTURE_SCENARIOS_REVIEWED | YES | 122 tabletop cases, 40 BP06A |
| FULL_OPENAPI_VALIDATION_PASSED | YES | openapi-spec-validator 0.9.0 exit 0; schema examples 10/10 |
| ALL_MERMAID_DIAGRAMS_RENDERED | YES | 12/12 Mermaid 12.4.0 Chromium local renderer |
| CROSS_DOCUMENT_CONSISTENCY_VERIFIED | YES | Node and manual semantic review passed |
| FRONTEND_FINGERPRINT_UNCHANGED | YES | exact match V3 and V2 |
| FRONTEND_DOMAIN_REGRESSION_PASSED | YES | 238/238 across 20 scripts |
| FRONTEND_E2E_REGRESSION_PASSED | YES | 33/33 one new round, default 4 workers, no retry/skip |
| TYPESCRIPT_PASSED | YES | lint and scoped strict persistence |
| PRODUCTION_BUILD_PASSED | YES | frontend build exit 0, chunk warning |
| WHITESPACE_VALIDATION_PASSED | YES | git diff --check and new architecture file whitespace |
| DEPENDENCY_AUDIT_REVIEWED | YES | full + omit dev 0 findings in recorded run |
| WP20_ARCHITECTURE_CLOSURE_COMPLETED | YES | WP20A–G design and evidence completed |
| ESSENTIAL_ARCHITECTURE_DECISIONS_APPROVED | NO | กลไก PostgreSQL/auth/storage/production rollout ยังเป็น proposals |
| OWNER_ARCHITECTURE_ACCEPTANCE | NOT_RUN | รอการตรวจรับโดยเจ้าของ |
| ACTUAL_USER_DATA_VERIFIED | NOT_RUN | controlled fixtures only |
| BACKEND_RUNTIME_VERIFIED | NOT_RUN | architecture-only |
| POSTGRESQL_RUNTIME_CONSTRAINTS_VERIFIED | NOT_RUN | constraint design and FK checks only |
| AGENT_ENFORCEMENT_VERIFIED | NOT_RUN | future managed device implementation |
| PRODUCTION_SECURITY_VERIFIED | NOT_RUN | future authorized verification |
| PRODUCTION_UPLOAD_LOAD_VERIFIED | NOT_RUN | future synthetic load and recovery benchmarks |
| READY_FOR_BACKEND_IMPLEMENTATION | NO | ยังรออนุมัติ architecture และ implementation scope |
| READY_FOR_LIMITED_BACKEND_FOUNDATION_REVIEW | YES | isolated WP21 proposal available for owner review; separate authorization required |

# SecureLab V6.1 · Architecture Acceptance Closure

9 ธันวาคม 2569 · พร้อมขอ Owner Approval สำหรับ WP22 เฉพาะ foundation requalification · WP22 ยังไม่เริ่ม

ตรวจ FE-02.6 33/33, Cross-role 20/20, 279/279 Domain และ 113/113 Chromium จากรายงานและ machine-readable V6 evidence. การรัน suite เต็มเป็นผลของ revision runtime เดียวกันใน V6; V6.1 รันเฉพาะ architecture validation. Frontend fingerprint E4B4FB6DCA20D7596CB8423F7D5BBF65B68D74EB031FB1EE8F8DE1B80111278C และ Backend fingerprint 86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF ตรงทั้งก่อนและหลัง. ใช้ source, WP21 historical reports, V4.1 approved policies และ V6 candidate/evidence ประกอบการ review.

### Delta และผลกระทบ

- คง 75 tables (62 initial, 13 deferred) และ 131 FK (103 initial, 28 deferred). เพิ่ม audit chain attributes 4 และ Exam release_mode 1. แก้ ERD จากความหมายของ partial unique, nullable และ unique subsets. บังคับ singleton first bootstrap จาก bootstrap_installation และเก็บ capability ด้วย can_provision.
- Dependency graph ครบ 62 initial tables. Bootstrap Audit WP23 เพิ่ม context FK แยก WP30/32/34 และไม่ต้องแก้ event เดิม. Idempotency ย้ายมาที่ WP24 ก่อน consumer. ต้องทดสอบ migration และ concurrency บน PostgreSQL ที่ได้รับอนุญาตในอนาคต.
- OpenAPI 113 → 117 operations. เพิ่ม Student detail และสาม operations สำหรับ unpublished preparation, privileged Pilot release และ publication. Student list now has authorized filters, stable cursor and accurate scoped counts. เสริม contract filters สำหรับ Teacher roster, Course, Section, Exams, Rooms, Answer Repository และ Audit.
- คง BP05/BP06A ฉบับ approved. Proposed Pilot ใช้ DB, actual storage/retrieval และ hash พร้อม origin unverified และ pilot receipt. Graded ต้องมีหลักฐานก่อนเปิดรอบและต่อไฟล์ตอนรับคำตอบ. Ordinary Teacher ไม่มีสิทธิ์เปลี่ยนโหมดหรือออกใบรับคำตอบ graded. คง OIDC, Face, Agent deferred และแยก readiness จาก device proof.
- ADR-12 เดิมเป็น proposed. V6.1 ระบุ hash chain ตั้งแต่ WP23 พร้อมข้อจำกัด privileged rewrite ก่อนมี independent checkpoint. คง BP11 retention/hold และห้ามสื่อว่า append-only permissions ให้ tamper-proof assurance.

### Owner decision gates

| ก่อนงาน | Decision และขอบเขต |
| --- | --- |
| WP22 | D01 และ explicit architecture acceptance เท่านั้น ระบุ disposable environment และอนุญาต requalification |
| WP23 | D02/D03 ก่อน seed และ D04 ก่อน bootstrap |
| WP24 | D04 activation delivery และ D05 session/recovery |
| WP33/34 และ graded rollout | D07 storage และ D06 สำหรับ mode/evidence policy |
| WP35/37 | D09 ก่อน purge/production และปิด graded gate ตาม D06 |
| กรณีแยก | D08 legacy import/reset และ D10 deferred integration ไม่ใช่ precondition ของ WP22; D11/D12 คงส่วนที่อนุมัติแล้วและตรวจกลไกตาม WP |

[Owner register D01–D12](SECURELAB_V6_OWNER_DECISION_REGISTER.md) · [WP22 approval checklist](SECURELAB_V6_1_WP22_APPROVAL_CHECKLIST.md).

### Validation

| Check | Actual result |
| --- | --- |
| Semantic, FK order, ERD, traceability | uv run --with openapi-spec-validator==0.9.0 python docs/architecture/v6/validation/verify-v6.py · exit 0 · 131 FK edges, 62 migration nodes, 103 FK phases, 21 requirements, 20 cross-role mappings, 15 schema examples |
| Full OpenAPI | uv tool run --from openapi-spec-validator==0.9.0 openapi-spec-validator --validation-errors all docs/architecture/v6/openapi.yaml · exit 0 · 117 operations, 1,431 local references checked by semantic validator |
| Mermaid | Existing V6 local Chromium renderer + Mermaid 12.4.0 isolated tooling · exit 0 · 8/8 diagrams |
| git diff --check | exit 0; existing Git LF/CRLF notices possible |
| Backend runtime / SQL migration execution / BP06A runtime | NOT_RUN by scoped design |

[Semantic review](SECURELAB_V6_1_SEMANTIC_ARCHITECTURE_REVIEW.md) · [Dependency matrix](SECURELAB_V6_1_MIGRATION_DEPENDENCY_MATRIX.md).

### Completion gates

| Gate | Result |
| --- | --- |
| ERD_CARDINALITY_SEMANTICALLY_VERIFIED | YES |
| DATA_DICTIONARY_CONSTRAINTS_CONSISTENT | YES |
| MIGRATION_DEPENDENCIES_VERIFIED | YES |
| EARLY_BOOTSTRAP_AUDIT_DEPENDENCIES_RESOLVED | YES |
| ACCOUNT_PROFILE_CARDINALITIES_VERIFIED | YES |
| FRONTEND_API_FILTER_COVERAGE_VERIFIED | YES |
| APPROVED_AUDIT_REQUIREMENTS_PRESERVED | YES |
| BP05_PRESERVED | YES |
| BP06A_120_SECOND_POLICY_PRESERVED | YES |
| GRADED_EXAM_RELEASE_GATE_PRESERVED | YES |
| DEFERRED_FEATURE_BOUNDARIES_VERIFIED | YES |
| OWNER_DECISIONS_MAPPED_TO_WORK_PACKAGES | YES |
| FULL_OPENAPI_VALIDATION_PASSED | YES |
| MERMAID_RENDERING_VERIFIED | YES |
| FRONTEND_RUNTIME_SOURCE_UNCHANGED | YES |
| BACKEND_RUNTIME_SOURCE_UNCHANGED | YES |
| NO_ACTUAL_DATA_DELETED | YES |
| READY_FOR_WP22_OWNER_APPROVAL | YES |
| OWNER_V6_ARCHITECTURE_ACCEPTANCE | NOT_RUN |
| WP22_AUTHORIZED | NO |
| WP22_STARTED | NO |

YES สำหรับ design controls หมายถึงตรวจจาก model/contract/docs. ไม่มีการเริ่ม WP22, apply migration, สร้าง credentials, หรือแก้ runtime.

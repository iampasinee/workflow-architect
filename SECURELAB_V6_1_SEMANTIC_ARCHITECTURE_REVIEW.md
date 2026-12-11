# SecureLab V6.1 · Semantic Architecture Review

| Area | หลักฐานและปัญหา | การแก้ / verification |
| --- | --- | --- |
| Diagram cardinality | V6 incorrectly read partial unique index as unconditional, and ignored unique subset in role-pair FK | V6.1 uses unconditional unique subset of FK attributes or full PK; validates nullability; Section and credentials are historically many, Accounts each subtype at most one |
| Bootstrap | admin_profile implied bootstrap=true without column; audit FKs depended on later schema | bootstrap_installation sole designation; can_provision actual capability. Serialize bootstrap and last-Admin operations; introduce audit context FKs WP30/32/34 |
| Early prerequisites | Idempotency arrived after early registration/import APIs; WP24 profile may need WP26/28/30 tables | Idempotency WP24; migrate/feature-enable slices separately. Bootstrap uses its own singleton rather than replay table |
| Student directory | StudentManagement uses full-collection filters and counts; V6 list shape lacked consistent typed response | GET students applies canonical scopes before keyset; stable authorized query+exact counts. GET detail separate. Admission data and derived Current Year consistent with Bangkok calendar |
| Other API screens | Missing or ambiguous term/date/roster/room/answers filters | Typed per-route filters for canonical scope. Readiness distinct from identity; pilot monitoring/archive labeled. Drafts remain owner-scoped |
| Audit | V4.1 ADR-12 PROPOSED and distinguishes append-only, optional hash chain/anchor and WORM | Proposed chain_seq/previous_digest/event_digest/canonical_version. WP23 starts chain, restricted writer and future independent checkpoint. BP11 preserved |
| Pilot and Graded | V6 transport design had no explicit publication and receipt separation for a non-graded Pilot | Immutable mode, owner deployment permission, scoped Release Admin, versioned Exam publication. Pilot receipt origin unverified and barred from grade export. BP05 evidence required for graded |
| Evidence | Actual V6 validation files and historical runs parsed; old V3 exact snapshot unavailable | Scope is architecture. No runtime or DDL behavior claims |

ผล review ใช้ [WP21 Foundation](SECURELAB_WP21_BACKEND_FOUNDATION_REPORT.md), [Closure](SECURELAB_WP21_CLOSURE_REPORT.md), [V6 evidence](docs/architecture/v6/validation/evidence.json), [V4.1 policy register](docs/architecture/16_ARCHITECTURE_DECISIONS.md), [StudentManagement](src/components/admin/StudentManagement.tsx) และ [Migration matrix](SECURELAB_V6_1_MIGRATION_DEPENDENCY_MATRIX.md).

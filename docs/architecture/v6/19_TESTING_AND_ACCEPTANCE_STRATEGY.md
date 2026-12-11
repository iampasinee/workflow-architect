# Testing and Acceptance Strategy V6

FE-02.6 historical 279 domain and 113 E2E across two same-fingerprint runs. V6 performs a docs-only regression rerun. Backend runtime integration, BP06A runtime and production assurance await implementation. Use isolated Chromium, fixture accounts, new test DB/roles/private object prefix. Live DB scenarios below are required after approval. Owner browser is out of bounds.

| Cross-role | Path | Future API | Service and DB invariants | Required API/E2E result |
| --- | --- | --- | --- | --- |
| 01 | New Master joins roster | create Student → configure/add roster → eligible Teacher view | T02/T04 unique normalized identity, Section membership FK | same studentId and one projected row |
| 02 | Import duplicate across roles | preview/commit Student CSV/XLSX/PDF then Teacher roster | T02 request digest + unique Master, exact batch | duplicate count unchanged and re-login sees existing Student |
| 03 | Admin Course/Section → publish | create Section then Teacher createExam | T04/T06 canonical section_id and active Primary policy | exam preserves exact Section after reload |
| 04 | Co-Teacher granted | Admin update assignments then Teacher B reads/publishes | T04 assignment constraints and projection refresh | unauthorized before, scoped after; unrelated Section hidden |
| 05 | Co-Teacher withdrawn while draft stale | Admin assignment update plus save draft/Exam by prior Teacher | T04/T06 course lock + authz recheck | stale write rejected and audit attempt no state change |
| 06 | Renumber referenced Section | updateSection then getExam | T04 preserve Section ID; composite number uniqueness | label changes, relationship remains |
| 07 | Bangkok archive rollover | getAcademicSettings and filtered listExams | canonical server calendar and immutable period identity | clock tests at June/Dec/Apr + historical archive |
| 08 | Roster grows/shrinks and capacity | configureRoster then getExamSeatPlan/changeExamArea | T04/T06/T07 freezes/revalidate; avoid overcapacity | whole live, stale seat review, ready counts and revoked Student |
| 09 | Frozen history after start | modify roster during exam then getAttempt | T04/T08 mapped snapshot IDs immutable | history and bytes unchanged |
| 10 | Explicit subset stays fixed | publish selected participants then add Master to roster | T06 canonical explicit list, T04 leaves ordered subset | authorized in whole only, selected subset unchanged |
| 11 | Device goes maintenance | updateDevice then moveExamSeat | T05/T07 verify same Room/Area and ready target, audit | maintenance warning, reason required, moved projection and no room mutation |
| 12 | Irregular ready room | layout update, create exam and allocate | T05/T06/T07 envelope checks, exclusion and FK | gap/aisle/maintenance unavailable, correct stable seats |
| 13 | Two teachers conflict | parallel createExam with overlapping reserved intervals | T06 half-open GiST resource/row claims | exactly one success on overlap, adjacent allowed |
| 14 | Area preview stale from Admin edit | previewExamArea then layout/device edit and confirm | T05/T06 digest+versions; atomic reservation | 409/412 and original records untouched |
| 15 | ADR-16 conflict on extension | adjustTime room/individual across reservations | T09 scoped projections + exclusion | no schedule, claims or audit success changed on conflict |
| 16 | Valid individual extension | adjustTime scoped then Student reads deadline | T09 append event and timing_version | only target deadline changes, time survives reconnect |
| 17 | Protected room references | attempt destructive resize/delete by Admin | T05 FK RESTRICT and historical status/lock | referenced configurations survive and maintenance remains allowed |
| 18 | Area change visible across roles | area confirm then Admin room read and Student seat read | T06 preserves room master while updating assignments and audit | same record IDs and proper separation |
| 19 | Multi-write TX failure | fault during import/exam area | T02/T04/T06 atomic commit/idempotency | no success claim on failure, safe recovery/retry |
| 20 | Historical real answer after Master update | submit bytes→Admin edits→Teacher authorized retrieval | T11/T12 immutable revision/digest plus scoped file access | archive stable filename/bytes seats and roster unaffected |

Scenario IDs align to [FE-02.3.1 evidence](../../../SECURELAB_FE02_3_1_SCENARIO_EVIDENCE_MATRIX.md).

### Additional gates

- Foundation requalification includes old 32 tests, actual pg roles, permissions, health and isolation with a fresh sanctioned DB.
- Validate every deployment schema FK target, composite U/PK, nullability, constraint indexes and RLS/service authorization boundaries using two principals and concurrent transactions.
- Test password policy + generic login failure, token invalidation, CSRF/origin rejection, refresh/expire/revoke, sandbox fixture guard and true zero initialization. Assert no secrets in response, cookies flags correct and audit redacted.
- Golden test validated API schemas and error codes, exact time boundaries D/C/R with clock fault/crash, generation/manifest digest integrity, no unauthorized real accepted receipt and no executable preview. Compare bounded restore against the same object versions and institution retention hold.
- Owner acceptance reviews actual runtime on isolated environment only after separate approval, real rollout readiness remains NO until D01–09 relevant gates resolved.

[Regression and validation results](../../../SECURELAB_V6_BACKEND_ARCHITECTURE_RECONCILIATION_REPORT.md).

# WP20F — Architecture scenario review

**DESIGN_REVIEWED 1103 cases. Backend runtime NOT_RUN.** Expected behavior derives from approved policy. Proposal/mechanism and residual uncertainty are listed per group and referenced TX. Where all timing guards pass, forwarding from staging still needs verification/seal and T11. Denials never replace a current accepted revision. Use [invariants](21_ARCHITECTURE_INVARIANT_VERIFICATION_MATRIX.md), [API](08_API_CONTRACTS.md) and [TX matrix](06_TRANSACTION_CONCURRENCY_MATRIX.md) for tests.

## Authentication

Policy BP01/BP02/BP03. Entities account · provider_identity · account_session · offline_exam_credential · security_challenge. API register / verifySecureLabPassword / verifyOfflineProof. Transaction T01/T17/T08. กลไก/ข้อจำกัดและ runtime test harness: ใช้ fake provider/local key + Clock ใน runtime suite แยกจาก actual Google หรือ campus. วิธี account recovery/supervision ยังเสนอ.

|Scenario|Preconditions / fault|Expected design behavior and failure handling|Specific runtime assertion / test|
|---|---|---|---|
| SC01-01 | Online valid institutional subject and password at registration | activate pre-provisioned account and issue secure session after both proofs | Exercise both decision and persisted/audit outcome under stated precondition |
| SC01-02 | Student/staff email domain incorrect | deny before binding role/account | Exercise both decision and persisted/audit outcome under stated precondition |
| SC01-03 | Issuer, audience, nonce or provider subject mismatch | deny and retain reason without raw token; continuation unusable | Exercise both decision and persisted/audit outcome under stated precondition |
| SC01-04 | Staff-domain Admin unprovisioned | deny Admin; no domain-only privilege | Exercise both decision and persisted/audit outcome under stated precondition |
| SC01-05 | Account suspended | deny new login and revoke affected sessions/attempt authorizations | Exercise both decision and persisted/audit outcome under stated precondition |
| SC01-06 | Incorrect SecureLab password | no online session; bound rate limit and account-safe response | Exercise both decision and persisted/audit outcome under stated precondition |
| SC01-07 | Prepared LAN with WAN unplugged | verify scoped proof locally and allow active eligible account | Exercise both decision and persisted/audit outcome under stated precondition |
| SC01-08 | Offline credential expired | deny local challenge completion; supervised process only where approved | Exercise both decision and persisted/audit outcome under stated precondition |
| SC01-09 | Credential names other Exam | deny exact scope mismatch | Exercise both decision and persisted/audit outcome under stated precondition |
| SC01-10 | Credential names other authority or epoch | deny STALE_AUTHORITY and do not send to other writer | Exercise both decision and persisted/audit outcome under stated precondition |
| SC01-11 | Proof/challenge replay | deny reused challenge; no unrestricted bearer | Exercise both decision and persisted/audit outcome under stated precondition |
| SC01-12 | Duplicate exam login | deny competing incompatible authorization, authorized reauth rotates old claim atomically | Exercise both decision and persisted/audit outcome under stated precondition |

## Attempt และ Device

Policy BP03/BP04/BP05/BP08. Entities exam_attempt · attempt_session · attempt_device_binding · seat_assignment · file_recovery_authorization. API startAttempt / resumeAttempt / rebindAttemptDevice / authorizeFileRecovery. Transaction T08/T16/T18. กลไก/ข้อจำกัดและ runtime test harness: ทดสอบtwo sessions/barriers, movable (approved) destination and actual attached evidence. Key/provider and operator procedures pending.

|Scenario|Preconditions / fault|Expected design behavior and failure handling|Specific runtime assertion / test|
|---|---|---|---|
| SC02-01 | Eligible Student first Attempt | create unique Attempt for Exam/Student, exact policy and binding | Exercise both decision and persisted/audit outcome under stated precondition |
| SC02-02 | Browser refresh | re-auth from current binding; same ID and timer, existing candidates remain | Exercise both decision and persisted/audit outcome under stated precondition |
| SC02-03 | Browser closure then reopen | respawn same Attempt after guards, no new time or attempt | Exercise both decision and persisted/audit outcome under stated precondition |
| SC02-04 | Temporary network drop | interruption retains accepted/staged state; no fresh cutoff | Exercise both decision and persisted/audit outcome under stated precondition |
| SC02-05 | Original Device valid reauth | rotate exclusive session and preserve active bound epoch | Exercise both decision and persisted/audit outcome under stated precondition |
| SC02-06 | Unauthorized Device change | deny INVALID_DEVICE_BINDING | Exercise both decision and persisted/audit outcome under stated precondition |
| SC02-07 | Assigned Teacher reason and approved destination | revoke old Device/session and bind new epoch with audit; preserve timing/history | Exercise both decision and persisted/audit outcome under stated precondition |
| SC02-08 | Old Device reconnects after transfer | deny obsolete binding even if browser still holds cookie | Exercise both decision and persisted/audit outcome under stated precondition |
| SC02-09 | Two commands claim same Device or Seat concurrently | lock + partial uniqueness allows only compatible claim | Exercise both decision and persisted/audit outcome under stated precondition |
| SC02-10 | Duplicate active Attempt request | same valid replay returns existing; new incompatible start rejected | Exercise both decision and persisted/audit outcome under stated precondition |
| SC02-11 | New attempt after prior finalization | reject retake even during reopening; only same-attempt revision | Exercise both decision and persisted/audit outcome under stated precondition |
| SC02-12 | Authorized historical-file recovery | same generation and lineage restored to current scope; original C | Exercise both decision and persisted/audit outcome under stated precondition |
| SC02-13 | Recovery lacks sufficient provenance | fail closed, keep eligible evidence for review; no accepted revision | Exercise both decision and persisted/audit outcome under stated precondition |

## Timing

Policy BP06/BP06A/BP08/BP09. Entities exam · timing_adjustment_event · reopening_grant · resource_reservation · submission_admission. API adjustTime / reopenSubmission / createSubmissionAdmission. Transaction T09/T14. กลไก/ข้อจำกัดและ runtime test harness: Deterministic clock and two PostgreSQL transactions with barriers. Operational occupancy buffer remains candidate.

|Scenario|Preconditions / fault|Expected design behavior and failure handling|Specific runtime assertion / test|
|---|---|---|---|
| SC03-01 | Individual extension assigned eligible Student | only that Student's D and future C change under occupancy check | Exercise both decision and persisted/audit outcome under stated precondition |
| SC03-02 | Room-wide extension and no conflicting reservation | room D changes for affected roster, preserve individual addends | Exercise both decision and persisted/audit outcome under stated precondition |
| SC03-03 | Student A extension + B without | B unchanged | Exercise both decision and persisted/audit outcome under stated precondition |
| SC03-04 | Overlapping live room and individual grants | both considered with exact scope and expiry | Exercise both decision and persisted/audit outcome under stated precondition |
| SC03-05 | Multiple applicable grants | max valid expiration wins | Exercise both decision and persisted/audit outcome under stated precondition |
| SC03-06 | Expired individual and active room grant | room grant remains effective | Exercise both decision and persisted/audit outcome under stated precondition |
| SC03-07 | Scheduled A=D | allowed with timely proof and guards | Exercise both decision and persisted/audit outcome under stated precondition |
| SC03-08 | Reopening at R | closed at equality | Exercise both decision and persisted/audit outcome under stated precondition |
| SC03-09 | Extension overlaps reserved resources of other exam | 409 RESERVATION_CONFLICT, original timing/reservations unchanged | Exercise both decision and persisted/audit outcome under stated precondition |
| SC03-10 | Two simultaneous time commands | lock room/exam, recompute overlap/timing versions, controlled failure or cumulative valid effects | Exercise both decision and persisted/audit outcome under stated precondition |

## Locked commitment และ upload

Policy BP06/BP06A/BP07/BP08/BP09. Entities submission_admission · file_commitment · upload_part · durable_upload_receipt · stored_file · accepted_receipt. API createSubmissionAdmission / transferCommittedPart / getAdmission / getAcceptedReceipt. Transaction T10/T14/T15/T11. กลไก/ข้อจำกัดและ runtime test harness: ทุก scenario ใช้ immutable manifest fixture, eligible bound Student และ authority โดยปริยาย. D=12:00:00, W=120, C=12:02:00 เว้นระบุ. A/B ต้องเป็น durable proof. ใช้ deterministic Clock, injected ACK/storage/DNS failures, benchmark numbers pending (18).

|Scenario|Preconditions / fault|Expected design behavior and failure handling|Specific runtime assertion / test|
|---|---|---|---|
| SC04-01 | Click before D, commit ACK after D | deny ADMISSION_DEADLINE_EXCEEDED. Never use click time | proxy/DB ACK injection |
| SC04-02 | Reservation before D, no qualifying stream or verified pre-stage | deny ADMISSION_UNPROVEN | no payload data |
| SC04-03 | Eligible A 11:59:00 | lock and issue fixed C after proof | durable T14 int/receipt verify |
| SC04-04 | A equals D and exact proof | eligible by time | Clock at D |
| SC04-05 | A>D | deny scheduled unless separately valid reopening basis | Clock just after D |
| SC04-06 | Complete B<D | eligible by time for server verification | B at D−1s |
| SC04-07 | Complete B=D | eligible by time | equal schedule boundary |
| SC04-08 | Complete B=D+10s | eligible under current 120s. Historical 10s is superseded | B=12:00:10 |
| SC04-09 | Complete B=D+119s | eligible by time | B=12:01:59 |
| SC04-10 | Complete B=C at D+120s | eligible by time | B=12:02:00 |
| SC04-11 | Complete B>C | reject completion | B=12:02:01 |
| SC04-12 | A qualifies, incomplete bytes at C | expire (without accepting subset), prior revision retained | drop last part |
| SC04-13 | Manifest changed after lock | deny MANIFEST_LOCKED / MANIFEST_MISMATCH | different manifest digest |
| SC04-14 | New file added after lock | deny | unexpected slot |
| SC04-15 | Committed file removed | deny | part omitted or DELETE |
| SC04-16 | Committed filename changed | deny | rename endpoint vs T14 race |
| SC04-17 | Generation replaced | deny INVALID_FILE_GENERATION | same uploadId with new generation |
| SC04-18 | Changed content | deny mismatched bytes | modify original digest after admission |
| SC04-19 | Wrong digest | 422 FILE_DIGEST_MISMATCH | part and whole SHA-256 |
| SC04-20 | Wrong size | 422 FILE_SIZE_MISMATCH | underflow and boundary overflow |
| SC04-21 | Connection loss before D | if timely admission can still be proved, continue scoped; otherwise repeat qualify only ≤D | fail before/after admission ACK |
| SC04-22 | Connection loss after D | same locked admission + session/recovery only before original C | retry same part |
| SC04-23 | Valid resume before C | accept exact missing committed parts only | part digest/range validation |
| SC04-24 | Resume after C | deny new transfer; read accepted receipt only | expired continuation vs receipt |
| SC04-25 | Unauthorized resume | deny scoped session/binding mismatch | other Student or stale binding |
| SC04-26 | Retry attempts to restart timer | original C unchanged | idempotency plus clock shift |
| SC04-27 | Device rebind during transfer | revoke old authorization and require explicit scoped recovery; original C | old-device inflight and recovered lineage |
| SC04-28 | Server restart during transfer | restore proven parts and original deadlines, no proof fabrication | crash after bytes, before/after receipt |
| SC04-29 | Durable complete B≤C and seal later | allow server seal only for same frozen set | delay storage seal |
| SC04-30 | Durable complete B≤C and finalize later | automatic T11, truthful later finalization/acceptance time | worker delayed after cutoff |
| SC04-31 | Finalization lacks required origin evidence | no accepted revision; preserve permitted evidence | missing/mismatched provenance |
| SC04-32 | Successful finalization response lost | authorized read same receipt with no new submission | drop HTTP response |
| SC04-33 | Concurrent finalization | only one accepted revision per admission | two workers lock same root |
| SC04-34 | Individual extension gives D=12:15 and C=12:17 | only that Student and eligible future admission, locked existing snapshot remains | compare A/B students |
| SC04-35 | Reopening R expires during unfinished transfer | no additional student bytes, no 120s extension | B=R excluded |
| SC04-36 | Scheduled and reopening overlap | choose S only with independent scheduled authority; reopening-only revision uses R; fixed basis | both grants plus prior finalized |
| SC04-37 | Next exam needs same Device before C | do not overlap occupancy, release Device; pre-stage or verified controlled recovery within C | resource reservation/core transfer |
| SC04-38 | Storage quota exhausted | explicit quota failure with prior Revision intact | staging quota or ENOSPC |
| SC04-39 | Slow transfer exhausts time or resources | bounded idle/rate/limit denial before/at cutoff | clock-driven stalled stream |
| SC04-40 | Concurrent Student upload spike | fair configured caps, no extension of C, benchmark/DL measurements pending | parallel lab-size stress |

## File Provenance

Policy BP04/BP05/BP06A. Entities file_provenance_evidence · file_recovery_authorization · file_commitment · attempt_device_binding. API createSubmissionAdmission / authorizeFileRecovery / transferCommittedPart. Transaction T14/T18/T11. กลไก/ข้อจำกัดและ runtime test harness: Managed Windows and approved provider policy tests required. Signals scored separately from reliable provenance; no production attribution claim.

|Scenario|Preconditions / fault|Expected design behavior and failure handling|Specific runtime assertion / test|
|---|---|---|---|
| SC05-01 | Authorized exam Device creates file in permitted session and sufficient verified lineage | eligible for verified provenance and bytes after other guards | Exercise both decision and persisted/audit outcome under stated precondition |
| SC05-02 | Digest verified with unknown origin | hold/reject, provenance cannot be inferred | Exercise both decision and persisted/audit outcome under stated precondition |
| SC05-03 | USB-origin evidence | apply fail-closed provenance policy, record observation/confidence | Exercise both decision and persisted/audit outcome under stated precondition |
| SC05-04 | Internet-origin evidence | apply fail-closed origin rules; preserve corroboration | Exercise both decision and persisted/audit outcome under stated precondition |
| SC05-05 | Local file-copy observation | do not infer origin solely from copied path; require lineage | Exercise both decision and persisted/audit outcome under stated precondition |
| SC05-06 | Agent evidence missing | deny compliant acceptance | Exercise both decision and persisted/audit outcome under stated precondition |
| SC05-07 | Agent telemetry lost | preserve unknown status, review instead of inventing evidence | Exercise both decision and persisted/audit outcome under stated precondition |
| SC05-08 | Invalid device signature | deny proof and audit | Exercise both decision and persisted/audit outcome under stated precondition |
| SC05-09 | Replay previous signed event | deny stale challenge/binding/generation/sequence | Exercise both decision and persisted/audit outcome under stated precondition |
| SC05-10 | Changed file after commitment | deny new digest before acceptance | Exercise both decision and persisted/audit outcome under stated precondition |
| SC05-11 | Approved recovery with verified historical lineage | authorize exact file identity/generation only | Exercise both decision and persisted/audit outcome under stated precondition |
| SC05-12 | Recovery file provenance unverified | preserve permitted review evidence and fail closed | Exercise both decision and persisted/audit outcome under stated precondition |

## Finalization และ revision

Policy BP06A/BP07/BP08. Entities submission · submission_revision · finalized_manifest_entry · stored_file · accepted_receipt · audit_event. API getAcceptedReceipt / getCurrentSubmission / getManifest / createExport. Transaction T11/T12. กลไก/ข้อจำกัดและ runtime test harness: ใช้ DB+private store failure simulation และ role-based reads. Grade workflow/visibility publication pending.

|Scenario|Preconditions / fault|Expected design behavior and failure handling|Specific runtime assertion / test|
|---|---|---|---|
| SC06-01 | First valid full set and proof | immutable first revision/current+receipt+audit | Exercise both decision and persisted/audit outcome under stated precondition |
| SC06-02 | Duplicate finalization task | idempotently same result | Exercise both decision and persisted/audit outcome under stated precondition |
| SC06-03 | Accepted response lost | read original receipt | Exercise both decision and persisted/audit outcome under stated precondition |
| SC06-04 | Concurrent finalize workers | one revision per admission | Exercise both decision and persisted/audit outcome under stated precondition |
| SC06-05 | Store success, DB metadata fails | no public acceptance. Reconcile sealed orphan | Exercise both decision and persisted/audit outcome under stated precondition |
| SC06-06 | DB staging/finalize abort | no receipt/current update | Exercise both decision and persisted/audit outcome under stated precondition |
| SC06-07 | New successful authorized revision | new immutable ordinal becomes current | Exercise both decision and persisted/audit outcome under stated precondition |
| SC06-08 | New revision fails or incomplete | prior revision remains current | Exercise both decision and persisted/audit outcome under stated precondition |
| SC06-09 | Read current revision | retrieve highest successfully accepted ordinal only | Exercise both decision and persisted/audit outcome under stated precondition |
| SC06-10 | Historical access requested | authorize separately or deny | Exercise both decision and persisted/audit outcome under stated precondition |
| SC06-11 | Grading selected exact revision | grade pinned to explicit selected version | Exercise both decision and persisted/audit outcome under stated precondition |
| SC06-12 | Default export | current per authorized student; audited frozen export set | Exercise both decision and persisted/audit outcome under stated precondition |
| SC06-13 | Earlier evidence still retained | old revision bytes protected by holds/ref/retention | Exercise both decision and persisted/audit outcome under stated precondition |

## Offline / authority

Policy BP02/BP03/BP06A/BP10. Entities exam_node · authority_delegation · offline_exam_credential · submission_admission · accepted_receipt. API verifyOfflineProof / delegateExamAuthority / importOfflineResults. Transaction T13/T17/T15. กลไก/ข้อจำกัดและ runtime test harness: Controlled LAN/partition harness and signed synthetic credentials; recovery operator/fencing environment approval pending.

|Scenario|Preconditions / fault|Expected design behavior and failure handling|Specific runtime assertion / test|
|---|---|---|---|
| SC07-01 | WAN disconnected after preflight | prepared Local remains designated writer with no live Google connection | Exercise both decision and persisted/audit outcome under stated precondition |
| SC07-02 | LAN available and trust healthy | Student local access, file transfer and receipt | Exercise both decision and persisted/audit outcome under stated precondition |
| SC07-03 | Central unavailable | prepared Local continues scoped authority | Exercise both decision and persisted/audit outcome under stated precondition |
| SC07-04 | Local restart | same node re-establishes timing/evidence, no reset | Exercise both decision and persisted/audit outcome under stated precondition |
| SC07-05 | LAN disconnected | no local commit access; staff follows supervised incident procedure | Exercise both decision and persisted/audit outcome under stated precondition |
| SC07-06 | Local unavailable | no unsafe Central finalize/failover | Exercise both decision and persisted/audit outcome under stated precondition |
| SC07-07 | Offline credential expiry | deny new proof unless properly authorized scoped exception | Exercise both decision and persisted/audit outcome under stated precondition |
| SC07-08 | Stale authority epoch | deny writes, quarantine stale import | Exercise both decision and persisted/audit outcome under stated precondition |
| SC07-09 | Controlled recovery | verified old-writer fence and checkpoint before transfer | Exercise both decision and persisted/audit outcome under stated precondition |
| SC07-10 | Duplicate result import | same signed digest/sequence idempotent | Exercise both decision and persisted/audit outcome under stated precondition |
| SC07-11 | Conflicting result evidence | quarantine and manual review, no last-write-wins | Exercise both decision and persisted/audit outcome under stated precondition |
| SC07-12 | Transfer during Local restart | recover only proven immutable parts by original C | Exercise both decision and persisted/audit outcome under stated precondition |
| SC07-13 | Local clock integrity fails | deny time-sensitive admission/reconciliation without trusted proof | Exercise both decision and persisted/audit outcome under stated precondition |

## Retention

Policy BP11/BP07. Entities retention_policy_version · investigation_hold · retention_action · stored_file · submission_revision. API createRetentionPolicy / placeInvestigationHold / releaseInvestigationHold / authorizeRetentionAction. Transaction T19. กลไก/ข้อจำกัดและ runtime test harness: ใช้ disposable policy dataset และ lease/hold races. Institutional durations and admin approval roles pending.

|Scenario|Preconditions / fault|Expected design behavior and failure handling|Specific runtime assertion / test|
|---|---|---|---|
| SC08-01 | Finalized file still referenced | protect from unrelated stage GC, check legal disposition | Exercise both decision and persisted/audit outcome under stated precondition |
| SC08-02 | Orphan staged object | preserve per policy/hold, guarded delete only after ref recheck | Exercise both decision and persisted/audit outcome under stated precondition |
| SC08-03 | Expired app session | deny access and retain/clean per category policy | Exercise both decision and persisted/audit outcome under stated precondition |
| SC08-04 | Expired Offline credential | deny use, scoped audit retention retained | Exercise both decision and persisted/audit outcome under stated precondition |
| SC08-05 | Investigation hold active | deny purging target and transitive files | Exercise both decision and persisted/audit outcome under stated precondition |
| SC08-06 | Historical revision retention | protected until approved expiry and no holds | Exercise both decision and persisted/audit outcome under stated precondition |
| SC08-07 | Biometric retention lifecycle | separate policy and proof protection, no consent/retention fabrication | Exercise both decision and persisted/audit outcome under stated precondition |
| SC08-08 | Legacy quarantine record | keep scoped evidence, purge only approved disposition | Exercise both decision and persisted/audit outcome under stated precondition |
| SC08-09 | Backup retention | versioned backup rotation/hold policy, verify restore and allowed retirement | Exercise both decision and persisted/audit outcome under stated precondition |

# WP20B — Authorization matrix V4.1

**Design candidate.** Use default deny and fail-closed decisions. Actor and role derive from the authenticated server principal. Inspect exact path parent and child IDs against database relationships. Student S (registered active account), Teacher T (active and assigned Primary/Co), Admin A (provisioned with scoped permission), Agent G (registered device credential), Central N/Local L (approved node principal and epoch), Worker W (restricted service scope). Active ownership/eligibility, time, device, authority and actor are checked again after transaction locks. Operation-level scope and errors are in [API](08_API_CONTRACTS.md).

|Resource / action|Actor and object scope|Time/state/device/authority and audit|
|---|---|---|
|Online enroll/password/login/recover|same proven issuer+subject; Admin provisioning by entitled A|valid continuation, correct password + policy; no session before requirements. Revoke on suspension/recovery, audit without secrets T01|
|Offline issue and verify|N provisions scoped account/Exam/L node proof; L verifies prepared membership. G supplies device proof only|scope, epoch/version, expiry, challenge consumption and local revocation; audit T17|
|Academic/settings/profiles/fixed rooms|A by domain permission, read scoped projections for S/T|active parent/BE year, inventory/use-history guards T02–05|
|Section, roster and course|A authoring; T assigned both Section sides where needed; S eligible read projection|lock scope/collisions, preserve snapshots and reference guards T04|
|Exam drafts and schedule|T owns draft and managed Section; S eligible read; A scoped metadata|upcoming edit only, stable Section and room resource checks, exam authority T06|
|Seat/device movement|T assigned, valid targeted eligible Student. Active attempt moves T16 with reauth/correct source/dest proof|room/seat/device availability and occupancy. Revoke old binding, retain Attempt/time. Audit source/destination plus reason T07/T16|
|Attempt start/resume|S own active account and eligibility via snapshot+policy, exactly current binding and session|designated node; sensitive phase state checked and same ID, no retake; reject concurrent incompatible session. Audit T08|
|Time extension / reopening|T active, assigned to canonical Section, corresponding active Student or room scope|existing in-progress/started restrictions, actual occupancy check for extension, latest valid expiration, immutable locked C. Audit T09|
|Pre-stage/preview/rename/remove|S own current authorized slot, generation, supported file type|pre-lock eligible working/reopen submission scope only, lock denies mutations, provenance and resource requirements T10|
|Admission/manifest|S owned Attempt and exact active session/device/authority policy scope; T cannot submit for Student|qualifying transfer/bytes and post-ACK admission A≤D or A<R; immutable manifest, no authorization from candidate T14|
|Committed transfer|S rotated compatible session and current binding, or explicit linked recovery|same manifest/generation/digest/node/epoch; original C inclusive or R exclusive. T15 immutable parts. Deny post-cutoff bytes|
|Recovery|T authorizes specific historical binding/source/provenance and current target; S only consumes exact scope|restore verified bytes, no C extension, failed evidence/recovery denied; T18 logs decisions, Agent cannot grant recovery|
|Automatic finalization|W scoped to exact admission on authoritative node only|durable complete bytes with verified provenance; no new human action after C/R, T11 receipt + audit atomic|
|Current / historical revision and file/export|S own, T assigned; historical needs distinct scoped permission. A metadata roles separately approved|check exact revision/object membership and entitlement before delivery. Default current, grade pins exact. Audit T12 and report partial result|
|Audit and violations|A scoped audit, T assigned operational evidence, G scoped observations|append-only actor evidence. Authorized moves distinct from violations. Review with reason T12|
|Node delegation/sync|N permits assigned authority transition; L only signed own exam result data|old writer truly fenced before epoch bump; import dedupe/quarantine T13|
|Retention & holds|A institutional retention permission authorizes scoped target; W executes only approved action|check policy, references/holds, deny unauthorized purge, append result evidence T19|

F14 rules stay independent of UI visibility. Active assigned Teacher, valid state, eligible target scope, allowed deltas/reopen bounds and reason are mandatory. Invalid proofs 401, denied active actor/CSRF 403, concealed/out-of-scope resource 404, stable semantic conflict 409 or quota/error per registry. Admission/attempt/account/credential secrets excluded from audit payload. Reads during uncertain authority may show explicitly stale mirrored output, never enable mutations.

# WP19 — Approved policy register และ ADR closure

**Source of truth for policy status.** Business policies BP01–BP11 + BP06A are approved by owner in V4.1. Related ADR mechanisms are proposed unless stated. Preserve ADR numbers and historical V3 report. No architecture acceptance or implementation authorization inferred from policy approval.

|Policy|Approved requirement|ADR anchors / verification|
|---|---|---|
|BP01|Google institutional OIDC + SecureLab password, Argon2id, explicit Admin provisioning. Separate authn/authz; no independent MFA claim|ADR-09, ADR-15 · INV01|
|BP02|Prepared exam-scoped Offline credentials. No live WAN login, raw reusable bearer or full password DB replicas|ADR-09, ADR-10 · INV15|
|BP03|Resume same Attempt after reauth, valid identity/eligibility/current binding/window. Prevent duplicate active exam access and unauthorized retake|ADR-04, ADR-09 · INV02, INV08|
|BP04|Teacher-supervised device rebind with reason, revoke prior scope, authenticated destination and history, preserving timing and identity|ADR-09, ADR-18 · INV07|
|BP05|Preserve accepted files. Explicit source binding/file generation recovery and verified provenance. Missing origin evidence fails closed|ADR-08, ADR-18 · INV14|
|BP06|Authoritative Server clock, immutable original schedule, isolated room/student timing, inclusive scheduled D, exclusive grant expiry, latest valid expiry|ADR-06, ADR-16 · INV09|
|BP06A|Deadline-bound durable admission and locked immutable manifest. Scheduled A≤D and complete durable staging B≤C, C=D+W, initial W and ceiling **120 seconds**. No restart on retry and no 120 s reopening window|ADR-06, ADR-08, ADR-19 · INV10–INV12. Historical 10 s superseded|
|BP07|Each successful resubmission new immutable Revision. Latest successful current, historical access authorized, grade pins explicit Revision|ADR-05, ADR-08 · INV13|
|BP08|Reopening allows changing submission set and new revision within valid scope, no new Attempt, retake, additional grace or historical mutation|ADR-05/06 · INV08/09/13|
|BP09|Reject scheduled extension that conflicts with any overlapping physical resources, with conflict resolution first|ADR-16 · INV06|
|BP10|Single authoritative Node per Exam. Central Online / prepared Local Offline. Reject split-brain and replay; fenced recovery|ADR-10 · INV15|
|BP11|Versioned configurable retention for distinct categories with holds, authorization, provenance and audits. Institutional durations undetermined|ADR-11/12 · INV16/18|

## ADRs

|ADR / status|Context and alternatives|Trade-off and implication|Recommendation / remaining approval|
|---|---|---|---|
|ADR-01 PROPOSED · Backend style|Modular Monolith vs services|single TX and simple LAN; scale together initially|FastAPI/PostgreSQL/SQLAlchemy/Alembic/Pydantic and dev Compose. WP21 verifies compatible versions and workload|
|ADR-02 PROPOSED · IDs|new UUID + canonical legacy mapping vs text IDs|review mapping and disposition, historical identities preserved|use UUID and immutable source alias, actual data import separately approved|
|ADR-03 PROPOSED · Transactions|locks+constraints vs serializable everywhere|coordination operational cost vs broad retries, protect history|same lock order; retry bounded by original time; test controls in PostgreSQL|
|ADR-04 APPROVED · Attempt|V3 had alternatives; BP03 selects same attempt reauth|exclusive session, supported interruption without time reset|recommended unique exam/student across states in initial product; future retake feature deferred|
|ADR-05 APPROVED · Revisions|BP07/08 select immutable append, latest successful current vs overwrite|preserved evidence, separate grading policy|default current retrieval/export, exact grading revision. Historical access roles/grade/publish lock rules pending|
|ADR-06 APPROVED · Timing|V3 historical 10 s → superseded. BP06/06A close D/C and R semantics|fixed W=120, inclusive D/C, exclusive R, no post-reopen influx|post-ACK evidence candidate conservative around boundaries, benchmark clock/ACK under WP24/25. No owner question on W|
|ADR-07 PROPOSED · Storage|local private filesystem vs versioned object store vs DB binary|local supports LAN, object store may simplify central ops, durability must be verified|adapter, filesystem for local candidate. Decide central target and resilience before pilot|
|ADR-08 PROPOSED · Cross-store|durable staging and immutable seal+metadata TX vs distributed commit|orphan reconciliation, no cross-store atomicity|T15 → T11 automatically, original C unchanged. Protected storage refs and GC|
|ADR-09 APPROVED · Sessions|BP01–04 exclusive exam authorization, no incompatible attempts or bindings|secure reauthentication and old-session revocation|rotate session after same-attempt reauth; rebind only Teacher supervised. Recovery operator procedures and credential proof tech pending|
|ADR-10 APPROVED · Authority policy|BP02/10 Central vs prepared Local, signed sync|offline continuity, no guaranteed immediate revoke or automatic failover|scoped grant + user PoP, confirmed fencing. Offline rollout requires trust configuration and drill|
|ADR-11 APPROVED · Retention policy|BP11 selective retention vs indefinite/blanket delete|configurable versioning, lawful hold, scope & backup handling|institution approves category periods, roles and approval workflow before real purge|
|ADR-12 PROPOSED · Audit integrity|transactional append-only vs external tamper evidence/WORM|extra trust anchor and operational cost, residual privileged access|append with DB roles initially, later ensure policy and evidence needs before promising WORM|
|ADR-13 DEFERRED · Face/PAD|provider/local model vs supervised alternative|camera/PAD and consent/privacy workload|no-camera and verification governance required before production identity enforcement. No model chosen|
|ADR-14 PROPOSED · Migration|read-only inventory/dry-run/quarantine vs guessed links|preserves raw context, manual review for ambiguous state|approve actual data scope/dispositions prior to migration. Preserve timing-era context|
|ADR-15 APPROVED · Password|BP01 closes OIDC-only alternative|hash and lifecycle must be protected; dual proofs not independent MFA guarantee|OIDC continuation then password; reverified subject and approved recovery, exact operator workflow pending|
|ADR-16 APPROVED · Reservation|BP09 rejects conflicting extension vs permitting overlap/buffering everything|physical fairness and verified handover; occupancy independent from C|canonical row/seat/device claims, release or audited supervised recovery. Operational buffer values still candidate|
|ADR-17 APPROVED_EXISTING · File execution|never execute upload/preview/storage|safe preview and isolation|future Judge only in its own isolated sandbox, separately authorized|
|ADR-18 PROPOSED · Agent evidence/recovery|partial origin signals vs bound immutable snapshot plus provenance checks|stronger context, still limited for copied or tampered inputs|fail closed, verified workspace and binding lineage when required. Test on managed Windows before rollout|
|ADR-19 PROPOSED · Transfer protocol|whole retry vs numbered precommitted parts vs no resumption|bounded idempotent part retry, added hash/metadata cost|pre-stage + locked parts, no change to W/evidence. Fault and capacity prove feasibility before live exams|

See [review closure](../../SECURELAB_ARCHITECTURE_ACCEPTANCE_CLOSURE_REPORT.md) for remaining decisions by blocking scope. WP21 foundation can be reviewed independently from deferred Agent, biometric and lab deployment mechanisms.

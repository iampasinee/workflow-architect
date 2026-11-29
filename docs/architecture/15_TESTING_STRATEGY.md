# WP18 — Testing and architecture validation

**Design candidate.** Keep 238 frontend domain and 33 Chromium E2E cases as existing regression baseline. Backend routes use equivalent domain expectations through contract tests rather than porting UI assumptions unchanged.

|Layer|Test design and fixtures|Acceptance evidence|
|---|---|---|
|Pytest pure/domain|normalization, cohort/group intersection, scope/clock math, student-specific extensions and late-stage guards with fake injected Clock|exact D/C/R, admission/receipt, inclusive/exclusive boundaries and unsupported input cases|
|API integration|FastAPI test client and disposable PostgreSQL + file adapter; mocked provider isolated from production claims|OpenAPI match, validated errors and non-leakage, filters before pagination, CSRF/cookie and session state|
|Real PostgreSQL constraint|fresh schema and upgrade of fixture copies|FK owner/scoped composite, partial unique, referential restricted delete and GiST exclusions|
|Concurrency / idempotency|two independent sessions + deterministic barriers at contested locks|competing period overlap, room collision, seat move, timing/finalize, same-key replay, restart and duplicate/expired grants|
|Migration/dry run|seed vs approved historical synthetic data, malformed roots and unsupported versions, ambiguous Section/time and missing file bytes|before/after counts and idempotent mappings; no seeded replacement or unsupported claims|
|Auth and authorization|fixture OIDC key/token claims, cookie rot/revoke, protected roles and object IDs|unverified email/issuer/sub, staff-only admin denied, suspension during session, cross-exam and device replay denied|
|File integrity and fault injection|seal fail, DB abort, missing/wrong version, retry after commit, GC race, cutoff and lost network|no false success, no lost accepted file references, same immutable receipt, partial audit/export accurately described|
|Chromium|keep current cases and add backend-connected role workflows behind controlled test config|Student/Teacher/Admin flows, PDF/XLSX imports, accessibility, timer and retention evidence|
|Agent and offline|Windows device test fixture and campus representative lab under separate authorization|binding/heartbeat/credential cases, no WAN DNS/fetch dependency, replay and handoff fencing, clock drift/restart|
|Load/security/privacy|representative lab size and simultaneous deadline spikes, defensive controls validation, role-scoped data lifecycle|report latency/throughput, DB locks/storage bandwidth, observability and privacy access limits; authorized assessment only|

Use disposable isolated DB/storage/origins, fake identity and clocks for deterministic CI. Version fixture corpus and capture migration diffs and evidence. Versioned constraints are exercised with PostgreSQL once implementation is authorized. Design checks in V3 cover refs, structure and cross-document invariants only. See [final report](../../SECURELAB_BACKEND_ARCHITECTURE_REVIEW_REPORT.md) for executed checks.

## BP06A deterministic backend acceptance targets

Use injected authoritative clock and controlled DB/storage acknowledgment barriers. Include A=D and B=C passing with valid proof, A>D and B>C rejected, A=R/B=R rejected, queued requests and precommit timestamps denied, prior receipt replay success, rename/remove/content/gen mismatch after lock, same-part hash failure and restart/disconnect preserving C. PostgreSQL-specific constraints need actual temporary PostgreSQL and concurrent transactions after approval; SQLite cannot verify exclusion/locking semantics. Add BP01 password/OIDC/CSRF/session/revocation, BP02 WAN/local proof, BP03 same-attempt resume, BP04 old-binding denial, BP05 provenance replay/recovery, BP07/08 immutable current and history, BP09 parallel overlapping row/seat/device reservations, BP10 fencing/replication/recovery and BP11 hold/race/purge/backup cases. Use [design scenario catalogue](22_ARCHITECTURE_SCENARIO_REVIEW.md). Benchmark targets in [deadline policy](18_DEADLINE_UPLOAD_COMPLETION_POLICY.md), preserve 238 frontend domain/33 E2E and add API-connected UI only in WP26. Backend/Agent production controls not exercised in V4.1.

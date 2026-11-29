# WP17 — Online / Offline deployment authority

**BP02/BP10 approved.** Offline exam needs LAN service without internet. Design details below are candidate mechanisms. Offline mode here assumes working LAN and local authoritative server. No-LAN completion and emergency paper/alternate policy require owner approval. Lab firewall, proxy and Agent enforcement remain separate from SQL policy and browser UI.

|Alternative|Availability and authority|Identity, clock and storage|Failure and reconnection|
|---|---|---|---|
|Central server only|simple central writer for online, depends on reachable central path|OIDC, central clock/storage|WAN outage blocks remote-only setup; unsuitable as sole offline architecture|
|Local authority only|one authoritative exam server with LAN; central outage irrelevant after preparation|pre-enrollment/delegation and local TLS/DNS/time; local files and DB|local node failure blocks commits; manual restoration under single-node fencing; result export after exam|
|Central registry + explicitly synchronized local node|central manages catalog/provision; one exam-scoped writer delegated to LAN node; offline commands remain local|preposition signed bundle and scoped short-lived grants; local authoritative clock and versioned storage; no remote font/CDN/Google fetch at exam time|reconnect asynchronously, verify epochs and signed event order, quarantine conflicts; controlled ownership retransfer|

Recommend third candidate as phased target, central only for online pilot and standalone LAN pilot before synchronization is approved. Same role workflows and API mounted on assigned node. Local database and private store required, local static assets include fonts/icons and valid institutional trust chain. Central UI reads projected data and marks stale/offline availability. Backups cover paired DB/storage checkpoint and manifest verification. Select recovery SLA and operating procedure with owner before approving live exams.

## Authority protocol proposal

1. Before opening admissions central assigns `exam_id, writer_node_id, epoch` and disables central mutation at transaction commit before issuing signed delegation. Package includes roster, permits, existing account/provider mapping where allowed, relevant policies/room/devices, credential scope, validity and latest revocation version. Local acknowledges exact bundle digest and health checks before admissions. No WAN requirement during isolated delivery.
2. Each mutation verifies local writer, epoch and permissions with trusted local clock; event envelopes include node, exam, epoch, sequence, event ID, timestamp, object refs and digest. Local keeps finalized attempts and signed export; evidence may be collected immediately on LAN even when central cannot ingest.
3. Reconnection verifies writer delegation and signatures. Deduplicate on node/exam/epoch/sequence and digest. Sequence gaps request retransmission; conflicts quarantine, never last-write-wins. Upload finalized immutable object versions and verify checksums before exposing central manifests. Sync authorized updates outside the frozen exam scope separately.
4. Handoff requires quiescing local writes, signed close/checkpoint, verification of final tail and final object set, plus monotonic central epoch. On lost local server without confirmed stop, central cannot claim active ownership simply because an old lease elapsed. Require approved manual fencing/recovery with documented availability tradeoff.
5. Central outage after packaging allows local examination to continue within delegated bounds. LAN/local outage pause policy requires approval. A reconnect does not silently lengthen a deadline; an authorized teacher applies timing commands per existing rules and owner policy. Preserve request receipt evidence if available and report uncertain cases separately.

## Offline identity and operations

OIDC cannot mint a new assertion while disconnected. Before isolation, candidate pre-verifies provider subject and provisions exam-scoped credentials with short expiry, bound roster/policy, local replay prevention and protected provisioning. Compare offline signed credential issued centrally vs supervised local re-verification with previously provisioned credentials. Initial registration or password reset requiring live provider runs before isolation. Expired proof denies. Supervised exceptions and stale trust thresholds require operational approval; a Local cannot promise immediate Central revocation while isolated. No fallback to mock login or domain-only access. Establish school-operated TLS/clock source and drift monitoring, operational floor check and product rules on when to refuse new admissions.

|Drill|Acceptance evidence|
|---|---|
|Unplug WAN after preflight|login/attempt/finalize/receipt and LAN assets operate with approved offline credential; no central write|
|Local restart before/after finalize|idempotent recovery, original revisions intact, authorized read scopes|
|Central restart or partitions during import|resumable envelope/object checkpoints; no partial manifests shown as complete|
|Old node returns after handoff|commands fenced, duplicates idempotent and divergent results quarantined|
|Clock drift or invalid trust bundle|policy-based fail-closed/admission control, traceable operator decision|

[Decision register](16_ARCHITECTURE_DECISIONS.md) · [Agent boundaries](13_AGENT_INTEGRATION_BOUNDARIES.md)

## V4.1 authority and transfer checkpoints

Approved Central Online, Local Offline scope supersedes V3 alternatives as product policy. Delegation records pinned node/epoch/policy, D/C and local receipt with signed proof. WAN loss after preflight keeps Local sole writer. LAN loss or Local failure suspends access. Controlled authority transfer requires proven operational fencing of old writer before another node can accept. Restore same-node state when proof and clock are healthy. Never extend C or rebase timed evidence after restore. Root trust keys, clock drift/drill, sealed results and credential PoP lifecycle are defined in [Offline credential and authority lifecycle](19_OFFLINE_CREDENTIAL_AND_AUTHORITY_LIFECYCLE.md).

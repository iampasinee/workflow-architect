# WP20C — File storage, submissions, revisions and audit

**BP05–BP08/BP11 approved.** Upload, Preview and Storage **NEVER EXECUTE**. Every uploaded file is untrusted. Future Judge may execute only inside an isolated approved sandbox. No code running on API/web/database/storage/local nodes from uploads. Serve safe text or validated raster preview with strict MIME/no-sniff and limits. Treat HTML/JS/SVG and unknown binaries as inert or metadata.

## Storage choices and boundaries

Private filesystem supports isolated LAN with controlled ACL, fsync and durable namespace publish after measured tests. Versioned S3-compatible store may benefit central operations, requires exact immutable version ref, measured on-node durability and backup capabilities. PostgreSQL blobs disfavored for large answers because restore and I/O burden. Adapter defines reservePrivate, putExactPart, freezeStage, inspectImmutable, sealVersion, readVersion, and deleteAfterPolicy. No public path or network locator accepted from Student. Local does not depend on internet object storage. Backup combines consistent DB checkpoint and sealed store versions. Future store migration verifies immutable identity/version/digest mapping and switches only after verified copy.

## Lifecycle tied to timing

1. Attempt-scoped staged slot is mutable until lock: question/extension unique, rename changes only submissionName, replacement preserves upload ID/sequence while reserving new generation; current candidate bytes change only before admission locks exact set. T10 stages provenance and actual bytes.
2. T14 freeze manifest, byte/part digest and exact names/size/gens, qualifying initiation and proof. Bound authoritative attempt/credential/policy and authorization basis. C is stored, never shifted by retries, reauth, storage work or recovery. See [canonical timeline and state machine](18_DEADLINE_UPLOAD_COMPLETION_POLICY.md).
3. T15 accepts exact parts only. Stage independently durable, freeze client write path, prove B≤C for scheduled or B<R for reopening. Full bytes plus approval conditions required. Partial is failure even if request began timely.
4. System worker performs digest/type/policy/provenance validation and sealing; finalize automatically on durable proof and still valid relevant scope, even when processing completes after C/R. T11 writes immutable finalized manifest, revision, accepted receipt, audit and idempotency in one PostgreSQL TX. Use authoritative `finalized_at` processing decision and `accepted_at` server acceptance decision recorded in successful TX. Neither is backdated. Emit receipt only after durable commit and read authorization. Lost response replays accepted receipt without new submit permission.
5. BP07 each successful authorized resubmission creates an immutable revision and latest successful ordinal is current. Failed/incomplete candidate does not change it. BP08 reopening permits changes to new candidate of same Attempt, no retake or additional transfer grace. Retrieval/export defaults current. Historical reads require separately scoped permission. Grading pins explicit revision; later acceptance cannot silently change grade. Grade/publication freeze and specific historical access policies still require owner approval.
6. Audit retrieval and reauthorize manifests/downloads and export at use. Partial export declares omitted versions and evidence. Existing stage, signed device evidence and output digest each have different meanings. Integrity cannot prove origin, malware outcome, device authorization or rule compliance.

|Failure|Expected result / recovery|
|---|---|
|Stage or seal succeeds, DB write/commit fails|no prematurely reported success, unreferenced private object and immutable evidence may be reconciled for same admission. Never invent timestamp or new C|
|Lost response after T11 commit|retrieve receipt by original admission and correlation; no duplicate revision|
|Incomplete transfer/expiration|reject further bytes, preserve previous current, failure metadata and eligible staging evidence. No partial acceptance|
|Wrong digest/length/generation or missing object|fail verification and quarantine as appropriate, do not finalize or overwrite evidence|
|Restart/duplicate worker|reload durable proof/jobs/leases, retry exactly committed content with original C; fail closed if proof absent|
|Storage quota/sealing failure|closed/bounded retry under original policy, error explicitly; after cutoff retry server sealing only for proven immutable complete set|
|Device moved or provenance evidence missing|authorize only scoped verified recovery per BP05, preserve accepted bytes. Unknown origin fails closed|
|Retention conflict|lock target, hold/ref checks, no deletion of active references, verify replicated/backup actions before retirement|

## Audit and retention

Append correlated stable ID, actor/role or system principal, exam/attempt/admission, target/command, ordered server timestamp, result, reason, structured evidence and provenance. Success audit shares relevant T01–T19 transaction. Denied sensitive access uses separate durable channel with bounded failure handling. Cover grants, rebind/recovery, lock/admit/complete/reject/expiry/mismatch, receipt/finalization/revisions, authority/sync and retention actions. Avoid inventing historical source fields. App append-only, restricted DB write grants, optional externally anchored hash chain, immutable retention and verified WORM are distinct proposed strength levels. No implemented security guarantee.

BP11 version by category: finalized files, revisions, audit, violations, biometrics, Offline credentials, sessions, staging, orphan objects, legacy quarantine and backups. No permanent duration defaults. Policy gate uses institution-approved period or explicit hold, least-privilege access, authenticated (and separation-of-duty where approved) purge authorization and action evidence. Before cleanup, pin references, reconcile every accepted object/manifest and legal/investigation hold including transitive objects. Transactional tombstone and idempotent external delete are separate. A referenced file remains until mapped retention disposition permits release. Restore tests account for tombstones/holds and protected backups. Preserve immutability within applicable retention without assuming indefinite retention.


## WP30 · File Submission Policy

ร่างใหม่ WP30 เก็บ allow_all หรือ allow_list ใน JSONB และใช้จำนวน exact ร่วมกับรายการนามสกุลแบบชัดเจนเมื่อเปิดการกำหนดรายข้อ ให้ตีความนโยบายย้อนหลังตามข้อมูลเดิมโดยไม่แปลงย้อนหลัง การเผยแพร่และบังคับใช้ฉบับ immutable ฝั่ง Backend ยังอยู่ในแผน [ผลตรวจสอบ](../../SECURELAB_WP30_FILE_POLICY_VERIFICATION.md)

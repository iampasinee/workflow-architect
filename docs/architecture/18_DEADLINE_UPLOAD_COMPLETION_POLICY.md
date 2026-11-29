# WP20C — Locked File Commitment และ Upload Completion

**BP06 และ BP06A ได้รับอนุมัติ.** เอกสารนี้เป็นข้อกำหนดเวลาใน target Backend กลไก durability, chunk protocol และการเชื่อมอุปกรณ์เป็น design candidates.

## กฎที่ใช้

Original schedule เก็บแยกและ immutable หลังประกาศตาม state guard. D = original scheduled end + room-wide adjustment + adjustment ของ Student คนนี้. S = valid applicable scheduled permission จาก start จนถึง D แบบ inclusive. R = latest expiration ของ grant ทั้งห้อง/รายบุคคลที่ยัง valid, ไม่ถูก revoke และมี expiration > now. ใช้ S เมื่อมีสิทธิ์ independent schedule และทั้งสองฐานใช้ได้กับรายการเดียวกัน เลือก R เมื่อ command ต้องอาศัย reopening (เช่น revision หลัง final) แม้เวลาคาบเกี่ยว ไม่ fallback จาก R → S โดยอัตโนมัติ.

|Authorization basis|Durable admission|Complete durable staging|Grace / automatic processing|
|---|---|---|---|
|scheduled|start ≤ A ≤ D, closed/suspended หรือ prior finalized ต้องผ่าน guard|all exact bytes at B ≤ C, **C = D + W**, initial W = 120 s, ceiling 120 s|only admitted immutable transfers may continue, worker finishes same manifest after C if proved|
|reopening|exam started and A < R at selected grant scope|B < R, current grant and binding check, no added time|same admitted manifest can be processed after R if all bytes durable and frozen before R and authorization still valid for server processing|
|read existing receipt|current read authorization|no new bytes|after deadline allowed, no new mutation|

`D=12:00:00 → C=12:02:00`. A 11:59 + B 11:59:50, 12:00:15, 12:01:30 หรือ 12:02:00 ผ่านด้านเวลา. A 11:59:59 + B 12:02:01 ไม่ผ่าน. A 12:00:01 ไม่ผ่าน scheduled. A exactly D ผ่านเมื่อ proof ครบ. ถ้า A ได้ extension จน D=12:15:00 จะมี C=12:17:00 สำหรับ A เท่านั้น. Grant ที่หมด 12:15:00 ปิดเมื่อถึง 12:15:00 และไม่มี 120 วินาทีเพิ่ม. Supersession: 10 วินาทีของ V1–V3 เป็น historical rule ซึ่ง prototype ปัจจุบันยังจำลองผ่าน `ExamSessionView.tsx`. Target replacement คือ **120 วินาทีรวม**, ไม่มีการบวกกฎเก่า. ไม่ใช้เวลา click, reservation, retry, reconnect, restart หรือ refresh token เป็นจุดเริ่ม W.

## Timestamps และขอบเขตสิทธิ์

|Clock/evidence|ความหมาย|
|---|---|
|starts_at, ends_at, effective_scheduled_deadline D|original instants, derived scheduled deadline with timing event version|
|reopening expiry R, admission cutoff|selected grant upper bound (exclusive) หรือ D (inclusive)|
|request_received_at, transfer_started_at|authority observes transport; stream bytes or prior verified immutable pre-stage observed per file, HTTP header or blank reservation insufficient|
|committed_at A|upper bound of observation after durable admit/lock acknowledgement; manifest and admission first durable together|
|complete_received_at|last required byte seen by authority, may precede staging|
|durable_staged_at B|upper bound of observation after all exact parts durably staged, write path frozen; every file must pass|
|sealed_at, finalized_at, accepted_at|seal verified object, run T11, record its decision time, expose receipt after durable commit; no backdating to D/C|
|inactivity_limit, max_transfer_duration|resource controls independent of C. Stricter limit may terminate stream earlier|

สิทธิ์ทำข้อสอบควบคุมการแก้คำตอบ ส่วน admission ใช้ตรวจชุดไฟล์ที่เสนอ Transfer ให้ส่งเฉพาะ part ที่ล็อก การ finalize เป็นงาน Server ตามหลักฐานเดิม และการใช้ Seat/Device มีข้อจำกัดแยกตาม BP09. One admission stores D snapshot, C, basis, optional grant, authority node/epoch, attempt/session/binding and policy versions. Later time-adjustment acts on the applicable scheduled deadline for future valid admissions, never rewrites already issued C. New admission never starts a new 120-second window. Architecture candidate disables cancellation/replacement of locked admissions and only allows pre-lock file changes, or a new scoped revision under approved reopening. Failed pre-lock drafts may be retried before their applicable cutoff.

## Durable admission and complete byte proof

1. Authority verifies active account/eligibility, attempt and bound session/device, node/epoch, policy and exact manifest. Pre-stage under scoped stream permit. แต่ละ generation ต้องมี first part ที่ไม่ว่างและรับครบพร้อมตรวจ offset, length และ digest โดย authority หรือมี whole pre-stage ที่ durable และตรวจแล้ว. Server เทียบ first part ที่รับจริงกับ commitment ใน T14 ก่อนออกสิทธิ์ส่งต่อ. ใช้ pre-stage range สำหรับ first part ที่จำกัดขนาด และอ้าง bytes เดิมหลัง bind หลักฐานเข้ากับ admission แล้ว. Reopening follows same structure with R cutoff. No proxy buffer can stand in for authority receipt. Request start, header arrival or merely allocated storage do not qualify.
2. Run T14 in deterministic lock order. Validate file identifiers, limits, content/part digest commitments, file/manifest sequence, no existing incompatible admission, evidence and current timing/authority. Write the immutable admission candidate, header/entry bindings, proof intent, audit and idempotency together with synchronous local WAL flush. A candidate grants no capability. PostgreSQL transaction-start time is insufficient and a pre-commit clock value does not establish durability. Use actual authority clock after successful synchronous commit acknowledgement as a conservative upper bound, not a pre-flush commit timestamp. Reject if A > D or A ≥ R. A exactly D qualifies if every guard passes. If ACK is lost, outcome remains unproven until durable admissible proof can be recovered.
3. Persist server-authenticated post-ACK proof of transaction/result digest, authority epoch, deadline snapshot and observed time before issuing acceptance of the admission/continuation. T14 registration serializes the policy snapshot; proof confirmation rechecks revocation/fencing and never substitutes a new timestamp for an unavailable timely proof. Delayed proof persistence can attest a timely durable event only from the original authoritative observation. Crash before proof retention, uncertain clock or lost/failed TX fails closed. A late pending record cannot authorize upload. During authority outage deny new admissions rather than reassign ownership. Queue delay counts against available time. Ship this only after injected power-loss/ACK/clock tests; this conservative design can reject near-boundary transactions which may have physically committed earlier.
4. T15 checks exact part range and digest, current approved binding or explicit recovery, unchanged C and quota. Storage writes to private immutable/write-frozen staging and acknowledges durability (local fsync + namespace durability or verified immutable object receipt). Record last-byte observation separately from the server post-durability observation. Under serialized completion verify all part offsets, total and identity then close the student byte path. Candidate uses the same conservative proof principle: if complete immutable set was not provably durable by C (or strictly before R), deny. Proof records can't convert raw buffered bytes, missing chunks or time derived after restart into timely evidence. Complete proof at exactly C is accepted. T15 evidence persistence/reconciliation may follow cutoff only if original trusted observations prove timely durable bytes and the bytes can no longer be replaced.
5. Original admission authorizes a **server-managed automatic finalization** of that exact manifest after complete transfer. Worker may hash, verify provenance, seal and commit after C without a new Student request, retaining current policy, basis and authorization evidence. Binding migration needs an explicit recovery decision if it affects an unresolved transfer. R expiry blocks new student bytes/action but by itself does not invalidate prior timely completion. Revocation, invalidation or authority change follows scoped policy and fails closed on ambiguity. T11 commits revision, manifest, current selection, receipt ledger, audit and idempotency together. Return only after commit confirmation. Public acceptance timestamp is the actual server acceptance decision in the successful T11 transaction. Commit acknowledgment must be observed before publishing success. Record that observation separately when needed. Never backdate to A, D or C.

[PostgreSQL clock functions](https://www.postgresql.org/docs/current/functions-datetime.html#FUNCTIONS-DATETIME-CURRENT) · [WAL durability settings](https://www.postgresql.org/docs/current/runtime-config-wal.html)

## Manifest, transfer and retry

Canonical versioned manifest includes admission/manifest IDs, Exam/Student/Attempt, Session, binding ID/epoch, node/epoch, exact policy version, expiry basis and D/C, and ordered immutable file entries (upload ID, generation, question, original/submission filenames, extension, declared exact byte length, SHA-256, part offsets/lengths and digests if resume enabled, provenance evidence ref). Persist server-derived canonical manifest digest with deterministic serialization and field ordering. Keep locked fields separate from mutable state. Reject add/remove/rename/replace/content changes and mismatched supplied manifests.

Resumable candidate uses same admission/generation and exact precommitted numbered part digest+length every time. Server independently verifies received part and whole-file SHA-256. Duplicate valid part is idempotent, conflicting bytes yield mismatch and no write. Resume needs current authorized session, original valid binding or explicitly approved recovery with historical proof, same authority epoch and original C. After C, only verify/finalize already-complete immutable bytes and read existing receipts. No new student-controlled bytes and no enlarged C. Quota or timeout failure records rejection and retains prior current revision. Review [storage](11_FILE_SUBMISSION_ARCHITECTURE.md) and [recovery](20_ATTEMPT_RESUME_REBINDING_AND_RECOVERY.md).

```mermaid
stateDiagram-v2
    [*] --> Preparing
    Preparing --> LockedCandidate: validate and durably commit
    LockedCandidate --> Receiving: timely post-ack proof
    LockedCandidate --> Rejected: late or missing proof
    Receiving --> Receiving: identical committed part retry
    Receiving --> Durable: exact complete set by cutoff
    Receiving --> Expired: incomplete at cutoff
    Durable --> Verifying: server verifies and seals
    Verifying --> Accepted: atomic revision and receipt
    Verifying --> Rejected: integrity or provenance failure
    Accepted --> [*]
    Rejected --> [*]
    Expired --> [*]
```

## Operational limits และ benchmark

Policy version controls exam file-size/extensions from existing exam settings, aggregate/count, bounded concurrency, per-attempt cap, inactivity, total duration, spool quotas and retry budget. Cap W at 120, convert units consistently to bytes, reject non-positive byte length. Production numerical resources beyond approved values await benchmarks, and no client override can extend C. Before releasing Device for next exam, prefer pre-stage and server-controlled finalize. Coordinate teacher handover, stop prior working session and if required record controlled recovery only with evidence and original C. No shared physical occupancy or automatic extension by W. If no safe continuation is available incomplete transfer expires and previous revision remains current.

|Alternative|Security / fairness / recovery|
|---|---|
|Historical 10 s|short exposure but limited recovery, did not constrain post-cutoff bytes by locked commitments|
|Unlimited completion|availability at cost of indefinite resources and fairness; rejected|
|Fixed uncommitted or size-aware bound|predictable or adaptive availability, respectively; neither prevents changed content by itself, size-aware adds classification complexity|
|Locked commitment + max 120 s|approved; exact scope and replay bounded, needs durable evidence and storage/CPU capacity planning|
|Pre-stage + automatic finalization|complements approved design and avoids late occupied device use; benefits depend on LAN reliability and prepared workflows|

Benchmark combinations of file sizes/counts and constrained link speeds, central versus LAN, parallel cohorts near D/C and recovery after node/proxy/storage failures. Measure completion and rejection rates, p50/p95/p99 transfer/seal/commit times, deadline false-rejection from ACK latency, CPU, memory, DB contention, storage I/O, throughput and cleanup. Use synthetic bytes, known digests and traffic shaping controlled by QA. No measured production claim.

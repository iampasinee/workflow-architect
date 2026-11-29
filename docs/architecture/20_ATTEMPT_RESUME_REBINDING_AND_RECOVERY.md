# WP20B/C — Attempt, Device Binding และ File Recovery

**BP03/BP04/BP05/BP08 อนุมัติแล้ว.** Attempt คง ID เดิมต่อ Student/Exam เมื่อ reconnect, ย้ายเครื่อง หรือยื่น Revision ที่ได้รับสิทธิ์. แบบแรกใช้ unique (exam_id,student_id) ข้ามทุกสถานะ. หากอนุมัติ retake ในอนาคตต้องออก authorization ใหม่และทบทวน constraint นี้.

|State / transition|Guard and result|
|---|---|
|Not started → Active|T08 active enrolled student, eligible snapshot, current authority/session/device proof, policy and scheduled working window. Existing attempt returned for idempotent replay only within read scope|
|Active → Interrupted|temporary connectivity loss; same Attempt and clock; client signal alone cannot authorize retry|
|Interrupted → Active|reauth + valid Exam/Student/Attempt, policy, node/epoch, deadline and exact current binding. Rotate exclusive exam session claim with prior invalidation|
|Active/Interrupted → Suspended|account/policy suspension, unsafe device or operator decision; revoke active exam session. Resume only on authorized release and time conditions|
|Active → Transfer only → Finalizing|authorized locked manifest by D; after D only same admitted content before C, no working/edit permission; verified staged completion triggers worker|
|Finalizing → Finalized|T11 accepted receipt. No working access or second Attempt|
|Finalized → scoped submission-revision window|valid BP08 grant allows file changes to new staging generation and new Revision on same Attempt, no retake/working time/extra completion; expiry returns to finalized|
|Incomplete → Expired; invalid/cancelled|time ends without qualifying staged set, or authorized invalidation/cancel. Retain immutable evidence, no auto restart; valid reopening handled separately|

## T16 — Teacher-supervised Device Rebinding

1. Verify active assigned Teacher, target Student and current Attempt/eligible snapshot, source binding and epoch, destination seat of exam room, destination device proof/availability, no conflict with another reservation and reason. Use independently challenge-verified Device credential. IP/MAC are inventory only.
2. Lock room, exam, attempt, source/destination seats and devices in stable order. Validate expected version and no active overlapping physical reservations or live incompatible device/seat claims. Revoke previous binding and exam session authorization, append new epoch and bind authorized reauthenticated Student to new destination with exact unchanged timing and Attempt ID. Commit seat change and audit in same transaction. Missing destination proof means no active new authorization; failed transaction leaves previous state according to command result.
3. Reject subsequent old-epoch requests including old process reconnect or delayed completion. Preserve already durably verified/accepted bytes from the earlier authorized epoch and previous finalized revisions. Unfinished transfer cannot silently continue from previous device. New binding only receives authorized recovery grant with scope over the exact admission, generation and old evidence when needed. No deadline change. Approved seat transfer is an audit event separate from violation observation.

## T18 — Previous Device recovery

Teacher explicitly grants recovery for identified Exam, Attempt, source Device and historical binding epoch, destination where applicable, exact upload ID, generation, size, SHA-256, evidence reference and expiration ≤ applicable original cutoff if continuing admitted bytes. Apply device signature, challenge, lineage and policy checks independently of human permission. Prefer server-approved snapshot/existing verified bytes over device copying. Transfer only intended sealed snapshot under prior commitment, uniqueness and recipient authority checks. Unauthorized local copies, changed generation, missing provenance or stale epoch fail closed. Quarantine permitted raw evidence for audit/review without counting as submission. Student consumes one scoped approved recovery, authorized Teacher cannot inject answer bytes or waive evidence. Log accepted/denied outcome, reasons, IDs, actor, node, captured deadlines and provenance. Earlier accepted bytes do not require re-upload; approved stale-binding transfer never changes manifest, current revision or the already recorded timing limits.

# WP18 — Prototype-to-PostgreSQL migration

**Design candidate.** V3 ใช้ repository source และ synthetic fixture เท่านั้น ข้อมูล browser จริงต้องแยก consent และ access scope ก่อนทำ read-only inventory

|Source class|Treatment|
|---|---|
|Demo seed|versioned seed for disposable/test only. Exclude demo accounts, passwords, simulated telemetry and fabricated hashes from production imports|
|Controlled fixtures|exercise import/dry run, ID mapping, valid and invalid paths without geographic or user data|
|Actual authorized browser export|read-only copy of owned keys/IndexedDB with source version, timestamp, origin and data-scoped authorization; redact secrets and record collection/digest counts|
|Canonical legacy data|preserve original IDs and backup normalized raw source; map proven Faculty/Department/Major, Course/Section, room/seat and student/teacher references|
|Ambiguous/missing Section or room|retain source + candidate matches + uncertainty in protected quarantine; no assignment by section number alone; historical read-only display only after review|
|Ambiguous adjustedMinutes|copy old total as evidence. Human assessment must justify any recognized historical meaning. No live grant inferred from total, and no invented actor/time|
|Audit missing actor/time and fake claims|retain raw evidentiary payload in protected archive, display unknown. Do not label mock event or demo hash as verified|
|Submission metadata missing bytes|record historical metadata separately with explicit unavailable byte status. No finalized_manifest_entry without validated Stored File/hash|
|Malformed or unsupported schema|quarantine raw plus reason; failed item never overwritten by seed; no hard-delete/reset of source store|

## Stages and approvals

1. Obtain data-scope approval and snapshot typed keys + staged objects in a read-only export, cryptographically tag source file bundles, document exporter versions, size and counts. Browser data includes LocalStorage owned collections, v2 room model, schema/redo journal, migration originals and IndexedDB v6 staging/counters. Establish whether pending journal was replayed in approved source copy before interpreting relationships.
2. Parse into typed transfer DTOs in isolated staging with evidence catalog, classify cases above, issue stable namespace/kind/source row mapping. Reuse preexisting mapping even on replay; never join by mutable labels when ambiguous. Reconcile semester/year normalization, historical fixed/legacy rooms and wait for manual classifications.
3. Dry run without production writes. Produce counts per entity by accepted/unchanged/rejected/unresolved, duplicate keys, expected FK counts, snapshots and roster order, filename/byte integrity, stable relationship links, inventory totals and diff reports. Check input = imported + already known + quarantined + excluded, with detailed disposition per input.
4. Rehearse with restore point and verify on controlled data. Approval requires selected source manifest, allowed PII, reconciliation, signed quarantine dispositions and rollback window. Import idempotently in tagged batches through appropriate relational constraints, storage seal and writer fencing gates rather than directly switching both sources to writable.
5. Before cutover freeze new browser writes for the enabled slice, compare scoped reads by ID and verified manifests; keep exported source read-only with access/retention policy. On failure restore isolated DB/storage checkpoint or rollback feature flag to safe read-only and roll forward with reconciled post-cutover writes. Never overwrite a newer finalized revision with older source history. Backup pairing and restore drills are required before actual cutover.

Review [dictionary](05_DATA_DICTIONARY.md), [transaction boundaries](06_TRANSACTION_CONCURRENCY_MATRIX.md) and ADR-14 before proceeding.

## V4.1 migration checks

Label each imported history record by source scheme and historical timing-policy context. Preserve original schedule/deltas, reopening payload, raw audit including unknown actors, and normalized source with lineage. Do not infer BP06A admission, verified provenance or signed receipt from old records, and do not reinterpret browser historical 10 s as 120 s. IndexedDB v6 blobs and stage counters reconcile by exact upload ID/session/file version. No bytes means historical unavailable, never fabricated AcceptedRevision/manifest. Use read-only copied journal and compare pre/post replay counts, distinguish pending from confirmed. Dry-run reconciliation adds stable Attempt/Account/session binding, room claims and authority review. Referenced or ambiguous records remain protected. No real source storage inspected or migrated in V4.1.

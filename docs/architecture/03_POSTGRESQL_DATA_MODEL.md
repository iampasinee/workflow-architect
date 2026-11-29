# WP20A — PostgreSQL integrity design V4.1

**Design candidate.** Retain stable Section ID and derive Course via immutable Course Period ownership. New IDs UUID, legacy namespace + kind + source ID mapping is permanent; unresolved history preserved separately without invented links. [ERD](04_DATABASE_ERD.md) · [Dictionary](05_DATA_DICTIONARY.md) · [Invariant matrix](21_ARCHITECTURE_INVARIANT_VERIFICATION_MATRIX.md)

## Confirmed corrections from V3

|Issue in V3 design|Correction and enforcement|
|---|---|
|Attempt could combine unrelated session and Student via independent FKs|StudentProfile U(id,account_id), Attempt references same Student/account, AttemptSession uses composite FKs to same account against Attempt and AccountSession. One live exam authorization, active role revalidated at use|
|Mutable Course Period could indirectly move referenced Section|CoursePeriod natural identity immutable. Move unreferenced Section explicitly across locked periods. Prevent referenced reparent with both FK history and command/trigger guard. Recheck exam existence under same Section lock used by T06|
|Academic year had no canonical record|Singleton versioned academic_setting with BE year, derived Student year, shared server read. Do not infer from device or maintain YearLevel entities|
|Attempt uniqueness applied only to active subset|Unique Exam/Student across all states for initial contract. Resume same ID, revision append via reopening, no implicit new Attempt|
|Binding uniqueness scoped only to attempt|History epoch plus live uniqueness for Attempt, Seat and Device, composite room and credential-device ownership. Session binding points to exact epoch. Live authorization checks retirement and credential scope|
|IP and MAC lacked global uniqueness|Canonical inet/macaddr with unique normalized values when present. Code/serial unique. Reject conflicting inventory independent of authentication; historical device refs protected|
|Scheduling covered original row range only|BP09 physical claims maintained for base and extensions in T06/T09/T16. Half-open room, row and resource scheduling intervals remain distinct from inclusive D for admission|
|Finalization was loosely linked to staged slots or standalone grant|Immutable T14 admission basis and DS/time version, exact identity + generation in manifest entries and T15 durable receipts, sealed object references and atomic T11 revision, receipt and audit|
|Audit/storage/retention evidence incomplete|Typed optional attempt/admission refs and correlated reasons. Versioned retention/holds/actions protect finalized references. No browser fake evidence becomes authoritative|

## Occupancy and concurrency

Base `room_reservation` protects overlapping rows/time with GiST or locked-room predicate check if extension support unavailable. All actual occupancy also creates `resource_reservation` row/seat/device claims. Use stable room-row and resource IDs + `tstzrange [start,end)`; all conflicting exam writers use the same room/resource locks and checks. GiST with btree_gist equality and different exam comparison is a candidate additional protection. Same-exam overlapping claims are permitted for legitimate resource coverage; normalize and verify affected rows/seats/devices in same transaction. To preserve inclusive working deadline, physical handover at the boundary must prove prior occupant released, or reserve setup/handover interval explicitly. Steady-state extensions may move physical occupancy earlier/later only when validated safe; T09 rejects collisions atomically and records reason. C does not extend occupancy. Reopening is submission-only. Layout/seat/device changes lock the same claims and preserve overlapping plans and history.

## Logical constraints

Checks enforce local-column shape only. Composite FK tables use NOT NULL for required sets; nullable pairs are guarded by explicit basis/scope and conditional checks before reliance on MATCH SIMPLE. Use unique target keys for referenced composites, including supersets used for ownership. Do not point FKs at partial indexes. U(exam,student) and revision ordinal alone do not validate role/eligibility/byte durability. Apply transactional guards and least-privilege DB writer for immutable records, exact timestamps, scoped grant targets and final manifest equality. Use server/adapter durable evidence and no remote I/O while holding locks. Verify in real PostgreSQL after authorization. [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html) · [Range types](https://www.postgresql.org/docs/current/rangetypes.html#RANGETYPES-CONSTRAINT)

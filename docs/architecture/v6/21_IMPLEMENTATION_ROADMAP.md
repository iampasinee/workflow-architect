# Implementation Roadmap · Proposed WP22–WP37

WP21 completed historically. Current execution status is recorded in the checkpoints below. Subsequence subject to architecture acceptance and explicit authorization. Deployment also requires separate owner approval. Publish/seat allocation WP30–31 shares one eventual transaction and feature flag. WP36 integration slices may proceed in parallel only once their corresponding backend slice and explicit approval exist.

| WP | Objective / dependency | Entities / migrations | Module / API / Frontend | Authorization & transactions | Unit / Integration / E2E | Acceptance & limits | Rollback |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 22 | Requalify WP21 · Owner approval D01 | WP21 marker and health; no domain migrations | core · /health/live, /health/ready · Prototype independent | infra only; probe read-only | config/dsn guards / PG roles+compose+marker / independent FE and backend health | dedicated fresh DB verified, existing volume intact | Keep WP21 unchanged and rollback only isolated service profile |
| 23 | Clean init & first Admin · 22, D02–04 | faculty,department,major,floor,physical_room,bootstrap_installation,account,admin_profile,password_credential,audit_event; additive bootstrap tables | core/auth · CLI only for first Admin · Admin landing | authorized operator + singleton TX | normalize/guard / two concurrent bootstrap and seed dry-run / clean login preparation | zero operational seeds and exactly one commissioned Admin | preserve volume; exit on mismatch, restore candidate namespace |
| 24 | Real Auth and session lifecycle · 23, D04–05 | account_session,account_activation,password_recovery,auth_rate_bucket,idempotency_record; phase migrations | Auth · loginWithPassword, consumeActivation, getSession, getMyProfile · Login and Profile | principal/role + one-purpose credential + session revokes in TX | hash/token/expiry / replay, revoke race / two own profiles and non-mock login | active Master-linked login and inactive denied, no fake face | disable new router capability, preserve links/sessions and profile data |
| 25 | Academic hierarchy · 24 | class_group_counter,class_group and FK ancestry; enabled seed if approved | Academic · listAcademic, getAcademicSettings · Faculties/Groups, filter controls | Admin writes, TX scoped monotonic sequence | Bangkok boundaries / FK and races / Admin hierarchy and Academic filters | future cohort validation, correct periods per actor | read-only during recovery, preserve cohort assignments |
| 26 | Master management · 25 | student_profile,teacher_profile,import_batch; indexed stable identities | Masters · listStudents, listTeachers, previewStudentImport, commitStudentImport · Student/Teacher/Admin forms, status | Admin owns writes, atomic import and binding | normalized duplicates / stale batch + references / enrolled vs pending Master shown | Masters exist pre-account and bulk import remains atomic | flag writes off, preserve records and mappings |
| 27 | Catalog and Sections · 25–26 | course,course_period,section; constraints for optional Department/period | Catalog · createCourse, changeTeachingPlan, listSections · Catalog, course filter | Admin writes, stable periods and no move when Exam reference exists | offering projection / uniqueness/concurrency / assign stable Sections | no duplicate offering and empty catalog works | guard API, preserve Course/Section IDs |
| 28 | Teacher assignment and roster · 27 | section_teacher,section_cohort,section_cohort_group,section_roster_exception | Rosters · bulkCreateSections, configureRoster, applyRosterBatch, moveRosterMember · Admin wizard / Teacher roster | Admin authority or both assigned Sections; lock period and freeze affected Exam | overlap/subsets / two writers and stale assignment / cross-role 01–10 | active Primary plus allowed Co-Teacher, exact membership | flag imports/moves, retain core membership selector |
| 29 | Room layout and Computers · 23 D03, 26 | exam_room,seat,computer_device,room_unused_position | Rooms · listRooms,resizeRoom,updateDevice · Admin rooms, Teacher room selector | Admin only writes, guard references | layout math / seat refs + concurrency / readiness flows | unconfigured room has no fake availability | disable resize/updates, preserve historical room profile |
| 30 | Exam and Reservation management · 27–29 | exam_node,exam,exam_draft,exam_policy_version,room_reservation,resource_reservation; btree_gist approval | Exams · createExam,updateExam,getExamConfiguration · Wizard and Exam Detail | assigned active Section, room lock and exclusion with initial seat workflow enabled in WP31 | validation / concurrent overlap / Teacher schedules own Section | draft private; publication only when seats can be created atomically | keep read-only draft and reservation diagnostics until WP31 |
| 31 | Participants, Exam Area and Seats · 30,28 | exam_imported_student,exam_roster_snapshot,exam_roster_member,seat_assignment,seat_movement | Exams/Seating · previewExamArea,changeExamArea,moveExamSeat,getExamSeatPlan · Exam Detail/LiveMonitor | room+Exam+period lock, authorize same-area move with reason | allocation / freeze and stale review / cross-role 08–14,17–18 | Publish whole room and seats in one TX when slice enabled | disable modifications only, retain seat history |
| 32 | Timing and Attempts · 30–31, D05 | exam_attempt,attempt_session,timing_adjustment_event,reopening_grant | Attempts/Timing · startAttempt,resumeAttempt,adjustTime,reopenSubmission · Student entry / Teacher live | exclusive scope and clock, ADR-16 conflict check | D/R boundary / two devices account-based concurrency / monitor and Student resume | same Attempt and dedicated grant, no extra work time | disable new writes with existing audited attempts readable |
| 33 | Private staging and storage · 32,D07 | staged_upload,stored_file,durable_job | Storage · reserveUpload,uploadContent,renameUpload,previewUpload · Student files | ownership, exact generation, storage verify and no execution | content and rule / store outage/GC / upload selection/replacement | private verified bytes and safe preview, no official acceptance claim | disable new staging, preserve sealed refs |
| 34 | Durable admission and revisions · 33,D06–07 | submission_admission,file_commitment,upload_completion_policy,upload_part,durable_upload_receipt,submission,submission_revision,finalized_manifest_entry,accepted_receipt | Submissions · createSubmissionAdmission,transferCommittedPart,getAcceptedReceipt · Student confirm/receipt | time scope and immutable evidence, recheck provenance and file integrity | state machine / ACK, crash and exact C / expiry, reopening, file count and revision | automatic receipt only after policy prerequisites; real graded pilot gated | turn off acceptance; preserve immutable revisions, receipts and pending cleanup |
| 35 | Teacher retrieval and Audit · 31,34,D09 for purge | export_job,audit_event,retention_policy_version,investigation_hold,retention_action | Archive/Audit · getManifest, downloadFile,createExport,listAudit · Teacher repository, Admin Audit | role+object retrieval and redacted evidence; scoped hold and purge disabled till approved | scope/filter / audit + GC races / cross-role 12/17/18/20 | actual bytes, no access outside scope, investigation hold protected | disable export/purge, leave append-only history |
| 36 | Integration rollout per vertical slice · Starts after 24 approval; other scopes after each respective WP | No independent schema adoption; contract version sync with enabled slice | Adapter + typed API clients · Roles per navigation FE-02.6 | server decides principal, explicit unavailable, no mock fallback | DTO and UI / per-slice integration / workflows on isolated settings | all scope-enabled paths preserve design and owner data | use slice flag; real mode unavailable rather than falling back to demo |
| 37 | System acceptance and owner rollout · 22–36 and unresolved gates closed | Schema revisions + auditable test evidence; no setup resets | Whole system real vs controlled regression · All roles | independent security review plus authorize deployment separately | baseline and security unit / integration / complete cross-role E2E and backup restore | pass 20 scenarios and acceptance on real isolated stack; D06/D09 closed for real use | block go-live or restore approved snapshot and disable writes |

### Explicit future work packages

| Work package | Activation requirements |
| --- | --- |
| WP38 · Google OIDC | Institutional issuer verification and account linking by verified subject, administrative recovery coverage |
| WP39 · Real Face | Policy consent, PAD, exception/accommodation, verification quality and protected storage |
| WP40 · Agent and device identity | Key enrollment, scoped binding, attested file provenance, managed device posture, USB/source evidence; graded acceptance requires D06 resolution |
| WP41 · Offline and controlled recovery | Prepared local credentials, signed packages, fencing tests, no split-brain; recovery rehearsal after authenticated binding and provenance proof |

V6.1 [Migration matrix](../../../SECURELAB_V6_1_MIGRATION_DEPENDENCY_MATRIX.md) governs exact ordering. WP23 installs audit core and chain; audit context FKs introduced WP30/32/34; WP35 adds archive/audit readers and retention controls. Student/Teacher session projections require respective Master, teaching and exam slices. Pilot release is owner-gated by D06.

### WP23 preflight checkpoint

Exact topology draft with distinct names is recorded in the WP23 Environment Manifest. Existing WP21 provisioning and migration guards are unchanged. WP23 source, schema and real commissioning remain pending owner decisions.
[WP23 preflight](../../../SECURELAB_WP23_CLOSURE_REPORT.md).

### WP23 implementation checkpoint · 10 ธันวาคม 2569

WP22 ผ่าน requalification และ Owner Acceptance. WP23 ใช้ 0002_wp23 เพื่อเพิ่ม 10 ตาราง, D02/D03 reference seeds, local hash chain และ D04 bootstrap CLI. Clean app initialized แล้ว. Owner commissioning ของ Admin จริงยังค้าง. WP24 และ work packages ถัดไปต้องมีการอนุมัติแยกก่อนเริ่ม. Exam context FKs ยังเป็นงาน WP30/WP32/WP34 และ physical room inventory จริงยังอยู่ใน WP29.

[WP23 closure](../../../SECURELAB_WP23_CLOSURE_REPORT.md) · [Implemented schema](../../../SECURELAB_WP23_DATABASE_SCHEMA_REPORT.md).

### WP23.1 · Automated commissioning

WP23.1 ใช้ clean app เดิมและเพิ่ม operator-only commissioning พร้อม protected local handoff. WP24 และ Frontend real-data integration แยก approval. [ผล commissioning](../../../SECURELAB_WP23_1_FINAL_COMMISSIONING_REPORT.md) · [WP24 readiness](../../../SECURELAB_WP24_READINESS_SUMMARY.md).

### WP24 checkpoint

Owner รับรอง WP23/WP23.1 และยืนยัน D04/D05. WP24 เพิ่ม authentication vertical slice, local real mode และ additive authentication schema. Prototype แยกเก็บ regression fixtures ต่อไป. WP25 ยังต้องอนุมัติแยก. [WP24 closure](../../../SECURELAB_WP24_CLOSURE_REPORT.md).

### V7 checkpoint · 12 ธันวาคม 2569

Owner อนุมัติ WP25–WP37 ตาม dependency ใน V7 ตรวจ First Admin commissioning จาก DB และ Audit แล้ว WP25 เพิ่ม `0004_wp25` แบบ additive และเชื่อม Academic Management เดิมกับ PostgreSQL ใช้ Class Group Membership, Student และ Teacher activation ตาม scope ของ WP26

[ความคืบหน้า V7](../../../SECURELAB_AUTONOMOUS_V7_PROGRESS.md)

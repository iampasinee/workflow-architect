# WP20D — API contract V4.1

**Design candidate.** [OpenAPI 3.1](openapi.yaml) holds each required field, media, typed request/response, security schemes and preconditions. Table ties every reviewed operation to object authorization and transaction controls. Business policy anchors in [BP/ADR register](16_ARCHITECTURE_DECISIONS.md).

- Base `/api/v1` on the same origin. Browser calls use an opaque HttpOnly session cookie. OIDC and LAN login flows use separate short-lived context cookies. All cookie-authenticated mutations check CSRF token + same-origin. Node routes use scoped mutual TLS principal and valid authority records with no browser privilege. Conditional external proofs never disclose private keys, raw credentials, hash secrets or biometric templates.
- Object guard checks account, target IDs, state, ownership/assignment, authority and any applicable time/binding conditions before reads or writes. Reads apply role projection before pagination/count. Conditional mutations use If-Match and ETag (412 stale, 428 missing). On mutations, transaction guard + audit applies to listed TX; review 401 proof invalid, 403 denied, 404 concealed, 409 state conflict, 413 body too large, 415 unsupported content, 422 validation, 429 quota, 503 retryable dependency. Redact detailed authorization failures and return correlation ID.
- Idempotency-Key is scoped to principal, operation, target, exact canonical request digest and original authority. Same committed result read only after scoped authorization. Mismatched payload/key fails 409. Retry does not alter locked header, file generation or C. Transfer part key additionally serializes exact committed digest/range; returning already accepted receipt after deadline causes no mutation.
- T10 pre-stage only within admission window, and only actual authority-observed qualifying bytes/correct previously verified objects qualify as evidence. T14 returns 201 only after durable admission proof by D or before R. T15 uses stored cutoff and only exact parts. Internal T11 consumes completed manifest and commits revision and receipt; public finalize action retired from V3 candidate. Pending/failed upload must not show success. Scoped Student status/receipt reads tolerate retransmit after cutoff.
- Reopening selects prior work from same Attempt and allows file changes only in an eligible candidate for a new Revision within scope and R. Old accepted bytes stay immutable. Historical access/export separately authorized. Grade evaluates explicit revision while current derives latest accepted ordinal. Export accepts current default when no explicit IDs.
- Review backend binding, durability and deadlines in [deadline policy](18_DEADLINE_UPLOAD_COMPLETION_POLICY.md), [transaction matrix](06_TRANSACTION_CONCURRENCY_MATRIX.md) and [authorization](09_AUTHORIZATION_MATRIX.md).

## Stable error codes

|Code|HTTP|Meaning|
|---|---:|---|
| `ADMISSION_DEADLINE_EXCEEDED` | 409 | scheduled proof after D |
| `UPLOAD_COMPLETION_DEADLINE_EXCEEDED` | 409 | durable staging exceeds C or new transfer requested after C |
| `MANIFEST_LOCKED` | 409 | attempted mutation of locked set |
| `MANIFEST_MISMATCH` | 409 | wrong manifest binding/part reference |
| `FILE_DIGEST_MISMATCH` | 422 | server digest differs |
| `FILE_SIZE_MISMATCH` | 422 | exact bytes differ |
| `INVALID_FILE_GENERATION` | 409 | stale or unrelated generation |
| `INVALID_DEVICE_BINDING` | 403 | invalid, expired or mismatched binding/recovery |
| `STALE_AUTHORITY` | 409 | incorrect node/epoch or fencing |
| `UNAUTHORIZED_RESUME` | 403 | attempt cannot be resumed by current proof |
| `DUPLICATE_ATTEMPT` | 409 | existing incompatible Exam/Student attempt/session |
| `RESERVATION_CONFLICT` | 409 | overlapping physical row/seat/device |
| `RESOURCE_LIMIT_EXCEEDED` | 429 | configured transfer/concurrency quota reached |
| `PROVENANCE_UNVERIFIED` | 422 | origin evidence fails required criteria |
| `ADMISSION_UNPROVEN` | 409 | pending/uncertain durable proof |
| `AUTHORIZATION_WINDOW_CLOSED` | 409 | reopening expires or revoked |
| `INVESTIGATION_HOLD` | 409 | affected records protected |
| `RECEIPT_PENDING` | 409 | no confirmed accepted revision for this admission |

## Operations

|Method / path|Operation ID|Actor and scoped guard|Input → output|TX|Concurrency, replay and audit|
|---|---|---|---|---|---|
| `GET /auth/oidc/start` | `startOidc` | Public · Server issues state, nonce, PKCE and bounded continuation | — → OidcStart | T01 | TX guard and audit |
| `GET /auth/oidc/callback` | `completeOidc` | OIDC continuation · Verify token and institutional identity, issue short-lived continuation only. SecureLab password proof is still required for an online application session. | — → 303 | T01 | TX guard and audit |
| `GET /auth/session` | `getSession` | S/T/A · Active session only | — → Session | — | Scoped read/proof |
| `POST /auth/logout` | `logout` | S/T/A · Revoke current session and clear cookie | — → 204 | T01 | TX guard and audit |
| `POST /auth/registration` | `register` | OIDC continuation · Verified OIDC continuation, pre-provisioned Student/Teacher, required SecureLab password establishment, approved enrollment proofs, single-use. Never self-provision Admin. | Registration → Session | T01 | Idempotency key/digest, TX guard and audit |
| `POST /auth/password/change` | `changePassword` | S/T/A · Require current online credential and recent identity reauthentication, Argon2id replace and rotate/revoke sessions | PasswordChange → 204 | T01 | TX guard and audit |
| `POST /auth/password/reset` | `resetPassword` | Recovery proof · Use short-lived single-use recovery proof bound to reverified institutional identity and first-party continuation. Rotate/revoke sessions; no domain-only recovery | PasswordReset → 204 | T01 | TX guard and audit |
| `GET /students` | `listStudents` | Admin · Scoped and paginated | — → DirectoryEntry[] | — | Scoped read/proof |
| `POST /students` | `provisionStudent` | Admin · Role comes from route and principal, validate profile fields and uniqueness | AccountInput → DirectoryEntry | T01 | Idempotency key/digest, TX guard and audit |
| `PUT /students/{accountId}` | `updateStudent` | Admin · Update existing permitted profile, preserve subject linkage and validate affected academic relationships | AccountInput → DirectoryEntry | T01/T02 | If-Match/ETag, TX guard and audit |
| `PUT /students/{accountId}/status` | `setStudentStatus` | Admin · Policy guards, revoke sessions when inactive | AccountStatus → DirectoryEntry | T01/T02 | If-Match/ETag, TX guard and audit |
| `GET /teachers` | `listTeachers` | Admin · Scoped and paginated | — → DirectoryEntry[] | — | Scoped read/proof |
| `POST /teachers` | `provisionTeacher` | Admin · Role comes from route and principal, validate profile fields and uniqueness | AccountInput → DirectoryEntry | T01 | Idempotency key/digest, TX guard and audit |
| `PUT /teachers/{accountId}` | `updateTeacher` | Admin · Update existing permitted profile, preserve subject linkage and validate affected academic relationships | AccountInput → DirectoryEntry | T01/T02 | If-Match/ETag, TX guard and audit |
| `PUT /teachers/{accountId}/status` | `setTeacherStatus` | Admin · Policy guards, revoke sessions when inactive | AccountStatus → DirectoryEntry | T01/T02 | If-Match/ETag, TX guard and audit |
| `GET /admins` | `listAdmins` | Provisioning Admin · Scoped and paginated | — → DirectoryEntry[] | — | Scoped read/proof |
| `POST /admins` | `provisionAdmin` | Provisioning Admin · Role comes from route and principal, validate profile fields and uniqueness | AccountInput → DirectoryEntry | T01 | Idempotency key/digest, TX guard and audit |
| `PUT /admins/{accountId}` | `updateAdmin` | Provisioning Admin · Update existing permitted profile, preserve subject linkage and validate affected academic relationships | AccountInput → DirectoryEntry | T01/T02 | If-Match/ETag, TX guard and audit |
| `PUT /admins/{accountId}/status` | `setAdminStatus` | Provisioning Admin · Policy guards, revoke sessions when inactive | AccountStatus → DirectoryEntry | T01/T02 | If-Match/ETag, TX guard and audit |
| `GET /academic/{kind}` | `listAcademic` | Admin · Inspect active/inactive, filters and parent chain | — → AcademicItem[] | — | Scoped read/proof |
| `POST /academic/{kind}` | `createAcademic` | Admin · Validate parent/major/year and allocate group code at server | AcademicInput → AcademicItem | T02/T03 | Idempotency key/digest, TX guard and audit |
| `PUT /academic/{kind}/{id}` | `updateAcademic` | Admin · Cascade UI is convenience; server verifies relationships | AcademicInput → AcademicItem | T02 | If-Match/ETag, TX guard and audit |
| `DELETE /academic/{kind}/{id}` | `deleteAcademic` | Admin · Restrict referenced parents/groups | — → 204 | T02 | If-Match/ETag, TX guard and audit |
| `PUT /academic/class-groups/{id}/members` | `assignClassGroup` | Admin · Set primary membership for supplied students; validate active group and cohort | GroupMembers → AcademicItem | T02 | Idempotency key/digest, If-Match/ETag, TX guard and audit |
| `POST /students/imports/preview` | `previewStudentImport` | Admin · CSV/XLSX/text PDF, 10 MB, chosen active Major and admission year; bind review token to payload | StudentImportMultipart → RosterPreview | T02 | TX guard and audit |
| `POST /students/imports/commit` | `commitStudentImport` | Admin · All rows pass; token bound to actor/source digest and validated again | ImportCommit → ImportResult | T02 | Idempotency key/digest, TX guard and audit |
| `GET /courses` | `listCourses` | S/T/A · Admin catalog; assigned Teacher; eligible Student | — → CourseView[] | — | Scoped read/proof |
| `POST /courses` | `createCourse` | Admin · Unique code and active department | CourseInput → CourseView | T04 | Idempotency key/digest, TX guard and audit |
| `PUT /courses/{courseId}` | `updateCourse` | Admin · Stable identity; preserve referenced course | CourseInput → CourseView | T04 | If-Match/ETag, TX guard and audit |
| `DELETE /courses/{courseId}` | `deleteCourse` | Admin · Block referenced Course | — → 204 | T04 | If-Match/ETag, TX guard and audit |
| `GET /courses/{courseId}/sections` | `listSections` | S/T/A · Restrict assigned/eligible; Student view omits admin targeting details | — → SectionView[] | — | Scoped read/proof |
| `POST /sections` | `createSection` | Admin · Composite uniqueness and cohort/teacher validity | SectionInput → SectionView | T04 | Idempotency key/digest, TX guard and audit |
| `PUT /sections/{sectionId}` | `updateSection` | Admin · Atomic assignments/cohorts; prohibit referenced reparent | SectionInput → SectionView | T04 | If-Match/ETag, TX guard and audit |
| `DELETE /sections/{sectionId}` | `deleteSection` | Admin · Block referenced and ambiguous protected migration history | — → 204 | T04 | If-Match/ETag, TX guard and audit |
| `GET /sections/{sectionId}/roster` | `getRoster` | Assigned Teacher · Effective roster of assigned Section | — → RosterMember[] | — | Scoped read/proof |
| `POST /sections/{sectionId}/roster/import-preview` | `previewExamRoster` | Assigned Teacher · Read active matched members only, preserve order, flag unmatched/duplicate | RosterMultipart → ExamRosterPreview | — | Scoped read/proof |
| `PUT /sections/{sectionId}/roster/override` | `setRosterOverride` | Assigned Teacher · Check active student and overlaps; freeze affected history | RosterOverride → SectionView | T04 | Idempotency key/digest, If-Match/ETag, TX guard and audit |
| `POST /sections/{sectionId}/roster/moves` | `moveRosterMember` | Assigned Teacher · Both Sections assigned and same course; target version and collision guard | RosterMove → SectionView | T04 | Idempotency key/digest, If-Match/ETag, TX guard and audit |
| `GET /rooms` | `listRooms` | Admin/Teacher · Admin fixed catalog or Teacher schedulable projection | — → RoomView[] | — | Scoped read/proof |
| `PUT /rooms/{roomId}` | `resizeRoom` | Admin · Check dimensions and time impact, preserve historical seat identity | RoomUpdate → RoomView | T05 | If-Match/ETag, TX guard and audit |
| `GET /rooms/{roomId}/seats` | `listSeats` | Admin/Teacher · Catalog visibility; no raw credential material | — → SeatView[] | — | Scoped read/proof |
| `POST /devices` | `createDevice` | Admin · Unique device identifiers and active room seat if supplied | DeviceInput → DeviceView | T05 | Idempotency key/digest, TX guard and audit |
| `GET /devices` | `listDevices` | Admin · Managed fixed room inventory | — → DeviceView[] | — | Scoped read/proof |
| `PUT /devices/{deviceId}` | `updateDevice` | Admin · Validate active binding or explicit seatId null to unbind | DeviceInput → DeviceView | T05 | If-Match/ETag, TX guard and audit |
| `DELETE /devices/{deviceId}` | `deleteDevice` | Admin · Reject historical or active references, use inactive otherwise | — → 204 | T05 | If-Match/ETag, TX guard and audit |
| `GET /exam-drafts` | `listExamDrafts` | Teacher · Draft owner only | — → DraftView[] | — | Scoped read/proof |
| `POST /exam-drafts` | `createExamDraft` | Teacher · Versioned partial wizard schema and private owner | DraftInput → DraftView | T06 | Idempotency key/digest, TX guard and audit |
| `PUT /exam-drafts/{draftId}` | `updateExamDraft` | Teacher · Only owner, optional exam edit scope | DraftInput → DraftView | T06 | If-Match/ETag, TX guard and audit |
| `DELETE /exam-drafts/{draftId}` | `deleteExamDraft` | Teacher · Only owner | — → 204 | T06 | If-Match/ETag, TX guard and audit |
| `GET /exams` | `listExams` | S/T/A · Role-filtered, authorized status/mode/search counts | — → ExamView[] | — | Scoped read/proof |
| `GET /exams/{examId}` | `getExam` | S/T/A · Eligible/owner, assigned Teacher, scoped Admin | — → ExamView | — | Scoped read/proof |
| `POST /exams` | `createExam` | Assigned Teacher · Scheduled assigned Section, room/capacity, roster/order and draft owner | ExamInput → ExamView | T06 | Idempotency key/digest, TX guard and audit |
| `PUT /exams/{examId}` | `updateExam` | Assigned Teacher · Upcoming only; verify both old/new Section scope and referenced constraints | ExamInput → ExamView | T06 | If-Match/ETag, TX guard and audit |
| `GET /exams/{examId}/access` | `getExamAccess` | Student · Own identity, state, roster and server time | — → ExamAccess | — | Scoped read/proof |
| `PUT /exams/{examId}/seats/{studentId}` | `moveExamSeat` | Assigned Teacher · Assigned Teacher; pre-exam or no live attempt only, target eligible device/room resource. Live move requires rebindAttemptDevice T16 | SeatMove → SeatAssignment | T07 | Idempotency key/digest, If-Match/ETag, TX guard and audit |
| `POST /exams/{examId}/attempts` | `startAttempt` | Student · Active account, own frozen Student eligibility, work window, exact device/session and policy. One initial Attempt per Exam and Student across all states | AttemptStart → AttemptView | T08 | Idempotency key/digest, TX guard and audit |
| `POST /attempts/{attemptId}/resume` | `resumeAttempt` | Student · Reauthenticated eligible Student, same Exam/Attempt, policy, authoritative window and current binding. Rotate exclusive session epoch and reject previous session; no retake | AttemptResume → AttemptView | T08 | Idempotency key/digest, TX guard and audit |
| `POST /exams/{examId}/time-adjustments` | `adjustTime` | Assigned Teacher · In progress; validate target scope, actual resource conflicts under room locks; append timing version and audit. Existing locked C immutable | TimingInput → TimingEvent | T09 | Idempotency key/digest, TX guard and audit |
| `POST /exams/{examId}/reopening-grants` | `reopenSubmission` | Assigned Teacher · Issued by assigned Teacher after start, exact scope with maximum valid expiry, no retake or extra upload completion, allows new staging/revision only | ReopeningInput → ReopeningGrant | T09 | Idempotency key/digest, TX guard and audit |
| `POST /exams/{examId}/reopening-grants/{grantId}/revocations` | `revokeGrant` | Assigned Teacher · Scope of exam/grant; preserve recorded grant, audit revoke | Reason → ReopeningGrant | T09 | Idempotency key/digest, TX guard and audit |
| `POST /attempts/{attemptId}/uploads` | `reserveUpload` | Student · Pre-lock owned stage only in qualifying scheduled/reopening window. Reservation grants no post-cutoff rights | StageInput → StageView | T10 | Idempotency key/digest, TX guard and audit |
| `PUT /attempts/{attemptId}/uploads/{uploadId}/content/{generation}` | `uploadContent` | Student · Private pre-stage whole generation or bounded first part under explicit Content-Range. Only complete matching first part or durable verified whole pre-stage qualifies T14. Scheduled post-D uses committed parts route. Reopening remains exclusive at R. | binary → StageView | T10 | Idempotency key/digest, TX guard and audit |
| `PATCH /attempts/{attemptId}/uploads/{uploadId}` | `renameUpload` | Student · Own editable pre-lock slot. Preserve original, extension, sequence. Locked manifest cannot be renamed | RenameInput → StageView | T10 | If-Match/ETag, TX guard and audit |
| `DELETE /attempts/{attemptId}/uploads/{uploadId}` | `deleteUpload` | Student · Own editable pre-lock slot. Reject removal from locked manifest, immutable versions retained | — → 204 | T10 | If-Match/ETag, TX guard and audit |
| `GET /attempts/{attemptId}/uploads` | `listStagedUploads` | Student · Own attempt and current generations | — → StageView[] | — | Scoped read/proof |
| `GET /attempts/{attemptId}/uploads/{uploadId}/preview` | `previewUpload` | Student · Own ready stage; escaped text or approved image, otherwise metadata; bounded response | — → binary | — | Scoped read/proof |
| `GET /exams/{examId}/submissions` | `listSubmissions` | Student/Assigned Teacher · Scoped own/assigned. Latest successful revision is current. Historical revision reads need distinct approved scope | — → SubmissionSummary[] | — | Scoped read/proof |
| `GET /revisions/{revisionId}/manifest` | `getManifest` | Student/Assigned Teacher · Authorized immutable revision. Default current via getCurrentSubmission; older revision needs explicit historical scope | — → Manifest | — | Scoped read/proof |
| `GET /revisions/{revisionId}/files/{fileId}` | `downloadFile` | Student/Assigned Teacher · Check exact immutable revision membership and current permission, including history scope. Audit and stream private bytes | — → binary | T12 | TX guard and audit |
| `POST /exams/{examId}/exports` | `createExport` | Assigned Teacher · Assigned Teacher uses current revisions by default. Historical explicit IDs require separately authorized scope. Snapshot selection and audit | ExportInput → ExportStatus | T12 | Idempotency key/digest, TX guard and audit |
| `GET /exams/{examId}/exports/{exportId}` | `getExport` | Assigned Teacher · Authorized exam and export initiator | — → ExportStatus | — | Scoped read/proof |
| `GET /exams/{examId}/exports/{exportId}/file` | `downloadExport` | Assigned Teacher · Authorized export, complete or explicitly partial with manifest | — → binary | T12 | TX guard and audit |
| `GET /exams/{examId}/monitoring` | `getMonitoring` | Assigned Teacher · Authorized exam and provenance-qualified metrics | — → MonitoringView | — | Scoped read/proof |
| `GET /exams/{examId}/violations` | `listViolations` | Assigned Teacher · Scoped evidence, filter before pagination | — → ViolationView[] | — | Scoped read/proof |
| `POST /exams/{examId}/violations/{violationId}/reviews` | `reviewViolation` | Assigned Teacher · Scoped event; reviewed observations distinct from authorized seat moves | ViolationReview → ViolationView | T12 | Idempotency key/digest, TX guard and audit |
| `GET /audit-events` | `listAudit` | Admin · Explicit audit scope, redacted evidence, correlated events | — → AuditView[] | — | Scoped read/proof |
| `GET /exams/{examId}/audit-events` | `listExamAudit` | Assigned Teacher · Only authorized exam operational events | — → AuditView[] | — | Scoped read/proof |
| `DELETE /students/{accountId}` | `deleteStudent` | Admin · Only unreferenced account/profile; audit and historical guards; use status if referenced | — → 204 | T01/T02 | If-Match/ETag, TX guard and audit |
| `DELETE /teachers/{accountId}` | `deleteTeacher` | Admin · Only unreferenced account/profile; audit and historical guards; use status if referenced | — → 204 | T01/T02 | If-Match/ETag, TX guard and audit |
| `DELETE /admins/{accountId}` | `deleteAdmin` | Provisioning Admin · Only unreferenced account/profile; audit and historical guards; use status if referenced | — → 204 | T01/T02 | If-Match/ETag, TX guard and audit |
| `GET /exams/{examId}/configuration` | `getExamConfiguration` | Assigned Teacher · Assigned Teacher only; detail/edit projection and current roster/seat view | — → ExamDetail | — | Scoped read/proof |
| `POST /exams/{examId}/seats/auto-allocation` | `allocateExamSeats` | Assigned Teacher · Pre-exam only, deterministic roster order and ready seats, preserve valid assignments | Reason → SeatPlan | T07 | Idempotency key/digest, If-Match/ETag, TX guard and audit |
| `PUT /exams/{examId}/seats/{studentId}/unassignment` | `unassignExamSeat` | Assigned Teacher · Pre-exam scoped unassignment, audit historical seat state | Reason → 204 | T07 | If-Match/ETag, TX guard and audit |
| `POST /audit-exports` | `createAuditExport` | Scoped Audit Admin · Bounded period and approved scope; redaction and separate audit job | AuditExportInput → AuditExportStatus | T12 | Idempotency key/digest, TX guard and audit |
| `GET /audit-exports/{exportId}` | `getAuditExport` | Scoped Audit Admin · Audit scope plus export ownership | — → AuditExportStatus | — | Scoped read/proof |
| `GET /audit-exports/{exportId}/file` | `downloadAuditExport` | Scoped Audit Admin · Reauthorize access; attachment manifest declares partial status and recorded exclusions | — → Attachment | T12 | TX guard and audit |
| `POST /auth/password/verify` | `verifySecureLabPassword` | OIDC continuation · Active enrolled account, completed allowed registration and correct SecureLab password. Rate limit and consume OIDC continuation then issue/rotate server cookie | PasswordVerification → Session | T01 | TX guard and audit |
| `POST /auth/password/recovery` | `startPasswordRecovery` | OIDC continuation · Proof of same prelinked provider subject plus approved recovery checks, audit, issue expiring single-use proof via controlled channel | RecoveryRequest → 204 | T01 | TX guard and audit |
| `GET /academic-settings` | `getAcademicSettings` | S/T/A · Scoped current authoritative BE academic year and version | — → AcademicYearView | — | Scoped read/proof |
| `PUT /academic-settings` | `setAcademicSettings` | Admin · Versioned institutional BE year setting, protected Admin permissions | AcademicYearInput → AcademicYearView | T02 | If-Match/ETag, TX guard and audit |
| `POST /exams/{examId}/offline-credentials` | `issueOfflineCredential` | Central Node · Approved account and exact exam/local epoch/purpose/policy, prior OIDC and password proof. Secure provisioning out-of-band, no raw private credential returned | OfflineCredentialIssue → OfflineCredentialView | T17 | Idempotency key/digest, TX guard and audit |
| `POST /auth/offline/challenges` | `startOfflineChallenge` | LAN continuation · Prepared authoritative Local node and pinned scope. Single-use challenge, origin verified; no WAN | OfflineChallengeInput → OfflineChallenge | T17 | TX guard and audit |
| `POST /auth/offline/verify` | `verifyOfflineProof` | LAN continuation · Verify eligible user PoP, optional required device proof, exam scope and valid node/epoch/credential. Consume challenge atomically | OfflineVerifyInput → Session | T17 | TX guard and audit |
| `POST /attempts/{attemptId}/device-rebindings` | `rebindAttemptDevice` | Assigned Teacher · Source scope/epoch, destination readiness and proof, reason and physical occupancy. Revoke old live session and binding, same Attempt/D/C | DeviceRebindInput → BindingView | T16 | Idempotency key/digest, If-Match/ETag, TX guard and audit |
| `POST /attempts/{attemptId}/recoveries` | `authorizeFileRecovery` | Assigned Teacher · Historical source binding and verified file evidence, destination current scope, admission cutoff unchanged. Approve only same upload generation | FileRecoveryInput → RecoveryView | T18 | Idempotency key/digest, TX guard and audit |
| `POST /attempts/{attemptId}/admissions` | `createSubmissionAdmission` | Student · Exact manifest and established transfer evidence. Verified attempt/session, binding, authority and policy. Durable qualifying post-ACK proof by D (inclusive) or selected R (exclusive). Scheduled C=D+120 initially, reopening adds zero seconds | LockedAdmissionInput → AdmissionView | T14 | Idempotency key/digest, TX guard and audit |
| `GET /attempts/{attemptId}/admissions/{admissionId}` | `getAdmission` | Student · Own scoped admission, fixed manifest/cutoff. 409 ADMISSION_UNPROVEN while proof pending, no byte permission | — → AdmissionView | — | Scoped read/proof |
| `PUT /attempts/{attemptId}/admissions/{admissionId}/files/{uploadId}/parts/{partNo}` | `transferCommittedPart` | Student · Idempotent exact part of locked manifest only. Valid rotated session/current binding or approved recovery; same authority/epoch and original C (or R). No whole-manifest or generation mutation | bin → TransferReceipt | T15 | Idempotency key/digest, TX guard and audit |
| `GET /attempts/{attemptId}/admissions/{admissionId}/receipt` | `getAcceptedReceipt` | Student · Read existing authorized accepted receipt after deadline. No new finalize command, no new bytes. RECEIPT_PENDING when not committed/proven | — → Receipt | T12 | TX guard and audit |
| `GET /exams/{examId}/submissions/{studentId}/current` | `getCurrentSubmission` | Student/Assigned Teacher · Student owns record or Teacher assigned to this exam. Greatest successfully committed revision ordinal, no fallback to failed revision | — → Manifest | — | Scoped read/proof |
| `POST /exams/{examId}/authority-delegations` | `delegateExamAuthority` | Central Node · Authorized operator proof over node principal, original authority fenced, newer epoch and signed bundle. No automatic failover | AuthorityDelegationInput → AuthorityView | T13 | Idempotency key/digest, If-Match/ETag, TX guard and audit |
| `POST /exams/{examId}/offline-result-imports` | `importOfflineResults` | Local Node · Central ingestion only from designated signed Local/epoch. Sequence/digest dedupe and quarantine on conflict | OfflineResultInput → OfflineImportView | T13 | Idempotency key/digest, TX guard and audit |
| `POST /retention/policies` | `createRetentionPolicy` | Scoped Retention Admin · Versioned institution-approved category/duration. Null has no automatic purge; audit required | RetentionPolicyInput → RetentionPolicyView | T19 | Idempotency key/digest, TX guard and audit |
| `POST /retention/holds` | `placeInvestigationHold` | Scoped Retention Admin · Typed target and reason; lock with purge preconditions; audit | HoldInput → HoldView | T19 | Idempotency key/digest, TX guard and audit |
| `POST /retention/holds/{holdId}/release` | `releaseInvestigationHold` | Scoped Retention Admin · Authorized release on existing hold, record reason and audit | Reason → HoldView | T19 | Idempotency key/digest, TX guard and audit |
| `POST /retention/actions` | `authorizeRetentionAction` | Scoped Retention Admin · Subject to policy, legal hold and referential reachability. Authorizes guarded internal worker, never deletes inline | PurgeInput → PurgeView | T19 | Idempotency key/digest, TX guard and audit |

## Frontend integration

|Current consumer|Future replacement and mapped behavior|
|---|---|
|LoginLanding/authState/MockRegistrationFlow|OIDC continuation → password verification or provisioned registration; local separate challenge; session expiry/revoke redirects with no data loss|
|StudentManagement, Academic/Course/Teacher workspaces|Authoritative directory/academic year/roster import with typed errors/ETags, preserve cascade and preview UX; stable Section IDs|
|RoomComputerSetup and Teacher wizard/monitoring|server room/seat/device projection and fixed catalog, atomic exam publish and timer/reservation conflict feedback; explicit rebind reason/epoch proof|
|ExamInfoRules and ExamSessionView|replace mock timing and active flow with scoped access, same-attempt resume and read-only countdown/phase indicators from D/C/R; no browser-inferred authoritative accept|
|StagedUploadStorage and ExamSessionView|keep preview, rename, delete and question selector before lock. Lock exact manifest + evidence, upload/resume exact parts within issued cutoff, show durable/server verification/final receipt states separately|
|AnswerFileRepository/SystemAuditLog|current/historical scoped revision and export selection, bytes from authorized version only, differentiated audit/violations and integrity/provenance evidence|

No change to frontend prototype in WP20. Historical 10-second staging UI remains prototype evidence until WP26. API DTOs must not leak repository fields. Scenarios and fail-closed notes in [scenario review](22_ARCHITECTURE_SCENARIO_REVIEW.md).

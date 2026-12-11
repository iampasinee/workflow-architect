# ERD V6

## Conceptual ERD

```mermaid
erDiagram
  ACCOUNT ||--o{ SESSION : authenticates
  ACCOUNT |o--o| STUDENT_MASTER : binds
  ACCOUNT |o--o| TEACHER_MASTER : binds
  FACULTY ||--o{ DEPARTMENT : contains
  DEPARTMENT ||--o{ MAJOR : contains
  COURSE ||--o{ OFFERING : schedules
  OFFERING ||--o{ SECTION : contains
  SECTION ||--o{ EXAM : anchors
  EXAM_ROOM ||--o{ EXAM : reserves
  EXAM ||--o{ ATTEMPT : scopes
  ATTEMPT ||--o{ UPLOAD : owns
  ATTEMPT ||--o{ REVISION : produces
```

## Logical ERD · Initial

```mermaid
erDiagram
  ACCOUNT ||--o{ ACCOUNT_SESSION : "account_id"
  ACCOUNT ||--o| PASSWORD_CREDENTIAL : "account_id"
  FACULTY ||--o{ DEPARTMENT : "faculty_id"
  DEPARTMENT ||--o{ MAJOR : "department_id"
  MAJOR ||--o{ CLASS_GROUP_COUNTER : "major_id"
  CLASS_GROUP_COUNTER ||--o{ CLASS_GROUP : "major_id, admission_year"
  ACCOUNT |o--o| STUDENT_PROFILE : "account_id, account_role"
  MAJOR ||--o{ STUDENT_PROFILE : "major_id"
  CLASS_GROUP |o--o{ STUDENT_PROFILE : "class_group_id, major_id, admission_year"
  ACCOUNT |o--o| TEACHER_PROFILE : "account_id, account_role"
  FACULTY |o--o{ TEACHER_PROFILE : "faculty_id"
  DEPARTMENT |o--o{ TEACHER_PROFILE : "department_id, faculty_id"
  ACCOUNT ||--o| ADMIN_PROFILE : "account_id, account_role"
  FACULTY ||--o{ COURSE : "faculty_id"
  DEPARTMENT |o--o{ COURSE : "department_id, faculty_id"
  COURSE ||--o{ COURSE_PERIOD : "course_id"
  COURSE_PERIOD ||--o{ SECTION : "period_id"
  SECTION ||--o{ SECTION_TEACHER : "section_id"
  TEACHER_PROFILE ||--o{ SECTION_TEACHER : "teacher_id"
  SECTION ||--o{ SECTION_COHORT : "section_id"
  MAJOR ||--o{ SECTION_COHORT : "major_id"
  SECTION_COHORT ||--o{ SECTION_COHORT_GROUP : "cohort_id, major_id, admission_year"
  CLASS_GROUP ||--o{ SECTION_COHORT_GROUP : "class_group_id, major_id, admission_year"
  SECTION ||--o{ SECTION_ROSTER_EXCEPTION : "section_id"
  STUDENT_PROFILE ||--o{ SECTION_ROSTER_EXCEPTION : "student_id"
  FLOOR ||--o{ PHYSICAL_ROOM : "floor_id"
  PHYSICAL_ROOM ||--o| EXAM_ROOM : "physical_room_id"
  EXAM_ROOM ||--o{ SEAT : "exam_room_id"
  SEAT |o--o{ COMPUTER_DEVICE : "seat_id"
  SECTION ||--o{ EXAM : "section_id"
  EXAM_ROOM ||--o{ EXAM : "exam_room_id"
  EXAM_NODE ||--o{ EXAM : "authority_node_id"
  TEACHER_PROFILE ||--o{ EXAM_DRAFT : "teacher_id"
  EXAM |o--o{ EXAM_DRAFT : "editing_exam_id"
  EXAM ||--o{ EXAM_POLICY_VERSION : "exam_id"
  EXAM ||--o| ROOM_RESERVATION : "exam_id, exam_room_id"
  EXAM ||--o{ EXAM_ROSTER_SNAPSHOT : "exam_id"
  EXAM_ROSTER_SNAPSHOT ||--o{ EXAM_ROSTER_MEMBER : "snapshot_id"
  STUDENT_PROFILE ||--o{ EXAM_ROSTER_MEMBER : "student_id"
  EXAM ||--o{ EXAM_IMPORTED_STUDENT : "exam_id"
  STUDENT_PROFILE ||--o{ EXAM_IMPORTED_STUDENT : "student_id"
  EXAM ||--o{ SEAT_ASSIGNMENT : "exam_id, exam_room_id"
  SEAT ||--o{ SEAT_ASSIGNMENT : "seat_id, exam_room_id"
  STUDENT_PROFILE ||--o{ SEAT_ASSIGNMENT : "student_id"
  EXAM_ROSTER_SNAPSHOT ||--o{ EXAM_ATTEMPT : "snapshot_id, exam_id"
  EXAM_ROSTER_MEMBER ||--o{ EXAM_ATTEMPT : "snapshot_id, student_id"
  EXAM_POLICY_VERSION ||--o{ EXAM_ATTEMPT : "policy_version_id, exam_id"
  STUDENT_PROFILE ||--o{ EXAM_ATTEMPT : "student_id, account_id"
  EXAM ||--o{ EXAM_ATTEMPT : "exam_id, exam_room_id"
  EXAM ||--o{ TIMING_ADJUSTMENT_EVENT : "exam_id"
  STUDENT_PROFILE |o--o{ TIMING_ADJUSTMENT_EVENT : "student_id"
  ACCOUNT ||--o{ TIMING_ADJUSTMENT_EVENT : "actor_account_id"
  EXAM ||--o{ REOPENING_GRANT : "exam_id"
  STUDENT_PROFILE |o--o{ REOPENING_GRANT : "student_id"
  ACCOUNT ||--o{ REOPENING_GRANT : "actor_account_id"
  ACCOUNT |o--o{ AUDIT_EVENT : "actor_account_id"
  EXAM |o--o{ AUDIT_EVENT : "exam_id"
  EXAM_ATTEMPT |o--o{ AUDIT_EVENT : "attempt_id"
  SUBMISSION_ADMISSION |o--o{ AUDIT_EVENT : "admission_id"
  EXAM_ATTEMPT ||--o{ STAGED_UPLOAD : "attempt_id"
  STAGED_UPLOAD ||--o{ STORED_FILE : "upload_id"
  EXAM ||--o{ SUBMISSION : "exam_id"
  STUDENT_PROFILE ||--o{ SUBMISSION : "student_id"
  SUBMISSION ||--o{ SUBMISSION_REVISION : "submission_id, exam_id, student_id"
  EXAM_ATTEMPT ||--o{ SUBMISSION_REVISION : "attempt_id, exam_id, student_id"
  SUBMISSION_ADMISSION ||--o| SUBMISSION_REVISION : "admission_id, attempt_id"
  SUBMISSION_REVISION ||--o{ FINALIZED_MANIFEST_ENTRY : "revision_id, admission_id, attempt_id"
  FILE_COMMITMENT ||--o{ FINALIZED_MANIFEST_ENTRY : "admission_id, upload_id, generation"
  STORED_FILE ||--o{ FINALIZED_MANIFEST_ENTRY : "stored_file_id, upload_id, generation"
  EXAM ||--o{ RESOURCE_RESERVATION : "exam_id, exam_room_id"
  EXAM_ATTEMPT ||--o{ ATTEMPT_SESSION : "attempt_id, account_id"
  ACCOUNT_SESSION ||--o{ ATTEMPT_SESSION : "account_session_id, account_id"
  EXAM_POLICY_VERSION ||--o{ UPLOAD_COMPLETION_POLICY : "exam_policy_version_id"
  EXAM_ATTEMPT ||--o{ SUBMISSION_ADMISSION : "attempt_id, exam_id"
  ATTEMPT_SESSION ||--o{ SUBMISSION_ADMISSION : "attempt_session_id, attempt_id"
  EXAM_NODE ||--o{ SUBMISSION_ADMISSION : "node_id"
  EXAM_POLICY_VERSION ||--o{ SUBMISSION_ADMISSION : "exam_policy_version_id, exam_id"
  UPLOAD_COMPLETION_POLICY ||--o{ SUBMISSION_ADMISSION : "upload_policy_id, exam_policy_version_id"
  REOPENING_GRANT |o--o{ SUBMISSION_ADMISSION : "grant_id, exam_id"
  SUBMISSION_ADMISSION ||--o{ FILE_COMMITMENT : "admission_id, attempt_id"
  STAGED_UPLOAD ||--o{ FILE_COMMITMENT : "upload_id, attempt_id"
  FILE_COMMITMENT ||--o{ UPLOAD_PART : "admission_id, upload_id"
  FILE_COMMITMENT ||--o| DURABLE_UPLOAD_RECEIPT : "admission_id, upload_id, generation"
  STORED_FILE |o--o{ DURABLE_UPLOAD_RECEIPT : "stored_file_id, upload_id, generation"
  SUBMISSION_REVISION ||--o| ACCEPTED_RECEIPT : "revision_id, admission_id"
  ACCOUNT ||--o{ RETENTION_POLICY_VERSION : "approved_by"
  ACCOUNT ||--o{ INVESTIGATION_HOLD : "authorized_by"
  RETENTION_POLICY_VERSION ||--o{ RETENTION_ACTION : "policy_version_id"
  ACCOUNT ||--o{ RETENTION_ACTION : "authorized_by"
  ACCOUNT ||--o{ ACCOUNT_ACTIVATION : "account_id"
  ACCOUNT ||--o{ ACCOUNT_ACTIVATION : "issued_by"
  ACCOUNT ||--o{ PASSWORD_RECOVERY : "account_id"
  ACCOUNT ||--o{ PASSWORD_RECOVERY : "issued_by"
  ACCOUNT ||--o| BOOTSTRAP_INSTALLATION : "admin_account_id"
  EXAM_ROOM ||--o{ ROOM_UNUSED_POSITION : "exam_room_id"
  EXAM ||--o{ SEAT_MOVEMENT : "exam_id, exam_room_id"
  STUDENT_PROFILE ||--o{ SEAT_MOVEMENT : "student_id"
  SEAT ||--o{ SEAT_MOVEMENT : "from_seat_id, exam_room_id"
  SEAT ||--o{ SEAT_MOVEMENT : "to_seat_id, exam_room_id"
  ACCOUNT ||--o{ SEAT_MOVEMENT : "actor_account_id"
  ACCOUNT ||--o{ IMPORT_BATCH : "actor_account_id"
  ACCOUNT ||--o{ EXPORT_JOB : "actor_account_id"
  EXAM |o--o{ EXPORT_JOB : "exam_id"
```

## Module ERDs

### Identity และ Academic

```mermaid
erDiagram
  ACCOUNT {
    uuid id PK
    text role
    text email_normalized
    text status
    bigint version
    timestamptz created_at
  }
  PROVIDER_IDENTITY {
    uuid id PK
    uuid account_id FK
    text issuer
    text subject
    timestamptz verified_at
  }
  ACCOUNT_SESSION {
    uuid id PK
    uuid account_id FK
    bytea token_hash
    timestamptz issued_at
    timestamptz last_seen_at
    timestamptz idle_expires_at
    timestamptz expires_at
    timestamptz revoked_at
  }
  PASSWORD_CREDENTIAL {
    uuid account_id PK,FK
    text password_hash
    timestamptz changed_at
  }
  FACULTY {
    uuid id PK
    text code
    text name
    text status
    bigint version
  }
  DEPARTMENT {
    uuid id PK
    uuid faculty_id FK
    text code
    text name
    text status
    bigint version
  }
  MAJOR {
    uuid id PK
    uuid department_id FK
    text code
    text name
    text status
    bigint version
  }
  CLASS_GROUP_COUNTER {
    uuid major_id PK,FK
    smallint admission_year PK
    bigint last_sequence
  }
  CLASS_GROUP {
    uuid id PK
    uuid major_id FK
    smallint admission_year FK
    bigint sequence
    text code
    text name
    text status
    bigint version
  }
  STUDENT_PROFILE {
    uuid id PK
    uuid account_id FK
    text account_role FK
    text student_code
    text full_name
    uuid major_id FK
    smallint admission_year FK
    uuid class_group_id FK
    text email_normalized
    text status
    bigint version
  }
  TEACHER_PROFILE {
    uuid id PK
    uuid account_id FK
    text account_role FK
    text teacher_code
    text full_name
    uuid faculty_id FK
    uuid department_id FK
    text email_normalized
    text status
    bigint version
  }
  ADMIN_PROFILE {
    uuid id PK
    uuid account_id FK
    text account_role FK
    text admin_code
    text full_name
    timestamptz provisioned_at
    boolean can_provision
  }
  ACCOUNT_ACTIVATION {
    uuid id PK
    uuid account_id FK
    uuid issued_by FK
    bytea token_digest
    timestamptz issued_at
    timestamptz expires_at
    timestamptz consumed_at
    timestamptz revoked_at
  }
  PASSWORD_RECOVERY {
    uuid id PK
    uuid account_id FK
    uuid issued_by FK
    bytea token_digest
    timestamptz issued_at
    timestamptz expires_at
    timestamptz consumed_at
    timestamptz revoked_at
  }
  BOOTSTRAP_INSTALLATION {
    smallint singleton PK
    uuid admin_account_id FK
    timestamptz created_at
  }
  AUTH_RATE_BUCKET {
    bytea bucket_key PK
    timestamptz window_start PK
    integer failures
    timestamptz expires_at
  }
  ACCOUNT ||--o{ PROVIDER_IDENTITY : "account_id"
  ACCOUNT ||--o{ ACCOUNT_SESSION : "account_id"
  ACCOUNT ||--o| PASSWORD_CREDENTIAL : "account_id"
  FACULTY ||--o{ DEPARTMENT : "faculty_id"
  DEPARTMENT ||--o{ MAJOR : "department_id"
  MAJOR ||--o{ CLASS_GROUP_COUNTER : "major_id"
  CLASS_GROUP_COUNTER ||--o{ CLASS_GROUP : "major_id, admission_year"
  ACCOUNT |o--o| STUDENT_PROFILE : "account_id, account_role"
  MAJOR ||--o{ STUDENT_PROFILE : "major_id"
  CLASS_GROUP |o--o{ STUDENT_PROFILE : "class_group_id, major_id, admission_year"
  ACCOUNT |o--o| TEACHER_PROFILE : "account_id, account_role"
  FACULTY |o--o{ TEACHER_PROFILE : "faculty_id"
  DEPARTMENT |o--o{ TEACHER_PROFILE : "department_id, faculty_id"
  ACCOUNT ||--o| ADMIN_PROFILE : "account_id, account_role"
  ACCOUNT ||--o{ ACCOUNT_ACTIVATION : "account_id"
  ACCOUNT ||--o{ ACCOUNT_ACTIVATION : "issued_by"
  ACCOUNT ||--o{ PASSWORD_RECOVERY : "account_id"
  ACCOUNT ||--o{ PASSWORD_RECOVERY : "issued_by"
  ACCOUNT ||--o| BOOTSTRAP_INSTALLATION : "admin_account_id"
```

### Course และ Roster

```mermaid
erDiagram
  COURSE {
    uuid id PK
    uuid faculty_id FK
    uuid department_id FK
    text code
    text name
    text status
    bigint version
  }
  COURSE_PERIOD {
    uuid id PK
    uuid course_id FK
    smallint academic_year
    text semester
    boolean explicit_plan
  }
  SECTION {
    uuid id PK
    uuid period_id FK
    integer section_number
    text status
    bigint version
    text roster_status
  }
  SECTION_TEACHER {
    uuid section_id PK,FK
    uuid teacher_id PK,FK
    text kind
  }
  SECTION_COHORT {
    uuid id PK
    uuid section_id FK
    uuid major_id FK
    smallint admission_year
  }
  SECTION_COHORT_GROUP {
    uuid cohort_id PK,FK
    uuid class_group_id PK,FK
    uuid major_id FK
    smallint admission_year FK
  }
  SECTION_ROSTER_EXCEPTION {
    uuid section_id PK,FK
    uuid student_id PK,FK
    text effect
    timestamptz updated_at
  }
  IMPORT_BATCH {
    uuid id PK
    uuid actor_account_id FK
    text kind
    bytea input_digest
    jsonb normalized_rows
    jsonb dependency_versions
    text state
    timestamptz expires_at
    timestamptz committed_at
  }
  FACULTY ||--o{ COURSE : "faculty_id"
  DEPARTMENT |o--o{ COURSE : "department_id, faculty_id"
  COURSE ||--o{ COURSE_PERIOD : "course_id"
  COURSE_PERIOD ||--o{ SECTION : "period_id"
  SECTION ||--o{ SECTION_TEACHER : "section_id"
  TEACHER_PROFILE ||--o{ SECTION_TEACHER : "teacher_id"
  SECTION ||--o{ SECTION_COHORT : "section_id"
  MAJOR ||--o{ SECTION_COHORT : "major_id"
  SECTION_COHORT ||--o{ SECTION_COHORT_GROUP : "cohort_id, major_id, admission_year"
  CLASS_GROUP ||--o{ SECTION_COHORT_GROUP : "class_group_id, major_id, admission_year"
  SECTION ||--o{ SECTION_ROSTER_EXCEPTION : "section_id"
  STUDENT_PROFILE ||--o{ SECTION_ROSTER_EXCEPTION : "student_id"
  ACCOUNT ||--o{ IMPORT_BATCH : "actor_account_id"
```

### Exam และห้อง

```mermaid
erDiagram
  FLOOR {
    uuid id PK
    integer floor_number
    text status
  }
  PHYSICAL_ROOM {
    uuid id PK
    uuid floor_id FK
    text room_code
    text status
  }
  EXAM_ROOM {
    uuid id PK
    uuid physical_room_id FK
    text status
    text layout_status
    integer rows
    integer columns
    bigint layout_version
    bigint version
  }
  SEAT {
    uuid id PK
    uuid exam_room_id FK
    integer row_no
    integer column_no
    text seat_code
    timestamptz retired_at
  }
  COMPUTER_DEVICE {
    uuid id PK
    text computer_code
    text serial_number
    uuid seat_id FK
    text status
    inet ip_address
    macaddr mac_address
    boolean managed
    bigint version
  }
  EXAM_NODE {
    uuid id PK
    text kind
    text name
    text status
    text credential_key_ref
    timestamptz credential_expires_at
  }
  EXAM {
    uuid id PK
    uuid section_id FK
    uuid exam_room_id FK
    uuid authority_node_id FK
    bigint authority_epoch
    timestamptz starts_at
    timestamptz ends_at
    text schedule_tz
    text state
    text mode
    text exam_type
    text title_suffix
    integer question_count
    bigint version
    bigint timing_version
    text participant_mode
    text release_mode
  }
  EXAM_DRAFT {
    uuid id PK
    uuid teacher_id FK
    uuid editing_exam_id FK
    jsonb payload
    smallint schema_version
    bigint version
    timestamptz updated_at
  }
  EXAM_POLICY_VERSION {
    uuid id PK
    uuid exam_id FK
    integer version_no
    smallint schema_version
    jsonb policy
    timestamptz created_at
  }
  ROOM_RESERVATION {
    uuid exam_id PK,FK
    uuid exam_room_id FK
    tstzrange reserved_time
    int4range row_span
    integer columns
    timestamptz released_at
  }
  EXAM_ROSTER_SNAPSHOT {
    uuid id PK
    uuid exam_id FK
    integer version_no
    text reason
    timestamptz frozen_at
  }
  EXAM_ROSTER_MEMBER {
    uuid snapshot_id PK,FK
    uuid student_id PK,FK
    integer position
    text display_label
  }
  EXAM_IMPORTED_STUDENT {
    uuid exam_id PK,FK
    uuid student_id PK,FK
    integer position
  }
  SEAT_ASSIGNMENT {
    uuid exam_id PK,FK
    uuid student_id PK,FK
    uuid exam_room_id FK
    uuid seat_id FK
    bigint version
  }
  ROOM_UNUSED_POSITION {
    uuid exam_room_id PK,FK
    integer row_no PK
    integer column_no PK
    text kind
  }
  SEAT_MOVEMENT {
    uuid id PK
    uuid exam_id FK
    uuid exam_room_id FK
    uuid student_id FK
    uuid from_seat_id FK
    uuid to_seat_id FK
    uuid actor_account_id FK
    text reason
    timestamptz occurred_at
  }
  FLOOR ||--o{ PHYSICAL_ROOM : "floor_id"
  PHYSICAL_ROOM ||--o| EXAM_ROOM : "physical_room_id"
  EXAM_ROOM ||--o{ SEAT : "exam_room_id"
  SEAT |o--o{ COMPUTER_DEVICE : "seat_id"
  SECTION ||--o{ EXAM : "section_id"
  EXAM_ROOM ||--o{ EXAM : "exam_room_id"
  EXAM_NODE ||--o{ EXAM : "authority_node_id"
  TEACHER_PROFILE ||--o{ EXAM_DRAFT : "teacher_id"
  EXAM |o--o{ EXAM_DRAFT : "editing_exam_id"
  EXAM ||--o{ EXAM_POLICY_VERSION : "exam_id"
  EXAM ||--o| ROOM_RESERVATION : "exam_id, exam_room_id"
  EXAM ||--o{ EXAM_ROSTER_SNAPSHOT : "exam_id"
  EXAM_ROSTER_SNAPSHOT ||--o{ EXAM_ROSTER_MEMBER : "snapshot_id"
  STUDENT_PROFILE ||--o{ EXAM_ROSTER_MEMBER : "student_id"
  EXAM ||--o{ EXAM_IMPORTED_STUDENT : "exam_id"
  STUDENT_PROFILE ||--o{ EXAM_IMPORTED_STUDENT : "student_id"
  EXAM ||--o{ SEAT_ASSIGNMENT : "exam_id, exam_room_id"
  SEAT ||--o{ SEAT_ASSIGNMENT : "seat_id, exam_room_id"
  STUDENT_PROFILE ||--o{ SEAT_ASSIGNMENT : "student_id"
  EXAM_ROOM ||--o{ ROOM_UNUSED_POSITION : "exam_room_id"
  EXAM ||--o{ SEAT_MOVEMENT : "exam_id, exam_room_id"
  STUDENT_PROFILE ||--o{ SEAT_MOVEMENT : "student_id"
  SEAT ||--o{ SEAT_MOVEMENT : "from_seat_id, exam_room_id"
  SEAT ||--o{ SEAT_MOVEMENT : "to_seat_id, exam_room_id"
  ACCOUNT ||--o{ SEAT_MOVEMENT : "actor_account_id"
```

### Attempt และ Authority

```mermaid
erDiagram
  EXAM_ATTEMPT {
    uuid id PK
    uuid exam_id FK
    uuid snapshot_id FK
    uuid student_id FK
    bigint next_upload_sequence
    uuid policy_version_id FK
    uuid account_id FK
    uuid exam_room_id FK
    text state
    timestamptz began_at
    bigint version
  }
  TIMING_ADJUSTMENT_EVENT {
    uuid id PK
    uuid exam_id FK
    uuid student_id FK
    uuid actor_account_id FK
    text scope
    integer delta_minutes
    text reason
    timestamptz occurred_at
    bigint timing_version
  }
  REOPENING_GRANT {
    uuid id PK
    uuid exam_id FK
    uuid student_id FK
    uuid actor_account_id FK
    text scope
    timestamptz granted_at
    timestamptz expires_at
    timestamptz revoked_at
    text reason
  }
  AUDIT_EVENT {
    uuid id PK
    uuid actor_account_id FK
    text actor_role
    text principal_ref
    timestamptz occurred_at
    text target_kind
    text target_ref
    text command
    text result
    text reason_code
    jsonb evidence
    text provenance
    uuid correlation_id
    uuid exam_id FK
    uuid attempt_id FK
    uuid admission_id FK
    bigint chain_seq
    bytea previous_digest
    bytea event_digest
    smallint canonical_version
  }
  VIOLATION_EVENT {
    uuid id PK
    uuid attempt_id FK
    uuid device_id FK
    text kind
    timestamptz received_at
    timestamptz observed_at
    text provenance
    text source_event_id
    jsonb evidence
    text review_state
  }
  ATTEMPT_DEVICE_BINDING {
    uuid id PK
    uuid attempt_id FK
    bigint epoch
    uuid exam_room_id FK
    uuid device_id FK
    uuid credential_id FK
    uuid seat_id FK
    timestamptz started_at
    timestamptz ended_at
    bigint last_sequence
  }
  AUTHORITY_DELEGATION {
    uuid exam_id PK,FK
    bigint epoch PK
    uuid node_id FK
    bytea package_digest
    timestamptz valid_from
    timestamptz valid_until
    timestamptz revoked_at
    timestamptz fenced_at
    text proof_ref
  }
  RESOURCE_RESERVATION {
    uuid id PK
    uuid exam_id FK
    uuid exam_room_id FK
    text kind
    text resource_key
    tstzrange time_span
    timestamptz released_at
  }
  OFFLINE_EXAM_CREDENTIAL {
    uuid id PK
    uuid exam_id FK
    bigint authority_epoch FK
    uuid node_id FK
    uuid account_id FK
    uuid policy_version_id FK
    text purpose
    bytea proof_key_fingerprint
    timestamptz issued_at
    timestamptz expires_at
    timestamptz revoked_at
  }
  SECURITY_CHALLENGE {
    uuid id PK
    uuid account_id FK
    uuid offline_credential_id FK
    uuid device_credential_id FK
    text purpose
    bytea nonce_digest
    bytea scope_digest
    timestamptz issued_at
    timestamptz expires_at
    timestamptz consumed_at
  }
  EXAM_ROSTER_SNAPSHOT ||--o{ EXAM_ATTEMPT : "snapshot_id, exam_id"
  EXAM_ROSTER_MEMBER ||--o{ EXAM_ATTEMPT : "snapshot_id, student_id"
  EXAM_POLICY_VERSION ||--o{ EXAM_ATTEMPT : "policy_version_id, exam_id"
  STUDENT_PROFILE ||--o{ EXAM_ATTEMPT : "student_id, account_id"
  EXAM ||--o{ EXAM_ATTEMPT : "exam_id, exam_room_id"
  EXAM ||--o{ TIMING_ADJUSTMENT_EVENT : "exam_id"
  STUDENT_PROFILE |o--o{ TIMING_ADJUSTMENT_EVENT : "student_id"
  ACCOUNT ||--o{ TIMING_ADJUSTMENT_EVENT : "actor_account_id"
  EXAM ||--o{ REOPENING_GRANT : "exam_id"
  STUDENT_PROFILE |o--o{ REOPENING_GRANT : "student_id"
  ACCOUNT ||--o{ REOPENING_GRANT : "actor_account_id"
  ACCOUNT |o--o{ AUDIT_EVENT : "actor_account_id"
  EXAM |o--o{ AUDIT_EVENT : "exam_id"
  EXAM_ATTEMPT |o--o{ AUDIT_EVENT : "attempt_id"
  SUBMISSION_ADMISSION |o--o{ AUDIT_EVENT : "admission_id"
  EXAM_ATTEMPT ||--o{ VIOLATION_EVENT : "attempt_id"
  COMPUTER_DEVICE |o--o{ VIOLATION_EVENT : "device_id"
  EXAM_ATTEMPT ||--o{ ATTEMPT_DEVICE_BINDING : "attempt_id, exam_room_id"
  DEVICE_CREDENTIAL ||--o{ ATTEMPT_DEVICE_BINDING : "credential_id, device_id"
  SEAT ||--o{ ATTEMPT_DEVICE_BINDING : "seat_id, exam_room_id"
  EXAM ||--o{ AUTHORITY_DELEGATION : "exam_id"
  EXAM_NODE ||--o{ AUTHORITY_DELEGATION : "node_id"
  EXAM ||--o{ RESOURCE_RESERVATION : "exam_id, exam_room_id"
  AUTHORITY_DELEGATION ||--o{ OFFLINE_EXAM_CREDENTIAL : "exam_id, authority_epoch, node_id"
  ACCOUNT ||--o{ OFFLINE_EXAM_CREDENTIAL : "account_id"
  EXAM_POLICY_VERSION ||--o{ OFFLINE_EXAM_CREDENTIAL : "policy_version_id, exam_id"
  ACCOUNT |o--o{ SECURITY_CHALLENGE : "account_id"
  OFFLINE_EXAM_CREDENTIAL |o--o{ SECURITY_CHALLENGE : "offline_credential_id"
  DEVICE_CREDENTIAL |o--o{ SECURITY_CHALLENGE : "device_credential_id"
```

### Submission และ Storage

```mermaid
erDiagram
  STAGED_UPLOAD {
    uuid id PK
    uuid attempt_id FK
    integer question_no
    text extension
    bigint sequence
    text original_name
    text submission_name
    text state
    bigint reserved_generation
    bigint ready_generation
    bigint version
    timestamptz reserved_at
    timestamptz receiving_at
  }
  STORED_FILE {
    uuid id PK
    uuid upload_id FK
    bigint generation
    text store_id
    text object_key
    text object_version
    bigint size_bytes
    bytea sha256
    timestamptz received_at
    timestamptz sealed_at
    text lifecycle
  }
  SUBMISSION {
    uuid id PK
    uuid exam_id FK
    uuid student_id FK
    timestamptz created_at
  }
  SUBMISSION_REVISION {
    uuid id PK
    uuid submission_id FK
    uuid attempt_id FK
    uuid exam_id FK
    uuid student_id FK
    integer revision_no
    timestamptz finalized_at
    bytea manifest_digest
    uuid admission_id FK
  }
  FINALIZED_MANIFEST_ENTRY {
    uuid revision_id PK,FK
    uuid attempt_id FK
    uuid upload_id PK,FK
    uuid stored_file_id FK
    integer question_no
    text submission_name
    text extension
    uuid admission_id FK
    bigint generation FK
  }
  IDEMPOTENCY_RECORD {
    text principal_scope PK
    text operation PK
    text key PK
    bytea request_digest
    text result_ref
    timestamptz finalized_at
    timestamptz expires_at
  }
  DURABLE_JOB {
    uuid id PK
    text job_type
    text job_key
    jsonb payload
    text status
    timestamptz next_attempt_at
    timestamptz lease_until
    integer attempts
  }
  LEGACY_MAPPING {
    text source_namespace PK
    text entity_kind PK
    text source_id PK
    uuid target_id
    bytea source_digest
    timestamptz mapped_at
  }
  ATTEMPT_SESSION {
    uuid id PK
    uuid attempt_id FK
    uuid account_id FK
    uuid account_session_id FK
    bigint session_epoch
    timestamptz issued_at
    timestamptz revoked_at
  }
  UPLOAD_COMPLETION_POLICY {
    uuid id PK
    uuid exam_policy_version_id FK
    bigint version_no
    smallint window_seconds
    bigint file_limit_bytes
    bigint manifest_limit_bytes
    integer max_files
    integer idle_timeout_seconds
    integer total_transfer_seconds
    integer max_concurrent
    bigint spool_limit_bytes
    integer retry_budget
  }
  SUBMISSION_ADMISSION {
    uuid id PK
    uuid attempt_id FK
    uuid exam_id FK
    uuid attempt_session_id FK
    uuid node_id FK
    bigint authority_epoch
    uuid exam_policy_version_id FK
    uuid upload_policy_id FK
    text basis
    uuid grant_id FK
    timestamptz effective_d
    timestamptz cutoff_at
    smallint window_seconds
    bigint timing_version
    integer manifest_version
    bytea manifest_digest
    timestamptz observed_start_at
    timestamptz candidate_recorded_at
    timestamptz admitted_at
    bytea admission_proof_digest
    text state
  }
  FILE_COMMITMENT {
    uuid admission_id PK,FK
    uuid attempt_id FK
    uuid upload_id PK,FK
    bigint generation
    integer question_no
    text original_name
    text submission_name
    text extension
    bigint expected_bytes
    bytea expected_sha256
    text origin_assurance
  }
  UPLOAD_PART {
    uuid admission_id PK,FK
    uuid upload_id PK,FK
    integer part_no PK
    bigint byte_offset
    bigint byte_count
    bytea sha256
    text private_ref
    timestamptz durable_at
  }
  DURABLE_UPLOAD_RECEIPT {
    uuid admission_id PK,FK
    uuid upload_id PK,FK
    bigint generation FK
    timestamptz complete_received_at
    timestamptz durable_staged_at
    text stage_version
    bytea proof_digest
    uuid stored_file_id FK
  }
  ACCEPTED_RECEIPT {
    uuid admission_id PK,FK
    uuid revision_id FK
    bytea receipt_digest
    timestamptz recorded_at
    timestamptz accepted_at
    text authority_proof_ref
  }
  EXPORT_JOB {
    uuid id PK
    uuid actor_account_id FK
    uuid exam_id FK
    text kind
    jsonb revision_scope
    text object_key
    timestamptz expires_at
    text state
  }
  EXAM_ATTEMPT ||--o{ STAGED_UPLOAD : "attempt_id"
  STAGED_UPLOAD ||--o{ STORED_FILE : "upload_id"
  EXAM ||--o{ SUBMISSION : "exam_id"
  STUDENT_PROFILE ||--o{ SUBMISSION : "student_id"
  SUBMISSION ||--o{ SUBMISSION_REVISION : "submission_id, exam_id, student_id"
  EXAM_ATTEMPT ||--o{ SUBMISSION_REVISION : "attempt_id, exam_id, student_id"
  SUBMISSION_ADMISSION ||--o| SUBMISSION_REVISION : "admission_id, attempt_id"
  SUBMISSION_REVISION ||--o{ FINALIZED_MANIFEST_ENTRY : "revision_id, admission_id, attempt_id"
  FILE_COMMITMENT ||--o{ FINALIZED_MANIFEST_ENTRY : "admission_id, upload_id, generation"
  STORED_FILE ||--o{ FINALIZED_MANIFEST_ENTRY : "stored_file_id, upload_id, generation"
  EXAM_ATTEMPT ||--o{ ATTEMPT_SESSION : "attempt_id, account_id"
  ACCOUNT_SESSION ||--o{ ATTEMPT_SESSION : "account_session_id, account_id"
  EXAM_POLICY_VERSION ||--o{ UPLOAD_COMPLETION_POLICY : "exam_policy_version_id"
  EXAM_ATTEMPT ||--o{ SUBMISSION_ADMISSION : "attempt_id, exam_id"
  ATTEMPT_SESSION ||--o{ SUBMISSION_ADMISSION : "attempt_session_id, attempt_id"
  EXAM_NODE ||--o{ SUBMISSION_ADMISSION : "node_id"
  EXAM_POLICY_VERSION ||--o{ SUBMISSION_ADMISSION : "exam_policy_version_id, exam_id"
  UPLOAD_COMPLETION_POLICY ||--o{ SUBMISSION_ADMISSION : "upload_policy_id, exam_policy_version_id"
  REOPENING_GRANT |o--o{ SUBMISSION_ADMISSION : "grant_id, exam_id"
  SUBMISSION_ADMISSION ||--o{ FILE_COMMITMENT : "admission_id, attempt_id"
  STAGED_UPLOAD ||--o{ FILE_COMMITMENT : "upload_id, attempt_id"
  FILE_COMMITMENT ||--o{ UPLOAD_PART : "admission_id, upload_id"
  FILE_COMMITMENT ||--o| DURABLE_UPLOAD_RECEIPT : "admission_id, upload_id, generation"
  STORED_FILE |o--o{ DURABLE_UPLOAD_RECEIPT : "stored_file_id, upload_id, generation"
  SUBMISSION_REVISION ||--o| ACCEPTED_RECEIPT : "revision_id, admission_id"
  ACCOUNT ||--o{ EXPORT_JOB : "actor_account_id"
  EXAM |o--o{ EXPORT_JOB : "exam_id"
```

### Deferred และ Evidence

```mermaid
erDiagram
  DEVICE_CREDENTIAL {
    uuid id PK
    uuid device_id FK
    bytea public_key
    bytea key_fingerprint
    timestamptz expires_at
    timestamptz revoked_at
  }
  BIOMETRIC_VERIFICATION {
    uuid id PK
    uuid account_id FK
    uuid attempt_id FK
    text result
    text policy_ref
    text consent_ref
    timestamptz occurred_at
  }
  FILE_PROVENANCE_EVIDENCE {
    uuid id PK
    uuid attempt_id FK
    uuid upload_id FK
    bigint generation
    uuid binding_id FK
    bigint binding_epoch FK
    timestamptz observed_at
    timestamptz received_at
    bytea evidence_digest
    text evidence_ref
    text disposition
  }
  FILE_RECOVERY_AUTHORIZATION {
    uuid id PK
    uuid attempt_id FK
    uuid source_binding_id FK
    bigint source_epoch FK
    uuid destination_binding_id FK
    uuid upload_id FK
    bigint generation FK
    uuid provenance_id FK
    uuid approved_by FK
    text reason
    timestamptz expires_at
    timestamptz consumed_at
    uuid admission_id FK
  }
  RETENTION_POLICY_VERSION {
    uuid id PK
    text category
    bigint version_no
    bigint duration_seconds
    text policy_ref
    uuid approved_by FK
    timestamptz effective_at
  }
  INVESTIGATION_HOLD {
    uuid id PK
    text target_kind
    text target_ref
    uuid authorized_by FK
    text reason
    timestamptz issued_at
    timestamptz released_at
  }
  RETENTION_ACTION {
    uuid id PK
    uuid policy_version_id FK
    text target_kind
    text target_ref
    uuid authorized_by FK
    text stage
    timestamptz scheduled_at
    timestamptz executed_at
  }
  COMMITMENT_ORIGIN_VERIFICATION {
    uuid admission_id PK,FK
    uuid upload_id PK,FK
    bigint generation FK
    uuid provenance_id FK
    timestamptz verified_at
  }
  BIOMETRIC_IDENTITY {
    uuid id PK
    uuid account_id FK
    text enrollment_state
    text verifier_ref
    text consent_ref
    timestamptz enrolled_at
    timestamptz revoked_at
  }
  COMPUTER_DEVICE ||--o{ DEVICE_CREDENTIAL : "device_id"
  ACCOUNT ||--o{ BIOMETRIC_VERIFICATION : "account_id"
  EXAM_ATTEMPT |o--o{ BIOMETRIC_VERIFICATION : "attempt_id"
  STAGED_UPLOAD ||--o{ FILE_PROVENANCE_EVIDENCE : "upload_id, attempt_id"
  ATTEMPT_DEVICE_BINDING ||--o{ FILE_PROVENANCE_EVIDENCE : "binding_id, attempt_id, binding_epoch"
  ATTEMPT_DEVICE_BINDING ||--o{ FILE_RECOVERY_AUTHORIZATION : "source_binding_id, attempt_id, source_epoch"
  ATTEMPT_DEVICE_BINDING ||--o{ FILE_RECOVERY_AUTHORIZATION : "destination_binding_id, attempt_id"
  STAGED_UPLOAD ||--o{ FILE_RECOVERY_AUTHORIZATION : "upload_id, attempt_id"
  FILE_PROVENANCE_EVIDENCE ||--o{ FILE_RECOVERY_AUTHORIZATION : "provenance_id, upload_id, generation"
  ACCOUNT ||--o{ FILE_RECOVERY_AUTHORIZATION : "approved_by"
  FILE_COMMITMENT |o--o{ FILE_RECOVERY_AUTHORIZATION : "admission_id, upload_id, generation"
  ACCOUNT ||--o{ RETENTION_POLICY_VERSION : "approved_by"
  ACCOUNT ||--o{ INVESTIGATION_HOLD : "authorized_by"
  RETENTION_POLICY_VERSION ||--o{ RETENTION_ACTION : "policy_version_id"
  ACCOUNT ||--o{ RETENTION_ACTION : "authorized_by"
  FILE_COMMITMENT ||--o| COMMITMENT_ORIGIN_VERIFICATION : "admission_id, upload_id, generation"
  FILE_PROVENANCE_EVIDENCE ||--o{ COMMITMENT_ORIGIN_VERIFICATION : "provenance_id, upload_id, generation"
  ACCOUNT ||--o{ BIOMETRIC_IDENTITY : "account_id"
```

## V6.1 cardinality notes

SECTION → SECTION_TEACHER เป็น 0..* assignments ใน model; Section ที่ active ต้องมี Primary หนึ่งคนผ่าน partial unique index และ transaction invariant. ACCOUNT → Student/Teacher/Admin แต่ละ subtype เป็น 0..1 ผ่าน UNIQUE(account_id) แม้ role-safe FK จะใช้สองคอลัมน์. Student/Teacher Master ผูก Account ได้ 0..1; AdminProfile ต้องมี Account. Credential activation/recovery เป็น 0..* historical rows และสูงสุดหนึ่ง candidate ที่ยังไม่ consumed/revoked ต่อ Account ต่อ purpose; expiry ตรวจซ้ำใน transaction. Diagram แสดง final FK จาก Audit; ระยะเพิ่มจริงดู migration matrix.

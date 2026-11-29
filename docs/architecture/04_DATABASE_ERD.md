# WP20A — Conceptual and logical ERD

**Design candidate V4.1.** Conceptual graph shows main path. Module ERDs display logical FK links. Optionality reflects nullable references. 1:1 and 0..1 follow PK/U plus nullable scope. PKs with repeated labels are composite. Partial uniqueness for live claims and conditional role qualification stay in [dictionary](05_DATA_DICTIONARY.md).

## Conceptual ERD

```mermaid
erDiagram
    account ||..o| student_profile : relates
    faculty ||..o{ department : relates
    department ||..o{ major : relates
    course ||..o{ course_period : relates
    course_period ||..o{ section : relates
    section ||..o{ exam : relates
    exam ||..o{ exam_attempt : relates
    exam ||..o{ authority_delegation : relates
    exam_attempt ||..o{ attempt_session : relates
    attempt_session ||..o{ submission_admission : relates
    submission_admission ||..o{ file_commitment : relates
    file_commitment ||..o{ upload_part : relates
    submission_admission ||..o| submission_revision : relates
    submission_revision ||..o{ finalized_manifest_entry : relates
    submission_revision ||..o| accepted_receipt : relates
```

## Logical ERD by module

### Identity และ Academic

```mermaid
erDiagram
    account ||..o{ provider_identity : "account_id"
    account ||..o{ account_session : "account_id"
    account ||..o| password_credential : "account_id"
    faculty ||..o{ department : "faculty_id"
    department ||..o{ major : "department_id"
    major ||..o{ class_group_counter : "major_id"
    class_group_counter ||..o{ class_group : "major_id,admission_year"
    account ||..o| student_profile : "account_id,account_role"
    major ||..o{ student_profile : "major_id"
    class_group |o..o{ student_profile : "class_group_id,major_id,admission_year"
    account ||..o| teacher_profile : "account_id,account_role"
    faculty |o..o{ teacher_profile : "faculty_id"
    department |o..o{ teacher_profile : "department_id,faculty_id"
    account ||..o| admin_profile : "account_id,account_role"
    account {
        uuid id PK
    }
    provider_identity {
        uuid id PK
        uuid account_id FK
    }
    account_session {
        uuid id PK
        uuid account_id FK
    }
    password_credential {
        uuid account_id PK, FK
    }
    faculty {
        uuid id PK
    }
    department {
        uuid id PK
        uuid faculty_id FK
    }
    major {
        uuid id PK
        uuid department_id FK
    }
    class_group_counter {
        uuid major_id PK, FK
        smallint admission_year PK
    }
    class_group {
        uuid id PK
        uuid major_id FK
        smallint admission_year FK
    }
    student_profile {
        uuid id PK
        uuid account_id FK
        text account_role FK
        uuid major_id FK
        smallint admission_year FK
        uuid class_group_id FK "nullable"
    }
    teacher_profile {
        uuid id PK
        uuid account_id FK
        text account_role FK
        uuid faculty_id FK "nullable"
        uuid department_id FK "nullable"
    }
    admin_profile {
        uuid id PK
        uuid account_id FK
        text account_role FK
    }
```

### Course และ Roster

```mermaid
erDiagram
    department ||..o{ course : "department_id"
    course ||..o{ course_period : "course_id"
    course_period ||..o{ section : "period_id"
    section ||..o{ section_teacher : "section_id"
    teacher_profile ||..o{ section_teacher : "teacher_id"
    section ||..o{ section_cohort : "section_id"
    major ||..o{ section_cohort : "major_id"
    section_cohort ||..o{ section_cohort_group : "cohort_id,major_id,admission_year"
    class_group ||..o{ section_cohort_group : "class_group_id,major_id,admission_year"
    section ||..o{ section_roster_exception : "section_id"
    student_profile ||..o{ section_roster_exception : "student_id"
    course {
        uuid id PK
        uuid department_id FK
    }
    course_period {
        uuid id PK
        uuid course_id FK
    }
    section {
        uuid id PK
        uuid period_id FK
    }
    section_teacher {
        uuid section_id PK, FK
        uuid teacher_id PK, FK
    }
    section_cohort {
        uuid id PK
        uuid section_id FK
        uuid major_id FK
    }
    section_cohort_group {
        uuid cohort_id PK, FK
        uuid class_group_id PK, FK
        uuid major_id FK
        smallint admission_year FK
    }
    section_roster_exception {
        uuid section_id PK, FK
        uuid student_id PK, FK
    }
```

### Rooms และ Exams

```mermaid
erDiagram
    floor ||..o{ physical_room : "floor_id"
    physical_room ||..o| exam_room : "physical_room_id"
    exam_room ||..o{ seat : "exam_room_id"
    seat |o..o| computer_device : "seat_id"
    section ||..o{ exam : "section_id"
    exam_room ||..o{ exam : "exam_room_id"
    exam_node ||..o{ exam : "authority_node_id"
    teacher_profile ||..o{ exam_draft : "teacher_id"
    exam |o..o{ exam_draft : "editing_exam_id"
    exam ||..o{ exam_policy_version : "exam_id"
    exam ||..o| room_reservation : "exam_id,exam_room_id"
    exam ||..o{ exam_roster_snapshot : "exam_id"
    exam_roster_snapshot ||..o{ exam_roster_member : "snapshot_id"
    student_profile ||..o{ exam_roster_member : "student_id"
    exam ||..o{ exam_imported_student : "exam_id"
    student_profile ||..o{ exam_imported_student : "student_id"
    exam ||..o{ seat_assignment : "exam_id,exam_room_id"
    seat ||..o{ seat_assignment : "seat_id,exam_room_id"
    student_profile ||..o{ seat_assignment : "student_id"
    floor {
        uuid id PK
    }
    physical_room {
        uuid id PK
        uuid floor_id FK
    }
    exam_room {
        uuid id PK
        uuid physical_room_id FK
    }
    seat {
        uuid id PK
        uuid exam_room_id FK
    }
    computer_device {
        uuid id PK
        uuid seat_id FK "nullable"
    }
    exam_node {
        uuid id PK
    }
    exam {
        uuid id PK
        uuid section_id FK
        uuid exam_room_id FK
        uuid authority_node_id FK
    }
    exam_draft {
        uuid id PK
        uuid teacher_id FK
        uuid editing_exam_id FK "nullable"
    }
    exam_policy_version {
        uuid id PK
        uuid exam_id FK
    }
    room_reservation {
        uuid exam_id PK, FK
        uuid exam_room_id FK
    }
    exam_roster_snapshot {
        uuid id PK
        uuid exam_id FK
    }
    exam_roster_member {
        uuid snapshot_id PK, FK
        uuid student_id PK, FK
    }
    exam_imported_student {
        uuid exam_id PK, FK
        uuid student_id PK, FK
    }
    seat_assignment {
        uuid exam_id PK, FK
        uuid student_id PK, FK
        uuid exam_room_id FK
        uuid seat_id FK
    }
```

### Attempts และ Evidence

```mermaid
erDiagram
    exam_roster_snapshot ||..o{ exam_attempt : "snapshot_id,exam_id"
    exam_roster_member ||..o{ exam_attempt : "snapshot_id,student_id"
    exam_policy_version ||..o{ exam_attempt : "policy_version_id,exam_id"
    student_profile ||..o{ exam_attempt : "student_id,account_id"
    exam ||..o{ exam_attempt : "exam_id,exam_room_id"
    exam ||..o{ timing_adjustment_event : "exam_id"
    student_profile |o..o{ timing_adjustment_event : "student_id"
    account ||..o{ timing_adjustment_event : "actor_account_id"
    exam ||..o{ reopening_grant : "exam_id"
    student_profile |o..o{ reopening_grant : "student_id"
    account ||..o{ reopening_grant : "actor_account_id"
    account |o..o{ audit_event : "actor_account_id"
    exam |o..o{ audit_event : "exam_id"
    exam_attempt |o..o{ audit_event : "attempt_id"
    submission_admission |o..o{ audit_event : "admission_id"
    exam_attempt ||..o{ violation_event : "attempt_id"
    computer_device |o..o{ violation_event : "device_id"
    exam_attempt ||..o{ attempt_device_binding : "attempt_id,exam_room_id"
    device_credential ||..o{ attempt_device_binding : "credential_id,device_id"
    seat ||..o{ attempt_device_binding : "seat_id,exam_room_id"
    exam_attempt {
        uuid id PK
        uuid exam_id FK
        uuid snapshot_id FK
        uuid student_id FK
        uuid policy_version_id FK
        uuid account_id FK
        uuid exam_room_id FK
    }
    timing_adjustment_event {
        uuid id PK
        uuid exam_id FK
        uuid student_id FK "nullable"
        uuid actor_account_id FK
    }
    reopening_grant {
        uuid id PK
        uuid exam_id FK
        uuid student_id FK "nullable"
        uuid actor_account_id FK
    }
    audit_event {
        uuid id PK
        uuid actor_account_id FK "nullable"
        uuid exam_id FK "nullable"
        uuid attempt_id FK "nullable"
        uuid admission_id FK "nullable"
    }
    violation_event {
        uuid id PK
        uuid attempt_id FK
        uuid device_id FK "nullable"
    }
    attempt_device_binding {
        uuid id PK
        uuid attempt_id FK
        uuid exam_room_id FK
        uuid device_id FK
        uuid credential_id FK
        uuid seat_id FK
    }
```

### Files และ Support

```mermaid
erDiagram
    exam_attempt ||..o{ staged_upload : "attempt_id"
    staged_upload ||..o{ stored_file : "upload_id"
    exam ||..o{ submission : "exam_id"
    student_profile ||..o{ submission : "student_id"
    submission ||..o{ submission_revision : "submission_id,exam_id,student_id"
    exam_attempt ||..o{ submission_revision : "attempt_id,exam_id,student_id"
    submission_admission ||..o| submission_revision : "admission_id,attempt_id"
    submission_revision ||..o{ finalized_manifest_entry : "revision_id,admission_id,attempt_id"
    file_commitment ||..o{ finalized_manifest_entry : "admission_id,upload_id,generation"
    stored_file ||..o{ finalized_manifest_entry : "stored_file_id,upload_id,generation"
    staged_upload {
        uuid id PK
        uuid attempt_id FK
    }
    stored_file {
        uuid id PK
        uuid upload_id FK
    }
    submission {
        uuid id PK
        uuid exam_id FK
        uuid student_id FK
    }
    submission_revision {
        uuid id PK
        uuid submission_id FK
        uuid attempt_id FK
        uuid exam_id FK
        uuid student_id FK
        uuid admission_id FK
    }
    finalized_manifest_entry {
        uuid revision_id PK, FK
        uuid attempt_id FK
        uuid upload_id PK, FK
        uuid stored_file_id FK
        uuid admission_id FK
        bigint generation FK
    }
    idempotency_record {
        text principal_scope PK
        text operation PK
        text key PK
    }
    durable_job {
        uuid id PK
    }
    legacy_mapping {
        text source_namespace PK
        text entity_kind PK
        text source_id PK
    }
```

### Future Agent และ Biometric

```mermaid
erDiagram
    computer_device ||..o{ device_credential : "device_id"
    account ||..o{ biometric_verification : "account_id"
    exam_attempt |o..o{ biometric_verification : "attempt_id"
    device_credential {
        uuid id PK
        uuid device_id FK
    }
    biometric_verification {
        uuid id PK
        uuid account_id FK
        uuid attempt_id FK "nullable"
    }
```

### Settings และ authority

```mermaid
erDiagram
    account |o..o{ academic_setting : "changed_by"
    exam ||..o{ authority_delegation : "exam_id"
    exam_node ||..o{ authority_delegation : "node_id"
    exam ||..o{ resource_reservation : "exam_id,exam_room_id"
    authority_delegation ||..o{ offline_exam_credential : "exam_id,authority_epoch,node_id"
    account ||..o{ offline_exam_credential : "account_id"
    exam_policy_version ||..o{ offline_exam_credential : "policy_version_id,exam_id"
    account |o..o{ security_challenge : "account_id"
    offline_exam_credential |o..o{ security_challenge : "offline_credential_id"
    device_credential |o..o{ security_challenge : "device_credential_id"
    academic_setting {
        smallint id PK
        uuid changed_by FK "nullable"
    }
    authority_delegation {
        uuid exam_id PK, FK
        bigint epoch PK
        uuid node_id FK
    }
    resource_reservation {
        uuid id PK
        uuid exam_id FK
        uuid exam_room_id FK
    }
    offline_exam_credential {
        uuid id PK
        uuid exam_id FK
        bigint authority_epoch FK
        uuid node_id FK
        uuid account_id FK
        uuid policy_version_id FK
    }
    security_challenge {
        uuid id PK
        uuid account_id FK "nullable"
        uuid offline_credential_id FK "nullable"
        uuid device_credential_id FK "nullable"
    }
```

### Attempt authorization และ commitments

```mermaid
erDiagram
    exam_attempt ||..o{ attempt_session : "attempt_id,account_id"
    account_session ||..o{ attempt_session : "account_session_id,account_id"
    attempt_device_binding ||..o{ attempt_session : "binding_id,attempt_id,binding_epoch"
    exam_policy_version ||..o{ upload_completion_policy : "exam_policy_version_id"
    exam_attempt ||..o{ submission_admission : "attempt_id,exam_id"
    attempt_session ||..o{ submission_admission : "attempt_session_id,attempt_id,binding_id,binding_epoch"
    authority_delegation ||..o{ submission_admission : "exam_id,authority_epoch,node_id"
    exam_policy_version ||..o{ submission_admission : "exam_policy_version_id,exam_id"
    upload_completion_policy ||..o{ submission_admission : "upload_policy_id,exam_policy_version_id"
    reopening_grant |o..o{ submission_admission : "grant_id,exam_id"
    submission_admission ||..o{ file_commitment : "admission_id,attempt_id"
    staged_upload ||..o{ file_commitment : "upload_id,attempt_id"
    file_provenance_evidence |o..o{ file_commitment : "provenance_id,upload_id,generation"
    file_commitment ||..o{ upload_part : "admission_id,upload_id"
    file_commitment ||..o| durable_upload_receipt : "admission_id,upload_id,generation"
    stored_file |o..o{ durable_upload_receipt : "stored_file_id,upload_id,generation"
    submission_revision ||..o| accepted_receipt : "revision_id,admission_id"
    attempt_session {
        uuid id PK
        uuid attempt_id FK
        uuid account_id FK
        uuid account_session_id FK
        uuid binding_id FK
        bigint binding_epoch FK
    }
    upload_completion_policy {
        uuid id PK
        uuid exam_policy_version_id FK
    }
    submission_admission {
        uuid id PK
        uuid attempt_id FK
        uuid exam_id FK
        uuid attempt_session_id FK
        uuid binding_id FK
        bigint binding_epoch FK
        uuid node_id FK
        bigint authority_epoch FK
        uuid exam_policy_version_id FK
        uuid upload_policy_id FK
        uuid grant_id FK "nullable"
    }
    file_commitment {
        uuid admission_id PK, FK
        uuid attempt_id FK
        uuid upload_id PK, FK
        bigint generation FK
        uuid provenance_id FK "nullable"
    }
    upload_part {
        uuid admission_id PK, FK
        uuid upload_id PK, FK
        integer part_no PK
    }
    durable_upload_receipt {
        uuid admission_id PK, FK
        uuid upload_id PK, FK
        bigint generation FK
        uuid stored_file_id FK "nullable"
    }
    accepted_receipt {
        uuid admission_id PK, FK
        uuid revision_id FK
    }
```

### Evidence และ retention

```mermaid
erDiagram
    staged_upload ||..o{ file_provenance_evidence : "upload_id,attempt_id"
    attempt_device_binding ||..o{ file_provenance_evidence : "binding_id,attempt_id,binding_epoch"
    attempt_device_binding ||..o{ file_recovery_authorization : "source_binding_id,attempt_id,source_epoch"
    attempt_device_binding ||..o{ file_recovery_authorization : "destination_binding_id,attempt_id"
    staged_upload ||..o{ file_recovery_authorization : "upload_id,attempt_id"
    file_provenance_evidence ||..o{ file_recovery_authorization : "provenance_id,upload_id,generation"
    account ||..o{ file_recovery_authorization : "approved_by"
    file_commitment |o..o{ file_recovery_authorization : "admission_id,upload_id,generation"
    account ||..o{ retention_policy_version : "approved_by"
    account ||..o{ investigation_hold : "authorized_by"
    retention_policy_version ||..o{ retention_action : "policy_version_id"
    account ||..o{ retention_action : "authorized_by"
    file_provenance_evidence {
        uuid id PK
        uuid attempt_id FK
        uuid upload_id FK
        uuid binding_id FK
        bigint binding_epoch FK
    }
    file_recovery_authorization {
        uuid id PK
        uuid attempt_id FK
        uuid source_binding_id FK
        bigint source_epoch FK
        uuid destination_binding_id FK
        uuid upload_id FK
        bigint generation FK
        uuid provenance_id FK
        uuid approved_by FK
        uuid admission_id FK "nullable"
    }
    retention_policy_version {
        uuid id PK
        uuid approved_by FK
    }
    investigation_hold {
        uuid id PK
        uuid authorized_by FK
    }
    retention_action {
        uuid id PK
        uuid policy_version_id FK
        uuid authorized_by FK
    }
```

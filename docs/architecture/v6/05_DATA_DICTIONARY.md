# Data Dictionary V6

ข้อเสนอ 62 initial และ 13 deferred รวม 75 ตาราง มี 103 และ 28 FK constraints ตามลำดับ Composite FK นับครั้งเดียว

WP21 มี securelab.alembic_version.version_num varchar(32) เป็น PK สำหรับ revision marker ตาม migration config และหลักฐานเดิม ไม่มี domain tables จาก 0001_foundation และไม่นับ test-only schema. ข้อมูลทั้งหมดด้านล่างเป็นแบบเสนอ.

FK ใช้ RESTRICT และ index ฝั่งลูกเมื่อไม่มี PK/Unique นำหน้า Nullable composite FK ใช้ MATCH SIMPLE พร้อม scope validation. คอลัมน์ default — ให้ command ระบุเอง. ค่า UUID และค่าตัวอย่างแต่ละแถวใช้ประกอบการอ่านและต้องใช้ค่าอ้างอิงที่เข้ากันในข้อมูลจริง.

## `account`

**Module / Phase** Identity · Initial  
**หน้าที่และ lifecycle** Provisioned → registered/active → suspended/inactive; RESTRICT  
**Unique / Check / Index** U(email_normalized); U(id,role); immutable role student/teacher/admin; status provisioned/active/suspended/archived; normalize email; enforce role-domain, matching active Master and password on activation

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `role` | `text` | — | — | NO | — | teacher |
| `email_normalized` | `text` | — | — | NO | — | example@example.invalid (ตัวอย่างเท่านั้น) |
| `status` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |
| `created_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |

## `provider_identity`

**Module / Phase** Identity · Deferred  
**หน้าที่และ lifecycle** Proof link; RESTRICT  
**Unique / Check / Index** U(issuer,subject); I(account_id)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `account_id` | `uuid` | — | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `issuer` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `subject` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `verified_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |

## `account_session`

**Module / Phase** Identity · Initial  
**หน้าที่และ lifecycle** Rotate/revoke; expire with approved retention  
**Unique / Check / Index** U(token_hash); I(account_id,expires_at); expires_at > issued_at; U(id,account_id); CHECK expiry and revocation ordering

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `account_id` | `uuid` | — | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `token_hash` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `issued_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `last_seen_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `idle_expires_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `expires_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `revoked_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |

## `password_credential`

**Module / Phase** Identity · Initial  
**หน้าที่และ lifecycle** Rotate/revoke sessions; restricted access  
**Unique / Check / Index** Argon2id encoded hash required by BP01, protected write/read role

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `account_id` | `uuid` | PK | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `password_hash` | `text` | — | — | NO | — | Argon2id encoded format |
| `changed_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |

## `faculty`

**Module / Phase** Identity · Initial  
**หน้าที่และ lifecycle** Archive / RESTRICT  
**Unique / Check / Index** U(code); activity status

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `code` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `name` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `status` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |

## `department`

**Module / Phase** Identity · Initial  
**หน้าที่และ lifecycle** Archive / RESTRICT  
**Unique / Check / Index** U(faculty_id,code); U(id,faculty_id)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `faculty_id` | `uuid` | — | `faculty(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `code` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `name` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `status` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |

## `major`

**Module / Phase** Identity · Initial  
**หน้าที่และ lifecycle** Archive / RESTRICT  
**Unique / Check / Index** U(department_id,code)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `department_id` | `uuid` | — | `department(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `code` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `name` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `status` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |

## `class_group_counter`

**Module / Phase** Identity · Initial  
**หน้าที่และ lifecycle** Monotonic; preserve after Class Group deactivation  
**Unique / Check / Index** last_sequence >= 0; BE year range

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `major_id` | `uuid` | PK | `major(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `admission_year` | `smallint` | PK | — | NO | — | 2567 |
| `last_sequence` | `bigint` | — | — | NO | — | 1 |

## `class_group`

**Module / Phase** Identity · Initial  
**หน้าที่และ lifecycle** Archive / RESTRICT; codes may change, sequence retained  
**Unique / Check / Index** U(major_id,admission_year,sequence); U(major_id,admission_year,code); U(id,major_id,admission_year); sequence > 0

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `major_id` | `uuid` | — | `class_group_counter(major_id,admission_year)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `admission_year` | `smallint` | — | `class_group_counter(major_id,admission_year)` | NO | — | 2567 |
| `sequence` | `bigint` | — | — | NO | — | 1 |
| `code` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `name` | `text` | — | — | YES | NULL | ค่าตาม allowlist |
| `status` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |

## `student_profile`

**Module / Phase** Identity · Initial  
**หน้าที่และ lifecycle** Admin owns; keep affiliation history via snapshots/events  
**Unique / Check / Index** U(account_id); U(student_code); account_role=student; I(major_id,admission_year,class_group_id); U(id,account_id); U(email_normalized); Master status active/suspended/graduated_inactive; enforce linked Account email parity and role in same transaction

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `account_id` | `uuid` | — | `account(id,role)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `account_role` | `text` | — | `account(id,role)` | NO | — | ค่าตาม allowlist |
| `student_code` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `full_name` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `major_id` | `uuid` | — | `major(id)`, `class_group(id,major_id,admission_year)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `admission_year` | `smallint` | — | `class_group(id,major_id,admission_year)` | NO | — | 2567 |
| `class_group_id` | `uuid` | — | `class_group(id,major_id,admission_year)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `email_normalized` | `text` | — | — | NO | — | example@example.invalid (ตัวอย่างเท่านั้น) |
| `status` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |

## `teacher_profile`

**Module / Phase** Identity · Initial  
**หน้าที่และ lifecycle** Admin owns; archive when assigned  
**Unique / Check / Index** U(account_id); U(teacher_code); account_role=teacher; department requires faculty; U(email_normalized); Master status active/suspended/graduated_inactive; enforce linked Account email parity and role in same transaction

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `account_id` | `uuid` | — | `account(id,role)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `account_role` | `text` | — | `account(id,role)` | NO | — | ค่าตาม allowlist |
| `teacher_code` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `full_name` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `faculty_id` | `uuid` | — | `faculty(id)`, `department(id,faculty_id)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `department_id` | `uuid` | — | `department(id,faculty_id)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `email_normalized` | `text` | — | — | NO | — | example@example.invalid (ตัวอย่างเท่านั้น) |
| `status` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |

## `admin_profile`

**Module / Phase** Identity · Initial  
**หน้าที่และ lifecycle** Provision separately; preserve actor references  
**Unique / Check / Index** U(account_id); U(admin_code); CHECK account_role=admin; bootstrap creates can_provision=true; serialized Account/Admin commands preserve >=1 active provisioning Admin after initialization

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `account_id` | `uuid` | — | `account(id,role)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `account_role` | `text` | — | `account(id,role)` | NO | — | ค่าตาม allowlist |
| `admin_code` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `full_name` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `provisioned_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `can_provision` | `boolean` | — | — | NO | false | false |

## `course`

**Module / Phase** Catalog · Initial  
**หน้าที่และ lifecycle** Admin; derive Faculty from Department  
**Unique / Check / Index** U(normalized course code); I(faculty_id,department_id); active parents on new assignment

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `faculty_id` | `uuid` | — | `faculty(id)`, `department(id,faculty_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `department_id` | `uuid` | — | `department(id,faculty_id)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `code` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `name` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `status` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |

## `course_period`

**Module / Phase** Catalog · Initial  
**หน้าที่และ lifecycle** Period course/year/term identity immutable. Create/find another period for permitted unreferenced Section move  
**Unique / Check / Index** U(course_id,academic_year,semester); semester in 1/2/summer; visible with explicit plan OR Section; clear plan without deleting references

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `course_id` | `uuid` | — | `course(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `academic_year` | `smallint` | — | — | NO | — | 2569 |
| `semester` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `explicit_plan` | `boolean` | — | — | NO | false | false |

## `section`

**Module / Phase** Catalog · Initial  
**หน้าที่และ lifecycle** Admin may move unreferenced Section in T04 under both period locks. Referenced Section locked against reparent  
**Unique / Check / Index** U(period_id,section_number); section_number>0; pending/configured; pending blocks publishing; allocate from highest extant number under period lock

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `period_id` | `uuid` | — | `course_period(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `section_number` | `integer` | — | — | NO | — | 1 |
| `status` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |
| `roster_status` | `text` | — | — | NO | — | ค่าตาม allowlist |

## `section_teacher`

**Module / Phase** Catalog · Initial  
**หน้าที่และ lifecycle** Replace in Section tx, audit  
**Unique / Check / Index** PK (section_id,teacher_id) disallows duplicate dual role; kind primary/co; partial unique index on section_id WHERE kind=primary; deferred transaction check requires exactly one primary on active Sections; I(teacher_id,section_id)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `section_id` | `uuid` | PK | `section(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `teacher_id` | `uuid` | PK | `teacher_profile(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `kind` | `text` | — | — | NO | — | ค่าตาม allowlist |

## `section_cohort`

**Module / Phase** Catalog · Initial  
**หน้าที่และ lifecycle** Empty narrowing selects whole cohort  
**Unique / Check / Index** U(section_id,major_id,admission_year); U(id,major_id,admission_year); I(major_id,admission_year)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `section_id` | `uuid` | — | `section(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `major_id` | `uuid` | — | `major(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `admission_year` | `smallint` | — | — | NO | — | 2567 |

## `section_cohort_group`

**Module / Phase** Catalog · Initial  
**หน้าที่และ lifecycle** Replace atomically with cohorts; active group guard  
**Unique / Check / Index** I(class_group_id); composite parents enforce same cohort

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `cohort_id` | `uuid` | PK | `section_cohort(id,major_id,admission_year)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `class_group_id` | `uuid` | PK | `class_group(id,major_id,admission_year)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `major_id` | `uuid` | — | `section_cohort(id,major_id,admission_year)`, `class_group(id,major_id,admission_year)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `admission_year` | `smallint` | — | `section_cohort(id,major_id,admission_year)`, `class_group(id,major_id,admission_year)` | NO | — | 2567 |

## `section_roster_exception`

**Module / Phase** Catalog · Initial  
**หน้าที่และ lifecycle** Upsert/delete; audit overrides  
**Unique / Check / Index** effect include/exclude; I(student_id)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `section_id` | `uuid` | PK | `section(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `student_id` | `uuid` | PK | `student_profile(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `effect` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `updated_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |

## `floor`

**Module / Phase** Exam · Initial  
**หน้าที่และ lifecycle** Fixed managed floor 4; legacy retain  
**Unique / Check / Index** U(floor_number)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `floor_number` | `integer` | — | — | NO | — | 1 |
| `status` | `text` | — | — | NO | — | ค่าตาม allowlist |

## `physical_room`

**Module / Phase** Exam · Initial  
**หน้าที่และ lifecycle** Fixed catalogue; legacy retain  
**Unique / Check / Index** U(floor_id,room_code)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `floor_id` | `uuid` | — | `floor(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `room_code` | `text` | — | — | NO | — | B4-01A |
| `status` | `text` | — | — | NO | — | ค่าตาม allowlist |

## `exam_room`

**Module / Phase** Exam · Initial  
**หน้าที่และ lifecycle** Preserve legacy IDs; edit layout/status  
**Unique / Check / Index** U(physical_room_id); layout_status configured/unconfigured/unverified; unconfigured dimensions null; configured dimensions positive; ready capacity gate

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `physical_room_id` | `uuid` | — | `physical_room(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `status` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `layout_status` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `rows` | `integer` | — | — | YES | NULL | 1 |
| `columns` | `integer` | — | — | YES | NULL | 1 |
| `layout_version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |
| `version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |

## `seat`

**Module / Phase** Exam · Initial  
**หน้าที่และ lifecycle** Retire instead of remove referenced seats  
**Unique / Check / Index** U(exam_room_id,row_no,column_no); U(id,exam_room_id); row/column>0

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `exam_room_id` | `uuid` | — | `exam_room(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `row_no` | `integer` | — | — | NO | — | 1 |
| `column_no` | `integer` | — | — | NO | — | 1 |
| `seat_code` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `retired_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |

## `computer_device`

**Module / Phase** Exam · Initial  
**หน้าที่และ lifecycle** Ready/maintenance/inactive; identity independent of network hints  
**Unique / Check / Index** U(computer_code); U(serial_number); partial U(seat_id) where present; I(status); global partial U(ip_address), U(mac_address) when present; CHECK managed ? IPv4 and both present; normalized case-insensitive code/serial unique expression indexes; legacy unresolved network metadata can remain absent

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `computer_code` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `serial_number` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `seat_id` | `uuid` | — | `seat(id)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `status` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `ip_address` | `inet` | — | — | YES | NULL | 192.0.2.10 |
| `mac_address` | `macaddr` | — | — | YES | NULL | 02:00:00:00:00:01 |
| `managed` | `boolean` | — | — | NO | — | false |
| `version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |

## `exam_node`

**Module / Phase** Exam · Initial  
**หน้าที่และ lifecycle** Core authority registry; provisioning and sync later  
**Unique / Check / Index** kind central/local

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `kind` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `name` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `status` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `credential_key_ref` | `text` | — | — | YES | NULL | ค่าตาม allowlist |
| `credential_expires_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |

## `exam`

**Module / Phase** Exam · Initial  
**หน้าที่และ lifecycle** Exam retains immutable original schedule after start. Current authority projection is updated with delegation under T13  
**Unique / Check / Index** end > start; question_count>0; mode online/offline; U(id,exam_room_id); I(section_id,starts_at); I(authority_node_id,starts_at); positive authority_epoch/timing_version; participant_mode whole/explicit; central only in initial; offline format does not delegate authority; release_mode graded/pilot; default graded with evidence gate; pilot requires deployment approval and privileged Admin scoped release; immutable after first publish

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `section_id` | `uuid` | — | `section(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `exam_room_id` | `uuid` | — | `exam_room(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `authority_node_id` | `uuid` | — | `exam_node(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `authority_epoch` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |
| `starts_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `ends_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `schedule_tz` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `state` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `mode` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `exam_type` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `title_suffix` | `text` | — | — | YES | NULL | ค่าตาม allowlist |
| `question_count` | `integer` | — | — | NO | — | 1 |
| `version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |
| `timing_version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |
| `participant_mode` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `release_mode` | `text` | — | — | NO | — | ค่าตาม allowlist |

## `exam_draft`

**Module / Phase** Exam · Initial  
**หน้าที่และ lifecycle** Private draft, delete on acknowledged conversion/authorized action  
**Unique / Check / Index** I(teacher_id,updated_at)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `teacher_id` | `uuid` | — | `teacher_profile(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `editing_exam_id` | `uuid` | — | `exam(id)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `payload` | `jsonb` | — | — | NO | — | {} |
| `schema_version` | `smallint` | — | — | NO | — | 1 |
| `version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |
| `updated_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |

## `exam_policy_version`

**Module / Phase** Exam · Initial  
**หน้าที่และ lifecycle** Append-only, bind exact version at attempt start  
**Unique / Check / Index** U(exam_id,version_no); U(id,exam_id); version_no>0; strict policy JSON schema; exact/min/max and required quantities; pre-activity only; pin with Attempt

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `exam_id` | `uuid` | — | `exam(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `version_no` | `integer` | — | — | NO | — | 1 |
| `schema_version` | `smallint` | — | — | NO | — | 1 |
| `policy` | `jsonb` | — | — | NO | — | {} |
| `created_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |

## `room_reservation`

**Module / Phase** Exam · Initial  
**หน้าที่และ lifecycle** Release on approved cancellation; preserve history in audit  
**Unique / Check / Index** one active plan/exam; nonempty half-open ranges; EXCLUDE on room equality + time and row overlap where active; see 03

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `exam_id` | `uuid` | PK | `exam(id,exam_room_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `exam_room_id` | `uuid` | — | `exam(id,exam_room_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `reserved_time` | `tstzrange` | — | — | NO | — | [2031-06-01T02:00Z,2031-06-01T05:00Z) |
| `row_span` | `int4range` | — | — | NO | — | [1,3) |
| `columns` | `integer` | — | — | NO | — | 1 |
| `released_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |

## `exam_roster_snapshot`

**Module / Phase** Exam · Initial  
**หน้าที่และ lifecycle** Immutable at start/required freeze; ordered children  
**Unique / Check / Index** U(exam_id,version_no); U(id,exam_id)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `exam_id` | `uuid` | — | `exam(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `version_no` | `integer` | — | — | NO | — | 1 |
| `reason` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `frozen_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |

## `exam_roster_member`

**Module / Phase** Exam · Initial  
**หน้าที่และ lifecycle** Immutable history  
**Unique / Check / Index** U(snapshot_id,position); position>0; I(student_id)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `snapshot_id` | `uuid` | PK | `exam_roster_snapshot(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `student_id` | `uuid` | PK | `student_profile(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `position` | `integer` | — | — | NO | — | 1 |
| `display_label` | `text` | — | — | YES | NULL | ค่าตาม allowlist |

## `exam_imported_student`

**Module / Phase** Exam · Initial  
**หน้าที่และ lifecycle** Ordered pre-freeze subset; Validate eligibility  
**Unique / Check / Index** U(exam_id,position); position>0

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `exam_id` | `uuid` | PK | `exam(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `student_id` | `uuid` | PK | `student_profile(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `position` | `integer` | — | — | NO | — | 1 |

## `seat_assignment`

**Module / Phase** Exam · Initial  
**หน้าที่และ lifecycle** Current projection; historical changes in Audit  
**Unique / Check / Index** U(exam_id,seat_id); I(student_id,exam_id); U(exam_id,student_id,exam_room_id) for related historical ownership guards when needed

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `exam_id` | `uuid` | PK | `exam(id,exam_room_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `student_id` | `uuid` | PK | `student_profile(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `exam_room_id` | `uuid` | — | `exam(id,exam_room_id)`, `seat(id,exam_room_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `seat_id` | `uuid` | — | `seat(id,exam_room_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |

## `exam_attempt`

**Module / Phase** Attempt · Initial  
**หน้าที่และ lifecycle** One initial Attempt per Exam/Student across all states. Identity persistent through interruption/rebind/reopening. New retake model requires approval  
**Unique / Check / Index** U(exam_id,student_id); U(id,exam_id,student_id); U(id,exam_id); U(id,exam_room_id); U(id,account_id); I(exam_id,state); CHECK state allowlist and next_upload_sequence>0

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `exam_id` | `uuid` | — | `exam_roster_snapshot(id,exam_id)`, `exam_policy_version(id,exam_id)`, `exam(id,exam_room_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `snapshot_id` | `uuid` | — | `exam_roster_snapshot(id,exam_id)`, `exam_roster_member(snapshot_id,student_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `student_id` | `uuid` | — | `exam_roster_member(snapshot_id,student_id)`, `student_profile(id,account_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `next_upload_sequence` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |
| `policy_version_id` | `uuid` | — | `exam_policy_version(id,exam_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `account_id` | `uuid` | — | `student_profile(id,account_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `exam_room_id` | `uuid` | — | `exam(id,exam_room_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `state` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `began_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |

## `timing_adjustment_event`

**Module / Phase** Attempt · Initial  
**หน้าที่และ lifecycle** Append-only  
**Unique / Check / Index** room→NULL student; student→nonNULL; delta<>0; I(exam_id,student_id,occurred_at); U(exam_id,timing_version)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `exam_id` | `uuid` | — | `exam(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `student_id` | `uuid` | — | `student_profile(id)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `actor_account_id` | `uuid` | — | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `scope` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `delta_minutes` | `integer` | — | — | NO | — | 1 |
| `reason` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `occurred_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `timing_version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |

## `reopening_grant`

**Module / Phase** Attempt · Initial  
**หน้าที่และ lifecycle** Issue/revoke with audit; expired rows retained  
**Unique / Check / Index** scope/target check; expires_at>granted_at; I(exam_id,student_id,expires_at) for unrevoked; U(id,exam_id); CHECK revoked_at null or >= granted_at

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `exam_id` | `uuid` | — | `exam(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `student_id` | `uuid` | — | `student_profile(id)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `actor_account_id` | `uuid` | — | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `scope` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `granted_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `expires_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `revoked_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |
| `reason` | `text` | — | — | NO | — | ค่าตาม allowlist |

## `audit_event`

**Module / Phase** Attempt · Initial  
**หน้าที่และ lifecycle** Append under DB role; nullable system/unknown actor; target ref intentionally historical  
**Unique / Check / Index** I(exam_id,occurred_at,id); I(correlation_id); result allowlist; service binds optional refs to same exam/attempt and keeps provenance separate; U(chain_seq); U(event_digest); sequence positive and contiguous by append transaction; digests 32 bytes; fixed genesis; immutable versions; nullable Exam/Attempt/Admission legs added WP30/WP32/WP34

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `actor_account_id` | `uuid` | — | `account(id)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `actor_role` | `text` | — | — | YES | NULL | ค่าตาม allowlist |
| `principal_ref` | `text` | — | — | YES | NULL | ค่าตาม allowlist |
| `occurred_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `target_kind` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `target_ref` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `command` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `result` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `reason_code` | `text` | — | — | YES | NULL | ค่าตาม allowlist |
| `evidence` | `jsonb` | — | — | NO | — | {} |
| `provenance` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `correlation_id` | `uuid` | — | — | NO | — | 00000000-0000-4000-8000-000000000001 |
| `exam_id` | `uuid` | — | `exam(id)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `attempt_id` | `uuid` | — | `exam_attempt(id)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `admission_id` | `uuid` | — | `submission_admission(id)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `chain_seq` | `bigint` | — | — | NO | — | 1 |
| `previous_digest` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `event_digest` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `canonical_version` | `smallint` | — | — | NO | — | 1 |

## `violation_event`

**Module / Phase** Attempt · Deferred  
**หน้าที่และ lifecycle** Observation then review/ack with audit; observation fields immutable  
**Unique / Check / Index** I(attempt_id,received_at); partial U(device_id,source_event_id) when present

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `attempt_id` | `uuid` | — | `exam_attempt(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `device_id` | `uuid` | — | `computer_device(id)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `kind` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `received_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `observed_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |
| `provenance` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `source_event_id` | `text` | — | — | YES | NULL | ค่าตาม allowlist |
| `evidence` | `jsonb` | — | — | NO | — | {} |
| `review_state` | `text` | — | — | NO | — | ค่าตาม allowlist |

## `attempt_device_binding`

**Module / Phase** Attempt · Deferred  
**หน้าที่และ lifecycle** Bound to registered device. Immutable history except one-way revocation and sequence  
**Unique / Check / Index** U(attempt_id,epoch); U(id,attempt_id); U(id,attempt_id,epoch); partial U(attempt_id), U(device_id), U(seat_id) for ended_at IS NULL; epoch>0 and end>=start

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `attempt_id` | `uuid` | — | `exam_attempt(id,exam_room_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `epoch` | `bigint` | — | — | NO | — | 1 |
| `exam_room_id` | `uuid` | — | `exam_attempt(id,exam_room_id)`, `seat(id,exam_room_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `device_id` | `uuid` | — | `device_credential(id,device_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `credential_id` | `uuid` | — | `device_credential(id,device_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `seat_id` | `uuid` | — | `seat(id,exam_room_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `started_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `ended_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |
| `last_sequence` | `bigint` | — | — | NO | — | 1 |

## `staged_upload`

**Module / Phase** Storage · Initial  
**หน้าที่และ lifecycle** Rename labels only; reserve replacement generation; retain and GC by policy  
**Unique / Check / Index** U(id,attempt_id); U(attempt_id,sequence); positive question/seq; CHECK reserved_generation>0 and ready_generation null or <=reserved_generation

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `attempt_id` | `uuid` | — | `exam_attempt(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `question_no` | `integer` | — | — | NO | — | 1 |
| `extension` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `sequence` | `bigint` | — | — | NO | — | 1 |
| `original_name` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `submission_name` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `state` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `reserved_generation` | `bigint` | — | — | NO | — | 1 |
| `ready_generation` | `bigint` | — | — | YES | NULL | 1 |
| `version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |
| `reserved_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `receiving_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |

## `stored_file`

**Module / Phase** Storage · Initial  
**หน้าที่และ lifecycle** Immutable byte evidence once sealed; update lifecycle only; referenced object excluded from GC  
**Unique / Check / Index** U(upload_id,generation); U(store_id,object_key,object_version); U(id,upload_id); positive bytes, exactly 32-byte SHA-256; U(id,upload_id,generation)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `upload_id` | `uuid` | — | `staged_upload(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `generation` | `bigint` | — | — | NO | — | 1 |
| `store_id` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `object_key` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `object_version` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `size_bytes` | `bigint` | — | — | NO | — | 1 |
| `sha256` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `received_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `sealed_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `lifecycle` | `text` | — | — | NO | — | ค่าตาม allowlist |

## `submission`

**Module / Phase** Storage · Initial  
**หน้าที่และ lifecycle** Logical history root; no overwrite  
**Unique / Check / Index** U(exam_id,student_id); U(id,exam_id,student_id)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `exam_id` | `uuid` | — | `exam(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `student_id` | `uuid` | — | `student_profile(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `created_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |

## `submission_revision`

**Module / Phase** Storage · Initial  
**หน้าที่และ lifecycle** Immutable successful revision only. Derive current from latest revision ordinal. Any grade pins exact revision ID  
**Unique / Check / Index** U(admission_id); U(id,attempt_id); U(id,admission_id,attempt_id); U(submission_id,revision_no); U(id,admission_id); revision_no>0; I(attempt_id,finalized_at)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `submission_id` | `uuid` | — | `submission(id,exam_id,student_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `attempt_id` | `uuid` | — | `exam_attempt(id,exam_id,student_id)`, `submission_admission(id,attempt_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `exam_id` | `uuid` | — | `submission(id,exam_id,student_id)`, `exam_attempt(id,exam_id,student_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `student_id` | `uuid` | — | `submission(id,exam_id,student_id)`, `exam_attempt(id,exam_id,student_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `revision_no` | `integer` | — | — | NO | — | 1 |
| `finalized_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `manifest_digest` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `admission_id` | `uuid` | — | `submission_admission(id,attempt_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |

## `finalized_manifest_entry`

**Module / Phase** Storage · Initial  
**หน้าที่และ lifecycle** Immutable; no dependency on mutable staged filename or current generation  
**Unique / Check / Index** I(stored_file_id); names and number copied after validation; compare frozen names/question/size/digest under T11

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `revision_id` | `uuid` | PK | `submission_revision(id,admission_id,attempt_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `attempt_id` | `uuid` | — | `submission_revision(id,admission_id,attempt_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `upload_id` | `uuid` | PK | `file_commitment(admission_id,upload_id,generation)`, `stored_file(id,upload_id,generation)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `stored_file_id` | `uuid` | — | `stored_file(id,upload_id,generation)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `question_no` | `integer` | — | — | NO | — | 1 |
| `submission_name` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `extension` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `admission_id` | `uuid` | — | `submission_revision(id,admission_id,attempt_id)`, `file_commitment(admission_id,upload_id,generation)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `generation` | `bigint` | — | `file_commitment(admission_id,upload_id,generation)`, `stored_file(id,upload_id,generation)` | NO | — | 1 |

## `idempotency_record`

**Module / Phase** Storage · Initial  
**หน้าที่และ lifecycle** Same tx as mutation; expiry policy excludes active exam replay window  
**Unique / Check / Index** I(expires_at); expires_at>finalized_at; digest 32 bytes

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `principal_scope` | `text` | PK | — | NO | — | ค่าตาม allowlist |
| `operation` | `text` | PK | — | NO | — | ค่าตาม allowlist |
| `key` | `text` | PK | — | NO | — | ค่าตาม allowlist |
| `request_digest` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `result_ref` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `finalized_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `expires_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |

## `durable_job`

**Module / Phase** Storage · Initial  
**หน้าที่และ lifecycle** Claim/retry/reconcile; payload references typed resource and authorized principal  
**Unique / Check / Index** U(job_type,job_key); I(status,next_attempt_at); attempts>=0

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `job_type` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `job_key` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `payload` | `jsonb` | — | — | NO | — | {} |
| `status` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `next_attempt_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `lease_until` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |
| `attempts` | `integer` | — | — | NO | — | 1 |

## `legacy_mapping`

**Module / Phase** Storage · Deferred  
**หน้าที่และ lifecycle** Immutable mapping; quarantine external review dataset  
**Unique / Check / Index** I(entity_kind,target_id); typed migration check of target (polymorphic mapping)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `source_namespace` | `text` | PK | — | NO | — | ค่าตาม allowlist |
| `entity_kind` | `text` | PK | — | NO | — | ค่าตาม allowlist |
| `source_id` | `text` | PK | — | NO | — | ค่าตาม allowlist |
| `target_id` | `uuid` | — | — | NO | — | 00000000-0000-4000-8000-000000000001 |
| `source_digest` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `mapped_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |

## `device_credential`

**Module / Phase** Deferred · Deferred  
**หน้าที่และ lifecycle** Enroll/rotate/revoke; private key stays on device  
**Unique / Check / Index** U(key_fingerprint); I(device_id); U(id,device_id)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `device_id` | `uuid` | — | `computer_device(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `public_key` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `key_fingerprint` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `expires_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `revoked_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |

## `biometric_verification`

**Module / Phase** Deferred · Deferred  
**หน้าที่และ lifecycle** Result only proposed; templates outside core, separate approval  
**Unique / Check / Index** I(attempt_id,occurred_at); scope and retention per policy

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `account_id` | `uuid` | — | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `attempt_id` | `uuid` | — | `exam_attempt(id)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `result` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `policy_ref` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `consent_ref` | `text` | — | — | YES | NULL | ค่าตาม allowlist |
| `occurred_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |

## `authority_delegation`

**Module / Phase** Authority · Deferred  
**หน้าที่และ lifecycle** One writer, signed package, handoff/fence/audit. Window expiry cannot prove old node fenced  
**Unique / Check / Index** U(exam_id,epoch,node_id); partial U(exam_id) for live delegation; CHECK valid_until>valid_from; epoch>0

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `exam_id` | `uuid` | PK | `exam(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `epoch` | `bigint` | PK | — | NO | — | 1 |
| `node_id` | `uuid` | — | `exam_node(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `package_digest` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `valid_from` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `valid_until` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `revoked_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |
| `fenced_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |
| `proof_ref` | `text` | — | — | YES | NULL | ค่าตาม allowlist |

## `resource_reservation`

**Module / Phase** Authority · Initial  
**หน้าที่และ lifecycle** Canonical lock/coverage claims for scheduled occupancy and actual adjustments. No claims from completion grace/reopen  
**Unique / Check / Index** EXCLUDE GiST kind=,resource_key=,time_span&&,exam_id<> when active; kind row/seat/device; nonempty half-open range; I(exam_id)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `exam_id` | `uuid` | — | `exam(id,exam_room_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `exam_room_id` | `uuid` | — | `exam(id,exam_room_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `kind` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `resource_key` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `time_span` | `tstzrange` | — | — | NO | — | [2031-06-01T02:00Z,2031-06-01T05:00Z) |
| `released_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |

## `offline_exam_credential`

**Module / Phase** Authority · Deferred  
**หน้าที่และ lifecycle** Prepared scope, no raw credential/password DB copy. Stored refs for replay/audit  
**Unique / Check / Index** expires_at>issued_at; I(exam_id,account_id,expires_at); scope/purpose checked by local verification

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `exam_id` | `uuid` | — | `authority_delegation(exam_id,epoch,node_id)`, `exam_policy_version(id,exam_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `authority_epoch` | `bigint` | — | `authority_delegation(exam_id,epoch,node_id)` | NO | 1 เมื่อสร้าง | 1 |
| `node_id` | `uuid` | — | `authority_delegation(exam_id,epoch,node_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `account_id` | `uuid` | — | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `policy_version_id` | `uuid` | — | `exam_policy_version(id,exam_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `purpose` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `proof_key_fingerprint` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `issued_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `expires_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `revoked_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |

## `security_challenge`

**Module / Phase** Authority · Deferred  
**หน้าที่และ lifecycle** Scoped OIDC/password/offline/device proof challenge, single use by locked consume  
**Unique / Check / Index** U(nonce_digest); CHECK purpose/nullable-scope and expires_at>issued_at; I(expires_at)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `account_id` | `uuid` | — | `account(id)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `offline_credential_id` | `uuid` | — | `offline_exam_credential(id)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `device_credential_id` | `uuid` | — | `device_credential(id)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `purpose` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `nonce_digest` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `scope_digest` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `issued_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `expires_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `consumed_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |

## `attempt_session`

**Module / Phase** Admission · Initial  
**หน้าที่และ lifecycle** Exclusive exam authorization, tied to same account through both FK legs; rotate/revoke under locks  
**Unique / Check / Index** U(id,attempt_id); U(attempt_id,session_epoch); partial U(attempt_id) where not revoked; live console session required

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `attempt_id` | `uuid` | — | `exam_attempt(id,account_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `account_id` | `uuid` | — | `exam_attempt(id,account_id)`, `account_session(id,account_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `account_session_id` | `uuid` | — | `account_session(id,account_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `session_epoch` | `bigint` | — | — | NO | — | 1 |
| `issued_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `revoked_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |

## `upload_completion_policy`

**Module / Phase** Admission · Initial  
**หน้าที่และ lifecycle** Pinned immutable effective version. Exact remaining numeric defaults pending benchmark  
**Unique / Check / Index** U(exam_policy_version_id,version_no); U(id,exam_policy_version_id); CHECK 0<=window_seconds<=120 (initial publish=120); positive limits and retry_budget>=0

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `exam_policy_version_id` | `uuid` | — | `exam_policy_version(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `version_no` | `bigint` | — | — | NO | — | 1 |
| `window_seconds` | `smallint` | — | — | NO | — | 120 |
| `file_limit_bytes` | `bigint` | — | — | NO | — | 1 |
| `manifest_limit_bytes` | `bigint` | — | — | NO | — | 1 |
| `max_files` | `integer` | — | — | NO | — | 1 |
| `idle_timeout_seconds` | `integer` | — | — | NO | — | 1 |
| `total_transfer_seconds` | `integer` | — | — | NO | — | 1 |
| `max_concurrent` | `integer` | — | — | NO | — | 1 |
| `spool_limit_bytes` | `bigint` | — | — | NO | — | 1 |
| `retry_budget` | `integer` | — | — | NO | — | 1 |

## `submission_admission`

**Module / Phase** Admission · Initial  
**หน้าที่และ lifecycle** Immutable timing basis, D/C and manifest after durable proof; original cutoff on retry; B accepted only by eligible authority  
**Unique / Check / Index** U(id,attempt_id); U(attempt_id,manifest_version); partial U(attempt_id) in candidate/receiving/durable/finalizing; CHECK basis and grant nullability, scheduled cutoff=D+window, reopening window=0, proof/state pairing and admitted_at boundary; compare node and authority epoch under Exam lock; scoped policy+grant checks

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `attempt_id` | `uuid` | — | `exam_attempt(id,exam_id)`, `attempt_session(id,attempt_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `exam_id` | `uuid` | — | `exam_attempt(id,exam_id)`, `exam_policy_version(id,exam_id)`, `reopening_grant(id,exam_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `attempt_session_id` | `uuid` | — | `attempt_session(id,attempt_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `node_id` | `uuid` | — | `exam_node(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `authority_epoch` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |
| `exam_policy_version_id` | `uuid` | — | `exam_policy_version(id,exam_id)`, `upload_completion_policy(id,exam_policy_version_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `upload_policy_id` | `uuid` | — | `upload_completion_policy(id,exam_policy_version_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `basis` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `grant_id` | `uuid` | — | `reopening_grant(id,exam_id)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `effective_d` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `cutoff_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `window_seconds` | `smallint` | — | — | NO | — | 120 |
| `timing_version` | `bigint` | — | — | NO | 1 เมื่อสร้าง | 1 |
| `manifest_version` | `integer` | — | — | NO | — | 1 |
| `manifest_digest` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `observed_start_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `candidate_recorded_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `admitted_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |
| `admission_proof_digest` | `bytea` | — | — | YES | NULL | 32 bytes สมมติ |
| `state` | `text` | — | — | NO | — | ค่าตาม allowlist |

## `file_commitment`

**Module / Phase** Admission · Initial  
**หน้าที่และ lifecycle** Immutable manifest line. Lock staged generation before commitment. Compare persisted evidence and state under T14/T11  
**Unique / Check / Index** U(admission_id,upload_id,generation); expected_bytes>0; digest 32 bytes; origin_assurance unavailable/pending/verified; target acceptance requires approved trusted evidence

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `admission_id` | `uuid` | PK | `submission_admission(id,attempt_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `attempt_id` | `uuid` | — | `submission_admission(id,attempt_id)`, `staged_upload(id,attempt_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `upload_id` | `uuid` | PK | `staged_upload(id,attempt_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `generation` | `bigint` | — | — | NO | — | 1 |
| `question_no` | `integer` | — | — | NO | — | 1 |
| `original_name` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `submission_name` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `extension` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `expected_bytes` | `bigint` | — | — | NO | — | 1 |
| `expected_sha256` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `origin_assurance` | `text` | — | — | NO | — | ค่าตาม allowlist |

## `upload_part`

**Module / Phase** Admission · Initial  
**หน้าที่และ lifecycle** Persist exact range/digest and attach private durable receipt once only. No client replacement  
**Unique / Check / Index** U(admission_id,upload_id,byte_offset); positive byte_count, offset>=0, digest length; contiguous manifest coverage checked T14; immutable expectation

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `admission_id` | `uuid` | PK | `file_commitment(admission_id,upload_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `upload_id` | `uuid` | PK | `file_commitment(admission_id,upload_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `part_no` | `integer` | PK | — | NO | — | 1 |
| `byte_offset` | `bigint` | — | — | NO | — | 1 |
| `byte_count` | `bigint` | — | — | NO | — | 1 |
| `sha256` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `private_ref` | `text` | — | — | YES | NULL | ค่าตาม allowlist |
| `durable_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |

## `durable_upload_receipt`

**Module / Phase** Admission · Initial  
**หน้าที่และ lifecycle** Preserve original durable evidence. Sealed immutable ref recorded once after verify  
**Unique / Check / Index** CHECK complete_received_at<=durable_staged_at, 32-byte proof; cutoff checked transactionally T15 and T11

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `admission_id` | `uuid` | PK | `file_commitment(admission_id,upload_id,generation)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `upload_id` | `uuid` | PK | `file_commitment(admission_id,upload_id,generation)`, `stored_file(id,upload_id,generation)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `generation` | `bigint` | — | `file_commitment(admission_id,upload_id,generation)`, `stored_file(id,upload_id,generation)` | NO | — | 1 |
| `complete_received_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `durable_staged_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `stage_version` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `proof_digest` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `stored_file_id` | `uuid` | — | `stored_file(id,upload_id,generation)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |

## `accepted_receipt`

**Module / Phase** Admission · Initial  
**หน้าที่และ lifecycle** Atomic ledger row and decision time in T11. Report success only after durable commit. Offline signature/checkpoint evidence can be attached without rewriting decision time  
**Unique / Check / Index** U(revision_id); digest length; verified server proof appended once; I(accepted_at)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `admission_id` | `uuid` | PK | `submission_revision(id,admission_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `revision_id` | `uuid` | — | `submission_revision(id,admission_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `receipt_digest` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `recorded_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `accepted_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `authority_proof_ref` | `text` | — | — | YES | NULL | ค่าตาม allowlist |

## `file_provenance_evidence`

**Module / Phase** Evidence · Deferred  
**หน้าที่และ lifecycle** Historical evidence from approved provider. Authority verification binds exact snapshot and lineage. No raw keys  
**Unique / Check / Index** U(id,upload_id,generation); I(attempt_id,received_at); validated disposition and digest length

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `attempt_id` | `uuid` | — | `staged_upload(id,attempt_id)`, `attempt_device_binding(id,attempt_id,epoch)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `upload_id` | `uuid` | — | `staged_upload(id,attempt_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `generation` | `bigint` | — | — | NO | — | 1 |
| `binding_id` | `uuid` | — | `attempt_device_binding(id,attempt_id,epoch)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `binding_epoch` | `bigint` | — | `attempt_device_binding(id,attempt_id,epoch)` | NO | — | 1 |
| `observed_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `received_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `evidence_digest` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `evidence_ref` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `disposition` | `text` | — | — | NO | — | ค่าตาม allowlist |

## `file_recovery_authorization`

**Module / Phase** Evidence · Deferred  
**หน้าที่และ lifecycle** Single scoped approval and grant consumption. Retains source lineage and does not mint new deadline  
**Unique / Check / Index** CHECK source_binding_id<>destination_binding_id; I(attempt_id,expires_at); T18 validates provenance and original cutoff

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `attempt_id` | `uuid` | — | `attempt_device_binding(id,attempt_id,epoch)`, `attempt_device_binding(id,attempt_id)`, `staged_upload(id,attempt_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `source_binding_id` | `uuid` | — | `attempt_device_binding(id,attempt_id,epoch)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `source_epoch` | `bigint` | — | `attempt_device_binding(id,attempt_id,epoch)` | NO | — | 1 |
| `destination_binding_id` | `uuid` | — | `attempt_device_binding(id,attempt_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `upload_id` | `uuid` | — | `staged_upload(id,attempt_id)`, `file_provenance_evidence(id,upload_id,generation)`, `file_commitment(admission_id,upload_id,generation)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `generation` | `bigint` | — | `file_provenance_evidence(id,upload_id,generation)`, `file_commitment(admission_id,upload_id,generation)` | NO | — | 1 |
| `provenance_id` | `uuid` | — | `file_provenance_evidence(id,upload_id,generation)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `approved_by` | `uuid` | — | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `reason` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `expires_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `consumed_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |
| `admission_id` | `uuid` | — | `file_commitment(admission_id,upload_id,generation)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |

## `retention_policy_version`

**Module / Phase** Evidence · Initial  
**หน้าที่และ lifecycle** Institution controlled and versioned, applies by category. Duration not pre-set  
**Unique / Check / Index** U(category,version_no); duration_seconds null or >=0; null means manual decision/no automatic purge

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `category` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `version_no` | `bigint` | — | — | NO | — | 1 |
| `duration_seconds` | `bigint` | — | — | YES | NULL | 1 |
| `policy_ref` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `approved_by` | `uuid` | — | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `effective_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |

## `investigation_hold`

**Module / Phase** Evidence · Initial  
**หน้าที่และ lifecycle** Hold protects referenced evidence, manifests and applicable replicas/backups. Retain release audit  
**Unique / Check / Index** I(target_kind,target_ref) where active; released_at>=issued_at when present; typed target checked in application

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `target_kind` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `target_ref` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `authorized_by` | `uuid` | — | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `reason` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `issued_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `released_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |

## `retention_action`

**Module / Phase** Evidence · Initial  
**หน้าที่และ lifecycle** Approval → guarded tombstone/sealed-ref release → retryable physical purge → result/audit. Cannot bypass holds  
**Unique / Check / Index** I(stage,scheduled_at); partial U(target_kind,target_ref) for in-flight action; approved target scope validated T19

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `policy_version_id` | `uuid` | — | `retention_policy_version(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `target_kind` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `target_ref` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `authorized_by` | `uuid` | — | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `stage` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `scheduled_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `executed_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |

## `account_activation`

**Module / Phase** Identity · Initial  
**หน้าที่และ lifecycle** ต่ออายุด้วย revoke รายการก่อนหน้าและ audit · expire ตาม policy  
**Unique / Check / Index** U(token_digest); partial U(account_id) when unconsumed/unrevoked; 32-byte digest; expiry>issue; terminal states exclusive; I(expires_at)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `account_id` | `uuid` | — | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `issued_by` | `uuid` | — | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `token_digest` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `issued_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `expires_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `consumed_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |
| `revoked_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |

## `password_recovery`

**Module / Phase** Identity · Initial  
**หน้าที่และ lifecycle** ต่ออายุด้วย revoke รายการก่อนหน้าและ audit · expire ตาม policy  
**Unique / Check / Index** U(token_digest); partial U(account_id) when unconsumed/unrevoked; 32-byte digest; expiry>issue; terminal states exclusive; I(expires_at)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `account_id` | `uuid` | — | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `issued_by` | `uuid` | — | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `token_digest` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `issued_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `expires_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `consumed_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |
| `revoked_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |

## `bootstrap_installation`

**Module / Phase** Identity · Initial  
**หน้าที่และ lifecycle** Append once, retain marker on restore  
**Unique / Check / Index** singleton=1; U(admin_account_id); all bootstrap writes atomic

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `singleton` | `smallint` | PK | — | NO | — | 1 |
| `admin_account_id` | `uuid` | — | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `created_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |

## `auth_rate_bucket`

**Module / Phase** Identity · Initial  
**หน้าที่และ lifecycle** ล้างเฉพาะ counters ที่หมดอายุ  
**Unique / Check / Index** failures>=0; I(expires_at); key scoped HMAC digest

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `bucket_key` | `bytea` | PK | — | NO | — | 32 bytes สมมติ |
| `window_start` | `timestamptz` | PK | — | NO | — | 2031-06-01T02:00:00Z |
| `failures` | `integer` | — | — | NO | — | 1 |
| `expires_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |

## `room_unused_position`

**Module / Phase** Exam · Initial  
**หน้าที่และ lifecycle** Admin updates audited; unclassified gap distinct  
**Unique / Check / Index** positive coordinates; kind aisle/unused; TX enforces unique position vs seats and within envelope

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `exam_room_id` | `uuid` | PK | `exam_room(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `row_no` | `integer` | PK | — | NO | — | 1 |
| `column_no` | `integer` | PK | — | NO | — | 1 |
| `kind` | `text` | — | — | NO | — | ค่าตาม allowlist |

## `seat_movement`

**Module / Phase** Exam · Initial  
**หน้าที่และ lifecycle** Append atomically with assignment projection and audit  
**Unique / Check / Index** from<>to; reason nonempty; I(exam_id,student_id,occurred_at)

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `exam_id` | `uuid` | — | `exam(id,exam_room_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `exam_room_id` | `uuid` | — | `exam(id,exam_room_id)`, `seat(id,exam_room_id)`, `seat(id,exam_room_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `student_id` | `uuid` | — | `student_profile(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `from_seat_id` | `uuid` | — | `seat(id,exam_room_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `to_seat_id` | `uuid` | — | `seat(id,exam_room_id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `actor_account_id` | `uuid` | — | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `reason` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `occurred_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |

## `import_batch`

**Module / Phase** Catalog · Initial  
**หน้าที่และ lifecycle** Preview expires; reduce PII after commit per policy  
**Unique / Check / Index** I(actor_account_id,expires_at); bounded rows; same snapshot and actor at commit

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `actor_account_id` | `uuid` | — | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `kind` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `input_digest` | `bytea` | — | — | NO | — | 32 bytes สมมติ |
| `normalized_rows` | `jsonb` | — | — | NO | — | {} |
| `dependency_versions` | `jsonb` | — | — | NO | — | {} |
| `state` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `expires_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `committed_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |

## `export_job`

**Module / Phase** Storage · Initial  
**หน้าที่และ lifecycle** Private export; repeat authz on status/download  
**Unique / Check / Index** I(actor_account_id,expires_at); require Exam for answer export; ensure approved revision scope

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `actor_account_id` | `uuid` | — | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `exam_id` | `uuid` | — | `exam(id)` | YES | NULL | 00000000-0000-4000-8000-000000000001 |
| `kind` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `revision_scope` | `jsonb` | — | — | NO | — | {} |
| `object_key` | `text` | — | — | YES | NULL | ค่าตาม allowlist |
| `expires_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |
| `state` | `text` | — | — | NO | — | ค่าตาม allowlist |

## `commitment_origin_verification`

**Module / Phase** Evidence · Deferred  
**หน้าที่และ lifecycle** Append verified trusted provider evidence before acceptance  
**Unique / Check / Index** I(provenance_id); validate same Attempt and exact snapshot under lock

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `admission_id` | `uuid` | PK | `file_commitment(admission_id,upload_id,generation)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `upload_id` | `uuid` | PK | `file_commitment(admission_id,upload_id,generation)`, `file_provenance_evidence(id,upload_id,generation)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `generation` | `bigint` | — | `file_commitment(admission_id,upload_id,generation)`, `file_provenance_evidence(id,upload_id,generation)` | NO | — | 1 |
| `provenance_id` | `uuid` | — | `file_provenance_evidence(id,upload_id,generation)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `verified_at` | `timestamptz` | — | — | NO | — | 2031-06-01T02:00:00Z |

## `biometric_identity`

**Module / Phase** Deferred · Deferred  
**หน้าที่และ lifecycle** Disabled initially; revoke and retain evidence per approved policy  
**Unique / Check / Index** one active enrollment per account; allowed not_enrolled/enrolled/revoked; verifier_ref+consent for enrolled; no template in core DB

| Attribute | Type | PK | FK / referenced key | Nullable | Default | ตัวอย่าง |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `uuid` | PK | — | NO | UUID จาก service | 00000000-0000-4000-8000-000000000001 |
| `account_id` | `uuid` | — | `account(id)` | NO | — | 00000000-0000-4000-8000-000000000001 |
| `enrollment_state` | `text` | — | — | NO | — | ค่าตาม allowlist |
| `verifier_ref` | `text` | — | — | YES | NULL | ค่าตาม allowlist |
| `consent_ref` | `text` | — | — | YES | NULL | ค่าตาม allowlist |
| `enrolled_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |
| `revoked_at` | `timestamptz` | — | — | YES | NULL | 2031-06-01T02:00:00Z |

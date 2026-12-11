# PostgreSQL 17 · Relational Model V6

ใช้ schema securelab และ separation role เดิมเป็นฐาน. UUID domain IDs immutable. Version/ETag เป็น optimistic precondition สำหรับ Human UI. Normalize staff/Student Code ตาม service. Approval of proposed model precedes migrations.

| Scope | Tables | FK constraints | Notes |
| --- | ---: | ---: | --- |
| Actual WP21 domain | 0 | 0 | Historical runtime and 0001 marker only |
| Actual deployment infra | 1 | 0 | securelab.alembic_version; test-only objects excluded |
| V6 initial candidate | 62 | 103 | รวม application supporting เช่น journal/idempotency/jobs, scope บางส่วนยังมี owner gate |
| Deferred additions | 13 | 28 | FK count ของตาราง deferred รวม link ไป initial |
| V6 proposed domain and support total | 75 | 131 | Composite นับหนึ่ง FK, Alembic marker แยก |

### Database invariants

- Master bindings nullable. Account activation ตรวจ uniqueness ของ normalized email ข้าม role, exact profile & role และ matching active Master. Provision ใช้ constraint และ normalized identity lock ก่อนสร้าง/ผูก account. Master status แยกจาก Credential/Account states. Archive อ้าง FK RESTRICT. ค่า email เดิมบน account ที่ผูกแล้วแก้ได้เฉพาะ workflow พิสูจน์ตัวตนและเปลี่ยนอย่าง atomic.
- Admission Year stored as BE; canonical clock in Asia/Bangkok (มิ.ย./ธ.ค./เม.ย.). Course term unique ต่อ Course/year/semester. Lock course/period สำหรับ allocations, cohort intersection, overrides, moves และฝัง snapshot ก่อนเกิดผลกับรอบสอบที่เริ่มแล้ว. Version policy JSON schema immutable หลังมี attempt/activity. FK แบบ composite ยึด identity ที่จำเป็นต่อ historical scope.
- Room envelope และ unused/aisle เป็นข้อมูลจริงที่ editable ภายใต้ lock ของ Room. Check coordinate scope และ readiness ผ่าน Service TX เมื่อ constraints ข้าม relation. Seat/Device code และ binding มี uniqueness. เก็บ references แม้ retired. แยก half-open occupancy [start,end) ใน reservation ออกจาก control deadlines ที่ inclusive/exclusive ตาม BP06. Postgres exclusion บน room+time+row และ claims row/seat/device ป้องกันหลุดเมื่อขยายเวลาหรือ move. ติดตั้ง btree_gist ผ่าน migrator policy หลังอนุมัติ. Composite checks ใช้ FK หรือ transactional guard สำหรับ cross-row rules.
- Exam.scope = Section; frozen membership พร้อม ordered stable IDs. Room/Seat Projection บันทึกใน transaction เดียวกับ Exam. Initial authority registry มีหนึ่ง Central ที่ provision เป็น infrastructure configuration เท่านั้น. No sample Exam Node credentials.
- Attempt one per Exam/Student. AttemptSession เป็น exclusive current slot ที่ผูก AccountSession. ผังสอบเป็น operational record. Device Credential และ attempt bindings ยัง Deferred.
- UploadId/generation immutable evidence. Checks positive sizes, SHA-256 byte length, uniqueness per generation. No unique extension-only slot ใน transport/manifest. Conditional replacement rule อยู่ที่ pinned policy. Submission entry references scoped committed file. Current Revision derived as latest successful revision ordinal. Grade pin เป็น contract พิเศษเมื่อ grading integration ได้อนุมัติ.
- Audit append under restricted role; retention policies/holds are versioned and do not enable scheduled deletion until approved. Every sensitive association is redacted in read models, privilege scoped.

[PostgreSQL 17 constraints](https://www.postgresql.org/docs/17/ddl-constraints.html) · [Range types](https://www.postgresql.org/docs/17/rangetypes.html) · [Dictionary](05_DATA_DICTIONARY.md) · [Transaction Matrix](12_TRANSACTION_CONCURRENCY_MATRIX.md).

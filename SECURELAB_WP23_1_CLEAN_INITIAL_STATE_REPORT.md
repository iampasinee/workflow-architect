# SecureLab WP23.1 · Clean Initial State

ตรวจ Docker context desktop-linux. App project securelab-wp23-app-24bc91e7 ใช้ PostgreSQL securelab_v6_clean_24bc91e7 บน db:5432 ใน private network และ API 127.0.0.1:28083. App volume ใช้ securelab-wp23-app-24bc91e7_pgdata เดิม. Disposable project securelab-wp23-test-24bc91e7 ใช้คนละ database และ volume, API 127.0.0.1:28084 และเปิด DB test เฉพาะ 127.0.0.1:25434.

ตรวจ revision 0002_wp23 และ 10 domain tables เทียบกับ WP23. Migration marker อยู่แยกจากจำนวน domain tables. ระบบตรวจ names, UUID mappings, parents, room codes, statuses และ Audit Hash Chain. ผล verify-only Reference ไม่ต้อง insert รายการเพิ่ม. Clean app ไม่มี Student, Teacher, Section, Exam, Layout, Seat, Computer หรือ Submission tables.

| ข้อมูล | ก่อน commissioning | ประเภท |
| --- | ---: | --- |
| Faculty / Department / Major | 1 / 1 / 5 | APPROVED_REFERENCE_DATA |
| Floor / Physical Room | 1 / 7 | APPROVED_REFERENCE_DATA |
| Account / Admin Profile / Password Credential / Bootstrap Installation | 0 / 0 / 0 / 0 | ACTUAL_OPERATIONAL_DATA เมื่อ commissioning สำเร็จ |
| AuditEvent | 2 | SYSTEM_METADATA · seed_academic และ seed_physical_rooms |

อ้างอิง D02 มี IT, ITI, INE, INET และ ITT ตาม approved canonical names. D03 ใช้ Floor 4 กับ B4-01A, B4-01B, B4-08, B4-09, B4-11, B4-13 และ B4-16. เก็บ approved UUIDs, schema, existing volumes และ legitimate audit history. สถานะหลังการตรวจอยู่ใน [Final Commissioning Report](SECURELAB_WP23_1_FINAL_COMMISSIONING_REPORT.md).

[Topology](docs/verification/wp23_1/topology.json) · [Before snapshot](docs/verification/wp23_1/app-before.json).

## หลัง commissioning

ยืนยัน Account, Admin Profile, Password Credential และ Bootstrap Installation อย่างละ 1 รายการ. Approved references ครบ 15 รายการและ AuditEvents เพิ่มจาก 2 เป็น 3 ด้วย bootstrap event เพียงรายการเดียว. หมวด operational record มีเฉพาะ Admin ที่ Owner อนุมัติ. Schema และ revision เดิม. [หลักฐานอ่านกลับ](docs/verification/wp23_1/app-latest.json).

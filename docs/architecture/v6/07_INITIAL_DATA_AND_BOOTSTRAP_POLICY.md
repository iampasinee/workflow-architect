# Clean Initial Data และ First Admin Bootstrap

### Initialization policy

ฐานใหม่หลัง schema migrations มี empty operational collections. Reference seed แบบ explicit CLI สร้างเฉพาะ approved reference version และ stable identity mapping หลัง owner อนุมัติ D02/D03. เช็ก manifest checksum และรุ่นก่อนเขียน. ใช้ canonical fixed keys และ alias จาก prototype ที่ยืนยันได้. หาก record มีข้อมูลที่แก้แล้ว ให้แสดง conflict และหยุดเพื่อ review. Idempotent dry run แสดง counts/IDs; confirm tx creates missing approved records only. ใช้ fixture แยก.

| Proposed references | Records และรายละเอียด |
| --- | --- |
| Faculty / Department | คณะเทคโนโลยีและการจัดการอุตสาหกรรม → IT ภาควิชาเทคโนโลยีสารสนเทศ |
| Major ใน IT | IT, ITI, ITT ชื่อสาขาวิชาเทคโนโลยีสารสนเทศ และ INE, INET ชื่อสาขาวิชาวิศวกรรมสารสนเทศและเครือข่าย |
| Physical Room | Floor 4 และ B4-01A, B4-01B, B4-08, B4-09, B4-11, B4-13, B4-16; no seats/devices until Admin supplies surveyed layout and registers inventory |
| Optional Exam Room projection | unconfigured ขนาด NULL ทั้งคู่ และ ready count 0. ป้องกัน publication จน readiness/capacity/availability มีหลักฐานเพียงพอ |

ไม่มี Student, Teacher, extra Admin, mock users, Course, plan, Section, Group หรือ membership, draft, Exam, reservation, assignment, Attempt, timing, grant, file, submission, mock violation หรือ historical demo audit. ไม่มีการ seed ซ้ำโดย startup/login/reload. Audit ที่เกิดจริงจาก initialization มี actor/provenance ของคำสั่งจริง.

### Proposed CLI interface

securelab-admin bootstrap --environment clean-init --email <university-admin-email> --admin-code <code> --name <name> --check และคำสั่งเดิมพร้อม --apply เพื่อ future authorized environment. Password อ่านจาก no-echo terminal พร้อม confirmation หรือ mounted secret โดย operator approval. ห้าม command-line password, env dump, stdout credential. OTP/initial password จริงยังไม่มีใน V6. คำสั่งเฉพาะ infra operator ไม่มี public route.

Preflight ตรวจ environment marker, exact DSN identity และ migrator revision, distinct application namespace, no demo/test flags. Lock singleton/bootstrap advisory key; ถ้า marker มี ตรวจ binding และรายงาน already_initialized โดยไม่แก้ password; ถ้ามี Admin/Account ขัดเงื่อนไขแต่ marker หาย ให้ halt. เมื่อว่างจริง validate staff exact domain และ normalized uniqueness; hash Argon2id; single TX สร้าง Account/AdminProfile/Credential/BootstrapMarker/Audit. Failure abort ทั้งชุด. Protect last active provisioning Admin. Restore preserves marker. จัดการ additional Admin ผ่าน authorized provisioning.

### Environment boundaries

| Environment | DB / secrets / storage | Data policy |
| --- | --- | --- |
| Prototype | Vite และ browser scope แยก, ไม่มี DB | Existing synthetic fixture; controlled contexts for regression |
| WP21 dev preserved | securelab_wp21_development + existing volume/roles | คง foundation, ไม่ใช้เป็น clean target |
| Backend dev new | securelab_v6_development, isolated secrets and private root | Synth fixtures only when explicitly enabled against DEV marker |
| CI/test | securelab_v6_test_<run> หรือ per-run schema บน test instance, random isolated users and object prefix | Explicit fixtures, guards refuse non-test marker and missing run namespace |
| Clean init | securelab_v6_clean_<instance>, distinct DSN/role/storage | Empty + approved reference + approved bootstrap |
| Deployment proposed | institution-provisioned private DB, independent service role/KMS and object namespace | No dev passwords/test seeds/mock auth; startup refuses contradictory mode |

Owner อนุมัติ exact target, DSN fingerprint, storage path, backup/restore and secret channel ก่อน apply. ไม่มีการหยุด/ลบ WP21 volume. เชื่อมต่อ real app ไม่พร้อมให้แสดง unavailable พร้อม retry ใช้ browser data ได้เฉพาะ prototype origin/mode.

### Proposed reference aliases

Academic aliases from the verified prototype catalog are faculty-001 → Faculty, department_it → IT Department, prog_002 → IT, program_iti → ITI, program_ine → INE, program_inet → INET และ program_itt → ITT. Freeze approved reference UUIDs in a versioned manifest keyed by these stable aliases. Use floor_fixed_4 only as the reference alias for floor 4. For rooms use floor + approved room code as the manifest key because B4-01A/B may reuse historical LAB IDs after prototype migration. Do not treat prototype device/seat IDs or the room migration as surveyed data.

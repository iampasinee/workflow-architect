# SecureLab WP23 · Clean Database and Bootstrap Report

10 ธันวาคม 2569 · Clean database securelab_v6_clean_24bc91e7 ผ่าน migration ถึง 0002_wp23 หลัง Backend suite สองรอบผ่านบน disposable test. API readiness ที่ 127.0.0.1:28083 ตอบ 200. PostgreSQL app อยู่ที่ db:5432 ภายใน Compose network โดยไม่มี published host port.

| Record | ก่อน seed | หลัง seed ครั้งแรก | เพิ่มเมื่อ seed ซ้ำ |
| --- | ---: | ---: | ---: |
| Faculty | 0 | 1 | 0 |
| Department | 0 | 1 | 0 |
| Major | 0 | 5 | 0 |
| Floor | 0 | 1 | 0 |
| Physical Room | 0 | 7 | 0 |
| AuditEvent | 0 | 2 | 0 |
| Account, Admin Profile, Password Credential, Bootstrap Installation | 0 ทุกตาราง | 0 ทุกตาราง | 0 |

D02 ใช้คณะและภาควิชาที่อนุมัติพร้อม IT, ITI, INE, INET และ ITT. Faculty ใช้ alias faculty-001 เป็น code เพราะ manifest มี alias นี้และไม่มี institutional code แยก. D03 ใช้ Floor 4 และ B4-01A, B4-01B, B4-08, B4-09, B4-11, B4-13, B4-16. กำหนด UUIDv5 แบบ deterministic จาก approved aliases. Seed รันใน transaction เดียวและตรวจทั้ง stable ID และ natural key. หากข้อมูลที่มีอยู่ขัดกันจะ abort โดยรักษาข้อมูลเดิม. Audit events เป็นหลักฐานการ insert จริง 7 academic records และ 8 room records. ตรวจ SHA-256 chain หลัง seed ซ้ำแล้วผ่าน.

## Synthetic Bootstrap

- PostgreSQL disposable test ยืนยัน rollback เมื่อ audit append ล้มเหลว และ concurrent bootstrap บนสอง connections สร้าง Account สำเร็จเพียงหนึ่งรายการ.
- ยืนยัน Account กับ Admin Profile และ marker อ้างถึง ID เดียวกัน บัญชี active มี provisioning capability, Argon2id verification ผ่าน และ repeat bootstrap รักษา hash เดิม. PostgreSQL ปฏิเสธการถอด capability ของ last provisioning Admin.
- Restart test สร้าง DB container ใหม่โดยใช้ test volume เดิม แล้วอ่านข้อมูล seed, credential reference, marker และ chain ได้ครบ.
- CLI unit test ยืนยัน non-interactive rejection ก่อน prompt. Docker Linux PTY test แยก network และใช้ test double สำหรับ DB ยืนยันว่า getpass ซ่อนทั้ง password และ confirmation. PostgreSQL integration ทดสอบการเขียนจริงแยกจาก terminal probe.
- Audit tests ยืนยันว่า chain verification ตรวจ altered และ reordered events และ trigger ปฏิเสธ UPDATE และ DELETE. กลไกตรวจจาก genesis ที่เก็บในโค้ด. การตรวจ tail truncation หรือการ rewrite ทั้ง chain โดย privileged owner ต้องใช้ external checkpoint ซึ่งยังไม่มี.

## Actual commissioning

CLI check ยืนยัน bootstrapped: false ใน Clean Application. ผู้รับผิดชอบคือ SecureLab Project Owner หรือ Authorized System Operator. ผล synthetic tests ยืนยันความพร้อมของกลไก. ผล commissioning จริงยังรอผู้รับผิดชอบป้อนข้อมูลใน Terminal และยืนยันว่า check แสดง bootstrapped: true พร้อมผล verify-audit.

[หลักฐานแอป](docs/verification/wp23/app-runtime.json) · [PTY verification](docs/verification/wp23/cli-tty-evidence.txt) · [Operator Guide](SECURELAB_WP23_BOOTSTRAP_OPERATOR_GUIDE.md).

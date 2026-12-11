# SecureLab WP23 · Environment Manifest

10 ธันวาคม 2569 · Owner อนุมัติ exact targets แล้ว · Docker context desktop-linux

| รายการ | Clean application development | Disposable test |
| --- | --- | --- |
| Compose project | securelab-wp23-app-24bc91e7 | securelab-wp23-test-24bc91e7 |
| PostgreSQL DB | securelab_v6_clean_24bc91e7 | securelab_v6_test_wp23_24bc91e7 |
| DB bind | db:5432 บน network ภายใน | db:5432 ภายใน และ 127.0.0.1:25434 สำหรับ test runner |
| API bind | 127.0.0.1:28083 | 127.0.0.1:28084 |
| Named volume | securelab-wp23-app-24bc91e7_pgdata | securelab-wp23-test-24bc91e7_pgdata |
| Networks | securelab-wp23-app-24bc91e7_database, securelab-wp23-app-24bc91e7_loopback_api | securelab-wp23-test-24bc91e7_database, securelab-wp23-test-24bc91e7_loopback_api, securelab-wp23-test-24bc91e7_test_access |
| DB roles per cluster | securelab_bootstrap, securelab_migrator, securelab_runtime | ชื่อ role เดียวกันภายใน cluster แยก และใช้ secret คนละชุด |
| Local namespace | %TEMP%\securelab-wp23-24bc91e7\app | %TEMP%\securelab-wp23-24bc91e7\test |
| Secret references | app\secrets\bootstrap.password, migration.password, runtime.password | test\secrets\bootstrap.password, migration.password, runtime.password |
| File storage | app\private-files สงวนสำหรับอนาคต ไม่มี mount ใน WP23 | test\pytest-tmp และ test\private-files แยกเฉพาะ fixture |
| Image | securelab-wp23-foundation:24bc91e7 · ตรวจ digest, runtime source และ dependency lock ก่อนเริ่มบริการ | Image เดียวกันเมื่อทดสอบ revision เดียวกัน |
| Schema/revision | securelab, 0001_foundation → 0002_wp23 | schema เดียวกัน เพิ่ม wp21_test_fixture เฉพาะ test guards; upgrade และ downgrade/re-upgrade เฉพาะ test |

Docker Engine 29.8.0 / Compose v5.5.1 ตอบสนอง ตรวจชื่อ project, container, volume และ network ที่เสนอแล้วไม่มีชื่อชน และไม่พบ listener บนพอร์ต 25434, 28083, 28084. พบ volume เดิม securelab-wp21-dev-b886a28c_pgdata และ securelab-wp21-qual-c97038be_pgdata จาก inventory โดยไม่เปิดอ่านข้อมูลภายใน. ไม่ใช้ target เดิมใดเป็น WP23.

ทดสอบ docker --context desktop-linux compose -p <target> --env-file <preview-env> -f backend/compose.yaml [ -f backend/compose.test.yaml ] -f <topology-preview> config --quiet และ config --format json. ทั้งสอง target ผ่าน exit 0. Preview อยู่ใต้ %TEMP%\securelab-wp23-24bc91e7 และมีเพียง environment values ที่ไม่เป็นความลับกับ secret references. runtime overlay ใช้ backend/compose.wp23.yaml และ app.env หรือ test.env ภายใน namespace เดียวกัน. MigrationSettings และ bootstrap script ตรวจ exact database identities. Disposable pytest harness ต้องใช้ test profile และยืนยัน test fixture schema บน server.

ก่อน start ให้ตรวจ inventory/port อีกครั้ง ตรวจ image bytes/digest, startup plan และ exact cluster, role, database name, test fixture/schema guard. แยก application identities และ secret files จาก test. เก็บ Frontend browser storage, old containers, images และ volumes เดิม. ห้ามใช้ application DB ใน disposable harness.

[หลักฐาน preflight](docs/verification/wp23/preflight.json) · [Owner decisions](SECURELAB_WP23_INITIAL_DATA_DECISION_MANIFEST.md).

## ผลตรวจ runtime

ตรวจ Compose dry run, image source hashes และ lock ก่อน start. รัน disposable test ก่อน แล้วจึง initialize clean app หลัง Backend 43/43 ผ่านสองรอบ. App DBA identity ที่ตรวจคือ securelab_v6_clean_24bc91e7 / securelab_migrator โดยไม่มี test fixture schema. Test DBA identity ใช้ securelab_v6_test_wp23_24bc91e7 / securelab_migrator พร้อม wp21_test_fixture. Compose overlay app ไม่มี published DB port. ทดสอบและหยุดเฉพาะ WP23 test services โดยเก็บ volume เดิม. App services พร้อมให้ owner ทำ commissioning. WP21/WP22 volume metadata ตรงกับก่อนเริ่ม.

[Image provenance](docs/verification/wp23/image-provenance.json) · [Isolation](docs/verification/wp23/isolation-and-fingerprints.json).

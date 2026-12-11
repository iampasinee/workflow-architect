# SecureLab WP22 · Environment Manifest

สถานะ 9 ธันวาคม 2569 · owner ยืนยัน exact targets · runtime verification ผ่านและหยุดบริการแล้ว

| รายการ | ค่าเป้าหมาย |
| --- | --- |
| Docker context | desktop-linux บน Docker Desktop |
| Compose project | securelab-wp21-qual-c97038be · ใช้ prefix ที่ lifecycle test harness ยอมรับ |
| PostgreSQL DB | securelab_wp21_test ใน PostgreSQL instance ของ project นี้ |
| PostgreSQL address | db:5432 ภายใน Compose · 127.0.0.1:25432 สำหรับ integration tests |
| API address | 127.0.0.1:28081 → container 8000 |
| Volume | securelab-wp21-qual-c97038be_pgdata → /var/lib/postgresql/data |
| Networks | securelab-wp21-qual-c97038be_database (internal), securelab-wp21-qual-c97038be_loopback_api, securelab-wp21-qual-c97038be_test_access |
| Database roles | securelab_bootstrap, securelab_migrator, securelab_runtime ภายใน cluster เป้าหมายเท่านั้น |
| Temp namespace | C:\Users\pasinee\AppData\Local\Temp\securelab-wp22-qual-c97038be ภายใต้ user ปัจจุบัน · compose.env, secrets และ pytest-tmp เป็นขอบเขตแยก |
| Secret references | secrets/bootstrap.password, secrets/migration.password, secrets/runtime.password ใน temp namespace สร้างหลังอนุมัติเท่านั้น |
| PostgreSQL image | postgres:17.12-bookworm@sha256:1eff563f6c868b9b433566e9f3cf6e5c79fbd3b95bf70ec7277d376cdbfc50d7 |
| Backend image | securelab-wp21-foundation:dev ที่มีอยู่ ใช้ --no-build เพื่อรักษา shared tag หากต้องสร้าง image จะจัด namespace แยกและยืนยัน target เพิ่มก่อนใช้ |
| Objects | securelab.alembic_version, 0001_foundation; wp21_test_fixture สำหรับ synthetic objects ที่ suite ดูแลเท่านั้น; PostgreSQL system objects ตามปกติ |
| Preservation | ห้ามใช้ volume เดิม securelab-wp21-dev-b886a28c_pgdata หรือ browser/file storage จริง ไม่มี object-storage mount ใน foundation |

ชื่อ DB ภายใน cluster คงตาม guard ของ WP21 ความเป็นอิสระมาจาก cluster, namespace, network, volume, ports และ secrets ที่แยก ข้ออนุมัติครอบคลุมเฉพาะ instance นี้

## Static dry run

ใช้ dotenv แยกที่ path ข้างต้น กำหนด WP21_PROFILE=test, WP21_API_PORT=28081, WP21_TEST_DB_PORT=25432 และ WP21_EXPOSE_DOCS=false. ทดสอบ Compose config --quiet และ config --format json ได้ exit 0. ตรวจ rendered project, volume, database, network และ loopback. DB mount มี named volume ใหม่กับ role-init script แบบ read-only. ไม่พบ listener ที่พอร์ต 25432 หรือ 28081 ณ เวลาตรวจ. อ่าน guards และ marker จาก repository. Docker CLI 29.8.0, Compose v5.5.1, Python 3.12.13 ผ่าน uv และ 3.14 host, uv 0.11.27.

Docker Desktop status อ่านไม่ได้และ Engine named pipe ไม่ตอบ จึงตรวจชื่อจริงของ volume เดิมและยืนยันว่าไม่มีชื่อชนใน Engine ไม่ได้. ต้องรัน inventory และ dry run รอบสุดท้ายเมื่อ Engine พร้อม หาก scope หรือ target เปลี่ยนต้องขอ confirmation ใหม่ก่อนเริ่ม.

## คำสั่งหลังผ่าน approval และ inventory

กำหนด PowerShell array สำหรับทุก Compose command

~~~powershell
$wp22 = 'C:\Users\pasinee\AppData\Local\Temp\securelab-wp22-qual-c97038be'
$wp22Project = 'securelab-wp21-qual-c97038be'
$wp22Compose = @('--project-name', $wp22Project, '--env-file', "$wp22\compose.env", '-f', 'backend/compose.yaml', '-f', 'backend/compose.test.yaml')
docker --context desktop-linux compose ls -a
docker --context desktop-linux ps -a
docker --context desktop-linux volume ls
docker --context desktop-linux network ls
docker --context desktop-linux volume inspect securelab-wp21-dev-b886a28c_pgdata --format '{{.Name}}'
docker --context desktop-linux compose @wp22Compose config --quiet
docker --context desktop-linux compose @wp22Compose --dry-run up -d --no-build --wait api
py -3 backend/scripts/create_dev_secrets.py "$wp22\secrets"
docker --context desktop-linux compose @wp22Compose up -d --no-build --wait api
docker --context desktop-linux compose @wp22Compose ps --all
docker --context desktop-linux compose @wp22Compose run --rm --no-deps migrate alembic current
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:28081/health/live
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:28081/health/ready
~~~

ใช้ full suite จาก backend ด้วย uv run --locked pytest -q -s --basetemp "$wp22\pytest-tmp" สองครั้ง ระบุ project/env ที่ยืนยันแล้วและตั้ง SECURELAB_ENVIRONMENT=test, host 127.0.0.1, port 25432, password-file paths, SECURELAB_WP21_RUN_DB_TESTS=1, SECURELAB_WP21_RUN_RUNTIME_TESTS=1, SECURELAB_WP21_TEST_PROJECT และ SECURELAB_WP21_TEST_ENV_FILE. ยืนยัน Docker context ของ subprocess ด้วย DOCKER_CONTEXT=desktop-linux. Suite จะหยุดและ recreate DB/API ของ project นี้เพื่อ recovery test. ก่อนจบใช้ docker --context desktop-linux compose @wp22Compose stop api db และเก็บ volume. รัน Frontend regression ใน Chromium isolated โดยใช้ dedicated port เดิม.


## Actual execution

Runtime inventory ยืนยัน Engine พร้อม เป้าหมายไม่มีชื่อชน พอร์ตว่าง และพบ historical volume. ใช้ runtime dry-run แบบ --no-start --no-build ก่อนเริ่มจริง และใช้ image ID จาก [Image baseline evidence](docs/verification/wp22/image-baseline.json). รายงาน preflight ยังคงบันทึกช่วงแรกที่ Engine ไม่พร้อม. เมื่อปิดงานพบ volume ทั้งสองยังอยู่และไม่มี target port listener. [Closure](SECURELAB_WP22_CLOSURE_REPORT.md).

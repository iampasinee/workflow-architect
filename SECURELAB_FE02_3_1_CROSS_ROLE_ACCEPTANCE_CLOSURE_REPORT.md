# SecureLab FE-02.3.1 · Cross-role Logic Acceptance Closure

6 ธันวาคม 2569 · Frontend prototype · Backend ON_HOLD

## ขอบเขตและ baseline

ผลก่อนแก้ตรงกับ FE-02.3 คือ Domain 274/274, Chromium 92/92 สองรอบ, 11/20 สถานการณ์ PASS และ 9/20 PARTIAL. ตรวจ AGENTS, README, package scripts, FE-02 progress, รายงาน Audit/Ownership/Test/Correction/Acceptance ของ FE-02.3, FE-01.8A/B, FE-02.1/2 และ V4.1 โดยเฉพาะ BP09/ADR-16 กับ BP06A. ตรวจ AppContext, Room State, reservation, Section roster, seat repair, login, Student Rules, Teacher Repository และ IndexedDB staging. คงรายงานเดิมไว้เป็นหลักฐาน.

ทั้งเก้าสถานการณ์ค้างถูกทดสอบด้วย UI จริงบน stable IDs เดียวกันตลอด chain ครอบคลุม Course และ Co-Teacher, roster เพิ่ม/ลดและเกินความจุ, explicit subset, irregular Room, การจองของ Teacher สองคน, reference guards, ผลต่อ Admin/Student ของการปรับพื้นที่ และการเก็บประวัติหลัง Student ส่งไฟล์จริง. ดูขั้นตอนและผลรายข้อใน [Scenario evidence matrix](SECURELAB_FE02_3_1_SCENARIO_EVIDENCE_MATRIX.md).

## ข้อบกพร่องที่พบและแก้

**C231-01 · CONFIRMED_DEFECT · Medium.** [AnswerFileRepository](src/components/teacher/AnswerFileRepository.tsx) เดิมนับจำนวน Submission แทนจำนวนไฟล์ แสดง 24 เมื่อไม่มีไฟล์ และใช้ข้อความว่าไฟล์ได้รับการตรวจสอบแล้ว ทั้งที่ไม่ได้ตรวจแฮช. ทำซ้ำหลัง Student ส่งไฟล์สังเคราะห์ข้อ 1 และ Admin แก้ข้อมูล Student Master จากนั้น Teacher เปิดคลัง ผลก่อนแก้ล้มที่ assertion จำนวนไฟล์จริง และพบการ์ดรอบที่ไม่มีไฟล์แสดง 24. หลังแก้ นับจาก `Submission.files` ในรอบเดียวกัน แสดง 0 หรือจำนวนจริง และแยกสถานะ Hash/Compliance ที่รายละเอียดตามเดิม. [ก่อนแก้](docs/verification/fe0231/before-archive-count.png) · [หลังแก้](docs/verification/fe0231/archive-count.png)

รอบพัฒนาพบข้อจำกัดของ test selectors ได้แก่ต้องค้น Student ก่อนเห็นปุ่มยกเว้น, layout UI ไม่ให้ mark unused เมื่อช่องมีเครื่อง, คลังใช้ card และช่อง stage หลักแยกจากช่อง replacement. ปรับ test ให้ทำตาม UI จริงและตรวจ domain guard ในจุดที่ UI ปิดไว้. ไม่แก้ production behavior ในจุดเหล่านั้น ไม่เพิ่ม timeout เพื่อผ่าน failure.

## ข้อจำกัดและนโยบายที่รอเจ้าของ

- Teacher download ยังจำลองด้วย toast. ตรวจ file ID และ bytes จาก IndexedDB ใน isolated context หลัง reload และดูชื่อไฟล์กับ compliance ผ่าน Teacher UI. ยังไม่มี production download, Hash verification หรือ tamper-proof audit.
- Browser stale-write tests ตรวจการกระทำต่อเนื่องในหลายแท็บ. ไม่มีข้อสรุปเรื่อง concurrent database transactions. Seed ของ Teacher B เตรียมการลงทะเบียนก่อนเริ่ม แต่ทุกการสลับ Teacher/Student ใช้ mock login จริง.
- คง Teacher access ตาม current assignment. Archived Access หลังถอนสิทธิ์เป็นทางเลือกที่ต้องออกแบบและขออนุมัติแยก. กรณีรอบ active ไม่มีเครื่องทดแทนในพื้นที่เดิม อาจออกแบบ supervised recovery ภายหลัง และในเฟสนี้ area/cross-room restrictions ใช้ตามเดิม.
- FE-01.7 visual AC-01, Production Security และ BP06A Runtime คง NOT_RUN. Backend หยุดและไม่มีการเริ่ม WP22.

## ไฟล์และ fingerprints

แก้ runtime เพียงคลังไฟล์ Teacher. เพิ่ม [Cross-role E2E](e2e/crossRoleClosure.spec.ts), [Room/History E2E](e2e/crossRoleRoomClosure.spec.ts) และ [Test support](e2e/crossRoleClosureSupport.ts). ชุด supplemental ของ FE-02.3 รันซ้ำสำหรับ 01, 06, 07, 14. ใช้ Chromium context แยกและข้อมูลสังเคราะห์ทั้งหมด.

| SHA-256 ขอบเขตเดียวกับ FE-02.3 | ก่อน | หลัง |
| --- | --- | --- |
| Frontend | `8C02DAB9A176F0A47B559D8F15D9BC1BB78FE8FEC66B40DD36C69CE20A4DB69B` | `D38E6B2AD811318FD2912C683332C5E0BE34EE05412C4D3114C9D139F227ABA9` |
| Backend | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` | `86B2A49BCC2E102C4DBAAA1DB5C5F4DC881232758168A372EB3EBE5DE472B1EF` |



## ผลรันและสถานะตรวจรับ

**20/20 ผ่าน** ทั้ง 9 สถานการณ์ค้างและ 11 สถานการณ์เดิม. แนะนำ Technical Acceptance สำหรับ Frontend prototype. Owner Acceptance รอการยืนยันโดยตรง. พบและแก้ defect ใหม่ 1/1 และผล regression ครอบคลุม 5 จุดที่แก้ไว้ใน FE-02.3.

| คำสั่ง | ผล |
| --- | --- |
| `npm.cmd run lint` และ `npm.cmd run check:persistence` | exit 0 |
| Domain scripts ทุกตัวใน package.json | 20 suites, 274/274, fail/skip 0, exit 0 ทุกชุด |
| `npm.cmd run test:e2e -- --workers=3 e2e/crossRoleClosure.spec.ts e2e/crossRoleRoomClosure.spec.ts` | 3/3, exit 0 บน source/test revision สุดท้าย |
| Supplemental FE-02.3 `renumber`, `stale-area`, `roster-calendar` | exit 0 ทั้ง 3 scripts |
| `npm.cmd run build` | exit 0 · Vite เตือน chunk เกิน 500 kB แบบเดียวกับ baseline |
| `npm.cmd audit` และ `npm.cmd audit --omit=dev` | exit 0 ทั้งคู่ · พบ 0 vulnerabilities |
| `git diff --check` | exit 0 |
| `curl.exe -sS -o NUL -w "%{http_code}" http://localhost:3000/` | HTTP 200. พบ listener ที่ 3000 และไม่พบ listener ที่ 15432/18080 |

Full Chromium ใช้ `npm.cmd run test:e2e -- --workers=4 --reporter=list,json` สองรอบติดกันที่ fingerprint เดียวกัน ก่อนและหลังแต่ละรอบคงเดิม. Config retries=0. Node แจ้งเตือนเมื่อ NO_COLOR กับ FORCE_COLOR ตั้งพร้อมกัน.

| รอบ | ผ่าน | Fail | Skip | Flaky | Retry | Reporter errors | Exit | วินาที |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 95/95 | 0 | 0 | 0 | 0 | 0 | 0 | 288.8 |
| 2 | 95/95 | 0 | 0 | 0 | 0 | 0 | 0 | 281.5 |

## Gates

| Gate | ผล |
| --- | --- |
| `SCENARIO_03_FULL_CHAIN_VERIFIED` | YES |
| `SCENARIO_04_FULL_CHAIN_VERIFIED` | YES |
| `SCENARIO_08_ROSTER_SEAT_CONSISTENCY_VERIFIED` | YES |
| `SCENARIO_10_EXPLICIT_SUBSET_PRESERVED` | YES |
| `SCENARIO_12_IRREGULAR_ROOM_ALLOCATION_VERIFIED` | YES |
| `SCENARIO_13_ACTUAL_CROSS_TEACHER_RESERVATION_VERIFIED` | YES |
| `SCENARIO_17_PROTECTED_REFERENCES_VERIFIED` | YES |
| `SCENARIO_18_ADMIN_STUDENT_DOWNSTREAM_VERIFIED` | YES |
| `SCENARIO_20_HISTORICAL_SUBMITTED_FILES_VERIFIED` | YES |
| `PREVIOUS_11_SCENARIOS_PRESERVED` | YES |
| `PREVIOUS_5_DEFECT_CORRECTIONS_PRESERVED` | YES |
| `EXAM_PARTICIPANT_LIFECYCLE_VERIFIED` | YES |
| `PARTICIPANT_SEAT_ASSIGNMENT_CONSISTENCY_VERIFIED` | YES |
| `ADMIN_ROOM_MUTATION_IMPACT_VERIFIED` | YES |
| `HISTORICAL_RECORD_PROTECTION_VERIFIED` | YES |
| `ALL_20_CROSS_ROLE_SCENARIOS_EXECUTED` | YES |
| `ALL_20_CROSS_ROLE_SCENARIOS_PASSED` | YES |
| `ALL_CONFIRMED_IN_SCOPE_DEFECTS_RESOLVED` | YES |
| `NO_UNAPPROVED_BUSINESS_POLICY_CHANGES` | YES |
| `FRONTEND_DOMAIN_REGRESSION_PASSED` | YES |
| `TWO_CONSECUTIVE_E2E_RUNS_PASSED` | YES |
| `FRONTEND_BUILD_PASSED` | YES |
| `BACKEND_FINGERPRINT_UNCHANGED` | YES |
| `FRONTEND_STANDALONE_OPERATION_VERIFIED` | YES |
| `FE02_3_TECHNICAL_ACCEPTANCE_RECOMMENDED` | YES |
| `OWNER_FE02_3_ACCEPTANCE` | NOT_RUN |
| `PRODUCTION_SECURITY_VERIFIED` | NOT_RUN |
| `BP06A_RUNTIME_VERIFIED` | NOT_RUN |


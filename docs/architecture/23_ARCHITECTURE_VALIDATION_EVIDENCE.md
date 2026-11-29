# WP20E — หลักฐานการตรวจสถาปัตยกรรม

**Architecture verification only.** กลไกในเอกสารมีสถานะ design candidate. Backend/PostgreSQL runtime, Agent, production security/load และข้อมูลผู้ใช้จริงมีสถานะ NOT_RUN.

## ก่อนและหลัง

V3 มี 49 tables, 76 FKs, 87 operations, 68 paths และ 73 schemas. V4.1 มี 66 tables, 116 FKs, 106 operations, 86 paths และ 102 schemas. ตัวตรวจเชิงโครงสร้าง resolve 1,285 local refs ตรวจชื่อ operation ไม่ซ้ำ, path parameters, HTTP errors, authorization/transaction tags, Swagger security schemes, ขั้ว cardinality ตาม nullable และ unique keys, เอกสารอ้างอิง และความสะอาด whitespace. ทบทวน 122 scenarios แบบ tabletop (รวม 40 BP06A), 19 transaction boundaries. ยังต้องทดสอบจริงก่อนนำระบบไปใช้.

## Tooling และคำสั่ง

Python 3.14.6, Node.js 24.18.0, npm 11.16.0, Playwright 1.65.1 และ Chromium 159.0.8154.6. ใช้ `openapi-spec-validator 0.9.0` (รองรับ 3.1) และ Mermaid 12.4.0 (Node >=22.12.0) ใน temporary environment ที่ได้รับอนุญาต. Validator รันในเครื่อง, Mermaid renderer serve เฉพาะ loopback และ block network อื่น. Dependency manifests ของแอปคง fingerprint เดิม. [OpenAPI validator](https://openapi-spec-validator.readthedocs.io/en/latest/) · [Mermaid source](https://github.com/mermaid-js/mermaid)

```powershell
$v41Tools = Join-Path $env:TEMP 'securelab-v41-repro'
py -m venv "$v41Tools/venv"
& "$v41Tools/venv/Scripts/python.exe" -m pip install openapi-spec-validator==0.9.0
npm.cmd install --prefix "$v41Tools/tools" --ignore-scripts --no-audit --no-fund --save-exact mermaid@12.4.0
& "$v41Tools/venv/Scripts/python.exe" -m openapi_spec_validator --validation-errors all docs/architecture/openapi.yaml
& "$v41Tools/venv/Scripts/python.exe" docs/architecture/validation/verify-openapi-examples.py
node docs/architecture/validation/verify-consistency.cjs
node docs/architecture/validation/render-mermaid.cjs "$v41Tools/tools/node_modules/mermaid/dist" "$v41Tools/diagrams"
git diff --check
```

Actual isolated installs succeeded using `py -m venv`, `pip install --disable-pip-version-check openapi-spec-validator`, and pinned npm install resolved by registry. Reproduction above pins the same top-level versions. The source for Mermaid was checked via npm metadata (official mermaid-js GitHub), validator via official docs/PyPI. Original logs and rendered files at `C:/Users/pasinee/AppData/Local/Temp/securelab-v41-00978c93e6164793aa3926753abe64ef`. Fingerprint uses V3 algorithm, relative normalized paths selected by `rg --files src e2e` plus package.json, package-lock.json, playwright.config.ts, tsconfig.json, vite.config.ts, index.html, sorted PowerShell, each line path and uppercase SHA-256, joined LF without terminal LF, hashed via SHA-256.

### Results และ corrections

|Check|ผลและข้อจำกัด|
|---|---|
|Full OpenAPI structural validation|exit 0, `docs/architecture/openapi.yaml: OK`. Initial exit 1 due to nonexistent `#/components/schemas/verified` generated from a single-valued provenance constant. Replaced with explicit JSON Schema const and reran all validation.|
|Sample schema validation|10/10 pass using Draft 2020-12: scheduled/reopen window, missing files/password/confirmation and valid credential input, retention null/negative. Separate semantics are documented and tested before implementation.|
|Mermaid|12/12 local renders to SVG/PNG, including overview, conceptual/logical ERDs and deadline state machine. Compared rendered overview and deadline + detailed commitment ERD visually. Two child cardinalities corrected for FK column supersets of PK (RoomReservation and DurableUploadReceipt) and rerendered. Layout remains readable at native zoom, diagrams split by module.|
|Cross-document|exit 0 after fixing trailing whitespace in one API line and escaped-regex issue in validator. Verified 116 FK source/types, target PK/unique and ERD edge cardinality. V3 current-target 10-second language superseded, protected historical evidence retained.|
|Preservation / scope|approved diff limited to architecture docs and validation scripts. Same before/after frontend fingerprint. Frontend runs controlled Chromium, no backend deployment/credentials used.|

## New frontend regression run

V4.1 ran one complete 33/33 E2E round with 4 workers, retries 0, 56.0 s Playwright output (57.2 s command). 20 domain scripts total 238 pass, 0 fail and 0 skip. Prior V2 repeatability is historical, separate from this run. Build Vite 6.4.6 continued chunk >500 kB warning (internal 9.29 s), both audits reported 0 findings. Git LF/CRLF notices are existing working tree settings.

|Exact command|Exit|Elapsed|Result|
|---|---:|---:|---|
| `npm.cmd run lint` | 0 | 16.27s | ผ่าน |
| `npm.cmd run check:persistence` | 0 | 1.95s | ผ่าน |
| `npm.cmd run test:academic` | 0 | 2.49s | ℹ tests 26 |
| `npm.cmd run test:auth` | 0 | 3.32s | ℹ tests 23 |
| `npm.cmd run test:courses` | 0 | 1.72s | ℹ tests 46 |
| `npm.cmd run test:monitoring` | 0 | 2.17s | ℹ tests 13 |
| `npm.cmd run test:exam-status` | 0 | 1.54s | ℹ tests 5 |
| `npm.cmd run test:demo-time` | 0 | 1.39s | ℹ tests 5 |
| `npm.cmd run test:student-demo` | 0 | 1.28s | ℹ tests 4 |
| `npm.cmd run test:file-preview` | 0 | 1.52s | ℹ tests 11 |
| `npm.cmd run test:archive-preview` | 0 | 3.24s | ℹ tests 9 |
| `npm.cmd run test:final-confirmation` | 0 | 1.2s | ℹ tests 2 |
| `npm.cmd run test:prepared-files` | 0 | 1.18s | ℹ tests 3 |
| `npm.cmd run test:student-navigation` | 0 | 1.14s | ℹ tests 3 |
| `npm.cmd run test:exam-wizard` | 0 | 0.86s | ℹ tests 18 |
| `npm.cmd run test:exam-management` | 0 | 0.87s | ℹ tests 12 |
| `npm.cmd run test:exam-detail` | 0 | 1.21s | ℹ tests 6 |
| `npm.cmd run test:exam-roster` | 0 | 0.84s | ℹ tests 5 |
| `npm.cmd run test:rooms` | 0 | 0.89s | ℹ tests 28 |
| `npm.cmd run test:exam-commands` | 0 | 0.88s | ℹ tests 8 |
| `npm.cmd run test:audit` | 0 | 0.8s | ℹ tests 2 |
| `npm.cmd run test:persistence` | 0 | 0.86s | ℹ tests 9 |
| `npm.cmd run test:e2e` | 0 | 57.2s | 33 passed (56.0s) |
| `npm.cmd run build` | 0 | 10.64s | ผ่าน |
| `npm.cmd audit` | 0 | 1.68s | found 0 vulnerabilities |
| `npm.cmd audit --omit=dev` | 0 | 1.8s | found 0 vulnerabilities |
| `git diff --check` | 0 | — | ไม่มี whitespace error; new docs additionally checked by the Node script |

# SecureLab V6 · Architecture Overview

สถานะ **Design candidate สำหรับ Owner Review** · 9 ธันวาคม 2569. FE-02.6 เป็น baseline สำหรับ workflow. WP21 เป็น FastAPI/PostgreSQL 17 foundation ที่มีอยู่. WP22 และ Frontend–Backend integration รออนุมัติก่อนเริ่ม.

- Initial target เป็น modular monolith, same-origin React/API, Central authoritative clock และ PostgreSQL เป็นแหล่งข้อมูล operational. ไฟล์อยู่ private store พร้อม object version, digest และ lifecycle. ทำงานเป็น vertical slices จาก bootstrap/login ถึง enrollment, schedule และ submission.
- ข้อมูลเริ่มต้นว่างอย่างถูกต้อง. Reference seed และ first Admin เป็นคำสั่งที่แยกกันและต้องอนุมัติ. Prototype และ test data ใช้ environment แยก.
- Google OIDC, Face, Agent และ full Local authority อยู่ใน Deferred roadmap. Password login ให้ account assurance เท่านั้น. BP05 และ BP06A ยังเป็นข้อกำหนด target และติด decision gate สำหรับ provenance ของรอบจริง.
- V3 historical design 49 ตาราง / 76 FK / 87 operations. จากไฟล์ V4.1 พบ 66 ตาราง / 116 FK / 106 operations. V6 เสนอ 62 initial + 13 deferred ตาราง และ 103 + 28 FK. Candidate API มี 117 operations รวม operation ที่กำกับ release gate. WP21 runtime ไม่รวมตัวเลขเสนอเหล่านี้.

| เส้นทางอ่าน | เอกสาร |
| --- | --- |
| Requirement และหลักฐาน | [Traceability](01_REQUIREMENTS_TRACEABILITY.md) · [Domain reconciliation](02_FRONTEND_BACKEND_DOMAIN_RECONCILIATION.md) |
| Database | [Model](03_POSTGRESQL_DATA_MODEL.md) · [ERD](04_DATABASE_ERD.md) · [Dictionary](05_DATA_DICTIONARY.md) · [Change matrix](06_ENTITY_CHANGE_MATRIX.md) |
| Initialization และ identity | [Bootstrap](07_INITIAL_DATA_AND_BOOTSTRAP_POLICY.md) · [Real accounts](08_REAL_ACCOUNT_AUTHENTICATION_ARCHITECTURE.md) |
| Runtime design | [Modules](09_BACKEND_MODULES.md) · [API](10_API_CONTRACTS.md) · [Authorization](11_AUTHORIZATION_MATRIX.md) · [Transactions](12_TRANSACTION_CONCURRENCY_MATRIX.md) |
| Security และ transition | [Security](13_SECURITY_ARCHITECTURE.md) · [Storage](14_FILE_SUBMISSION_AND_STORAGE.md) · [Frontend](15_FRONTEND_INTEGRATION_STRATEGY.md) · [Mocks](16_MOCK_DATA_RETIREMENT_STRATEGY.md) · [Deferred](17_DEFERRED_FEATURE_ARCHITECTURE.md) |
| Execution readiness | [Migration](18_MIGRATION_AND_RECOVERY_STRATEGY.md) · [Tests](19_TESTING_AND_ACCEPTANCE_STRATEGY.md) · [Decisions](20_ARCHITECTURE_DECISIONS.md) · [Roadmap](21_IMPLEMENTATION_ROADMAP.md) |

V6.1 เปลี่ยน semantic cardinality, first-admin/audit chain, migration ordering, directory filters และ pilot release candidate. รุ่น V6 เดิมอ้างอิงจากผลตรวจและรายงานเดิม. [V6.1 semantic review](../../../SECURELAB_V6_1_SEMANTIC_ARCHITECTURE_REVIEW.md).

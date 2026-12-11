# Migration, Initialization & Recovery

### Proposed authorized execution sequence

1. Inventory explicit target DSN fingerprint/database/namespace, prior WP21 volume ID, role and secret refs, private paths, existing row counts and backup inventory. Treat old browser state and WP21 volume as preserve. Sign off synthetic vs potential real data. Record exact environment and restore tested backup namespace.
2. Requalify foundation on new isolated development/test DB and private storage prefix. Test role grants, readiness, Alembic revision compatibility, apply/rollback staging only. Reuse locked dependencies, SQLAlchemy unit of work and migration config. Do not start existing WP21 database just for design.
3. Approved fresh instance creates a different empty database with explicit application environment marker; migrate foundation then each approved domain migration in phased order. Take migration snapshots and verify schema/roles, generated constraints and row inventories. Application startup/readiness must check compatible schema revision. Keep services disabled until expected schema exists.
4. Run reference seed dry-run first, compare exact records and collision plan, apply after D02/D03. Run separate bootstrap check/apply after D04. Verify zero operational collections and audit only of actual initialization, login then setup without mock dependencies.
5. If legacy import is separately authorized, read-only inventory browser/backup metadata, preserve ciphertext/ACL and exact source, produce mapping/dry-run counts and quarantine list. Map only proven stable relationships. Ambiguous Section/courseId+sectionNo, unresolved course/room, legacy timing or missing digests remain quarantined or read-only with original labels. Do not import plaintext credentials, mock face/violations, legacy fake bytes or unverified device evidence. Keep source immutable and reverse mapping trace. Resolve duplicates before commit.
6. Recovery tests restore DB snapshot + private-object version set to a fresh namespace, verify stable links, manifests, receipts and holds, stage read-only validation, then authorized controlled cutover. Migration rollback preferably forward fix, flagged API rollback, or restore to new isolated database. Avoid down-migrations that drop committed data. Retain pre-cutover volumes and no resets without separate authorization.

### Failure recovery cases

| Failure | Expected outcome |
| --- | --- |
| Bootstrap interrupted | No partial account. Re-run observes committed singleton or reattempts clean TX |
| DDL or reference conflict | Block readiness or abort exact seed, report discrepancy and preserve prior state |
| Review replay or collision | No partial writes; remap preview, fresh authorization and version |
| Object durable / metadata fail | Reconcile immutable candidate, no false success and only authorized retry under original C |
| DB metadata references missing object | Quarantine integrity fault, restore known version and validate digest; no fabricated acceptance |
| Lost receipt response | Fetch accepted reference only when exact request scope/idempotency/digest matches |
| Future Local Offline recovery | Explicit delegation/fence drill, signed import and replay checks, no implicit Central take-over |

No destructive browser or DB commands were executed in architecture phase.

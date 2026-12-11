# FastAPI Modular Monolith · Boundaries

WP21 actual code app/main.py, api.py, config.py, db.py, observability.py. Health GET /health/live and /health/ready, shared problem/correlation, SQLAlchemy session and readiness probes; /api/v1 reserved. Alembic marker 0001 and securelab namespace. Docker Compose db/migrate/api retain separate credentials and loopback. Structure below is proposed extension in the same repository.

| Module | Owns | Calls / Rules |
| --- | --- | --- |
| core | settings, clock, problem, correlations, DB unit of work, outbox worker, idempotency | Shared infra. Services pass current transaction explicitly. No network inside DB row locks except bounded evidence protocol |
| auth/accounts | accounts, sessions, passwords, activation, profiles | Contract principal and account profile IDs. Delegates Master validation; only specialized role reads credential material |
| academic | faculty/department/major/class group, derived server period | Lock stable academic ancestors; supplies active projection and same-period rules |
| courses/rosters | catalog, plans, section, assignment, roster imports | Authorization principal and membership selector; calls Exam snapshots via shared TX boundary |
| rooms | room envelope, seats, devices, readiness | Admin ownership and immutable historical reference guards |
| exams/reservations/seating | setup, drafts, participant snapshots, reservations and seats | One publish/area TX; checks Rooms and Course ACL; movement event and audit same TX |
| timing/attempts | server deadline, adjustments, grants, exclusive attempts | Depends on reservation guard for working time; feeds immutable deadlines to admission |
| storage/submissions | private storage adapter, checks, admissions, revisions, retrieval | Storage verify outside lock where feasible; recheck identity/references before committing ready/accepted state |
| audit/retention | typed append and scoped projections, holds, purge later | Commands emit transactional audit, archive polling via Postgres job lease |
| deferred adapters | provider OIDC, Face, Agent evidence, Node/Offline credentials | No runtime provider bound until approved; manage own keys, proof verification and scoped APIs |

No Redis, broker or microservices required for the initial scope. New domain routers share a single composition root and PostgreSQL transaction coordinator. No cross-module writes via ad-hoc SQL in API handlers. Read models use explicit role-scoped projection and query pagination.

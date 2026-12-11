# Mock Data Retirement

| Prototype behavior / Evidence | Replacement / API | Boundary, retirement and regression |
| --- | --- | --- |
| LoginLanding persona buttons and SimulationToolbar role | /auth/login and /auth/session | No production bundle entry/actions; controlled demo/test break-glass unavailable in real. Test role spoof/reload/storage injection |
| authState mock demo password, seed users, local registration | Account + Credential + Admin activation | Keep only historical contexts; no credential upgrade/import. Test activation expiry, role restriction and unavailable verifier |
| initialData, AppContext, fixedRoomCatalog demo seed/migrations | Empty real list/read APIs, explicit approved reference seed | Retire auto-seed in real mode from day one. Verify restart/login/migrations do not populate operational collections |
| LocalStorage Masters, Courses, rooms, seats, exam, policy and audits | Authoritative PostgreSQL CRUD and commands | Preserve historical browser snapshot without touching it; server failures not written locally. Scoped display prefs remain |
| Browser redo journal and stale-tab checks | TX + ETag + idempotency | Keep journal for prototype only, compare restart/failure/regression before removing compatibility mode |
| Drafts and filters | private /exam-drafts and non-operational browser UI filters | Local draft can be optional temporary unsynced per user, explicit label/manual recovery, no publishing without server |
| IndexedDB staged bytes and sequence | /attempts uploads/admissions, private store | Optional short-lived buffer with opt-in or explicit retry; no authoritative accepted status/file counters locally. No import of old bytes by default |
| Mock Face, risk events, demo clock and hardcoded monitor status | Capability banner, authoritative server time and scoped real audit events | Hide simulated alert controls. Show source/availability honestly. No migration of pretend events into real audit timeline |
| Simulated answer repository download | exact scoped GET manifest/file/export | Confirm bytes and identifiers with server; downloads unauthorized if role or assignment changed |
| Retired Admin standalone pages | Preserve policy/history code in prototype and deferred evidence architecture | No resurrected global editor without owner approval; uses same FE-02.6 visible menus and audit routes |

Retirement tests run on separate origins and fresh contexts. Delete legacy prototype paths only after authorized retention/disposition, scope migration and owner cutover approval.

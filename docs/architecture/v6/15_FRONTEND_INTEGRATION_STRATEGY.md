# Frontend Integration Strategy

Preserve React/Vite/Tailwind, current navigation after FE-02.6, Admin CRUD and import previews, Teacher Wizard/current-term filters, Student staged file options, Sarabun and IBM Plex Mono. Define validated API client with session handling, non-empty server error mapping, typed view adapters and conflict refresh for ETag. Use separate application origins/config with fail-closed real mode, query cache scoped to session and identity. 401 clears current session and caches; 403/404 show authorized empty states; 503 shows retry without synthetic fallback. Mutations require affirmative persisted API result. Real roles rendered only from current session. Keep owner browser data untouched.

| Slice | Entry paths | Data/behavior | Regression |
| --- | --- | --- | --- |
| WP24 login + profile | LoginLanding / TeacherProfile | Email + password; /auth/session and /me/profile. Face status not enabled; no browser role picker | Wrong role, reload, expiry, rejection and dual account visibility |
| WP25–29 Admin setup | Users, hierarchy, Catalog, rosters, Rooms | Stable API IDs, canonical preview tokens and exact confirmations, no demo readiness | Empty install starts from base refs, imports, overlapping cohorts |
| WP30–32 Exam | Wizard, Exam detail, Monitor, Student entry | Canonical periods and Section authz, area review and same Attempt resume | 20 cross-role cases, no unsigned role override, ADR-16 |
| WP33–35 files | ExamSessionView and AnswerFileRepository | Transport and acknowledgement based on durable server receipts, no fake file download, no hidden evidence downgrade | Actual byte digest, failed store/authorization, disabled provenance gate |
| WP36–37 cutover | Same navigation across roles | Roll out by role-capability behind real environment feature gates and owner approval. Clean real state remains empty on API failure | E2E on isolated stack, compare banners/timezones/requirements, owner pilot |

### Empty states

Admin: no Students → add/import; no Teachers → add/provision; no additional Admins → provision only with privilege; no Courses → add Catalog; no Sections → open when course, period and active Teacher available; no Class Groups → configure within Major/admission Year; no devices → register and map surveyed positions; no Exams → create when dependencies ready; no submissions/current activity → display 0. Unconfigured rooms and missing reference seeds are explicit states, not demo sample rows. Teacher pages distinguish no assignment from unavailable. Student sees no eligible Exam if Master missing or no roster membership. Monitoring displays unavailable telemetry capability, not zero violations as a security finding.

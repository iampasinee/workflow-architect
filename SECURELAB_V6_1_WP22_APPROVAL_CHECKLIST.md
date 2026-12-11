# SecureLab V6.1 · WP22 Owner Approval Checklist

- [ ] Owner accepts V6/V6.1 as the architecture candidate and explicitly authorizes WP22 foundation requalification only.
- [ ] D01 confirms exact disposable Compose project, DB name, role/secret references, loopback ports, temporary storage and namespace ownership. Record a dry run against this exact target and expected foundation revision.
- [ ] Preserve existing WP21 named volume/database, unrelated containers, and user browser/files. Confirm backup or preservation path for preexisting data. No destructive reset in this approval.
- [ ] Scope permits verification of Postgres 17, roles, migration marker, health, rollback on disposable DB, configuration boundaries and existing tests only. Report measured evidence. Domain migrations, auth, seed and integration remain gated.
- [ ] Document pass/fail and preserve requalification logs without credentials. Any dependency failure blocks only the relevant slice and is reported before advancing.

| Before | Needed decision |
| --- | --- |
| WP22 | Architecture acceptance and D01 only |
| WP23 | D02/D03 if seeding and D04 bootstrap operator approval |
| WP24 | Applicable D04 activation and D05 session/recovery |
| WP33/WP34 | D07 storage/durability and D06 for approval of real Pilot/Graded release |
| Deployment | D09 institutional retention/holds, D06 real graded gate and independent verification |
| Later only | D08 only for separately approved legacy import/reset and D10 when integrating deferred capabilities |

Current authorization **NO**. WP22 started **NO**. Owner acceptance **NOT_RUN**.

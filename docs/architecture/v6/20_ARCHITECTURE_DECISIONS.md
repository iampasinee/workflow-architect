# ADR and Business Policy Register V6

BP01–BP11 และ BP06A มาจาก [V4.1 approved register](../16_ARCHITECTURE_DECISIONS.md). ADR-01–19 เดิมคงเป็นประวัติ. V6 adds successors below with decision status.

| Policy | Status and current meaning |
| --- | --- |
| BP01 | APPROVED_EXISTING target institutional OIDC + SecureLab password. APPROVED_CURRENT_SCOPE initial password-only, Admin-controlled provisioning. OIDC intentionally deferred. |
| BP02 | APPROVED_EXISTING Offline exam-scoped proof. Integration deferred. |
| BP03 | APPROVED_EXISTING same Attempt after permitted reauth and exclusive scope. Device binding proof deferred. |
| BP04 | APPROVED_EXISTING Teacher-supervised authenticated rebind and history. Real Agent recovery deferred. |
| BP05 | APPROVED_EXISTING provenance and controlled source-file identity. Missing evidence fails closed until approved design decision. |
| BP06 | APPROVED_EXISTING server clock, scoped working adjustments and Latest Valid Grant Wins. |
| BP06A | APPROVED_EXISTING exact locked manifest, A≤D and B≤C, C=D+120s inclusive; original C on retry, reopen no grace. |
| BP07 | APPROVED_EXISTING immutable revision per success; latest successful current; explicit grading pin. |
| BP08 | APPROVED_EXISTING reopen same attempt, no added grace or implicit retake. |
| BP09 | APPROVED_EXISTING reject conflicting working extensions under ADR-16. |
| BP10 | APPROVED_EXISTING single authoritative Node Central/Local. Initial Central and Local integration deferred. |
| BP11 | APPROVED_EXISTING versioned retention with holds. Durations and process need approval. |

| Successor ADR | Status | Decision |
| --- | --- | --- |
| ADR-15-V6 | APPROVED_CURRENT_SCOPE (initial) / DEFERRED (target integration) | Email+password with account-only assurance, existing Master eligibility, secure session. Link original institutional OIDC later with issuer+subject verification. D04–05 |
| ADR-20 | PROPOSED / NEEDS_OWNER_DECISION | Clean database + explicit references and protected singleton bootstrap separate from WP21 and test data. D01–04 |
| ADR-21 | PROPOSED | Separate pre-account Masters and activation/recovery. Use nullable stable links and one-purpose proofs. D04/D05/D11 |
| ADR-22 | APPROVED_EXISTING policy / PROPOSED mechanism | BP06A durable transport and BP05 origin separate; enable accepted real revision only with authorized evidence profile. D06/D07/D12 |
| ADR-23 | PROPOSED | Normalized immutable manifest and JSONB versioned question policy. Retain multi-file ext and no execution. D07 |
| ADR-24 | DEFERRED | Credential/biometric/Agent/Local control plane remains explicit future epoch fencing and proof. D10 |

| ID | Decision | Status | Alternatives | Recommendation | Security / implementation | Blocks |
| --- | --- | --- | --- | --- | --- | --- |
| D01 | Clean environment and WP21 | APPROVED_CURRENT_SCOPE + PROPOSED | Reuse WP21 or new framework | Reuse and requalify in new isolated DB. Owner approves execution and actual DB/storage names before WP22. | No touches to existing volume. Keep smoke and role boundary. | WP22 execution |
| D02 | Academic reference records | NEEDS_OWNER_DECISION | Empty even references or explicit seed | Approve explicit Faculty/IT/Majors and stable aliases. Confirm names/codes/data ownership. | References only, no Students or ClassGroups. | WP23 reference seeding |
| D03 | Room reference catalog and survey | NEEDS_OWNER_DECISION | Empty rooms, unconfigured references, supplied surveyed data | Seed Floor 4 and seven physical codes only when confirmed, label layouts unconfigured. Obtain verified coordinates separately. | Prevents fictitious ready capacity and wrong assignments. | WP23 seed decision, WP29 room readiness |
| D04 | Bootstrap & account activation | NEEDS_OWNER_DECISION | Single-use token / temp password / verified mail / fully active account | Authorize named institutional operator and secure no-echo bootstrap. Use high-entropy one-use delivery via approved out of band channel; define operator permissions and expiry. | No public Admin registration; ownership needs approved delivery. | WP23 bootstrap and WP24 activation |
| D05 | Session duration, duplicate login, credential recovery and password | NEEDS_OWNER_DECISION | Fixed vs idle+absolute; supervised vs verified email recovery; retain vs update complexity | Choose idle/absolute thresholds plus exam reauth flow and institutional staffed recovery; retain approved existing password minimum while proposing common-password policy review. | Revocation must invalidate attempt slots without granting new work time. No unsupported identity proof. | WP24 recovery/session deployment, WP32 exam expiry UX |
| D06 | BP05 provenance while Agent is deferred | NEEDS_OWNER_DECISION | Delay real graded acceptance; authorize separate reduced-assurance pilot; integrate verifier earlier | Preserve fail-closed target. Approve either eligible non-graded transport pilot clearly labeled, production after trusted evidence, or separate documented policy change. | Account-only authentication or server digest never proves machine/file provenance. No successful accepted receipt for blocked target. | WP34 accepted revisions for real exams; WP37 production acceptance |
| D07 | Private storage and durability thresholds | NEEDS_OWNER_DECISION | Private filesystem vs object storage; limits and ACK measurement | Prototype both using isolated workload. Prefer measured adapter and direct durable proof before selecting; benchmark concurrency near D/C/R. | Storage confidentiality, bounded upload, crash recovery and trustworthy receipt. | WP33 store selection; WP34 transport release |
| D08 | Existing prototype and WP21 data | APPROVED_CURRENT_SCOPE + NEEDS_OWNER_DECISION | Keep read-only or separately approve import | Clean DB independent. Retain old prototype and WP21 volume, no automatic import; separately inventory data if any reference alias or legacy record is proposed. | Keeps credentials/mock evidence out, no loss. | Only legacy-import branch and any destructive operation |
| D09 | Retention and legal hold | NEEDS_OWNER_DECISION | Manual freeze or approved category durations/roles | No automated purge before institutional approval; decide status expiry, audit, receipt, file, backup, hold and release owners. | Retention preserves evidence and privacy; delete requires scoped licensed histories. | WP35 purge and WP37 deployment |
| D10 | Future OIDC, Face, Agent, Local authority | DEFERRED | Independent staged integrations or full simultaneous rollout | Revisit original BP01/BP02/BP04–05/BP10 and select institutional providers, Face accommodation and trusted device/sync proofs under later approvals. | No synthetic capability and no split brain. | Future work only; provenance relationship to D06 |
| D11 | Initial password-only and activation/Master separation | APPROVED_CURRENT_SCOPE + PROPOSED | Account required before Master or nullable link | Master may predate Account. Nullable stable FK role-safe; exact student/staff restrictions held. Password-only initial approved; credential handoff mechanism D04. | Prevents public self-enrollment and account role spoofing. | Design ready; implementation still approval gated |
| D12 | Timing policy and revision | APPROVED_EXISTING | Original BP06/06A/07/08/09 vs historical frontend behavior | Keep authoritative clock, C=D+120 inclusive for scheduled, reopen exclusive/no new grace, immutable revisions and ADR-16. | Reject ambiguous durable time; preserve attempt and audit on retry. | Evidence work WP32–34; policy fixed |

V6.1 retains D01–D12 and adds exact scope/evidence/status mapping in [owner register](../../../SECURELAB_V6_OWNER_DECISION_REGISTER.md). Pilot is a proposed treatment within D06. Audit chain is a proposed mechanism under ADR-12, with external checkpoints and retention subject to separate review.

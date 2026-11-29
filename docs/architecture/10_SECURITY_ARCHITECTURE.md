# WP20B — Security architecture

**BP01–BP06A, BP08 and BP10 are approved.** Threat controls are proposed designs. Current frontend/mock roles, face, device, clock, monitoring or storage prove workflow behavior only.

## Identity and sessions

- Institutional Google Authorization Code verification on Server. PKCE, state and nonce bound to short-lived continuation, exact issuer/audience/redirect/expiry, signature/JWKS and verified email validation. Allow approved Student @email.kmutnb.ac.th (`s` + digits), staff @itm.kmutnb.ac.th. Match institutional roster, explicit Admin provisioning and bind issuer+sub independently of mutable email. No email-only rebind, no Admin from staff domain.
- After valid OIDC authorization, issue continuation only. Registration establishes additional SecureLab password plus approved protocol checks and provisioned profile. **Require SecureLab password** for online session, minimum existing server policy with Argon2id cost tuned and rate limits. No plaintext/bundled demo credentials. Two required proofs do not imply independent MFA. Use recent reauth/current password for change. Recovery uses reverified same bound institutional subject plus workflow-approved proof, short-lived one-use claim, notify via approved channel, revoke previous sessions. No unsafe fallback from account lookup or password reset. [Google OIDC](https://developers.google.com/identity/openid-connect/openid-connect) · [Password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- Session cookies use Secure, HttpOnly, SameSite=Lax, Path=/, no Domain for __Host-, enforced TLS. Separate continuation cookies for online/offline phases. Session token hash only, idle/absolute expiration, rotate after authentication and privilege-sensitive operations, recheck account even if still within cookie expiry, revoke logout/suspension/password recovery. State/nonce protect callback; same-origin writes use CSRF token and Origin check. Never use client-assigned role or time.
- Application session identifies account. `attempt_session` is narrower: eligible Student, Attempt, binding/session epoch, exam authority epoch, timing/state and policy. One compatible authorization. Restore same Attempt via reauthentication. A successful rebind revokes old exam/device rights, preserves exact deadlines and history. No clock reset or retake.
- Offline grants require prepared institutional identity plus scoped user proof, device challenge when required, enrolled local authority and offline trust snapshot. See [Offline lifecycle](19_OFFLINE_CREDENTIAL_AND_AUTHORITY_LIFECYCLE.md) and [Attempt/recovery](20_ATTEMPT_RESUME_REBINDING_AND_RECOVERY.md). Deny unsafe failover or unknown trust state.

## Timing authority

Original schedule is UTC-backed timestamptz, display Asia/Bangkok. D includes only room extension + this Student adjustment. R = max valid non-revoked expiry. Locked A≤D, exact immutable bytes durably B≤C with initial C=D+120 s, and no grace for A<R/B<R basis. Authority clock and durability acknowledgements establish evidence, never browser click times. Earliest availability/download is policy/state/role gated. PostgreSQL local flush and authoritative observation required. Verify exact semantics and proof limitations in [deadline policy](18_DEADLINE_UPLOAD_COMPLETION_POLICY.md).

## Threat model

|Threat / protected asset and boundary|Control candidate|Residual risk and verification|
|---|---|---|
|Broken object-level/cross-role access · users, exams, blobs at browser/API|scoped role, object/parent IDs, conditions after locks, continued access recheck|leak via page counts/routes. Negative policy and bound-object tests|
|Account takeover / suspension · identity provider to accounts|prelinked provider subject, University domain + roster, Argon2id/rate limit, reset proof+revoke|institution compromise. Invalid issuer/sub, recovery and suspended account tests|
|Session hijacking/CSRF · browser cookies|TLS/opaque rotating cookies, scope-bound CSRF/origin, server reauth and short proofs|compromised LAN/browser; duplicate session/CSRF expiry tests|
|Duplicate Attempts and stale binding/device spoof · exam auth|unique Attempt, exclusive live binding/session, epoch revoke, hardware credential challenge|compromised endpoint/credential. Multi-client/cross-device tests|
|Credential replay/clock manipulation · local trust|short scope+purpose, nonce consumption and timed trust; authoritative monotonic health|clock drift and stale revocation. Partition/clock/replay drills|
|Deadline bypass · queue/storage|durable T14 proof and full T15 proof, immutable basis/C, reject retry resets|conservative near-edge rejection, test ACK+storage failure and exact D/C/R|
|Upload session abuse/slow transfers · spool/network|locked hashes/size ranges, preflight, bounded time/idle/count/quota and backpressure|capacity and legitimate noisy clients; concurrent lab load tests|
|Post-deadline substitution · manifestations/files|pin manifest exact generation and part digests, server recompute, private write-frozen bytes|unsafe adapter or endpoint telemetry. Modify/rename/replace after lock and exact-byte tests|
|Unauthorized recovery/provenance forgery · old binding/evidence|teacher scope + historic binding/generation + verified origin and current authorization; fail closed|copied file ambiguity/key compromise. TPM/managed-device validation and evidence-loss cases|
|Concurrent finalization, receipt replay · DB/store|admission-scoped uniqueness and atomic metadata/audit, replay same receipt only|cross-store orphan risk and crash; failure-injection tests|
|Audit manipulation · privileged app/DB|dedicated restricted writes and verified event causality, external custody if approved|privileged operator can alter local records; reconcile, restore and scope audit|
|Malicious upload · API/parser/preview|NEVER EXECUTE, bounded parsing, content type restrictions, plain text/no-sniff safe image|parser resource risk; defensive corpus verification|
|Offline split-brain/compromised node · central/LAN|fencing not epoch alone, scoped keys, signed checkpoint and quarantine|isolated compromise or unavailable proof; controlled recovery drill|
|Retention and privacy · evidence and backups|category-scoped approval + legal hold + permissions, recorded purge and backup lifetime|policy/hardware legal review. Holds, conflict and backup rotation tests|

Threat scenarios are design exercises. Runtime and security verification require authorized environments and measured evidence.

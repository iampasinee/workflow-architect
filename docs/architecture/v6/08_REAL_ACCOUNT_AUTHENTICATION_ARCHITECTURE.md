# Real Account Authentication · V6

ADR-15 successor ใช้ email + SecureLab password เป็น approved initial scope. Original BP01 institutional Google OIDC + password ยังคงเป็น target. Provider binding, Face และ Agent แยก assurance. บัญชี student ต้อง s ตามด้วย Student Code 10–15 digits และ @email.kmutnb.ac.th ตาม validation ที่ตรวจจริง ส่วน staff Teacher/Admin ใช้ @itm.kmutnb.ac.th. Normalize trim/lowercase และ Student Code strip hyphen ตาม input convenience. Domain ไม่พิสูจน์ ownership หรือ role [authState](../../../src/services/authState.ts).

| ข้อมูล | lifecycle |
| --- | --- |
| Student Master / Teacher Master | Admin create/import; Active Master อาจมี Account ID เป็น NULL. Master IDs ใช้ใน roster และ assignment ตั้งแต่ก่อน activation |
| Admin Profile | Admin provisioning เฉพาะ privileged operator, bootstrap singleton; last active provisioning Admin protected |
| Account | provisioned → active → suspended/reactivated → archived, role immutable; when identity linked, Master email and Account enforced together |
| Password Credential | Argon2id encoded + parameter migration at login; server-side only. Existing min 8 chars + ASCII letter/number + no outer whitespace + confirmation stays. ประเมิน longer passphrases/blocklist และ upper bound หลัง owner review; no silent truncation |
| Activation / Password Recovery | one-purpose digests, actor/expiry/consumed/revoked; no reuse. Recovery policy stays gated |
| Account Session | high-entropy opaque secret, server stores digest. Secure HttpOnly SameSite=Lax host-only cookie, Path=/; rotate after login/privilege step; never store cookie secret in JS |
| AttemptSession | distinct scope, at most one live authorization per Attempt. Resume after reauth rotates epoch atomically and revokes old; no extra time/retake. Device Binding future |
| Provider / Face | deferred issuer+subject unique, authenticate existing account and verify provider claim in linkage. No matching email auto-link. No biometric template or mock success |

### Account activation choice

| ทางเลือก | ผล |
| --- | --- |
| Single-use activation token · recommended | Entropy at least 256 bits from CSPRNG, store digest with suitable keyed context, bounded expiry, exact account and action scope; revoke before reissue; audit metadata only. Deliver by approved Admin/roster owner verified out-of-band, one-time display via no-store. Verify password and consume atomically before login |
| Temporary password | Risk of accidental ordinary login and repeated delivery/reuse; mandatory change and restricted scope effectively another activation mechanism |
| Admin creates fully active user | Ownership and sharing issues. Use only first Admin via bootstrap controls |
| Verified email activation | Future channel option. Requires institutional SMTP and proof flow, deliverability and ownership/Forwarding policy approval |

Login queries Account by normalized identity, checks Master eligibility and credential, returns generic failure, uses uniform dummy-hash work for unknown accounts as feasible, keyed identity/IP buckets and trusted proxy config, no role from request. Session middleware validates DB expiry/revocation/role each request. POST /auth/logout revoked server-side and clears cookie. Revoke all on suspension, password change/reset or explicit revoke. Proposed idle/absolute durations and transfer/re-auth interplay D05, never extend Exam deadline. Sensitive account operations require current password or authorized single-use proof, Origin verification and user-specific CSRF token for cookie-auth mutations. Session endpoint returns only public identity/assurance/version. Object scope checks produces uniform 404 on hidden resources and reason-coded generic 401/403 without revealing accounts.

Login with email and password alone proves only control of the application credential. Biometric fields hidden or “ยังไม่เปิดใช้งาน” in initial. No fake success. Prepare capability states not_enabled, not_enrolled, enrolled, verification_required, verification_completed for future use, separate enrollment status and per-Attempt verification. Recovery must involve authorized institution identity checks such as in-person IT case, with logs storing case reference only. Public reset requests do not auto-provision or disclose existence. Owner accepts D04/D05 before use.

[OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) · [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).

## V6.1 lifecycle clarification

Activation and recovery each retain 0..N historical credentials per Account. Partial unique guards one unconsumed/unrevoked row in each purpose table; expiration check still required while consuming. Reissue revokes superseded rows even when expired. One bootstrap_installation PK CHECK singleton=1 means empty before initialization and one preserved row after atomic bootstrap. Its Account FK is the only first-bootstrap marker. can_provision=true is a capability on the commissioned Admin; other authorized Admins may receive it. Bootstrap and any operation changing Admin operational state or provisioning capability lock the same singleton scope, then Account rows in canonical order and verify at least one eligible provisioning Admin remains before commit.

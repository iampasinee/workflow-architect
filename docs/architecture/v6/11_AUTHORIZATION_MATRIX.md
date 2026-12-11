# Authorization Matrix V6

Middleware resolves verified Account and Session. Domain policy rechecks Account/Master status and scope in service and transaction. ID and email provided by browser are selectors only. Roles fixed; provisioning and sensitive audit/retention privileges explicit. Missing authentication → 401, wrong function privilege → 403, concealed cross-scope object → 404. File URLs are not bearer permissions.

| Resource/action | Unauthenticated | Admin | Teacher | Student | Future Agent / Local Exam Server |
| --- | --- | --- | --- | --- | --- |
| Sign in, redeem activation/recovery | Origin/rate/one-purpose proof; generic failure | Own | Own | Own | Separate protocol, default unavailable |
| Account session / own profile | Deny | Own; provision only if capability | Own from Account ID/Master; counts assigned term | Own; no update of Master | No person sessions/secret reads delegated |
| Student / Teacher Master and import | Deny | CRUD and import; references restricted; Admin-only creation | Minimal active Student projection only within allowed course roster search/actions | Own minimal read-only | No |
| Administration and permission | Deny | Provisioning Admin for additional Admin, suspension, token issuance; last Admin protected | Deny | Deny | Deny |
| Academic/Catalog/Assignments | Deny | Manage active hierarchy, plans, Sections and assignments | Read assigned Sections only regardless of faculty; roster commands restricted | Own eligible course projection | Local planned snapshot only if delegated |
| Section roster import/movement | Deny | Manage configurations and membership, may create Student with explicit valid academic context | Assigned Section only; moves need both same-period/course Sections assigned; no Master mutation | No other Students' roster | Deny |
| Room and Computer | Deny | Physical catalog/layout/binding and operational status | Read room readiness for authorized exam planning; no physical inventory mutation | Own seat/computer display | Signed device identity ≠ Admin permission |
| Exam setup/draft, Area/Seat | Deny | Scheduling reference metadata if necessary for room safeguards; no Teacher commands by default | Private draft owner plus assigned canonical Section; upcoming setup/area; active move within existing scoped area with reason | Eligible exam minimal detail, own assigned seat | Future delegated node commands only per exam/epoch |
| Monitoring, timing & reopen | Deny | Scoped audit/summary independent of alerts | Assigned exam; target eligible participant, room/individual scope, valid lifecycle; never expand reservation via reopen | Own actual deadline and state | No timing extension from agent; prepared Local authoritative schedule only after fencing |
| Attempts/staging/admission | Deny | Audited operational metadata only | Assigned monitoring metadata only | Own eligible Exam and current Attempt Session, original deadline, pinned generation | Future agent proves scoped binding; no cross-exam access |
| Submissions/revisions/exports | Deny | Master privilege alone gives no bytes; separate approved investigation procedure gated | Assigned Section + exact exam/revision/file relation; export owned and reauthorized | Own manifest/file/receipt when permitted | Local signed package allowlist scoped to delegated roster and exam |
| Audit/retention/violation | Deny | Scoped redacted audit; retention & holds explicit role grants | Own assigned exam event scope; Agent review deferred | Own result disclosure, no operational audit | Agent emits authenticated observations only; Local signed append, no global audit browsing |

Apply predictable auditing to role lifecycle, denied privileged requests, authoritative exam mutations and file retrieval. Row scope guards are repeated on artifact retrieval and enqueued work despite prior success.

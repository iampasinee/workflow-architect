# WP17 — Future Windows Agent and face verification

**BP04/BP05/BP06A design boundary.** Interfaces describe trust and evidence. Operating-system, device and network integration require a separate scope and security review.

## Device evidence contract

|Interface candidate|Inputs / outputs|Authority and replay controls|
|---|---|---|
|Enroll/rotate/revoke device|provisioned device ID, public key/key proof, enrollment authority → credential ID, policy scope, expiry|approved operator, device certificate or equivalent key, private key local protected/TPM where supported, revoke and re-enroll after replacement|
|Issue challenge / bind|server nonce, node/epoch, exam/attempt/student/seat/device IDs, exact policy version → signed proof/binding ID|bounded single-use challenge, signature verification, role-neutral service principal, previous binding ends on approved seat move|
|Heartbeat / policy sync|binding ID, credential ID, monotonic sequence, observed time, capabilities, applied policy version → acknowledgment/server time|reject stale credential/epoch and replay; missing heartbeat is an observation, not automatic proof of cheating|
|Evidence event intake|binding ID, exam ID, source sequence/type, signature, measurement time, server received time, minimal payload|unique credential/binding + sequence, dedupe same digest, out-of-order policy/retry, provenance and authenticity flags; audit denial|
|File evidence|bound attempt + upload slot/version, bytes digest, policy version, approved workspace/path identity class, signed observation lineage → file evidence record|verify challenge, scope, signature, replay and uploaded digest; opaque metadata accession, no direct storage access|
|Revocation/handoff|revocation version, credential and binding IDs, node authority transfer|cache bounded signed revocation state for offline, stale threshold and supervised exception policy pending|

Original file provenance requirement is evidence that the submitted file was created in the approved exam context on the assigned device under the active attempt and policy. Collect workspace creation/change evidence with session binding and verify it matches exact sealed bytes. Report incomplete lineage as unknown, including paths that point outside approved workspace or predate admission. Hash equality proves bytes, signed observation identifies the reporting credential and context. Compromised devices, copied content and partial telemetry constrain attribution. Verify controlled deployment, secure key storage and evidence capture before claiming local creation proof. IP/MAC, browser state and a valid hash alone never authorize device identity.

|Capability|Classification|Actual control and limitation|
|---|---|---|
|Registered device challenge, enrollment and scoped heartbeat|Feasible|managed credential, secure channel and server database|
|Policy application state, USB/peripheral and app observation|Feasible with limitations|managed Windows permissions, supported versions and false positives; test on campus hardware|
|Website/internet and LAN isolation rules|Feasible with limitations|approved allowlist via managed network controls with observable deny/test results; browser UI alone cannot enforce|
|File provenance evidence and supervised seat rebind|Feasible with limitations|key/role/seat/time binding plus signed workspace evidence; attribution confidence depends on integrity|
|Absolute prevention or proving origin from IP/MAC/hash alone|Infeasible under current constraints|local integrity assumptions and available signals are insufficient|
|Future sandboxed Code Judge|Conceptual only|separate approval and environment, never execute in upload/preview/storage|

Detection records observations, attribution links them to scoped evidence with confidence and enforcement denies or permits a capability under verified policy. Authorized seat change audit is not a violation.

## Biometric interface candidates

`enrollment request → verification provider template reference` only after policy/notice and consent or other institution-approved basis. 1:1 comparison binds identity claim to enrollment; PAD/liveness is separate evidence and policy version. Server receives bounded result (verified/failed/unavailable/review), reason code, timestamp, opaque reference and scoped signature or provider verification. Offline path needs a vetted local verifier and protected local material. No-camera/unavailable path routes to an owner-approved supervised alternative with audit and valid time window. Avoid storing raw images or templates in core DB. Consent handling, access, retention/deletion, threshold, retry limits and benchmark cohorts require review. Current frontend mock status imports as mock evidence only. Model selection is deferred until measured false acceptance/rejection and PAD performance across target hardware and access alternatives.

## Immutable commitment evidence V4.1

Candidate uses server-issued nonce and registered device credential, exact authority and binding epoch, exam/attempt, committed upload ID/generation, policy version, byte size, SHA-256 and monotonic event sequence plus evidence reference. Hash an immutable snapshot from an approved workspace after sealing against concurrent modification. Consider stable file identity/open handle semantics and verify snapshot matches transmitted bytes. Hash while a mutable handle is still writable creates TOCTOU risk. Observe Windows or device signal, provenance, integrity and policy compliance independently. USB, network download and local copy signals can support review but may be incomplete or compromised. Signed digest alone can still describe a copied or stale file. Feasible: bounded digest verification with pinned version. Feasible with limitations: protected device key and workspace lineage on managed hardware. Conceptual only: unselected attestation/recovery channels. Infeasible under current prototype: verified origin from browser, IP/MAC, digest or untrusted Agent claims alone. Missing, replayed, tampered, unsigned or incomplete mandatory evidence fails closed. See [recovery](20_ATTEMPT_RESUME_REBINDING_AND_RECOVERY.md).

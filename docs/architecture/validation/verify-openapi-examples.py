"""Documentation-only schema checks for SecureLab V4.1 OpenAPI 3.1."""
import json
from pathlib import Path
from jsonschema import Draft202012Validator, FormatChecker

spec = json.loads((Path(__file__).parents[1] / "openapi.yaml").read_text(encoding="utf-8"))
schemas = spec["components"]["schemas"]
identifier = "9eb95358-0906-4cca-a12e-5ba3c62220aa"
instant = "2030-01-01T05:00:00Z"
admission = {
    "id": identifier, "attemptId": identifier, "manifestVersion": 1,
    "manifestDigest": "a" * 64, "basis": "scheduled",
    "effectiveScheduledDeadline": instant, "admissionDeadline": instant,
    "completionDeadline": "2030-01-01T05:02:00Z",
    "uploadCompletionWindowSeconds": 120, "authorityEpoch": 1,
    "bindingEpoch": 1, "admittedAt": instant, "state": "receiving",
}
cases = [
    ("AdmissionView", admission, True),
    ("AdmissionView", dict(admission, uploadCompletionWindowSeconds=130), False),
    ("AdmissionView", dict(admission, basis="reopening"), False),
    ("AdmissionView", dict(admission, basis="reopening", uploadCompletionWindowSeconds=0,
                           admittedAt="2030-01-01T04:59:59Z", completionDeadline=instant), True),
    ("LockedAdmissionInput", {"manifestVersion": 1, "files": []}, False),
    ("LockedFileInput", {"uploadId": identifier, "generation": 1, "questionNo": 1,
                         "submissionName": "answer.py", "exactBytes": 2, "sha256": "a" * 64,
                         "partCommitments": [{"partNo": 1, "byteOffset": 0, "exactBytes": 2,
                                              "sha256": "a" * 64}]}, True),
    ("RetentionPolicyInput", {"category": "audit", "durationSeconds": None, "decisionRef": "policy-a"}, True),
    ("RetentionPolicyInput", {"category": "audit", "durationSeconds": -1, "decisionRef": "policy-a"}, False),
    ("Registration", {"scopeProof": "p", "profileConfirmation": True}, False),
    ("Registration", {"scopeProof": "p", "profileConfirmation": True, "password": "Example1", "passwordConfirmation": "Example1"}, True),
]
for name, value, expected in cases:
    root = {"$ref": f"#/components/schemas/{name}", "components": {"schemas": schemas}}
    actual = Draft202012Validator(root, format_checker=FormatChecker()).is_valid(value)
    assert actual == expected, f"{name}: expected {expected}, got {actual}"
print(f"Schema assertions: {len(cases)}/{len(cases)} passed")

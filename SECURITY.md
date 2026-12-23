# Security Policy

## Reporting

This is a local, zero-dependency developer tool. If you find a vulnerability — especially a false PASS, seal bypass, code execution through exam inputs, path traversal, or runner confusion — please report it privately via GitHub Security Advisories (once the repo is public) rather than a public issue with exploit details. Include a minimal runner + exam + command if possible.

## Scope / threat model

Read docs/THREAT_MODEL.md first. Key points:

- A runner command is arbitrary code the user chose to run. v0.2 is **not a sandbox**; do not run untrusted runners.
- Seal is integrity, not identity. Anyone who can write the exam can recompute the SHA-256. For a public commitment, commit exam JSON to git and publish the commit hash.
- Expected outputs live in exam.json. This is pre-registration for honest workflows, not a cryptographic blind exam.
- No network or LLM is used by seal/judge/inspect.
- Do not include secrets in seeds/exams; inputs and outputs are stored verbatim.

## Hardening already in place

- Tampered exam -> INVALID (exit 2), candidate never runs.
- Unknown/missing runner -> setup error exit 2; all-error seals refused.
- EPIPE/early-exit candidates -> FAIL report, not a judge crash.
- Timeout (<= 2^31-1 ms), stdout cap 2 MiB, stdin errors swallowed.
- Seed file cap 8 MiB, line cap 1 MiB UTF-8 bytes, nesting cap 128.
- JSON 1e400 preserved as JSON.rawJSON (cannot collide with ordinary object keys).
- Shrink budget 198 probes -> ≤399 runner calls; minimised only at fixpoint.

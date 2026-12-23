# Contributing to Oracle Forge

Thanks for considering a contribution. Keep changes small, deterministic and evidence-driven.

## Setup / verify

Node >= 24. Zero dependencies.

~~~powershell
node --test
node scripts/loc.mjs --check
node scripts/eval-csv-detection.mjs
node scripts/demo.mjs
node scripts/verify.mjs   # all of the above in one command
~~~

## Non-negotiable invariants

1. **No LLM judge.** Verdict comes from processes + canonical JSON comparison only.
2. **PASS is not proof.** Never change the caveat or claim equivalence in UI/docs.
3. **Seal covers format, name, oldCommand and cases.** Changing it requires a SPEC/test update.
4. **Candidate/old runner failures must be handled as data or setup errors — never as an uncaught judge crash or a vacuous PASS.**
5. **Shrink honesty:** minimized=true only at fixpoint. Respect the runner-call budget (≤400).
6. **Determinism:** same version + same seeds + same seed string gives the same case sequence.
7. **LOC gate:** runtime source (src + bin) must stay ≤468 nonblank lines (50% of v0.1). If you add code, remove some elsewhere; update docs/LOC.md.
8. **No new deps without strong reason**; no network calls in the judge.

## Pull requests

- Explain the failure mode you are fixing, with a regression test.
- Run node scripts/verify.mjs and paste the result.
- Keep README/SPEC/THREAT_MODEL/LOC honest and in sync with behavior.
- For new mutation adapters or HTTP support: start with an issue and a tiny fixture before a big PR.

## Good first issues

- Seed generator: add a targeted generator for a new type (dates, URLs, money).
- Examples: add a small real-world rewrite with a captured sealed exam.
- Docs: translate README to Chinese; test on another OS/Node 24 build.
- Runner adapters: Python/Go wrapper examples (JSONL is language-neutral).

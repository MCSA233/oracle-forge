---
name: oracle-forge
description: Seal the original implementation's behavior into a finite exam before an AI rewrite/migration/upgrade, then judge the candidate against it and shrink any divergence into a minimal counterexample. Use when rewriting a function/module, porting a CLI, upgrading a dependency, or when an agent claims "behavior is preserved".
---

# Oracle Forge

Goal: do not accept "the rewrite passes our tests" as evidence of parity. Seal a behavioral exam from the ORIGINAL first, then let the candidate sit it.

## Hard rules

1. **Seal before the rewrite is judged.** Never edit exam.json after sealing; its SHA-256 seal covers format, name, oldCommand and cases. If you edit it, the exam is INVALID.
2. **No LLM judge.** The verdict comes from running executables and canonical JSON comparison. Do not override a FAIL because the diff "looks fine".
3. **A PASS is not proof.** Say exactly: PASS_ON_SEALED_EXAM (N sealed cases); unseen inputs may still diverge. Never say "equivalent" or "proven correct".
4. **Do not hide a mismatch.** Show the minimal input, expected and actual. A counterexample that cannot be reproduced is not a counterexample.
5. **Seeds.** Use 3–10 realistic inputs from docs/tests/usage. Include objects with optional fields and arrays where relevant. Do not only use happy-path examples.
6. **Runner safety.** A runner is an arbitrary command. Do not pass secrets in exam files. Do not run untrusted runners.

## Workflow

1. Read how the CLI is invoked. If it is a library function, build a tiny JSONL runner:
   - read ONE JSON value from stdin (single line), run the function, print ONE JSON value to stdout, exit 0;
   - on invalid input it is fine to throw / exit non-zero. Both old and new should use the same convention.
2. Write seeds.jsonl (one JSON value per line).
3. Seal the original:
   - CLI: oracle-forge seal --old "node old.mjs" --seeds seeds.jsonl --out .oracle-forge --cases 200 --seed 7 --name "my rewrite"
   - MCP: call oracle_seal with {oldCommand, seeds, cases, seed, outDir, name}.
   - Use the actual CLI name/command from the repo; do not invent flags.
4. **Only after sealing**, produce the rewrite/migration in a separate file.
5. Judge the candidate:
   - CLI: oracle-forge judge --exam .oracle-forge/exam.json --new "node new.mjs" --old "node old.mjs"
   - MCP: call oracle_judge with {examPath, newCommand, oldCommand}.
   - Exit 0 = PASS_ON_SEALED_EXAM, 1 = FAIL, 2 = INVALID (seal/tamper/usage).
6. If FAIL: take counterexample.input (already shrunk when the original reproduces its sealed outcome), fix the candidate, re-run the SAME exam. Do not reseal to make a failure disappear.
7. If PASS: report cases, categories, seal prefix, and the caveat. Optionally try extra seeds/exam sizes to probe uncovered space — but label them as new exams, not a proof.

## If shrink is skipped

Pass --old if the exam's recorded oldCommand is not runnable from this directory. If the original no longer reproduces its sealed output, it may be nondeterministic or changed: report that; do not fake a shrink. Use --no-shrink to skip.

## MCP tools

- oracle_seal: oldCommand, seeds[] or seedsPath, cases, seed, outDir, name, timeoutMs, cwd
- oracle_judge: examPath, newCommand, oldCommand?, timeoutMs?, noShrink?, cwd?
- oracle_inspect: examPath

## Good final report shape

- Verdict: PASS_ON_SEALED_EXAM / FAIL
- Exam: N cases, categories, seal sha256:…
- For FAIL: minimal input, expected, actual, diff path, shrink N→M chars; whether original reproduced the sealed expectation
- Caveat: NOT A PROOF; only the sealed finite exam was checked.

## Plain-language mode (for non-programmers)

If the user says they do not code or are new to this:

1. Do the whole workflow for them (write runner, seeds, seal, judge). Do not ask them to type CLI commands.
2. Explain with a simple analogy: the original sets a sealed exam; the rewritten code sits it; a wrong answer is shrunk to the smallest example.
3. Specifically say what to look for: PASS_ON_SEALED_EXAM means the sealed cases all matched, NOT a proof of equivalence.
4. On FAIL, translate the minimal counterexample into one plain sentence before suggesting a fix; do not silently "fix" their code.
5. Point them to README.zh-CN.md and docs/USE_WITH_AI.md for the copy-paste version of this request.

## Docs for humans and agents

- README.md (English), README.zh-CN.md (plain Chinese), docs/USE_WITH_AI.md (prompts)
- docs/index.html (live explainer), docs/THREAT_MODEL.md (what it cannot do), AGENTS.md (repo agent guide)
- Never claim that an LLM review or a finite exam proves equivalence.

# AGENTS.md — for AI coding agents

Oracle Forge is a local, zero-dependency behavioral verification tool for AI code rewrites. The original implementation is the oracle: seal a generated exam from it first, then judge the candidate against the same untouched exam.

## When a user asks you to verify a rewrite, migration, upgrade, or port

1. Read [skills/oracle-forge/SKILL.md](skills/oracle-forge/SKILL.md) first. It defines the required workflow and language.
2. **Never modify the old implementation before sealing.** Seal first, judge second. Never reseal after judging starts.
3. Use the CLI (`node bin/oracle-forge.mjs`) or MCP tools; never invent a verdict with an LLM judgement.
4. Report: seal hash, case count, verdict, counterexample, and the "NOT A PROOF" caveat. Never call PASS a proof of equivalence.
5. If the user says they are not a programmer: do the steps yourself, explain in plain language, and do not ask them to type commands. The Chinese prompt template is in [docs/USE_WITH_AI.md](docs/USE_WITH_AI.md).

## Repo map

- [README.md](README.md) (English) / [README.zh-CN.md](README.zh-CN.md) (plain Chinese)
- [docs/index.html](docs/index.html) — human-friendly explainer (GitHub Pages)
- [docs/SPEC.md](docs/SPEC.md), [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md) — contrast and limits
- [docs/PROGRESS.md](docs/PROGRESS.md) — gates and evidence
- [docs/LAUNCH.md](docs/LAUNCH.md) — launch record
- `src/`, `bin/`, `tests/`, `examples/`, `scripts/`

## Local checks

Node >= 24; no dependencies.

~~~powershell
node scripts/verify.mjs   # tests + LOC gate + detection sweeps + visuals + both demos
~~~

## Hard boundaries

- Not a formal proof, not a sandbox, not an automatic fixer.
- Only run commands the user trusts. Do not put secrets in seeds or exams.
- Keep core runtime at/below the LOC gate (461/468 nonblank currently; see docs/LOC.md).
- If you add a new safety path, add a regression test and update THREAT_MODEL if it changes limits.

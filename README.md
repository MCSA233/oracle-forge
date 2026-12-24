# Oracle Forge

**English** · [简体中文](README.zh-CN.md) · [网页版介绍 / live explainer](https://MCSA233.github.io/oracle-forge/)

![Oracle Forge — seal the original's behavior before any rewrite](docs/hero.svg)

[![CI](https://github.com/MCSA233/oracle-forge/actions/workflows/ci.yml/badge.svg)](https://github.com/MCSA233/oracle-forge/actions/workflows/ci.yml) [![Release](https://img.shields.io/github/v/release/MCSA233/oracle-forge)](https://github.com/MCSA233/oracle-forge/releases/latest) [![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**Seal the original's behavior before any rewrite.**

> REA helps your agent understand what an app does. Oracle Forge helps you check whether the rewrite still does the same thing.

Oracle Forge turns an existing implementation into a **sealed behavioral exam**: a finite set of generated boundary inputs plus the original's recorded outputs, bound by a SHA-256 seal. Any AI rewrite, migration, upgrade or port can then sit that exam. The first mismatch is shrunk into a minimal counterexample — and the verdict is never an LLM's opinion.

**Status: v0.3.0 (2026-12-24) — public on GitHub: [MCSA233/oracle-forge](https://github.com/MCSA233/oracle-forge). Not published to npm.** v0.3 adds a plain-language onboarding layer (Chinese guide, live explainer, AI prompt, one-click demo). v0.2 cut the runtime source in half; v0.2.1 fixed a raw-number spoofing edge.

**No install? Try the [30-second mini exam](https://MCSA233.github.io/oracle-forge/#mini-exam) in your browser** — type one `"` and watch the rewrite and the original disagree. New here, or not a coder? Start with the [中文白话说明](README.zh-CN.md) or the [live explainer](https://MCSA233.github.io/oracle-forge/), see the [real-run report](docs/demo-report.html), or copy the [AI prompt](docs/USE_WITH_AI.md) and let a coding agent do the work. On Windows, double-click **一键体验.bat** to run both demos.

---

## The problem

"All tests pass" is weak evidence for a rewrite.

- Humans write tests around the examples they thought of. A confident rewrite is especially good at passing those.
- A 2026 study, *[Passing Parity Is Not Preserving Behaviour](https://dl.acm.org/doi/abs/10.1145/3843775.3844550)*, reports that 40.8% of translations that passed parity tests had actually diverged.
- REA (508k★, Dec 2026) made it possible for agents to inspect black-box software — but its own docs say its evidence is not ground truth; it does not generate the oracle that judges a reconstruction.

**If the original is available, you do not need to guess the tests. Let the original write the exam.**

## Demo: the bug five seeds missed

The fixture is a small CSV-field escaper. The rewrite handles commas and newlines, but forgets to double an embedded quote.

Five hand-written seeds all pass:

~~~jsonl
"Alice"
"Bob, Jr."
"line1\nline2"
""
"plain text"
~~~

Oracle Forge seals 60 cases from those seeds, then judges the rewrite:

~~~text
Oracle Forge · FAIL
  4 of 60 sealed cases diverged

  first mismatch  c0042 [mutation]  (minimized)
  input     "\""
  expected  {"ok":true,"value":"\"\"\"\""}
  actual    {"ok":true,"value":"\"\"\""}
  diff      $
  shrink    16 → 4 chars  (91 probes, 185 runner calls)

  NOT A PROOF: a pass means only that these sealed cases matched; unseen inputs can still diverge.
~~~

After the one-line fix, the same sealed exam passes:

~~~text
Oracle Forge · PASS_ON_SEALED_EXAM
  0 of 60 sealed cases diverged
~~~

The full captured transcript is in [docs/demo-output.txt](docs/demo-output.txt). Run it yourself with node scripts/demo.mjs.

## Second demo: structured seeds catch a missing default

A config-normalizer rewrite changed the original rule "active defaults to true unless explicitly false" into Boolean(input.active). All four normal seeds have an explicit boolean and pass. A structured-seed mutation drops that field; the original returns active true, the rewrite returns false:

~~~text
Oracle Forge · FAIL
  7 of 60 sealed cases diverged
  first mismatch  c0011 [mutation]  (minimized)
  input     {}
  expected  {"ok":true,"value":{"active":true,"limit":20,"name":"","tags":[]}}
  actual    {"ok":true,"value":{"active":false,"limit":20,"name":"","tags":[]}}
  diff      $.active
  shrink    56 → 2 chars  (1 probes, 5 runner calls)
~~~

The whole 56-character object is shrunk to {} — a single missing optional field is enough to expose the wrong default. After the fix the same exam returns PASS_ON_SEALED_EXAM (60/60). This demo exercises the object/array mutation breadth restored in v0.2.2.

Full transcript: [docs/demo2-output.txt](docs/demo2-output.txt). Run: node scripts/demo2.mjs.

## Quick start (Node >= 24)

No dependencies. No install step. No network.

~~~powershell
# from the repo root
node --test                      # 38 tests
node scripts/demo.mjs            # demo 1: CSV quote bug, FAIL -> fix -> PASS (about 17s)
node scripts/demo2.mjs           # demo 2: structured default bug, FAIL -> fix -> PASS

# seal an exam from the ORIGINAL
node bin/oracle-forge.mjs seal --old "node examples/01-csv-escape/old.mjs" ^
  --seeds examples/01-csv-escape/seeds.jsonl --cases 60 --seed 9 ^
  --out examples/01-csv-escape/.forge --name "csv field rewrite"

# judge a CANDIDATE against that same, untouched exam
node bin/oracle-forge.mjs judge --exam examples/01-csv-escape/.forge/exam.json ^
  --new "node examples/01-csv-escape/new.mjs"
# exit 0 = PASS_ON_SEALED_EXAM, 1 = FAIL, 2 = INVALID / usage / runner setup error

# after fixing the candidate, judge again (do NOT reseal)
node bin/oracle-forge.mjs judge --exam examples/01-csv-escape/.forge/exam.json ^
  --new "node examples/01-csv-escape/fixed.mjs"
~~~

PowerShell uses ^ for line continuation; on bash use \.

Useful flags: --json for machine-readable output, --timeout MS (default 2000, max 2147483647), --seed N for deterministic generation, --old CMD on judge to override the original runner for shrinking, --no-shrink to skip shrinking.

### Runner protocol

A runner is any command that repeats this for one input:

1. read **one JSON value** (a single line) from stdin;
2. write **one JSON value** to stdout and exit 0;
3. on an invalid input, exit non-zero (that is recorded as a real error outcome).

For a library function, wrap it in a 10-line CLI. Example Node runner:

~~~js
let raw = '';
for await (const c of process.stdin) raw += c;
const input = JSON.parse(raw);
process.stdout.write(JSON.stringify(myFunction(input)));
~~~

Seeds are JSONL: one JSON value per line. You give 3–10 realistic examples; Oracle Forge generates the rest.

## What Oracle Forge does

1. **Seal** — from your seeds it generates boundary, structural-mutation, type-crossing and raw-seed cases; runs the **original** on every case; writes exam.json with expected outcomes and a SHA-256 seal over format, name, oldCommand and cases.
2. **Judge** — verifies the seal, runs the **candidate** on the identical inputs, compares canonical JSON. No model is involved.
3. **Shrink** — on the first mismatch it tries smaller inputs that still make old and new disagree; all rounds are deterministic. It reports whether it reached a fixpoint or merely hit its budget (198 candidate probes, at most 399 runner calls), so "minimized" is never claimed without evidence.
4. **Report** — exact input, expected outcome, actual outcome, first diff path, shrink path, and this unavoidable caveat: **PASS_ON_SEALED_EXAM is not a proof of equivalence**.

Single-call outcomes are compared this way: success values canonically (object key order irrelevant, array order matters), errors by code. Error messages are not compared in v0.1–v0.2.

### What is sealed (and what is not)

- The seal covers format, name, oldCommand and every case input/expected pair.
- Edit one character of an exam after sealing → judge returns INVALID (exit 2) before running the candidate.
- **Seal is integrity, not identity.** Anyone who can write the exam can recompute the hash. For stronger public commitment, commit exam.json to git and publish the commit hash.
- The candidate must not be given the expected outputs for a truly blind evaluation. This is an honest pre-registration workflow, not a cryptographic commitment scheme.

## Why not just...

| Existing thing | What it does | What Oracle Forge adds |
|---|---|---|
| Unit/golden tests | You first think of the cases | The original writes the expected answers; boundary inputs are generated for you |
| Property-based testing | You write properties/invariants | You only need an executable original; the oracle is observed behavior |
| [REA](https://github.com/morluto/rea) | Understands a black box down to binaries | Does not judge a reconstruction; Oracle Forge is the sealed behavioral judge you run after understanding |
| [zerodiff](https://github.com/Hoos92/zerodiff) (0★ at writing) | Records real calls and replays them against a rewrite | Active boundary/mutation generation, sealed-before-candidate workflow, shrink + explicit convergence status |
| [port-anything](https://github.com/karolkulesza/port-anything) | Reads --help and generates CLI cases | Language-agnostic JSONL protocol, sealed exam, shrink, judge does not need the original except for shrinking |
| vibemin / patchslim / patchsift / slopcut / hunk-ablation / commit-delta | Ask which hunks a passing patch still needs | Not patch minimization: compares two complete implementations' behavior and hunts counterexamples |

We checked these neighbors before building; this is a new combination, not a wrapper around any of them. If you know a closer tool, open an issue — the README should be honest about prior art.

## What it is not (v0.2 limits)

- **Not a proof.** A finite exam cannot prove equivalence. Unseen inputs can still diverge.
- **Not a static analyzer.** It does not read the rewrite's code; old and new are black boxes.
- **Not a fuzzer for stateful systems.** It compares one input → one output per process. Files, DB state, network, timing, randomness and state across calls are not modeled.
- **Not immune to nondeterminism.** The original is replayed on the first mismatch before shrinking; if it no longer reproduces its sealed outcome, shrink is skipped. A nondeterministic original can still produce a noisy exam. A stability probe is on the roadmap.
- **Not exhaustive over types.** Seed/boundary mutation is deliberately dumb and deterministic; it is a strong net for common edge cases, not semantic analysis.
- **Not sandboxed.** A runner is arbitrary code you chose to run. Do not run untrusted runners or seal secrets.
- **Not super fast.** Each case starts a process. The 60-case demo takes ~13 s including shrink; a PASS takes ~3 s.
- Errors are compared only by code (exit code / timeout), not by message or type.
- Node >=24 (uses JSON.parse source-text access + JSON.rawJSON to handle huge valid JSON numbers without collapsing them to Infinity/null).

## Agent-native by design

- **MCP server** (stdio, JSON-RPC, no dependencies): node bin/oracle-forge-mcp.mjs
  - oracle_seal — oldCommand, seeds[] or seedsPath, cases, seed, outDir, name, timeoutMs, cwd
  - oracle_judge — examPath, newCommand, oldCommand?, timeoutMs?, noShrink?, cwd?
  - oracle_inspect — examPath
- **Skill**: [skills/oracle-forge/SKILL.md](skills/oracle-forge/SKILL.md) teaches an agent the hard rules: seal before rewrite, never edit exam, fail loudly on counterexample, never say "equivalent" from a PASS.
- Example MCP configuration (adjust the absolute path):
~~~json
{
  "mcpServers": {
    "oracle-forge": {
      "command": "node",
      "args": ["C:/path/to/OracleForge/bin/oracle-forge-mcp.mjs"]
    }
  }
}
~~~

## Verification

- **38 tests, 100% pass**: node --test (unit + CLI + MCP + regression tests; includes spoof and mutation-breadth regressions).
- Independent red-team v0.1 (2026-12-23) found 3 release blockers and 5 other issues; all were fixed with regression tests. See [docs/RED_TEAM.md](docs/RED_TEAM.md).
  - early-exit candidate + 300 KB stdin: normal FAIL JSON, not an uncaught EPIPE;
  - JSON 1e400: genuine JSON.rawJSON tokens, never Infinity/null and cannot be spoofed by a real object {"$number":"1e400"} (v0.2.1);
  - missing runner: setup error exit 2, never a vacuous exam that a bad command can PASS;
  - timeout overflow, shrink ≤400 runner calls, byte-based seed limit, depth guard.
- Independent v0.2 review: **PASS — ship, no blocker/high regression.** It recomputed the v0.1 baseline from git archive (936) and verified 456 at v0.2.0. See [docs/RED_TEAM_V0.2.md](docs/RED_TEAM_V0.2.md).
- v0.2.2 restores structured-seed mutation breadth (swap/truncate/nest/seed-derived keys) flagged by that review, plus a regression test.
- Demo: 4/60 mismatches found on buggy rewrite, shrink 16 → 4 chars; fixed rewrite 60/60 PASS. One command: node scripts/demo.mjs.
- Shareable real-run report: [docs/demo-report.html](docs/demo-report.html) · [PNG preview](docs/demo-report.png) (generated from captured judge JSON; open in a browser).
- CSV fixture detection sweep: across 200 deterministic generator seeds (60 cases each), 200/200 exams contained at least one divergence (median first mismatch 12 chars). Bounded micro-benchmark only — see [docs/detection-eval.txt](docs/detection-eval.txt).
- Second demo (structured config object): 7/60 divergences found, 56 → 2 char shrink; fixed candidate PASS 60/60. Transcript: [docs/demo2-output.txt](docs/demo2-output.txt).
- Config fixture detection sweep: across 200 generator seeds (60 cases each), 200/200 had at least one divergence; median first mismatch 58 chars. Bounded micro-benchmark only — [docs/detection-eval-config.txt](docs/detection-eval-config.txt).
- One-command verification chain: **node scripts/verify.mjs** → 38 tests, LOC gate, links/docs check, 2 detection sweeps, visual checks, 2 demos. Passes locally and on GitHub Actions (ubuntu-latest + windows-latest, Node 24; [v0.3.0 full-chain run](https://github.com/MCSA233/oracle-forge/actions/runs/51503464666)).
- LOC gate: **PASS** — nonblank source 936 → 461 (49.3% of v0.1), total lines 1009 → 493 (48.9%). Run node scripts/loc.mjs --check. See [docs/LOC.md](docs/LOC.md).

## What changed (v0.2 → v0.3.0)

CLI commands, exit codes, report shape and MCP API are unchanged. Runtime source: **461 nonblank lines = 49.3% of v0.1** (936 → 461; total lines 1009 → 493). Help text and MCP schemas moved out of JS into docs; tree helpers became shared; duplicate branches collapsed. Full ledger: [docs/LOC.md](docs/LOC.md).

- v0.2.0: same-feature half-size rewrite (456 nonblank). All 36 original tests pass; same demo seal hash and shrink result.
- v0.2.1: replaced collision-prone $number marker with JSON.rawJSON; adds 1 spoof test (37 total).
- v0.2.2: restores object/array mutation branches lost in v0.2 (swap, truncate, nest, seed-derived keys); adds 1 regression test (38 total); 461 nonblank.
- v0.3.0: accessibility layer for non-coders (README.zh-CN, docs/index.html, docs/USE_WITH_AI, 一键体验.bat, AGENTS.md, llms.txt, local link checker). No core runtime change: 461 nonblank, 38 tests, CLI/MCP contract unchanged except version.

Honest scope: structured object/array seeds now again get swap/truncate/nest/seed-derived-key mutations, but the RNG path differs from v0.1 (no byte-identical case sequence); determinism within a version is the contract. Internal src/* exports are not a public API promise. 
## Repository map

- src/util.mjs — canonical JSON, diff, raw-number handling, PRNG
- src/generate.mjs — deterministic seeds / boundary / mutation / type generator
- src/runner.mjs — JSONL process runner, timeout, output cap, error classification
- src/shrink.mjs — greedy deterministic counterexample shrinker
- src/exam.mjs — sealing, hash validation, judging, result summaries
- bin/oracle-forge.mjs — CLI
- bin/oracle-forge-mcp.mjs — MCP stdio server
- skills/oracle-forge/SKILL.md — agent workflow
- examples/01-csv-escape/ — string-input CSV quote bug fixture
- examples/02-config-normalize/ — structured object/default bug fixture (v0.2.2 mutation breadth)
- tests/ — 38 tests + fixtures
- README.zh-CN.md — plain Chinese guide; docs/index.html — friendly landing page (GitHub Pages)
- docs/USE_WITH_AI.md — copy-paste prompts for non-coders; AGENTS.md + llms.txt — agent discoverability
- 一键体验.bat — Windows double-click launcher for both demos
- scripts/check-links.mjs — local link gate
- docs/ — SPEC, THREAT_MODEL, PLAN, PROGRESS, RED_TEAM (+ V0.2), LOC, demo transcript

## Roadmap (after v0.3)

- v0.4: HTTP adapter; --repeat stability check; config-based runners without shell quoting; auto-harvest seeds; extend structured-seed mutation coverage.
- Later: GitHub Action that seals on the base commit and judges candidates; public “sealed exams” for popular rewrites; coverage-guided generation; stateful adapters; multi-language examples.
- Not planned: a model-based judge, hosted data collection, claims of formal equivalence.

## Community

- [README.zh-CN.md](README.zh-CN.md) — 给普通人的白话入口；[docs/USE_WITH_AI.md](docs/USE_WITH_AI.md) — 让 AI 替你跑的提示词
- [docs/index.html](docs/index.html) — friendly landing page (GitHub Pages: https://MCSA233.github.io/oracle-forge/)
- [CONTRIBUTING.md](CONTRIBUTING.md) — invariants, verification commands, good first issues
- [SECURITY.md](SECURITY.md) — private reports; threat model
- [docs/LAUNCH.md](docs/LAUNCH.md) — launch kit and public launch record
- [docs/demo-report.html](docs/demo-report.html) — shareable real-run report
- [Launch story on DEV](https://dev.to/mcsa233/your-ai-rewrite-passed-your-tests-does-it-pass-the-originals-exam-6o3) — the bug five hand-written seeds missed
- [Feedback & suggestions](https://github.com/MCSA233/oracle-forge/discussions/1) — tell me where the explainer fails; English or Chinese welcome
- If this saves you from one silent rewrite bug, star the repo or share the real-run report so others can find it.

## License

MIT. See [LICENSE](LICENSE).

## Naming and status

Oracle Forge is a public open-source project: an **open-source developer tool** for behavioral verification of AI rewrites (differential testing). “Oracle” here means the original implementation is the source of expected behavior — not Oracle Corporation. Author display name: A2ZH (GitHub login MCSA233). No npm publication yet; no fabricated stars, users, benchmarks, or “production-ready” claims.


## More tools from the same maker (2026-12-24)

- **[稳不稳 WenBuWen](https://mcsa233.github.io/wenbuwen/)** ([source](https://github.com/MCSA233/wenbuwen)) — Does your data claim survive reasonable analysis choices? A zero-install, Chinese, browser-only multiverse / specification-curve check for a CSV: every covariate subset × outlier policy, 128 specs, and the single choice that most changes significance.
- **[一票翻盘 FlipOne](https://mcsa233.github.io/flipone/)** ([source](https://github.com/MCSA233/flipone)) — How many data points away is your significant result from flipping? A zero-install Welch t-test fragility check: drop one row, swap one group, or change one observed value; every candidate is re-verified from raw data.

Both are local-first, zero-dependency, simulated-data demos; not externally validated. OracleForge is still maintained — these are sibling statistical-literacy tools, not replacements.

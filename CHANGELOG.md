# Changelog

Public releases: [v0.3.0](https://github.com/MCSA233/oracle-forge/releases/tag/v0.3.0) · [v0.2.2](https://github.com/MCSA233/oracle-forge/releases/tag/v0.2.2).

## Unreleased — 2026-12-25

Docs/landing only; runtime and tests unchanged.

- Add a no-install **30-second mini exam** to docs/index.html: the five hand-written seeds pass both versions; a user-typed `"` reveals the 4-character vs 3-character output difference. It uses the same `csvField` logic as examples/01-csv-escape old.mjs / new.mjs.
- Fix a pre-existing narrow-screen bug: the five trust metrics used an inline 5-column grid and overflowed at 320px; they now use a responsive `.trust-steps` grid (5 → 2 → 1 columns).
- Reveal cites the real run in `judge-fail.json`: 4/60 mismatches, minimal counterexample `"`, 16 → 4 chars, seal `sha256:2256e5ad…f7302`; links to demo-report.html. Includes mobile layout and static checks in `scripts/check-visual.mjs`.

## v0.3.0 — 2026-12-24

Accessible onboarding for non-coders. No core runtime change: 461 nonblank, 38 tests, same CLI/MCP contract except the version string.

- Add README.zh-CN.md: plain-language Chinese guide (what it is, what to call it, 3 ways to use it, how to read verdicts, FAQ).
- Add docs/index.html: friendly live explainer with copy-the-prompt button (GitHub Pages); add docs/USE_WITH_AI.md with copy-paste Chinese/English AI-agent prompts.
- Add 一键体验.bat (Windows double-click runs both demos), AGENTS.md and llms.txt for AI discoverability, and a plain-language mode note in skills/oracle-forge/SKILL.md.
- Add scripts/check-links.mjs local link gate and extend visual checks; docs updated; repo About/topics/homepage refreshed.
- README top adds a “new here / not a coder?” route; old “working name / will rename” text replaced with the public naming and status.

## v0.2.2 — 2026-12-24

Follow-up after independent v0.2 review finding A (structured-seed mutation breadth reduced).

- Restore lost mutation branches: array swap + truncate, object value nesting, and seed-derived key pool.
- Add deterministic regression test covering these branches → 38/38 tests. LOC 457 → 461 nonblank (49.3% of v0.1); still ≤50%.
- CSV all-string demo seal hash unchanged. Cross-version RNG sequence for structured seeds is not promised; within-version determinism holds.

## v0.2.1 — 2026-12-24

Safety follow-up after independent v0.2 review found the old $number marker could be spoofed by a real object.

- Replace marker representation with genuine JSON.rawJSON tokens from JSON.parse source-text access (Node 24). canonical/firstDiff/depth/clone/stringify are rawJSON-aware.
- A user object {"$number":"1e400"} is now an ordinary object and cannot match a real 1e400 output; such seeds serialize normally.
- Add spoof regression test → 37/37 tests. LOC 456 → 457 nonblank (48.8% of v0.1). Demo seal hash unchanged.
- Docs: honest scope note for structured-seed mutation simplification (review finding A).

## v0.2.0 — 2026-12-24

Same CLI/MCP features; 36 original tests unchanged except version assertion. Hard requirement met: runtime source nonblank lines 936 → 456 (48.7%, -51.3%); total lines 1009 → 488. Static CLI help + MCP schemas moved into docs data; shared tree helpers; duplicate branches collapsed.
Independent v0.2 review: PASS — ship (docs/RED_TEAM_V0.2.md). Verified: 36/36 tests; LOC gate PASS; demo same seal hash and same 16→4 shrink; 200-seed detection 200/200.
Known simplification: structured object/array seed mutation has fewer branches than v0.1; all-string CSV demo byte-identical.

## v0.1.0 — 2026-12-23

First release candidate. Seal/judge/inspect CLI, deterministic boundary/mutation generator, JSON runner with timeout + setup errors + raw large-number handling, deterministic shrinker with honest budget/convergence, MCP server, agent Skill, 36 tests.
Independent red-team found a blocker + 2 high findings; all fixed with regression tests (docs/RED_TEAM.md).

# Changelog

Public release: [v0.2.2](https://github.com/MCSA233/oracle-forge/releases/tag/v0.2.2) — 2026-12-24.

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

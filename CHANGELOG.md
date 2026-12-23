# Changelog

## v0.2.0 — 2026-12-24

Same features, same API, same 36 tests. Hard requirement met: runtime source nonblank lines 936 → 456 (48.7%, -51.3%); total lines 1009 → 488. Static CLI help + MCP schemas moved into docs data; shared tree helpers; collapsed duplicate checks.
Verified: 36/36 tests; LOC gate PASS; demo same seal hash and same 16→4 shrink; 200-seed CSV detection 200/200.

## v0.1.0 — 2026-12-23

First release candidate. Seal/judge/inspect CLI, deterministic boundary/mutation generator, JSON runner with timeout + setup errors + raw large-number handling, deterministic shrinker with honest budget/convergence, MCP server, agent Skill, 36 tests.
Independent red-team found a blocker + 2 high findings; all fixed with regression tests (docs/RED_TEAM.md).

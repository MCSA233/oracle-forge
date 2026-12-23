# LOC ledger — v0.1 → v0.2

The hard requirement: **v0.2 must use at most half the nonblank source lines of v0.1**, with the same features and all tests still green.

Scope measured: runtime source only — every .mjs in src/ and bin/. NOT counted: tests, examples, docs, skills, scripts, package metadata. This is the honest metric for “code” review; prose was already kept out of source as much as practical.

Baseline recorded *after* red-team fixes (the fair baseline; 2026-12-23 23:58 local): **936 nonblank / 1009 total** across 7 files.

- src/exam.mjs: 182 nonblank
- src/generate.mjs: 172
- src/runner.mjs: 78
- src/shrink.mjs: 118
- src/util.mjs: 108
- bin/oracle-forge.mjs: 163
- bin/oracle-forge-mcp.mjs: 115

Target for v0.2: **≤468 nonblank and ≤504 total** (≤50%). Gate: node scripts/loc.mjs --check must print PASS and exit 0.

(A pre-fix baseline was 864/1009... was 864 nonblank before adding validation; we deliberately use the larger post-fix baseline and still require half, so the reduction is not achieved by dropping safety code.)

> TODO after v0.2 rewrite: replace this paragraph with measured after table and percentage.

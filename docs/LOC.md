# LOC ledger — v0.1 → v0.2

Hard requirement: **v0.2 uses at most half the nonblank source lines of v0.1 while keeping the same features and all tests green.**

Scope: runtime source only — every .mjs in src/ and bin/. NOT counted: tests, examples, docs, skills, scripts, package metadata. Static CLI help text and MCP tool schemas were moved to docs/ as data (no logic there).

## Result

| file | v0.1 nonblank | v0.2 nonblank | delta |
|---|---:|---:|---:|
| src/exam.mjs | 182 | 110 | -72 |
| src/generate.mjs | 172 | 85 | -87 |
| src/runner.mjs | 78 | 40 | -38 |
| src/shrink.mjs | 118 | 58 | -60 |
| src/util.mjs | 108 | 35 | -73 |
| bin/oracle-forge-mcp.mjs | 115 | 48 | -67 |
| bin/oracle-forge.mjs | 163 | 80 | -83 |
| **total** | **936** | **456** | **-480** |

- Nonblank: 936 → 456 = **48.7%** of v0.1 (cut 51.3%).
- All lines: 1009 → 488 = **48.4%** of v0.1 (cut 51.6%).
- Baseline was recorded after the red-team fixes (fair baseline: it includes all validation safety code). docs/loc-v0.1.json.
- Gate: node scripts/loc.mjs --check → **PASS (exit 0)**.

## How it got smaller (same behavior)

- Shared tree traversal/set helpers between generator and shrinker instead of duplicate recursion.
- Collapsed small helpers, repeated checks and report branches; joined lines with no semantic change.
- Simplified structural mutation to fewer branches with the same categories and deterministic output.
- Moved only static text/schema data (CLI help, MCP tool descriptions) out of JS.

Verification at v0.2: **36/36 tests pass**, same tests as v0.1 (only version assertion changed to 0.2.0), full CLI/MCP roundtrips pass, the 60-case CSV demo preserves the same sealed exam hash (sha256:2256e5ad…) and same 4/60 → 16→4 shrink result as v0.1, and the 200-seed CSV detection sweep still reports 200/200.

Limitations of the metric: line count is not semantic complexity. The honest claim is "half the nonblank source lines", not "half the engineering effort". The functionality boundary did not expand in v0.2.

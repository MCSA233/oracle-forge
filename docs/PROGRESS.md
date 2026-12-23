# Progress Log / 阶段复盘

主计划见 [PLAN.md](PLAN.md). 这里记录 Gate 结果与阶段回顾（只写已经发生的事实）。

## Phase 0 — 研究 / 方向 — DONE 2026-12-23
- 产出：新项目/研究/rea解剖与空白.md、痛点与查重.md、方向决策.md。
- Evidence: REA 508,621★ at 23:26; agent receipts/patch ablation/parity landscape checked; D1 chosen after checking 6 patch tools and nearest parity tools (zerodiff 0★, port-anything, moonsmith, Parity).
- Gate: PASS.

## Phase 1 — SPEC + THREAT MODEL — DONE 2026-12-23
- docs/SPEC.md + docs/THREAT_MODEL.md; outcomes, seal formula, budget, limits written before tests were finalized.
- Gate: PASS. Changes after red team kept in sync.

## Phase 2 — v0.1.0 MVP + red-team hardening — DONE (tag v0.1.0)
- CLI seal/judge/inspect, generator, runner, shrink, canonical/raw-number, MCP server, Skill, 36 tests.
- Independent red team: BLOCK -> 3 blockers/high + secondaries fixed with regression tests. See RED_TEAM.md.
- Demo: FAIL 4/60, shrink 16→4 chars; fixed candidate PASS 60/60. One command.
- Gate: PASS. v0.1 baseline after fixes: 936 nonblank / 1009 total across 7 runtime files.

## Phase 3 — independent red-team + fixes — DONE
- See RED_TEAM.md. 36/36 tests pass after all fixes.
- Reviewer lesson kept: candidate runner is untrusted boundary; "minimized" needs a stop reason & budget; PASS is bounded evidence.
- Accepted residual risks documented in THREAT_MODEL.md.

## Phase 4 — v0.2 half-size rewrite — DONE (tag v0.2.0 expected)
- Same features, same tests (only version assertion 0.1.0→0.2.0), no new feature.
- **936 → 456 nonblank** (−51.3%; =48.7% of v0.1). Total 1009 → 488 (−51.6%).
- Per file: exam 182→110, generate 172→85, runner 78→40, shrink 118→58, util 108→35, CLI 163→80, MCP 115→48.
- Static help + MCP schema moved out of JS to docs; shared traversal helpers; duplicate branches collapsed.
- Verification: node --test 36/36; node scripts/loc.mjs --check PASS; demo same seal hash 2256e5ad… and same 4/60, 16→4 shrink; 200-seed sweep 200/200; node scripts/verify.mjs.
- Gate: PASS.

## Phase 5 — demo / launch prep — IN PROGRESS / NEXT
- README (EN), demo transcript, detection sweep, docs/RED_TEAM, LOC ledger done.
- Next: maybe a visual card / short GIF, a second real-world-flavoured demo, GitHub repo setup and npm publish prep (needs credentials; do not claim yet).
- Need external validation from real users before "popular project" claims.

## Phase 6 — public launch — pending credentials
- GitHub repo/npm not yet published. Do not claim otherwise.

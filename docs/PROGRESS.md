# Progress Log / 阶段复盘

主计划见 [PLAN.md](PLAN.md). 这里记录 Gate 结果与阶段回顾（只写已经发生的事实）。

## Phase 0 — 研究 / 方向 — DONE 2026-12-23

- 产出：新项目/研究/rea解剖与空白.md、痛点与查重.md、方向决策.md。
- Evidence: REA 508,621★ at 23:26; agent receipts/patch ablation/parity landscape checked; D1 chosen after checking 6 patch tools and nearest parity tools (zerodiff 0★, port-anything, moonsmith, Parity).
- Gate: PASS.

## Phase 1 — SPEC + THREAT MODEL — DONE 2026-12-23

- docs/SPEC.md + docs/THREAT_MODEL.md; outcomes, seal formula, budget, limits written before tests were finalized.
- Gate: PASS. Changes after red team are documented in SPEC (kept in sync).

## Phase 2 — v0.1.0 MVP — DONE (pre-commit)
 
- CLI seal/judge/inspect, generator, runner, shrink, canonical/raw-number, MCP server, Skill, 36 tests.
- Demo: FAIL 4/60, shrink 16→4 chars; fixed candidate PASS 60/60. One command.
- Gate: PASS.
- LOC baseline after red-team fixes: 1009 total / 936 nonblank across src+bin (docs/loc-v0.1.json).
  (Before fixes: 806/740; fixes added important validation, which is why the fair baseline is the post-fix count.)

## Phase 3 — Independent red team — DONE
- Verdict before fixes: BLOCK (F1 blocker; F2/F3 high; F4/F5 etc). 
- 6 blockers/high + secondary all resolved with tests. See RED_TEAM.md and suite (36/36).
- Reviewed budget semantics, false PASS surface, runner failure boundary.
- Remaining risks accepted in THREAT_MODEL.

## Phase 4 — v0.2 half-size rewrite — IN PROGRESS (next)
- Target: ≤468 nonblank / ≤504 total (≤50% of 936/1009), same features, same tests.
- Gate: node --test all green; node scripts/loc.mjs --check PASS; demo PASS; tag v0.2.0; record LOC comparison.

## Phase 5 — killer demo / launch — NEXT
- Demo transcript is captured; need HTML share card / GIF maybe; verify citations; maybe extra second demo.
- README already full.

## Phase 6 — public launch — pending credentials
- GitHub repo/npm not yet published. Do not claim otherwise.

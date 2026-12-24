# Progress Log / 阶段复盘

主计划见 [PLAN.md](PLAN.md). 这里记录 Gate 结果与阶段回顾（只写已经发生的事实）。

## Phase 0 — 研究 / 方向 — DONE 2026-12-23
- 产出：研究/工具与实验/rea解剖与空白.md、痛点与查重.md、方向决策.md。
- Evidence: REA 508,621★ at 23:26; agent receipts/patch ablation/parity landscape checked; D1 chosen after checking 6 patch tools and nearest parity tools (zerodiff 0★, port-anything, moonsmith, Parity).
- Gate: PASS.

## Phase 1 — SPEC + THREAT MODEL — DONE 2026-12-23
- docs/SPEC.md + docs/THREAT_MODEL.md; outcomes, seal formula, budget, limits written before tests were finalized.
- Gate: PASS. Changes after red team kept in sync.

## Phase 2 — v0.1.0 MVP + red-team hardening — DONE (tag v0.1.0)
- CLI seal/judge/inspect, generator, runner, shrink, canonical/raw-number, MCP server, Skill, 36 tests.
- Independent red team: BLOCK → 3 blockers/high + secondaries fixed with regression tests. See RED_TEAM.md.
- Demo: FAIL 4/60, shrink 16→4 chars; fixed candidate PASS 60/60. One command.
- Gate: PASS. v0.1 baseline after fixes: 936 nonblank / 1009 total across 7 runtime files.

## Phase 3 — independent red-team + fixes — DONE
- See RED_TEAM.md. 36/36 tests passed after all fixes. Accepted risks in THREAT_MODEL.md.

## Phase 4 — v0.2 half-size rewrite — DONE (tag v0.2.0)
- Same CLI/MCP features; 36 original tests untouched except version assertion.
- **936 → 456 nonblank** (−51.3%; =48.7% of v0.1). Total 1009 → 488 (−51.6%).
- Per file: exam 182→110, generate 172→85, runner 78→40, shrink 118→58, util 108→35, CLI 163→80, MCP 115→48.
- Static help + MCP schema moved out of JS to docs; shared traversal helpers; duplicate branches collapsed.
- Verification: node --test 36/36; node scripts/loc.mjs --check PASS; demo same seal hash 2256e5ad… and same 4/60, 16→4 shrink; 200-seed sweep 200/200; clean-clone verify PASS.
- Independent v0.2 review: **PASS — ship; no blocker/high.** Baseline recomputed from git archive; 36 tests not removed. See docs/RED_TEAM_V0.2.md.
- Non-blocking review findings: (A) structured-seed mutation breadth reduced, documented; (B) pre-existing $number tag spoof ambiguity; (C) internal exports changed.

## Phase 4b — v0.2.1 safety follow-up — DONE (tag v0.2.1)
- Fixed B: parseJson now returns JSON.rawJSON tokens; cannot be spoofed by {"$number":"1e400"}; 1 spoof test added → **37/37**; LOC 456→457 (48.8% of v0.1). Demo same seal hash.
- Did not restore (A) in this patch; recorded as known simplification and v0.3 item.
- Independent v0.2 review remains PASS; we re-ran full verify after edits.


## Phase 4c — v0.2.2 restore mutation breadth (review finding A) — DONE (tag v0.2.2)
- Restored array swap/truncate, object nest, seed-derived key pool; 1 deterministic regression test (now 38 tests).
- LOC 457 → 461 nonblank (49.3% of v0.1), still under 50%; CSV demo seal unchanged.
- This directly addresses the independent v0.2 review's only non-blocking functionality finding; review C (internal exports) remains a documented non-promise.

## Phase 5 — demo / launch prep — IN PROGRESS
- README (EN), demo transcript, detection sweep, docs/RED_TEAM, LOC ledger done.
- 2026-12-24: added docs/hero.svg, docs/demo-report.html (from real judge JSON), docs/LAUNCH.md, CONTRIBUTING.md, SECURITY.md, .github issue/PR templates; npm pack dry-run includes required files.
- Added second demo (examples/02-config-normalize): structured config object; missing active default bug; 7/60 divergences; shrink 56 → 2 chars to {}; fixed PASS 60/60. Config detection sweep 200/200 (median first mismatch 58 chars). Included in verify + README.
- Next: real user feedback, GitHub repo/npm publish (needs user credentials; do not claim published).

## Phase 6 — public launch — GitHub DONE 2026-12-24
- Public GitHub repo: https://github.com/MCSA233/oracle-forge . main + tags pushed.
- GitHub Actions first public run [51499622928](https://github.com/MCSA233/oracle-forge/actions/runs/51499622928): **success** on ubuntu-latest and windows-latest (Node 24; then: node --test, LOC gate, demo).
- CI workflow now calls node scripts/verify.mjs (full chain: tests, LOC gate, both detection sweeps, visuals, both demos). Full-chain run [51499850697](https://github.com/MCSA233/oracle-forge/actions/runs/51499850697): **success on both ubuntu-latest and windows-latest** (Node 24).
- Release v0.2.2 published: https://github.com/MCSA233/oracle-forge/releases/tag/v0.2.2 . Tag target de47e13; asset OracleForge_v0.2.2_20261224.zip (297,088 bytes).
- npm not published (name availability not confirmed; package remains private). No real users/stars yet; do not claim otherwise.

## Phase 7 — v0.3.0 accessible onboarding (2026-12-24) — DONE

- Added README.zh-CN.md (plain Chinese), docs/index.html (GitHub Pages explainer incl. report screenshot + copy-prompt button), docs/USE_WITH_AI.md (copy-paste Chinese/English AI prompts), 一键体验.bat, AGENTS.md, llms.txt, Skill plain-language mode.
- Added scripts/check-links.mjs (53 local links, 0 broken) + extended visual checks; README top/roadmap/naming/community; docs CLI_HELP/SPEC/LOC/THREAT/CHANGELOG updated; package metadata now version 0.3.0.
- Full verify PASS: 38 tests, LOC 936→461 (49.3%), link check, 2×200/200 sweeps, visuals, both demos. Transcript: docs/verify-v0.3.0.txt. Core runtime unchanged.
- GitHub Actions: main run [51503464666](https://github.com/MCSA233/oracle-forge/actions/runs/51503464666) success; tag run [51503464815](https://github.com/MCSA233/oracle-forge/actions/runs/51503464815) success — ubuntu-latest + windows-latest, Node 24.
- GitHub Pages enabled from main/docs: https://MCSA233.github.io/oracle-forge/ (built, HTTP 200; copy button and layout tested in headless Chromium).
- Release v0.3.0: https://github.com/MCSA233/oracle-forge/releases/tag/v0.3.0 — asset OracleForge_v0.3.0_20261224.zip (318,977 bytes).
- Repo About/homepage/topics updated (homepage→Pages; added ai-coding, regression-testing, software-testing, oracle-based-testing, beginner-friendly).
- Naming note: GitHub display name is A2ZH, but login/URL stays MCSA233 because the A2ZH login is owned by a different account. All links remain MCSA233 to avoid 404; user needs to choose an available login or keep the display name. No blind rename.

## Phase 8 — promotion & feedback (2026-12-24)
- Created GitHub Discussion #1: https://github.com/MCSA233/oracle-forge/discussions/1 (feedback wanted; asks where the explainer fails, prior art, blockers).
- Published DEV Community article through OAuth-created account mcsa233: https://dev.to/mcsa233/your-ai-rewrite-passed-your-tests-does-it-pass-the-originals-exam-6o3
- Added sitemap.xml, robots.txt, canonical + SoftwareApplication JSON-LD to landing; linked launch article + feedback thread in README/README.zh-CN/landing.
- Baseline before promotion: GitHub traffic views 0 / clones 0 / stars 0. Hacker News and Reddit unreachable from this network; direct posting attempt failed. No fake views/stars.

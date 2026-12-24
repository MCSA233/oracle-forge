# Launch Kit — Oracle Forge (v0.2.2)

状态（2026-12-24）：**已公开到 GitHub** — https://github.com/MCSA233/oracle-forge （main + tags 已推送）。Release v0.2.2: https://github.com/MCSA233/oracle-forge/releases/tag/v0.2.2 （附 zip）。npm 仍未发（名称可用性未确认，包保持 private）。下面保留发布清单作为记录。

## Repository metadata (suggested)

- **Name**: oracle-forge
- **About**: Seal the original's behavior before any rewrite — sealed behavioral exams, deterministic judging, and minimal counterexamples for AI rewrites.
- **Topics**: oracle, differential-testing, testing, verification, ai-agents, agent-tools, mcp, code-migration, refactoring, nodejs, developer-tools
- **License**: MIT
- **Site**: none (do not set a fake homepage)
- **Release**: v0.2.2 (tag exists locally)
- **Assets**: OracleForge_v0.2.2_20261224.zip
- **Naming note**: Oracle Forge is a working name; npm availability not confirmed (npm queries timed out). Search npm/GitHub before publishing; rename if occupied.

## Release notes (copy from CHANGELOG.md)

v0.2.2 — restored structured-seed mutation breadth (38 tests, 461 nonblank, 49.3% of v0.1).
v0.2.1 — JSON.rawJSON replaces the collision-prone number tag.
v0.2.0 — same-feature half-size rewrite.
v0.1.0 — red-team-hardened initial release.

## Show HN copy

- **Title**: Show HN: Oracle Forge – sealed behavioral exams for AI rewrites
- First comment (draft, honest):

  > I kept seeing AI rewrites pass the tests we thought of and still differ on edge cases. Oracle Forge turns the original implementation into a finite sealed exam: seeds + boundary/mutation inputs, expected outputs, SHA-256 seal. A candidate is run against the same exam; the first mismatch is shrunk to a minimal counterexample. No LLM in the judge.
  >
  > A 2026 study reports 40.8% of translations that passed parity tests had actually diverged. Oracle Forge is not a proof — PASS only covers the sealed exam. This is v0.2: CLI + MCP + Skill, zero deps, Node 24. Independent red-team found a blocker and high issues; fixed with regression tests. Feedback on blind spots and the runner protocol is welcome.

## Chinese short post (draft)

> 做个小开源：**Oracle Forge**。让 AI 改代码前，先让原版出一张封好的行为考卷；候选逐题跑，第一处分叉自动缩成最小反例。没有 LLM 裁判。
> 60 题 CSV demo：5 个普通 seeds 全过；封卷后找出 4 处，缩到 1 个双引号；修好 60/60 PASS。PASS 不是证明等价。
> 38 测试、零依赖、MCP + Skill。独立红队审计 + v0.2 复核 PASS；源码 936→461 行（不到一半）。
> GitHub 没发出来（缺账号授权）。想要链接的蹲一下。

## Pre-publish checklist (needs user)

1. User authorizes GitHub access / signs in.
2. Add origin remote, push main and tags v0.1.0, v0.2.0, v0.2.1, v0.2.2.
3. Wait for GitHub Actions CI (Ubuntu + Windows, Node 24): node --test, LOC gate, demo.
4. Verify repo About/topics/license and README hero render.
5. Optional npm: check npm view oracle-forge first; set private to false only after availability confirmed; publish with --access public.
6. Update README status (remove not-yet-published wording), add links, update summary.
7. Do NOT claim stars/users/production-ready; none yet.

## Post-launch asks (real feedback)

- Run node scripts/verify.mjs and report failures.
- Challenge the oracle: give a seed type where the 4 categories miss a bug.
- Review false-PASS paths; see docs/THREAT_MODEL.md.
- Nominate a real rewrite to test (library/serializer/CLI).

## What not to do

- Do not fabricate stars, users, benchmarks, or proven equivalent claims.
- Do not publish with a collision-prone name; verify first.
- Do not change the v0.2.2 tag after announcement; cut a new patch if needed.

# Launch Kit — Oracle Forge (v0.3.0)

状态（2026-12-24）：**已公开** — GitHub https://github.com/MCSA233/oracle-forge · Pages https://MCSA233.github.io/oracle-forge/ · Release v0.3.0 https://github.com/MCSA233/oracle-forge/releases/tag/v0.3.0 （附 zip）。npm 仍未发（名称可用性未确认，包保持 private）。下面保留发布清单作为记录。

## Repository metadata (suggested)

- **Name**: oracle-forge
- **About**: Give AI rewrites an exam from the original: sealed behavioral tests, minimal counterexamples, no LLM judge. CLI + MCP + Skill; plain-Chinese guide.
- **Topics**: oracle, differential-testing, testing, verification, ai-agents, agent-tools, mcp, code-migration, refactoring, nodejs, developer-tools, ai-coding, regression-testing, software-testing, oracle-based-testing, beginner-friendly
- **License**: MIT
- **Site**: https://MCSA233.github.io/oracle-forge/
- **Release**: v0.3.0 (tag pushed; latest release)
- **Assets**: OracleForge_v0.3.0_20261224.zip (318,977 bytes)
- **Naming note**: Oracle Forge is the live name. npm not confirmed. GitHub display name is A2ZH, but login/URL is MCSA233; the A2ZH login is owned by another account, so links stay MCSA233 until user chooses an available login.

## Release notes (copy from CHANGELOG.md)

v0.3.0 — accessible onboarding: Chinese README, live explainer, AI prompts, one-click demo, link gate. Core runtime unchanged (38 tests, 461 nonblank).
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
- Do not change the v0.3.0 tag after announcement; cut a new patch if needed.

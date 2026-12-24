# Independent Red-Team Audit — v0.1 (2026-12-23)

A separate red-team agent (no access to this conversation's reasoning; given spec + repo) read docs/src/tests and tried to break the release candidate. It returned **BLOCK** with 3 release blockers and 5 secondary findings. All were reproduced, fixed, and now have regression tests.

Full audit: 研究/工具与实验/red-team-v0.1.md (local research, not part of the repo). Release decision after fixes: **ship candidate**.

| ID | Sev | Finding | Resolution | Regression |
|---|---|---|---|---|
| F1 | blocker | A candidate that exits before consuming a 900 KB stdin caused an uncaught stdin EPIPE; judge exited 1 with empty stdout and no --json report | attach error handlers to child stdin/stdout/stderr before writing; swallow early-close writes; still resolve outcome | F1: 300 KB seed + exit0 runner -> valid FAIL JSON, no unhandled error |
| F2 | high | Valid JSON 1e400 parses to Infinity; canonical threw, seal/judge exited 2. JSON.stringify would silently turn it into null | JSON.parse source-text reviver -> {$number:"1e400"}; JSON.rawJSON -> raw token again; never null/Infinity | util + runner unit, F2 e2e: seal with 1e400 works, judge gives ordinary FAIL |
| F3 | high | Missing runner via shell gives exit:1; seal wrote an all-exit:1 exam; same bad command PASSed | detect command_not_found / spawn_error as setupError (exit 2); refuse all-error seal; candidate setup failure aborts judge | F3 e2e: missing old/new exit 2; thrower old refused; no PASS |
| F4 | medium | --timeout 2147483648 overflows Node's setTimeout to 1 ms -> all timeout false FAIL | enforce timeout range 1..2147483647 (CLI) and validate in runner; cases range 1..100000 | F4: overflow timeout -> exit 2 |
| F5 | medium | shrink could use 483 processes, and budget exhaustion still said minimized | 198 candidate probes => 1 precheck + 396 + 2 final = 399 runner calls; return stop/converged/exhausted; minimized=true only at fixpoint; CLI says NOT proven minimal | F5 unit: budget exhaustion => converged false; e2e asserts runnerCalls <=400 and converged |
| F6 | low | 1 MiB seed limit counted UTF-16 chars, accepting 1.2 MB CJK line | use Buffer.byteLength UTF-8; total 8 MiB file cap | readSeeds CJK byte test |
| F7 | low | deep JSON seed (100k nesting) recurse stack overflow | iterative depth guard max 128; JSON.parse RangeError mapped to friendly depth error; runner outputs too_deep | deep seed test + depthExceeds unit |
| F8 | low | README missing, npm run demo missing | both added; demo captured; threat model filled | demo command |
| F9 | low | requested vs effective case target; unbounded cases; unrelated options silently accepted; huge timeout | requested/target split; cases cap; per-command option allow-list | F4 test + code review |

## What the red team said we should not forget

1. Runner lifecycle is the untrusted boundary: an agent's own candidate can be the least reliable process; a crash in the candidate must become a verdict, not a crash in the judge.
2. "Minimal" must have a definition and budget. We now return exact stop/converged/exhausted; a local reduced input is not called minimal when a limit was hit.
3. "PASS" is bounded evidence. docs/THREAT_MODEL.md and README repeat it; a PASS must never be renamed proof.

## Not independently verified in this audit (accepted, clearly scoped for v0.1)

- POSIX signal classification only reasoned from code (Windows host); CI matrix covers Ubuntu in principle, results must be checked after public CI runs.
- No stress test of --cases at the 100000 cap (would take very long with process-per-case design).
- General detection power on arbitrary real-world rewrites is unmeasured. The CSV demo is one bounded demonstration.
- Hash is integrity, not authentication.

## Scope of independent testing vs ours

The red team ran at workspace state after MCP + some safeguards; all its reported repros were on the final-parity working tree except its original commit snapshot. No source files, exams or commits were changed by the auditor.

## Post-v0.2 update (v0.2.1)

Later independent v0.2 review found the {$number} tag representation introduced for F2 could be spoofed by a real user object. v0.2.1 replaces it with genuine JSON.rawJSON tokens and adds a regression test. F2 remains fixed (no crash/Infinity/null) with the tag ambiguity also fixed. See docs/RED_TEAM_V0.2.md.

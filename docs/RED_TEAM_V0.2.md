# Independent v0.2 Review — PASS (2026-12-24)

Reviewer: independent red-team agent, after v0.2.0 tag. Full report: 研究/工具与实验/red-team-v0.2.md (local).

## Verdict

**PASS — ship v0.2.0, no blocker / no high regression.**

Independently verified:
- LOC claim is honest: git archive v0.1.0 recomputed **936** nonblank, v0.2 **456**; node scripts/loc.mjs --check PASS. Baseline not lowered.
- Tests not removed: git diff v0.1.0..v0.2.0 -- tests only changed the version assertion. 36/36 passed.
- v0.1 red-team safety behavior still present and tested: missing command exit 2, timeout limit, EPIPE guard, depth guard, byte limit, no all-error seal, shrink budget.
- Same demo: same seal sha256:2256e5ad…, 4/60, c0042, 16→4 shrink, 185 runner calls, PASS after fix. Tracked exam byte-identical to v0.1.
- CLI/MCP behavior, exit codes, tamper INVALID, shrink runnerCalls/converged remain.

## Non-blocking findings and disposition

| # | Finding | Disposition |
|---|---|---|
| A | Generator only byte-identical for all-scalar seeds (CSV demo); structured object/array seeds differ because v0.2 simplified mutation (lost swap/truncate/nest/path-derived keys) | **Fixed in v0.2.2**: restored array swap/truncate, object nest, seed-derived key pool; deterministic regression test added (38 tests). LOC 461 (49.3%) still ≤50%; CSV seal unchanged. Cross-version RNG sequence not promised. |
| B | Old $number tag could be spoofed by a real object {"$number":"1e400"} → false match; stringifyJson mis-sent such a seed as raw number (pre-existing in v0.1) | **Fixed in v0.2.1**: use true JSON.rawJSON tokens from JSON.parse source access. No marker objects; a user object cannot collide. Added spoof regression; 37 tests. |
| C | Some internal src exports/options removed; cmd-error regex localization; huge --cases could spin | Internal API is not promised; README wording narrowed to CLI/MCP API. Others are v0.3 notes, unchanged from v0.1. |

## v0.2.1

- Replacement: parseJson now returns JSON.rawJSON(source); canonical/firstDiff/depth/clone all understand rawJSON; stringifyJson is plain JSON.stringify; 1 extra test. LOC 456→457 (still 48.8%).
- Verified: 37/37 tests, LOC gate PASS, demo identical, clean-clone verify passed before the bump; re-run after bump.
- Remaining accepted: C only (internal exports/localization). A fixed in v0.2.2.

## v0.2.2 follow-up

Restored the lost structured-seed mutation branches (array swap/truncate, object nest, seed-derived key pool), added a deterministic regression test, 38/38 tests, LOC 461 nonblank (49.3%). CSV demo seal hash unchanged. Review finding A closed; finding C remains a documented boundary.

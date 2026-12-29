# Shared review-comment format adoption

Risk L1 policy identity only; no runtime, UI, CI, scanner, review permission or merge authority change. Consumer altsun/phi-calculator default main exact base `ae073d2df82ba07be9c9330e0267763f9e74f094`; prior Agent Ops source `3ed815ae3d55aa405935b203e47987bc19ad6eda`, verification blob `046dd48a645793299cc22b12fe3aa70aaf0835be`; new Agent Ops #180 merged Verified exact source `c8e697af74d986270fa21459c13625dc611b605c`, tree `93a6dff310f5973224a4dfe078a51f4d884c9328`, verification blob `208ee89e89538c47176f032c5b108a4cda7c667a`; exact canonical main run 52471397197 succeeded (four applicable jobs; PR-only OSV fixture not applicable on main). The previous snapshot matches the old canonical blob. Replace only its full verification-rule URL in AGENTS.md and copy exact new rule bytes. Other rule pins, notices, historical evidence, workflows and application files are unchanged. No tracked .agentops.yaml or .agentops.lock.json exists on the observed consumer root; do not fabricate new managed locks.

The existing bounded adoption verifier pattern is reused in this new versioned receipt, preserving previous receipts. The independent literal expected oracle admits only all six valid provenance axes; exercise 64 worlds, one reachable positive, compare FP/FN and run reason-specific controls on missing path, historical evidence modification, old agent drift, stale/wrong verification pin, unrelated guidance and other-rule pin, old/new/stale snapshot. Verify actual staged or candidate blob bytes, exact diff path set and regular modes. The prior versioned Agent Ops policy-format evidence is separate (560 worlds, 17 source mutants); no duplicate policy model needed. This local verifier proves bounded source identity adoption, not authenticity of actual GitHub reviews or future policy enforcement.

Replay from repository root:
- `python -I -B verification/shared-rule-review-comment-adoption/check.py --staged` on exact staged base.
- `python -I -B -O verification/shared-rule-review-comment-adoption/check.py --staged`: expected explicit exit 1 before checking; no assertion-disabled success.
- `python -I -B verification/shared-rule-review-comment-adoption/check.py HEAD` on exact signed candidate (must rerun before publication).
- `git diff --cached --check` before commit.

CI/CD disposition: No matching editor, Lean or static-JS PR path filters for the four adoption paths; verify actual PR checks before merge. Existing advisory ScanCode main-only automatically runs on merge; existing legacy main:/docs Pages may rebuild under prior authority. No product math or UI files changed; no new scanner or deploy invocation.

Offline native Windows proof checkout is sparse and isolated; only AGENTS, shared verification snapshot and new evidence materialized. No UI impact; screenshots NOT APPLICABLE. No live consumer CI/scan/dispatch/deploy or application test run in this preview. No production data or provider/paid calls; no new authority. Existing exact relevant gates and independent reviewer remain separate.

Native Windows CPython 3.12.0 staged receipt: normal exit0, optimized explicit exit1, diff check0; exact bounded result:

```json
{"admitted": 1, "agent_blob": "0011c749ed5656a44229a0e40b4b33a6077bcb68", "base": "ae073d2df82ba07be9c9330e0267763f9e74f094", "changed_paths": [".agents/rules/shared/verification.md", "AGENTS.md", "verification/shared-rule-review-comment-adoption/README.md", "verification/shared-rule-review-comment-adoption/check.py"], "controls": ["missing-path", "historical-receipt-edit", "drifted-old-agent", "stale-pin", "wrong-source-pin", "unrelated-guidance-edit", "wrong-other-rule-pin", "drifted-old-snapshot", "wrong-new-snapshot", "stale-snapshot"], "fn": 0, "fp": 0, "limits": "local identity only; verify canonical source externally", "negative": 10, "prior_source": "3ed815ae3d55aa405935b203e47987bc19ad6eda", "snapshot_blob": "208ee89e89538c47176f032c5b108a4cda7c667a", "source": "c8e697af74d986270fa21459c13625dc611b605c", "source_blob": "208ee89e89538c47176f032c5b108a4cda7c667a", "status": "PASS", "worlds": 64}
```

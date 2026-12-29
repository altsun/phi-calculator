# Phi caller: immutable empty-file source-only receipt repin (L2)

Scope: replace only the immutable central pin in the public default-main
ScanCode caller, preserving event/ref/repository/owner/public/nonfork scope,
contents:read, no secrets, inputs, extra steps or raw artifacts. No app, UI,
dependencies, release, shared-rule adoption or deployment configuration change;
before/after UI screenshots are not applicable. Existing Pages main auto-CD
scope remains separate.

Read-only metadata observed current Phi main
`ef0d07d414de68299fdc41d9995f2177dea41c88`
(tree `2b7d44fb3e2829571394cc2cb85ca44e52efeb81`), owned active public
nonfork default main, no open PR. Historical caller, original checker and
README are bound by Git blob identity. Existing prior evidence is unchanged,
not treated as evidence that the failed Phi inventory run passed.
The three changed paths are one existing caller modification and these
two verification additions. Exact base contains the tracked zero-byte
`docs/.nojekyll` Git blob `e69de29bb2d1d6434b8b29ae775ad8c2e48c5391`;
this witness proves source bytes only, not scanner-measured digest or license.

Canonical Agent Ops #179 merged Verified
`06dbf42369d21fee2977f19682443a79553a5c4e` (actual main CI
[52432991213](https://github.com/altsun/agent-ops/actions/runs/52432991213)
success). Central reusable workflow Git blob
`a9eb3fe6ff13d7e759222abd7d71ebd1e1db3574`, SHA256
`d961d3d76e01c548f248bea8c0ccbc547224ab604afa76c07fb6e388340f13d8`.
Its distinct runner pin is #178 merged Verified
`65797e03608c7ef683b011ec53a7c518fb664721`. That runner's approved synthetic
pilot demonstrated the exact empty-file skip sentinel in actual JSON;
the CDX companion was synthetic (not an actual CDX observation). The
runner uses source-only independent Git empty identity, not a scanner hash.
The central projection requires typed counts, the digest/source-only
partition, unknown count at least the source-only count, and REVIEW_REQUIRED
whenever any unknown is present; all authority flags are false. Neither a
source-only count nor a successful job establishes scan completeness, legal
compliance, or security acceptance.

## Specification and executable evidence

From a clean trusted Agent Ops checkout holding the exact immutable central
commit (no scanner execution), the verifier reads the exact Git workflow blob
by full SHA, verifies its Git blob and SHA256, and extracts only its pure Python
receipt projection between the versioned markers. It never executes the
workflow shell, runner, caller code, Docker, or scanner; no external source
or production data is input. Replay from Phi:

```sh
python -I -B verification/scancode-caller/check-empty-file-repin.py --staged /path/to/trusted-agent-ops
python -I -B -O verification/scancode-caller/check-empty-file-repin.py --staged /path/to/trusted-agent-ops
python -I -B verification/scancode-caller/check-empty-file-repin.py HEAD /path/to/trusted-agent-ops
```

The normal staged command must succeed, optimized mode must explicitly refuse,
and the HEAD form must be rerun after signing. The frozen historical caller
model is loaded from the exact base blob, not working tree, and its original
two literal admitted tuples and guard mutants are preserved; changing only
the pin in memory allows byte-exact caller-template comparison. Its historical
receipt prefix and typed-false controls are replayed unchanged. New controls
reject old/wrong pin, extra options, missing/wrong central bytes and altered
base caller. Historical checker and README remain byte-identical.

The independent projection oracle constructs admissible rows by assigning
each of 1..3 tracked files to either digest-measured or source-only evidence,
marking all source-only members unknown and any subset of digest members
unknown. For this bounded fixed one-versioned-package context (zero other
unknowns/alerts), the status is scoped only with no unknowns and
REVIEW_REQUIRED otherwise, with exit codes 0/2 respectively. Exhaustively
compare the set of constructed known-admissible tuples against actual
`project()` over files 1..3, each four count axes 0..4, both statuses and
exit codes. Admitted source-only and all-digest cases witness non-vacuity.
The exact projection must preserve all four numeric fields and false authority
flags. Typed/missing/negative/out-of-range count controls and specific
partition, unknown-bound, status/exit and authority controls reject with
the intended reason. Three in-memory projection mutants remove partition,
unknown-bound and unknown-driven status constraints; compare against the
same independent set oracle. The synthetic metadata, hashes and artifact
bindings are literal fixtures; this is not a proof of scanner provenance,
hosted GitHub expression semantics, or actual end-to-end inventory.

## Native staged receipt

Windows CPython 3.12.0, exact source/base/central workflow observed as above.
Normal staged replay exit 0, optimized mode expected exit 1 (explicit
`caller repin verifier requires assertions enabled`); staged diff check exit 0.
13,122 caller worlds, 2 admitted, FP/FN 0/0, 10 guard mutants detected,
13 byte/path, 28 typed-false, 4 frozen-draft and 6 repin-identity controls.
7,500 projection worlds, 19 admitted including 10 source-only
REVIEW_REQUIRED and 3 scoped, FP/FN 0/0, all 38 additional reason-specific
controls passed. Three projection mutants detected by 76, 10 and 32
disagreements respectively. Caller Git blob
`f6a583e2beb78a19fd580faebb67b4f1ad38f6ee`, SHA256
`3c4d3f67b4b6ca1676f68570aeb5afc55a96d8746ef87d0bc3cad7b9b341340c`.

No actual ScanCode invocation, hosted workflow execution, deployment,
provider/API call, live data, dependency install, full app/Lean/browser
suite or native iOS run performed by this replay. All prior application
paths are unchanged. Editor/Lean/static JS PR workflow path filters should
be rechecked before publication; owner approval and current exact gates
remain necessary. The first authorized automatic Phi main inventory
on the corrected pin must separately verify exact source tree/count/bytes,
digest-vs-source-only count partition, unknown bound and advisory status,
false authority flags, and absence of raw artifacts. Do not claim an actual
inventory result from this local bounded check.

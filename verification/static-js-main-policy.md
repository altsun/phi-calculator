# Phi Calculator: main-only static security reports

Risk L2 workflow routing: relevant pushes to `main` automatically scan the
same tracked `docs/` browser JavaScript as the existing manual scan. A
matching PR still checks only a synthetic fixture. The scanner image,
two rules, advisory verdict, read-only checkout, container isolation and
strict staged-file receipt are unchanged. The workflow is not a deployment
or a new required check. Manual runs on `main` remain available to recover
from skipped triggers (including the GitHub path-filter diff limit). Manual and automatic scans use separate
concurrency groups; newer automatic pushes can supersede an older run.

## Routing contract and reproduction

```sh
python3 verification/static-js-security.py selftest
```

The verifier binds the actual checked-in workflow's trigger header, job
guard and complete job body (reviewed byte digest), and exhaustively compares the staging decision against an independent
table of permitted triples over two repository identities and a rejected
identity, five events, three base refs and four head refs (360 states). Witnesses
include an owned main push with a source scan, a main-targeting PR with fixture
only, and a tag named main or fork event with no source scan. The text
contract rejects seven deliberate YAML mutations: removed site path, wider push
branches, privileged PR event, write permissions, removed job guard, an
additional privileged job, and a step disabled by a new condition. The existing invalid-receipt controls remain intact.

The finite check is not a model of GitHub's path-sensitive webhook delivery,
Docker availability or analyzer completeness. A live scan can only make
claims about its reported file and rule scope. It does not analyze Python,
runtime dependencies, secrets, or exploitability. The PR workflow must pass
the fixtures before merge; verify the first automatic source report on the
resulting exact main commit separately.

For the rollout receipt, only an automatic `push` run on the exact merge
commit proves the new trigger ran. A manual dispatch can restore coverage for
the current main revision, but never establishes automatic delivery. If the
original run was skipped or canceled and main has since advanced, leave that
exact rollout receipt **NOT VERIFIED** rather than attaching a later result.

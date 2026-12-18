# Editor CI verification

## Intended behavior

This is an L2, CI-only change. The new GitHub Actions check runs on a pull
request targeting `main` when it touches the public app source under `docs/`,
this workflow, this verifier, or one of the three checks it executes. No
application source, Lean workflow, deployment workflow, production access,
or required-check settings are changed. The editor workflow does not run on a
push and has no deploy step or write token. Normal GitHub Pages behavior after
merging remains unchanged.

## Rerun

With Node.js 24 from the repository root:

```sh
node verification/editor-ci/check.mjs
node --check docs/app.mjs
node --check docs/i18n.mjs
node verification/check-editor-state-space.mjs
node verification/check-key-sequences.mjs
node verification/check-touch-editing.mjs
```

The model extracts the workflow's JSON-compatible YAML event block and
checks the supported path predicate against fixed, independently labeled
examples. It exhaustively explores all subsets of 15 paths over four events and
three target branches: 393,216 cases, including reachable accept and reject
cases. Four mutations are rejected: a push trigger, an extra base branch, a
missing app path scope, and allowing unrelated README changes. This proves the
bounded predicate, not GitHub's event delivery or diff enumeration. The opening
PR provides a hosted pull-request trigger witness.

Existing editor checks separately cover bounded editing states, known keypad
sequences and touch mode/click policy with mutation controls. Syntax and
behavioral checks do not prove native event delivery. The existing browser
harness in [touch-editing.md](../touch-editing.md) remains the separate
loopback Chromium check for changes to pointer, focus, clipboard or layout; it
is not installed on every editor PR. Native iOS Safari needs device
verification. The dedicated Lean CI continues to cover fraction proofs and is
not repeated by this workflow.

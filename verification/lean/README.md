# Phi fraction normalization: Lean 4 pilot

Risk L1: verification-only pilot and a read-only pull-request job; no app or publish changes.
Tested baseline: Phi main `15c1fdbd9544f1c197cf3808ab2dd1ee486e2d69`.
Overlay the included `verification/lean/` directory in that checkout.
No Lake project or Mathlib dependency; pin Lean 4.19.0 with the local toolchain file.

## Run

From the repository root:

```sh
node verification/check.mjs
node verification/lean/check.mjs
(cd verification/lean && lean --run Fraction.lean > phi-reference.csv) &&
  node verification/lean/check.mjs verification/lean/phi-reference.csv
```

On Windows, use PowerShell 7 for the redirected UTF-8 CSV or run the commands in Git Bash.
The Lean run must exit zero before differential checking. Do not commit the generated CSV.

## Hosted check

The separate Lean fraction verification workflow runs on same-repository pull
requests targeting main when the pilot, its workflow, or its JavaScript subject
changes. It checks out the exact head with read-only contents permission and
no persisted Git credentials. It does not run on push, dispatch or publish.
It installs the pinned Lean version, fails on an unsuccessful Lean run, and
requires a complete reference grid before the existing arithmetic suite.

## Scope and local results

- PASS: unchanged Phi JavaScript passed 4,160 signed normalizations and 65 division-by-zero inputs over the square [-32,32] × [-32,32], plus three deliberate-invalid controls, parser/evaluator examples and digit-cap boundaries. The existing 1,600-case arithmetic verifier also passed.
- The oracle uses cross multiplication, then quantifies common divisors by bounded enumeration, not the production recursive Euclidean GCD. Valid -3/4 is accepted; negative denominator, flipped sign, and unreduced 6/8 are rejected separately for the intended reason.
- NOT RUN: Lean kernel and Lean/JS differential. The compiler is not installed and the official binary download timed out. The proof source is a draft, not checked evidence. This does not describe GitHub Actions; use the exact PR-head run for hosted results.
- The proposed theorems cover the value-preserving reduction on magnitudes, positive denominator, coprimality, repeated reduction, and preservation under a fixed sign. The executable wrapper rejects a zero denominator and decides the sign from the input signs; that glue is covered by proposed differential cases, not a universal refinement theorem. The JavaScript recursion, parser, renderer, and 256-digit runtime cap are not proved by this Lean model.

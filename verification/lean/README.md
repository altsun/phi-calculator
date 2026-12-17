# Phi fraction normalization: Lean 4 pilot

Risk L1: verification-only pilot and a read-only pull-request job; no app or publish changes.
Original pilot baseline: Phi main `15c1fdbd9544f1c197cf3808ab2dd1ee486e2d69`.
The commands below run from a checkout containing this directory.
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

## Results and scope

- Hosted PASS: the [PR #6 verification job](https://github.com/altsun/phi-calculator/actions/runs/49847954812/job/153599015318) installed Lean 4.19.0 and checked the proofs at head `161c138634445c7c786268be115f9403a4585928`. The Lean and JavaScript outputs agreed on 4,160 valid signed pairs and 65 zero-denominator rejections in `[-32,32] × [-32,32]`. This records the historical PR result, not a new run on main.

- PASS: unchanged Phi JavaScript passed 4,160 signed normalizations and 65 division-by-zero inputs over the square [-32,32] × [-32,32], plus three deliberate-invalid controls, parser/evaluator examples and digit-cap boundaries. The existing 1,600-case arithmetic verifier also passed.
- The oracle uses cross multiplication, then quantifies common divisors by bounded enumeration, not the production recursive Euclidean GCD. Valid -3/4 is accepted; negative denominator, flipped sign, and unreduced 6/8 are rejected separately for the intended reason.
- Historical local NOT RUN: the Lean kernel and Lean/JavaScript comparison did not run locally because the compiler download timed out. This is separate from the hosted PASS.
- The checked theorems cover the value-preserving reduction on magnitudes, positive denominator, coprimality, repeated reduction, and preservation under a fixed sign. The executable wrapper rejects a zero denominator and decides the sign from the input signs; that glue is covered by the bounded differential cases, not a universal refinement theorem. The JavaScript recursion, parser, renderer, and 256-digit runtime cap are not proved by this Lean model.

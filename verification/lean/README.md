# Phi fraction normalization: signed integer verification

This verification-only extension leaves the calculator implementation unchanged.
The existing read-only PR workflow is changed only to expose Lean diagnostics
on failure. Classified **L3** for assurance of
exact arithmetic invariants (the change itself has no application runtime
impact). Shared policy: agent-ops
`e436cb388a2a917697d996f4b5fa0146f1fe5a41`,
`catalog/rules/core/verification.md`. Baseline Phi main:
`419ab53f4c4acc1df6eb792864e53adb90117ff6` (one documentation commit
after PR #6's merge `92757ee43de5439fe9c8719507d3e5c640f11d5e`).

## Specification and proof obligations

For every numerator and denominator `n d : Int`, the Lean function
`normalize n d : Option (Int × Nat)` must meet:

| Obligation | Lean declaration / evidence |
| --- | --- |
| Exactly zero denominators are rejected (including 0/0); no valid input is rejected | `normalize_none_iff`, `normalize_exists` |
| Accepted denominator is strictly positive | first conjunct of `normalize_properties` |
| Exact signed value is preserved | `rn * d = n * Int.ofNat rd`, second conjunct of `normalize_properties` |
| Numerator magnitude and denominator are coprime | `Nat.gcd rn.natAbs rd = 1`, third conjunct of `normalize_properties` |
| An accepted result is unchanged by repeated normalization | `normalize_idempotent`, using `normalize_fixed_of_coprime` |

The proof source reuses the previously checked natural-number reduction
theorems, derives the two input signs and relates Boolean inequality to
signed multiplication. The existing `normalize` implementation is unchanged.
No finite bound on the Int theorem statements, no Mathlib, no new axioms
or admitted proofs. Non-vacuity witnesses cover positive/negative inputs,
all four sign combinations, both signs of zero-numerator inputs' denominators,
zero denominators and an already canonical negative fraction. Concrete
inequality examples reject wrong sign, zero denominator in an output,
unreduced result, acceptance of 0/0 and non-idempotent output.

**Important:** Lean 4.19.0 checked the universal proofs on the proof-fix
revision recorded below. They concern the Lean model, not the JavaScript
source or every browser execution. Require a successful run at the current
PR head; do not reuse stale results after a proof or workflow change.

## Run from repository root

```sh
node verification/check.mjs
node verification/lean/check.mjs
python3 verification/lean/mutation-check.py .
(cd verification/lean && lean --run Fraction.lean > phi-reference.csv) &&
  node verification/lean/check.mjs verification/lean/phi-reference.csv
```

Use Lean 4.19.0 (pinned in `lean-toolchain`); no Lake project is required.
On Windows use PowerShell 7 for redirected UTF-8 output or Git Bash.
Lean must exit zero before comparison. Do not commit the generated CSV.
The existing dedicated same-repository PR workflow verifies the exact head
with read-only contents permission and no persisted credentials. It runs
only on matching PR paths, not push, dispatch or publish. The existing job
runs the complete Lean/JS comparison and arithmetic suite; the optional
Python mutation runner is for targeted isolated offline verification.
If Lean exits nonzero, the job emits its captured stdout to stderr, preserves
the failing exit status, skips the JS comparison, and cleans the temporary CSV.
A local test extracted this exact shell step and ran it under
`bash --noprofile --norc -e -o pipefail` with isolated mock `lean` and `node`:
a valid one-row CSV (exit 0) reached both Node checks; a synthetic Lean error
(exit 17) appeared on stderr, retained exit 17, and reached neither Node check.
Both paths deleted the temporary CSV. These are control-flow tests, not
substitutes for the hosted Lean check.

## Independent oracle and controls

The verifier still checks positive denominator, exact cross multiplication
and coprimality by enumeration in [-32,32] × [-32,32]. In addition, all
expected CSV rows are independent of Q: for small inputs find the smallest
positive denominator for which the cross product yields an integral
numerator. Such a pair is reduced, since any common divisor would
contradict minimality. The search is complete up to |d| for nonzero d.
For large inputs use explicit known-answer pairs and independent Bézout
certificates: successive integers k = e+1 and e satisfy k-e=1, and
pairs with a component of magnitude one are coprime. Scaling both inputs
does not change the canonical result. Neither oracle calls the recursive
Euclidean GCD in Q; they share exact integer arithmetic and the rational
cross-product specification. Controls verify known-valid outcomes, reject
each deliberately defective result for its intended assertion (7), and
exercise bridge rejection of wrong rows, accepted zero, missing, duplicate,
unexpected and malformed rows (6) with a synthetic CSV. These validations
are complementary evidence from one checker, not independent Lean runs.

The additional Python runner modifies only temporary copies of Q and
requires specific assertion failures, not merely nonzero process exit.
It exercises denominator-sign, value, reduction, zero guard and both
digit-cap mutations; no files in the source checkout are changed.

## Coverage and results

Historical hosted PASS: [PR #6 Lean job](https://github.com/altsun/phi-calculator/actions/runs/49847954812/job/153599015318)
checked Lean 4.19.0 on head `161c138634445c7c786268be115f9403a4585928`
and compared 4,225 rows. That evidence is not a check of this extension.

Local candidate results (Node 24.24.0):
- PASS: 4,171 valid signed pairs and 67 zero-denominator cases (4,238
  total, including the original 4,225 small cases plus 13 BigInt cases),
  idempotence, parser/evaluator regressions, 7 deliberate-invalid controls,
  6 synthetic bridge controls, and 4 expected reduced-size-cap rejections.
- PASS: existing 1,600-case arithmetic verifier and its 3 negative controls.
- PASS: 6/6 isolated Q mutants rejected for the targeted reason (0 survivors).
- NOT RUN locally: Lean kernel and actual 4,238-row Lean/JS differential;
  Lean is absent locally and official 4.19.0 download timed out.

Hosted verification of PR #8:
- [Run 50042940082](https://github.com/altsun/phi-calculator/actions/runs/50042940082)
  failed at the Lean step; the previous stdout redirection hid diagnostics.
- [Run 50049136646](https://github.com/altsun/phi-calculator/actions/runs/50049136646)
  exposed four elaboration errors: two unresolved signed-cast goals, an
  unproved nonzero integer cast, and a failed natAbs rewrite.
- [Run 50049332420](https://github.com/altsun/phi-calculator/actions/runs/50049332420)
  **PASS**, proof-fix head `878137de49e6e3f26e9279ba5b1c4bacff20ddd5`:
  Lean 4.19.0 (compiler commit `6caaee842e94`) checked the proofs and
  agreed on all 4,238 rows; the 1,600-state arithmetic suite also passed.
  The repair uses explicit integer equalities, contradiction on the natural
  magnitude, and definitional reduction of natAbs. No theorem statement or
  normalization implementation was weakened.

BigInt fixtures include signed 256-digit coprime magnitudes, 511-digit
inputs reduced into the supported domain, zero numerator, zero denominator,
and values that exceed the 256-digit **reduced-result** cap. Lean's model
does not implement that cap: valid oversized inputs reducing to an allowed
pair participate in the differential, but four oversized reduced outputs
are tested separately against JavaScript rejection, not required to match
Lean. This is not a proof of recursive JavaScript GCD termination/stack
capacity for arbitrary input sizes, parser, floating-point functions,
renderer, browser behavior or performance. The large inputs are targeted
fixtures, not an unbounded JS proof.

# Exact evidence for sampled trigonometric roots

Baseline: `9d44c7be481ce94809fb02289610af1a9970230d` (PR #2).
Review: https://github.com/altsun/phi-calculator/pull/2#discussion_r4898193085

## Scope and invariant

Algebra's interval search uses radians and a finite 768-division grid. A
sample is interpreted at its displayed decimal coordinate (`String(x)`),
not as an arbitrary real or a symbolic multiple of pi. The separate proof
interpreter returns bounded rational results only. It is not a general
symbolic equation solver; `solveEquation`, the calculator evaluator, graph
search, history, and the interval UI contract are unchanged.

For a successful proof evaluation, each intermediate pair `(a,b)` denotes
exactly `a + b*pi` for rational a,b with positive denominators. Structural
induction on the parsed tree establishes soundness of successful evaluation:

- Literal and x are exact rational values; pi is `(0,1)`; negation and
  addition/subtraction preserve the representation by rational identities.
- Multiplication requires at least one rational operand; division requires
  a nonzero rational denominator. Integer powers are limited to rational
  bases and bounded integer exponents. Percent, factorial, abs and perfect
  square roots have their original rational/domain preconditions.
- For sin/cos/tan the argument's rational part must be exactly zero. For
  sin/cos, `6*b` must be an integer; periodicity reduces it modulo 12,
  with cos shifted by 3. Unit-circle symmetry and the 30/60/90-degree
  triangle give exactly the supported rational sine values 0, +/-1/2,
  +/-1. For tan, `4*b` must be an integer; reducing modulo 4 gives
  0, 1, undefined, -1. Irrational table entries and poles are rejected.
- Every unsupported descendant, arithmetic bound failure or domain error
  aborts proof. No conversion from a floating result to a proof is allowed,
  even via multiplication by zero, factorial, or nested functions.
- Only a final rational pair (`b=0`) is returned. Cross multiplication of
  positive-denominator rationals decides exact equality. Thus every
  `confirmed:true` sample denotes equality in this supported semantics.

Numeric evaluation remains separate. The relative threshold only gates
proof attempts. A successful equality proof sets residual/sign to zero;
known unequal floating ties have null sign and cannot support a bracket;
unknown floating ties are unconfirmed and only the existing opposite-sign
bracket logic can use them. Non-ties retain the existing numerical sign
unless equality has been proved. Adjacent-zero exclusion, signed neighbor,
root cap, deduplication, interval bounds and bracket refinement are unchanged.
No claim is made that all numerical brackets are mathematical proofs.

## Reproduce offline

From the repository root:

```sh
node verification/check-rounded-roots.mjs
node verification/check-exact-trig-roots.mjs
# Optional; requires installed Playwright and Chromium. No network requests.
CHROMIUM_PATH=/usr/bin/chromium python verification/browser-exact-trig-roots.py
```

The independent oracle derives the trigonometric values from symmetry and
integer angle classes, not from production tables or Math.sin/cos/tan.
The proof vectors run with floating trigonometric functions disabled. The
three-state evidence checker exhausts the proof-result states against seven
finite numerical representatives (including subnormal and maximum values).
This is a bounded executable check plus the structural proof above, not an
unbounded machine-checked theorem. The local-root oracle uses strict
monotonicity or a unique extremum over a small interval; adding a positive
rational offset to a square proves the corresponding negative vectors.
The mutation checks change actual production source in temporary modules and
require the same assertion to pass on the unmodified source and fail on the
mutant. No changes to tracked source are made during verification.

## Recorded run (2026-12-12)

- Baseline: `approximateEquation("cos(x)=1", -1, 1)` returned
  `{kind:"approximate",roots:[]}`. Patched version returns `[0]`.
- Node 22.16.0: 375 prior oracle vectors passed; 180 false floating ties
  demonstrated. New suite: 244 proof/domain vectors, 147 evidence states,
  333 sampled-root vectors, 333 rejection vectors, 24 bracket controls;
  all passed. Seven actual-source mutants were rejected (no trig proof,
  accepting floating ties, ignoring rational angle part, wrong cosine
  phase, allowing false ties in brackets, proof only for floating zero,
  tangent pole treated as zero).
- Chromium 144.0.7559.96: 18 actual-module regression checks passed in
  an isolated offline browser context. HTTP loopback navigation was blocked
  in the test environment, so the unchanged module bytes were imported
  via a data URL. This is a browser-engine regression, not end-to-end UI.
- No full-repository suite or native iPhone run claimed for this snapshot.
  No external services or production were accessed in the tests.

## Limitations

A root can be missed if it is off-grid, lies on a rounded plateau, is too
close to another root, exceeds the 32-root cap, or cannot be represented
or evaluated within the proof limits. Even a supported identity can miss
proof when the floating residual exceeds the proof-attempt threshold.
Irrational values, inverse trig, arbitrary transcendental identities and
symbolic irrational coordinates are not supported by this proof subset.
An empty list means no candidate was found, not a proof of nonexistence.
The existing numerical crossing path remains heuristic; this patch does
not certify all numerical roots or change the separate graph solver.

### Rational power work budget

**Property.** The interval proof evaluator skips powers necessarily outside
the existing 256-digit rational budget before exponentiation, without pruning
powers that would fit. It still treats unsupported proofs as unknown.

For a nonzero `D`-digit magnitude and `k = |exponent| > 0`,
`10^((D-1)k) <= |n|^k < 10^(Dk)`. The numerator and denominator of a
reduced rational are coprime; their powers remain coprime even when swapped
for negative exponents. Neither can shrink by reduction. Reject when
`(D-1)k >= 256` for either component. An admitted positive exponent
has `Dk <= 255+k <= 383`; construction still checks the original
256-digit result limit. Zero and exponent zero retain prior semantics
(including the existing failure for a reciprocal of zero).

**Run:** `node verification/check-proof-power-budget.mjs`. An independent
repeated-multiplication oracle checked 66,048 signed digit/exponent states.
Instrumentation verified 11 representative calls and no raw powers for
`(1+1e-150)^64*1e-100=0` on `[-1,1]` (no roots). Three mutants failed:
missing guard, missing denominator guard, and an overstrict digit estimate.
The test also verifies `cos(x)=1` still finds zero. Local Node 24 smoke
measured about 17 s before the patch and under 100 ms in three patched runs;
these observations are not latency assertions. The proof bounds this
exponentiation path, not the entire calculator's runtime. The offline
Chromium harness includes the regression, but the new case was not executed
in Chromium in this environment (no executable).

The same pre-check also covers exact evaluation reached from the numeric log
helper's retry near one. A local pre-fix check of three individual numeric
probes on `log((1+1e-150)^64,x+2)` took 28–66 ms each before the existing
domain error. The full patched interval returns the existing bounded
`noDomain` result without constructing a raw rational power. The verifier
checks this, checks that an in-budget near-one logarithm and a 256-digit
exact result remain valid, and rejects a fourth mutant that removes only the
general evaluator guard. `noDomain` describes the bounded evaluator's
evidence, not the mathematical domain. The new Chromium cases are included
in the harness, not claimed run after this change.

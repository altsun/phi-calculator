# Exact rational quadratic factorization

**Risk L3: user-visible mathematical correctness.** Factor used the bounded
rational-root search even for quadratics. Above its divisor cap, simple
polynomials such as `x^2-1002001` missed factors that Solve already found.

## Spec and argument

Let the remaining monic quadratic be `q(x) = x² + b x + c`, after extracting
the original leading coefficient and any previous linear factors.
Set `D = b² - 4c`. For rational square root `h` of `D`, the two roots
`r = (-b-h)/2` and `s = (-b+h)/2` satisfy `r+s = -b` and
`rs = (b²-D)/4 = c`. Hence multiplying `(x-r)(x-s)` recovers all three
coefficients, including when `r=s`. The leading coefficient and previous
factors remain in the output. Conversely, rational roots give
`D = (r-s)²`, so a negative or positive nonsquare discriminant cannot
yield rational linear factors. A reduced rational number has rational
square root exactly when its numerator and positive denominator are
perfect squares.

Solve and Factor share the exact discriminant calculation rather than
sharing display text. Solve retains its existing output and ordering. Factor
attempts the shortcut for the original quadratic or after exact division
leaves a quadratic remainder. If the existing exact size limit interrupts
the shortcut, Factor falls back to the original capped search; the bounds
for higher-degree polynomials are unchanged. A no-factor message is not a
general irreducibility certificate for higher-degree polynomials.

## Execution and independent controls

```sh
node verification/check-quadratic-factor.mjs
node verification/check.mjs
node verification/editor-ci/check.mjs
```

On Node 24.24.0, the checker passed 256 generated signed/nonmonic quadratics,
including 32 repeated roots, and six fixed witnesses including the threshold,
rational roots and a cubic's quadratic remainder. The independent oracle
constructs expected polynomials by multiplying integer linear terms. It
parses only the rendered linear factors with its own grammar, then compares
the expanded coefficients by integer cross-products, without importing the
app's parser, solver or rational class. It also checks Solve's exact roots
against the constructed roots. Positive cases include distinct and repeated
roots and rational denominators; negative cases include missing multiplicity,
changed root and wrong leading coefficient, as well as nonsquare cases and
an exact-budget fallback. The old implementation, a dropped leading
coefficient, and a dropped factor each fail the actual checker in disposable
candidate copies. The existing Node verification suite passed; the CI route
model passed 786,432 states and rejected five routing mutants.

The identity argument assumes exact rational arithmetic and correct square
recognition; the finite checker is not a proof of the JavaScript parser,
all expression limits, or higher-degree factor completeness. Native
Chromium UI acceptance was not completed on this executor because its
Chromium binary was unavailable. The PR does not modify UI strings or
history format, and does not publish or deploy anything.

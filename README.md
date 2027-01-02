# Phi · Scientific Calculator

[![GitHub Sponsors](https://img.shields.io/badge/Sponsor-GitHub%20Sponsors-ea4aaa?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/altsun)

[Support this project on GitHub Sponsors](https://github.com/sponsors/altsun)

[Open Phi](https://altsun.github.io/phi-calculator/), an independent browser-only calculator inspired by Calculator # and not affiliated with its developer.

- **Calculator:** editable expressions, exact fractions, DEG/RAD, trigonometry, logs, roots, powers, factorials, and Ans.
- **Algebra:** expand and simplify rational polynomials in one variable up to degree 12, extract rational linear factors when found, and solve real linear and quadratic equations.
- **Graphing:** plot up to four functions, pan and zoom, and approximate roots and intersections in the visible area. Sampling may miss solutions; it is not a proof of completeness.
- **Preferences:** English and Vietnamese, plus Light and Carbon themes. Vietnamese is the first-visit default. Preferences and the last 50 history entries stay in this browser. There is no account, backend, or expression upload.

## Digit grouping

**Group digits** (Vietnamese **Nhóm chữ số**) starts on. Toggle it next to
Fraction/Decimal with a click, Space or Enter. English shows `1,234,567.5`
and Vietnamese shows `1 234 567.5` with narrow spaces. The decimal point
stays the same. Each side of a fraction groups separately. Scientific
notation, symbolic output, Algebra and Graph stay as they are. The browser
remembers this setting when local storage is available.

Grouping changes only how a number looks, including old numeric strings
in Calculator history. The expression, Ans, the underlying text and saved
values keep their original digits and precision. Copying plain text omits
the separators. Malformed exact records stay verbatim. See the
[grouping checks and limits](verification/result-format/GROUPING.md).

## Run locally

Run `python3 -m http.server 8042 --directory docs` and open `http://127.0.0.1:8042/`.

## Result format

Calculator results use fractions by default. Use the keypad-adjacent result
format switch (Fraction/Decimal in English, Phân số/Thập phân in Vietnamese)
to change the display. The preference is saved independently of language, and
decimal results always use a dot: `1/4` becomes `0.25`, while `2/3` becomes
`≈ 0.666666666667`. Exact terminating fractions retain their full decimal
expansion; repeating fractions are rounded to 12 fractional places after any
leading fractional zeroes and marked approximate. Approximate results retain
their approximate marker in either mode.

Switching changes presentation and preference only, without recalculation or
changes to the expression, Ans or saved history. The history list retains
canonical results (new approximate entries are marked); selecting a valid typed
exact entry can reformat its display, while legacy untyped entries and malformed exact values remain verbatim. Algebra and Graph are unchanged.

## Verification

- `node verification/editor-ci/check-result-format.mjs`: 16,512 bounded rational worlds against an independent divisibility and integer cross-product rounding oracle, 10 literal edge cases, and 5/5 targeted source mutants rejected; observed FP/FN 0/0. The existing verifier was rerun on Linux with Node 24.24.0 against source at `335f50f3fba51ac20b0d605b29226cec8c66b42b` (exit 0). See the [result format verification](verification/result-format/README.md) for the separate historical synthetic Chromium receipt, screenshots and verification limits. These bounded checks do not establish numerical completeness or native iOS behavior.
- [Lean 4 fraction-normalization pilot](verification/lean/README.md): the reduction model is machine-checked; the JavaScript comparison is bounded. See the [passing Lean 4.19.0 job](https://github.com/altsun/phi-calculator/actions/runs/49847954812/job/153599015318) for the exact tested revision.
- `node verification/check.mjs`: 1,600 exact rational-operation cases against independent cross-multiplication invariants, plus parser/algebra/graph regressions and three negative controls. The numerical graph examples cover an isolated tangent root and rejection of a pole, not all real functions.
- `node verification/check-i18n.mjs`: exhaustive depth-four exploration from ten stored values over six events (language selections, reload, blocked storage read or write). All 15,540 transitions passed: only supported languages are rendered, invalid storage falls back to Vietnamese, switching writes only the language key, and blocked writes do not prevent switching for the current session. Three deliberately broken implementations are rejected. Catalog assertions also cover static HTML bindings and fixed calculator errors. This is bounded verification, not a translation-quality proof or a browser compatibility guarantee.
- With Python Playwright and Chromium installed, start the local server and run `python verification/browser-i18n.py`. Set `CHROMIUM_PATH` to use an existing Chromium executable. The smoke test covers the 320 px layout, existing calculation results, graph coordinates, history and theme retention, reload, and storage failures.
- `node verification/check-palette.mjs`: checks the nine listed text and focus color pairs from the Light theme. The lowest ratio is 5.43:1; every pair meets its threshold. Both blue tokens have a smaller RGB channel spread, all Carbon tokens match the previous palette, and three deliberately broken cases are rejected. The check covers the listed solid colors, not subjective appearance or every page color.
- The language verifier also checks 68 factor output cases, including irreducible positive quadratics with and without an equation suffix. Translation must preserve the polynomial and suffix, and leave Vietnamese and successful factorizations unchanged. The previous end-anchored replacement is rejected. This bounded check does not prove the factorization algorithm correct for all polynomials.
- Without `Object.hasOwn`, the language verifier checks 28 lookup cases across both locales (known errors, outcome text, unknown strings and inherited keys). Chromium also seeds an existing algebra history with English selected, disables that API, and checks startup, calculation and graph error text, and language switching. This models one missing API, not a full older-browser certification.

## Math editor

The browser keeps the original calculation history and preferences. Restored legacy history retains the original text and interprets consecutive ²/³ as chained powers; new entries group superscript digits. The editor keeps that legacy interpretation while the restored expression still contains an adjacent ²/³ pair. Clearing it or replacing it with an example restores current input rules. Rolling back to an older Phi keeps saved answers visible but may not allow recalculation of newer syntax. Expressions are not sent to a server.

- Calculator, Algebra and Graph use one editor. Type or paste `3^5`, `1/2`, `sqrt(9)`, `log(2,8)` (base first), or `abs(-3)`; the editor formats them inside the field. Incomplete text remains editable. On touch screens, tap the rendered expression once to place the caret and edit in the native field, including clipboard actions. Moving focus away restores the formatted expression. Use **Text** to keep the native field visible, and **Math** to switch back.
- Use the template buttons to insert placeholders. Tap a slot or use **Next slot**. Editing preserves the source; the display never becomes a second parser or changes precedence. The raw form is always available.
- Algebra retains its polynomial operations. It also solves rational affine expressions wrapped once in sqrt, abs or log (positive rational base other than 1, integer exponent within size limits), equated to a rational constant. It checks the domain and substitutes in the inverse relation using rational arithmetic. No general symbolic solver is implied. For unsupported but syntactically valid equations, it asks for a numerical interval; proven no-solution and syntax errors do not switch to approximation.
- Numerical fallback uses a finite grid and sign bracketing with radian angles. It accepts an isolated sampled zero only if bounded rational evaluation confirms equality, or a numerical estimate when supported by a sign-changing bracket and residual improvement. A floating-point tie alone is not a root. An unsampled tangency may be missed, and a sign-changing discontinuity alone is not accepted. Neither failure to find a root nor samples agreeing establishes the exact solution set. Finite endpoints must lie within ±1,000,000 and differ by at least 0.00000001.

Run `node verification/check-editor.mjs`. The verifier exhausts a finite domain of 96 rendering-roundtrip inputs, 340 edits and 2,400 exact equations over small integer affine coefficients and selected bases. It checks source preservation, agreement between the display and evaluation parses, reversible span bounds, and sound/complete root counts and values over the enumerated set. It rejects deliberate bad cursor, source and solver implementations. Numerical regression cases cover an interval root, an undefined interval, a pole and sampled identity; this is not a proof of numerical completeness or of native iOS keyboard behavior.

`node verification/check-display-controls.mjs` verifies that the calculator display retains only the input, result and passive angle status, and that the editor routes buttons to the keypad for Calculator while retaining field-local tools in Algebra and Graph. It checks all three tab routing cases and rejects two deliberately wrong placements. It is not a native iPhone layout test.

### Key order

Enter a value and then press **a/b** or **xʸ** to reuse that operand and advance to the denominator or exponent. Pressing the template first opens two slots. **Next slot** advances to the next blank, or moves out of the expression when all slots are filled. Root/absolute-value templates can wrap an operand; the log template uses an already-entered operand as its argument and selects the blank base. Backspace preserves an empty slot and lets you refill it.

Run `node verification/check-key-sequences.mjs`. The bounded checker enumerates 578 completed keypad sequences over digits 1–9, both template orders, operator context, and deletion/refill. It also checks cursor bounds, nested templates, untouched suffixes, and that incomplete or zero-denominator inputs are rejected. The former insert-only behavior and two deliberately wrong edit/navigation policies fail the checker. This does not cover every arbitrary-length sequence or native iOS keyboard behavior.

When editing an unfinished expression, existing notation remains structured (for example, the exponent in `x^2-5x+`). A dashed placeholder marks a missing operand; missing closing symbols can be dimmed. These display-only markers never modify the input or make the evaluator accept incomplete math. An unmatched text suffix remains editable. Run `node verification/check-incomplete-editor.mjs` for 71 draft structures and 80 typing prefixes, preserving exact input, offsets and strict evaluation, with two deliberate negative controls. These are bounded examples, not a proof of all edit sequences or a native iOS keyboard certification.

Run `node verification/check-editor-state-space.mjs` for the bounded state-space check. It explores four successive edits from four starting selections with digits, operators, invalid text, five templates, deletion, reset and slot traversal. All 70,668 transitions over 58,478 distinct states preserve cursor bounds, exact source partitioning and span nesting. Presentation trees are rejected at both computation boundaries; three deliberately broken implementations are rejected. The 2,400 exact-equation cases use independent integer cross-products, not floating-point tolerances. The bounds do not establish correctness for every input, browser or numerical root search.

With Python Playwright and Chromium installed, run `python verification/browser-editor.py` while the local server is running. It exercises all three tabs, key order, unfinished input, graphing and production storage compatibility at 320, 390 and 1024 CSS-pixel viewport widths. This is a browser regression, not native iOS certification.


Run `node verification/check-review-regressions.mjs` for 18 implicit multiplication cases, 108 caret-placement cases and 24 sign-changing brackets spanning residual scales from 1e-200 to 1e300. It also checks legacy superscript replay, plain parenthesis deletion, nested absolute bars, method limits, discontinuities, tiny formatted roots and undefined/overflow separation. Sampling still cannot prove numerical completeness.

Run `node verification/check-rounded-roots.mjs` for 375 finite-domain vectors. Integer arithmetic proves the positive-offset family has no real roots for the enumerated coefficients; the zero-offset controls each have one sampled root, including both endpoints. The float-only negative control falsely accepts the center in 180 cases. Additional regressions cover transcendental crossings, a pole, a tiny endpoint root and exact factorial input validation. This checks the isolated-zero acceptance policy for these families, not numerical completeness or other floating-point errors in arbitrary expressions.


Run `node verification/check-legacy-replay.mjs` for 36 length/grammar vectors and five defined-domain agreement cases. The oracle checks the chained power independently, verifies original span bounds on visual replay, and rejects the old expansion for valid expressions near the length limit. Domain checks distinguish sampled agreement, no domain, and real disagreements including rounded-but-unequal rational values. These are finite regressions; sampled agreement does not prove identity.

Run `node verification/check-grammar-log.mjs` for 3,125 five-action histories and 336 exact-identity/domain checks for log bases on either side of 1. A renderer-only grammar reset is rejected. The rational log path takes the difference from 1 before converting to binary64; the result is still approximate and there is no guarantee for unsupported exact operands or arbitrary transcendental expressions.

## Contributors

<!-- agent-ops:contributors:acknowledged-ids= -->
<!-- agent-ops:contributors:start -->
- [@hamitarsln](https://github.com/hamitarsln) ([#24](https://github.com/altsun/phi-calculator/pull/24)) <!-- contributor-id:98461887 -->
<!-- agent-ops:contributors:end -->

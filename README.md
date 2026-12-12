# Phi · Scientific Calculator

[Open Phi](https://altsun.github.io/phi-calculator/), an independent browser-only calculator inspired by Calculator # and not affiliated with its developer.

- **Calculator:** editable expressions, exact fractions, DEG/RAD, trigonometry, logs, roots, powers, factorials, and Ans.
- **Algebra:** expand and simplify rational polynomials in one variable up to degree 12, extract rational linear factors when found, and solve real linear and quadratic equations.
- **Graphing:** plot up to four functions, pan and zoom, and approximate roots and intersections in the visible area. Sampling may miss solutions; it is not a proof of completeness.
- **Preferences:** English and Vietnamese, plus Light and Carbon themes. Vietnamese is the first-visit default. Preferences and the last 50 history entries stay in this browser. There is no account, backend, or expression upload.

## Run locally

Run `python3 -m http.server 8042 --directory docs` and open `http://127.0.0.1:8042/`.

## Verification

- `node verification/check.mjs`: 1,600 exact rational-operation cases against independent cross-multiplication invariants, plus parser/algebra/graph regressions and three negative controls. The numerical graph examples cover an isolated tangent root and rejection of a pole, not all real functions.
- `node verification/check-i18n.mjs`: exhaustive depth-four exploration from ten stored values over six events (language selections, reload, blocked storage read or write). All 15,540 transitions passed: only supported languages are rendered, invalid storage falls back to Vietnamese, switching writes only the language key, and blocked writes do not prevent switching for the current session. Three deliberately broken implementations are rejected. Catalog assertions also cover static HTML bindings and fixed calculator errors. This is bounded verification, not a translation-quality proof or a browser compatibility guarantee.
- With Python Playwright and Chromium installed, start the local server and run `python verification/browser-i18n.py`. Set `CHROMIUM_PATH` to use an existing Chromium executable. The smoke test covers the 320 px layout, existing calculation results, graph coordinates, history and theme retention, reload, and storage failures.
- `node verification/check-palette.mjs`: checks the nine listed text and focus color pairs from the Light theme. The lowest ratio is 5.43:1; every pair meets its threshold. Both blue tokens have a smaller RGB channel spread, all Carbon tokens match the previous palette, and three deliberately broken cases are rejected. The check covers the listed solid colors, not subjective appearance or every page color.
- The language verifier also checks 68 factor output cases, including irreducible positive quadratics with and without an equation suffix. Translation must preserve the polynomial and suffix, and leave Vietnamese and successful factorizations unchanged. The previous end-anchored replacement is rejected. This bounded check does not prove the factorization algorithm correct for all polynomials.
- Without `Object.hasOwn`, the language verifier checks 28 lookup cases across both locales (known errors, outcome text, unknown strings and inherited keys). Chromium also seeds an existing algebra history with English selected, disables that API, and checks startup, calculation and graph error text, and language switching. This models one missing API, not a full older-browser certification.

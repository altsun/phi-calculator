# Calculator result format (L3 presentation integrity)

Exact base afc4b8fd8d29be71e7cb728cb5ab8b942914bd56. Calculator-only
switch in the existing keypad-adjacent control row, not the display;
accessible fixed bilingual name includes both visible labels, native
button and pressed state. Default fraction mode; stored preference is
independent of locale. Decimal separator remains a dot. Existing
algebra, graph, expression grammar, evaluator, Q and Lean proof
unchanged.

A result descriptor retains the existing canonical display string
and records whether it came from an exact Q or approximate Number.
Switching changes only presentation/preference. No evaluation or
history write, no Ans/expression change. New history stores the same
canonical value plus type; the list stays canonical (new approximate
values explicitly marked), valid exact saved results can reformat on
selection, legacy untyped or malformed values remain verbatim. No
history inference or destructive migration; selecting history does
not set Ans (existing behavior). AC resets result, not preference
or Ans; evaluation failure retains the prior successful result.

Exact integer values stay integers. Exact terminating rationals use
BigInt and full exact decimal expansion (Q caps components to 256
digits, so at most 850 decimal places); output wraps naturally
without clipping. Nonterminating fractions use 12 fractional places
after any leading fractional zeroes, round nearest with half away
from zero, and visibly prefix ≈. No Number conversion for exact
rational formatting. Existing approximate Number display precision
and near-zero convention remain, now explicitly marked ≈ in both
modes; no false fraction.

## Verification

- node verification/editor-ci/check-result-format.mjs (registered in
  existing editor CI, no workflow trigger/permission change).
  16,512 bounded rational worlds; independent divisibility and
  integer cross-product nearest-rounding oracle; 10 literal edge
  cases including 250-digit/tiny/negative/zero/repeating and exact
  800-place termination; 5/5 actual source mutants, FP/FN 0/0.
  Exact Ans calculation and history/type normalization checked.
- Existing 17 Node checks (arithmetic, parser, editor transitions,
  keypad, touch, exact algebra, display, i18n, palette, trig/root,
  grammar/history, incomplete, power budget, review and routing):
  all exit0. Existing Lean/JS bridge 4171 valid/67 rejected zero
  denominators, 7 invalid, 6 bridge and 4 digit cap controls exit0.
  Lean differential NOT RUN (Lean executable/output unavailable);
  WSL Node/Lean unavailable; exact evaluator/Lean sources unchanged.
- python -B verification/result-format/check-browser.py --chromium
  PATH_TO_EXISTING_INSTALLED_CHROMIUM --capture-dir FRESH_DIRECTORY
  actual Chromium159.0.8154.6, sandbox enabled; route fulfills only
  local synthetic source bytes, no live URL/network. Three actual
  viewport/locale worlds with 100!, tiny, repeat/terminating, exact
  Ans, preference reload, legacy history, errors, AC, keyboard
  activation, full key reachability and no horizontal page overflow;
  one actual stale-display source mutant rejected, FP/FN 0.
  Node/browser math proof does not establish numerical completeness
  or native iOS/soft keyboard/OS zoom behavior. Existing browser
  expectations for approximate trig/log output updated for intended
  marker; separate historical browser entrypoints not rerun.
- [Exact synthetic screenshot and runtime receipt](evidence.json).
  Three matched baseline/fraction/decimal triples, same expression
  2/3, viewport and locale; old app has no decimal control:

  | viewport | before | after fraction | after decimal |
  | --- | --- | --- | --- |
  | desktop 1280×900 EN | [before](screenshots/before-1280x900-en.png) | [fraction](screenshots/after-fraction-1280x900-en.png) | [decimal](screenshots/after-decimal-1280x900-en.png) |
  | portrait 320×568 VI | [before](screenshots/before-320x568-vi.png) | [fraction](screenshots/after-fraction-320x568-vi.png) | [decimal](screenshots/after-decimal-320x568-vi.png) |
  | landscape 568×320 EN | [before](screenshots/before-568x320-en.png) | [fraction](screenshots/after-fraction-568x320-en.png) | [decimal](screenshots/after-decimal-568x320-en.png) |

Nine PNGs visually inspected: only synthetic calculator expression,
no personal data or browser chrome. No production page, deploy,
provider, package download or hosted CI used. Candidate publication
requires owner approval and exact independent review.

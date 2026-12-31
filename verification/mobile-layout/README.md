# Mobile calculator layout and viewport reachability (L3)

Offline correction for OpenClaw PR #35, exact unchanged original source
9df1d132c8ff9ac1c4ece5c23dfbbc46f7c33795 and current base
e0cc77fe2955c23c7368b0b7ba2261ae4aada02c. The original branch is not
changed. Retain the compact spacing intent without constraining the page
or calculator to the remaining viewport height. Use natural document
flow, a scroll fallback whenever content does not fit, accessible
horizontal math expression overflow, readable minimum keypad heights, and
wrap controls/history. Preserve every key, actual result, history, hints
and privacy footer. Only responsive CSS plus this verification are changed;
all HTML, JavaScript, Lean proofs, workflows, rule pins and other source
remain byte-identical. No actual production or user data.

## Reproduce

Use existing Python Playwright and an already installed Chromium binary,
without downloads or provider access:

    python -B verification/mobile-layout/check.py --chromium PATH_TO_CHROMIUM
    python -O -B verification/mobile-layout/check.py --chromium PATH_TO_CHROMIUM

The two reference commits must already be accessible as Git objects in the
isolated checkout; the verifier does not fetch anything. It reads exact
base docs bytes from Git and candidate CSS from the isolated working tree.
Actual browser uses in-memory request interception at a synthetic invalid
origin, disables external resolution and refuses all other page requests.
No local server/real site/real user storage. Capture local-only synthetic
pairs by additionally specifying a fresh --capture-dir outside the repo.
No real photographs and no uploads or screenshot attachment by this script.

## Independent literal oracle

For every candidate viewport/state, all 33 actual keypad controls must
remain inside the calculator, have minimum height 40px and width 24px,
and be reachable through actual browser scroll and center hit-testing.
The result must end inside the screen before the edit controls; document
must not overflow horizontally, and the calculator cannot hide or clip
overflow. A long expression must have an actually overflowing scrollable
region; actual horizontal wheel and Chromium touch-drag moves it. Literal
100! result is checked against the independent Python factorial (158
digits), not a product-generated expected value. Actual keyboard Enter,
touch/mouse keys, populated history replay, all three tabs and their
controls are separately exercised. A 128-world bounded admission oracle
independently enumerates seven geometry-defect flags; one valid reachable
world and 127 rejected, FP/FN 0. This proves the bounded oracle behavior,
not all possible CSS/browser environments. Actual browser positives are
27 geometry worlds (9 viewports × empty, factorial and long expression)
plus interaction/large text/zoom. Three original exact PR defects
(factorial overlap and clipping, narrow landscape clipping, long
expression hidden overflow) and three actual CSS source mutants
(panel clipping, hidden expression overflow and undersized keys)
must be detected. No unit test or green CI replaces this geometry evidence.

## Actual evidence and limits

Chromium 159.0.8154.113 native Windows. Viewports 320×568, 360×640,
390×844, 412×915, 414×896, 568×320, 667×375, 320×400 and 1280×900.
Ordinary empty portrait 390×844/412×915/414×896 entire document fits
the viewport. At 320×568, 360×640 and short/landscape, the calculator
uses natural vertical scrolling (including 100!); it deliberately does
not promise no scroll on all phones or valid results. Real controls remain
reachable, min keypad 40px. Long expression width ~2393px on mobile;
horizontal wheel and emulated touch actually scroll it. Two 150% root
text cases and actual Chromium CSS zoom 200% at 640×900 also keep
controls reachable, not a claim of browser chrome/OS zoom, soft keyboard,
native iPhone Safari or assistive technology acceptance.

Synthetic paired screenshots generated locally with exact matched viewport,
language, theme and state for short/tall portrait, 100!, short landscape,
history, algebra, graph and desktop. SHA-256 and exact CSS/revision metadata
in evidence.json; the owner separately approved these exact 16 fictional
PNG captures, included under screenshots/ with pixel sizes and SHA-256. Desktop 1280×900 before/after bytes identical (no visible
desktop CSS change). Each full-page capture shows natural fallback scroll
content; screenshot alone is not the reachability proof. No production data or real photographs; only these approved synthetic
pairs are included. The verification script itself makes no uploads,
deployment or remote mutation.

Existing native Node 26.13.0:
- editor routing 786,432 cases, 65,504 accept, five rejected controls;
- state-space 70,668 transitions / 58,478 unique through four edits,
  three weakened controls rejected;
- 578 keypad sequences and three regression controls;
- touch 9,330 mode transitions, three reachable states, four rejected
  controls and 24 actual modeled compatibility events;
- display control-free / three tabs, two mutations;
- 1,600 exact arithmetic states and three negatives;
- 256 generated quadratics incl. 32 double roots, six exact witnesses,
  three independent controls; app and i18n syntax PASS.
All actual exit 0. Lean tooling absent locally (NOT RUN); original Lean
and formal proofs unchanged. Hosted CI, Pages, native iOS and production
NOT RUN. No paid provider access.

# Post-merge touch editor acceptance

Baseline: `15c1fdbd9544f1c197cf3808ab2dd1ee486e2d69` (PR #4). Risk: L2, localized editor event handling. Policy: [agent-ops verification rule](https://github.com/altsun/agent-ops/blob/4f6957050757cabefcaa8bbd474034783169bade/catalog/rules/core/verification.md).

## Evidence from the December 15 acceptance attempt

The existing `verification/check-touch-editing.mjs` was executed against extracted `editorInputMode` and `protectTouchClick` functions, not a complete checkout. Reported exit 0: 9,330 bounded mode transitions, 24 compatibility-event cases, three reachable modes, six rejected negative controls. Python harness syntax and Chromium launch passed. Chromium 144.0.7559.96, Playwright 1.57.0, Node 22.16.0. The browser harness exited 1 on a localhost fixture at navigation (`net::ERR_BLOCKED_BY_ADMINISTRATOR`), before application assertions. Full application regression and native Safari: NOT RUN. These are historical results, not a new execution on this documentation commit.

## Specification and controls

Independent transition table (columns Math, Touch, Text):

| Event | Math | Touch | Text |
|---|---|---|---|
| tap | Touch | Touch | Text |
| blur | Math | Math | Text |
| toggle | Text | Text | Math |
| mouse/input/cancel | Math | Touch | Text |

The table is derived from the intended user-visible mode contract, not observed reducer output. All 18 state/event edges were reported checked; closure and induction establish agreement for finite sequences in this abstract domain if each edge agrees. Reachability witnesses: initial Math, tap to Touch, toggle to Text. The compatibility model assumes focus loss repaints and invalidates the pending target; it checks 24 combinations of focus, gesture and button, including a focused primary tap. Negative controls reject ignored tap, sticky touch, Text lost on blur, mouse entering Touch, missing focus guard and blanket prevention. These controls validate the model checker, not browser delivery. No browser mutation result is claimed.

## Reproduce on an isolated checkout

Use preinstalled dependencies and a local-only server. No production or paid services.

```sh
node verification/check-touch-editing.mjs
python -m py_compile verification/browser-touch-editing.py
python -m http.server 8042 --bind 127.0.0.1 -d docs
```

In a separate terminal:

```sh
CHROMIUM_PATH=/usr/bin/chromium PHI_URL=http://127.0.0.1:8042/ python verification/browser-touch-editing.py
```

Record exact revision, versions, exit codes and output. The browser oracle uses known answers: keypad `12+34`, first tap at offset 1, paste `9` gives `192+34`, caret 2, copy yields `9`; cancellation must not focus the input; blur restores Math and explicit Text persists. Test 320/390/1024 CSS px. On a disposable copy, disable the focus guard and rerun the focused first-tap scenario; record whether the intended assertion fails or the mutant survives. An environment failure is not a successful negative control. Restore the original source before further tests.

Native iOS Safari requires a separate device check of first tap, keyboard, selection, OS clipboard menu, scrolling/cancellation and mode changes. Chromium emulation is not a substitute.

## December 19 retest of the current editor

Runtime baseline: `54cd629b25d967f8221d853bf3e99d0d9938302b` (current `main` at retest). The proposed merge changes only this Markdown evidence file. The runtime tree under `docs/` is unchanged.

| Check | Result |
| --- | --- |
| `node verification/check-touch-editing.mjs` against the full checkout | PASS: 9,330 bounded transitions; all three modes reachable; 24 focused-event cases; six model mutants rejected. |
| `verification/browser-touch-editing.py` against the full app via a loopback server | PASS: Windows headless Chrome 159.0.8154.59 and Playwright 1.65.2 Touch emulation at 320 and 390 CSS px verified the first tap after keypad entry and touch cancellation. The 1024 CSS px run verified mouse clicks, not touch. Both input paths covered caret position, paste/copy, blur, and Text/Math mode. |
| Browser negative control | PASS: intercept only the local response for `docs/editor.mjs` to disable `protectTouchClick` (remove `if(pending&&event.button===0)event.preventDefault();`). The served mutant reached the focused first-tap assertion but stayed in Math instead of entering touch edit mode. Original bytes unchanged. |
| Native iOS Safari, including the OS clipboard menu and real scrolling gestures | NOT RUN; Chromium emulation is not evidence for this device-specific behavior. |

The abstract transition table and known-answer inputs above are independent specifications, not derived from the implementation. The Chromium result provides actual application evidence for this exact runtime baseline, not an iOS acceptance or release claim. Publishing this historical evidence does not assert native Safari acceptance.

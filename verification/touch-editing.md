# Touch editor verification

## Property and model

The live HTML input is the sole owner of expression text and selection. A
completed tap in the formatted field exposes the native input and places its
selection using the formatted glyph's original source range. After blur, a
transient touch edit returns to Math; manually selected Text persists. A mouse
click does not switch modes. There is no application clipboard access.

Run `node verification/check-touch-editing.mjs`. The specification is a
separate transition table; the checker enumerates all prefixes through depth
five over six event classes from the default Math state. All 9,330 transitions
pass; all three modes are reachable. Four negative controls fail for their
intended transition mismatch: ignored tap, sticky touch edit, persistent Text
lost on blur, and mouse entering transient edit. The model verifies the actual
mode reducer over this finite domain, not event delivery or OS clipboard UI.
All 15 Node verification scripts pass locally, including 70,668 existing
editor transitions and 108 caret cases.

## Browser acceptance

From the repository root, serve `docs` locally:

```sh
python -m http.server 8042 --bind 127.0.0.1 -d docs
python verification/browser-touch-editing.py
```

The regression checks Calculator, Algebra and Graph with Chromium at 320, 390
and 1024 CSS px. It uses real browser touch/click and keyboard clipboard
actions, checks an interior source offset, and exercises blur and the explicit
Text/Math toggle. Browser result: NOT RUN locally because the Chromium binary
was missing and its normal installer was blocked. Native iOS Safari keyboard
and clipboard menu are not validated by emulation; manual check: tap between
digits, use the OS Paste command, select and copy the inserted text, then tap
outside and confirm the formatted expression retains the edit.

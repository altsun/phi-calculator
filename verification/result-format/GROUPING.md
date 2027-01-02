# Digit grouping

Treat this as L3 for precision and replay. Only Calculator output and
Calculator history values are in scope. No new storage migration or
dependency is needed.

## What must stay true

The existing fraction or decimal formatter determines the raw display.
When grouping is off there is just one text run. Otherwise split only a
complete numeric literal. Keep the sign and any approximation mark at
the start and the entire decimal suffix at the end. A fraction has two
integer parts. Apply the rule independently on each side of the slash.
Never infer an exact rational from an untyped legacy entry. Skip symbolic
text, scientific notation and malformed typed exact records.

For an integer of length n ≥ 1, the first group has length r in 1…3 with
n − r divisible by three. The loop starts at r and consumes three digits
per iteration until n. These adjacent, disjoint slices cover every index
once. The prefix, slash and suffix each attach to one slice. Concatenating
the runs restores exactly the formatter output. The DOM adds empty spans
whose generated content supplies the visible separators. Plain text and
selection still contain the original characters.

Only JSON boolean false disables grouping. The setting is independent of
language and fraction mode. A write error leaves the in-memory switch
usable. On reload the last readable value applies. Toggling and translating
must repaint both output and history without evaluating, editing or saving
history.

## Reproduce

From the repository root, with the project's existing Node and browser
test tooling, run

```sh
node verification/editor-ci/check-result-format.mjs
python -B verification/result-format/check-browser.py --chromium PATH_TO_CHROMIUM --capture-dir FRESH_DIRECTORY
```

[The literal table](digit-groups.tsv) contains 25 hand-written cases,
each checked on and off in both languages. English uses comma and
Vietnamese uses U+202F because both display a decimal point. The
right-to-left width check compares actual slices with the digits counted
back from the units place for every length 1 through 256. It uses one
witness per width. It does not exhaust digit combinations. The existing
rational checks cover the underlying conversion separately.

Six source mutations independently change the disabled setting, locale,
off path, sign, denominator or exact integer precision. Each probe must
first recognize the right value and then observe the particular wrong
value. Crashes and unrelated assertion failures fail the suite.

The Chromium test inspects computed separator content, raw selection,
history, keyboard switching, Ans, format and language changes, reload,
invalid settings and denied storage. The older paired captures in
[the format report](README.md) belong to the earlier change. The
grouping PR links its own matched screenshots. Browser emulation cannot
establish native phone or assistive technology behavior.

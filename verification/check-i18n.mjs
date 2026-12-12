import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chooseLanguage, restoreLanguage, message, mathError, mathOutcome } from "../docs/i18n.mjs";

const inputs = [undefined, null, "vi", "en", "EN", "", "fr", 0, true, {}];
const actions = ["vi", "en", "invalid", "reload", "readBlocked", "writeBlocked"];
const depth = 4;

function verify(restore, choose) {
  let transitions = 0;
  function visit(state, depthLeft) {
    if (!depthLeft) return;
    for (const action of actions) {
      let { stored, selected } = state;
      const read = (key, fallback) => {
        assert.equal(key, "language");
        return action === "readBlocked" ? fallback : (stored ?? fallback);
      };
      const writes = [];
      const write = (key, value) => {
        writes.push([key, value]);
        if (action !== "writeBlocked") stored = value;
      };
      if (action === "reload" || action === "readBlocked") {
        selected = restore(read);
        assert.deepEqual(writes, []);
        assert.equal(stored, state.stored);
        assert.equal(selected, action === "reload" && state.stored === "en" ? "en" : "vi");
      } else {
        const requested = action === "writeBlocked" ? "en" : action;
        selected = choose(requested, write);
        const expected = { en: "en", vi: "vi", invalid: "vi", writeBlocked: "en" }[action];
        assert.equal(selected, expected);
        assert.deepEqual(writes, [["language", expected]]);
        assert.equal(stored, action === "writeBlocked" ? state.stored : expected);
      }
      transitions++;
      visit({ stored, selected }, depthLeft - 1);
    }
  }
  for (const stored of inputs) visit({ stored, selected: "vi" }, depth);
  return transitions;
}

const count = verify(restoreLanguage, chooseLanguage);
for (const [restore, choose] of [
  [() => "en", chooseLanguage],
  [restoreLanguage, (value, write) => { write("history", value); return value; }],
  [restoreLanguage, value => value],
]) assert.throws(() => verify(restore, choose), { name: "AssertionError" });

const source = file => readFileSync(new URL("../docs/" + file, import.meta.url), "utf8");
const keys = [...new Set([...source("index.html").matchAll(/data-i18n(?:-aria-label|-content)?="(\w+)"/g),
  ...source("app.mjs").matchAll(/\bt\("([a-zA-Z]+)"\)/g)].map(match => match[1]))];
keys.push("light", "carbon", "degrees", "radians", "backspace", "clearExpression", "functionExample",
  "removeFunction", "approxCross", "approxRoots", "unexpected");
for (const key of new Set(keys)) for (const locale of ["vi", "en"]) assert.ok(message(locale, key)?.trim(), key);
for (const [, error] of source("math.mjs").matchAll(/throw Error\("([^"]+)"\)/g)) {
  assert.equal(mathError("vi", error), error);
  assert.notEqual(mathError("en", error), message("en", "unexpected"));
  assert.notEqual(mathError("en", error), error);
}
assert.equal(mathError("en", "Chưa có giá trị cho ans."), "No value is available for ans.");
assert.equal(mathOutcome("en", "x = 2 (nghiệm kép)"), "x = 2 (double root)");
assert.equal(mathOutcome("en", "x₁ = 2   ·   x₂ = 3"), "x₁ = 2   ·   x₂ = 3");
console.log(`${count} language transitions; catalog coverage and 3 negative controls passed.`);

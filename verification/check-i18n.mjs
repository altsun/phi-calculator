import { algebra } from "../docs/math.mjs";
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
  if(error === "Unsupported exact interval expression") {
    // The proof interpreter catches this signal and returns unknown evidence.
    for(const locale of ["vi", "en"]) assert.equal(mathError(locale, error), message(locale, "unexpected"));
    continue;
  }
  assert.equal(mathError("vi", error), error);
  assert.notEqual(mathError("en", error), message("en", "unexpected"));
  assert.notEqual(mathError("en", error), error);
}
assert.equal(mathError("en", "Chưa có giá trị cho ans."), "No value is available for ans.");
assert.equal(mathOutcome("en", "x = 2 (nghiệm kép)"), "x = 2 (double root)");
assert.equal(mathOutcome("en", "x₁ = 2   ·   x₂ = 3"), "x₁ = 2   ·   x₂ = 3");
console.log(`${count} language transitions; catalog coverage and 3 negative controls passed.`);

function verifyFactorNotice(translateOutcome) {
  let cases = 0;
  for (let n = 1; n <= 32; n++) {
    for (const equation of [false, true]) {
      const expression = `x^2+${n}${equation ? "=0" : ""}`;
      const original = algebra(expression, "factor");
      const suffix = equation ? " = 0" : "";
      const expanded = algebra(expression, "expand");
      const unchanged = equation ? expanded.slice(0, -suffix.length) : expanded;
      assert.equal(translateOutcome("vi", original), original);
      assert.equal(translateOutcome("en", original), `${unchanged} (no rational factor found)${suffix}`);
      cases++;
    }
  }
  for (const expression of ["x^2-1", "x^2-1=0"])
    for (const language of ["vi", "en"]) {
      const factored = algebra(expression, "factor");
      assert.equal(translateOutcome(language, factored), factored);
      cases++;
    }
  return cases;
}
const factorCases = verifyFactorNotice(mathOutcome);
assert.throws(() => verifyFactorNotice((language, value) =>
  language === "en" ? value.replace(/ \(chưa tìm thấy nhân tử hữu tỉ\)$/, " (no rational factor found)") : value),
{ name: "AssertionError" });
console.log(`${factorCases} factor output cases pass; previous end-anchored rewrite rejected.`);

// Model the older runtime surface and exhaust the selected lookup classes.
const errorsWithoutHasOwn = [
  ["Không thể chia cho 0.", "Cannot divide by zero."],
  ["Ký tự không hợp lệ.", "Invalid character."],
  ["Chưa có giá trị cho ans.", "No value is available for ans."],
  ...["toString", "constructor", "__proto__", "unexpected text"].map(value => [value, null]),
];
const outcomesWithoutHasOwn = [
  ["Vô nghiệm", "No solution"], ["Vô số nghiệm", "Infinitely many solutions"],
  ["Không có nghiệm thực", "No real solutions"], ["toString", "toString"],
  ["constructor", "constructor"], ["__proto__", "__proto__"], ["x = 3", "x = 3"],
];
const hasOwn = Object.hasOwn;
let legacyCases = 0;
try {
  Object.hasOwn = undefined;
  for (const language of ["vi", "en"]) {
    for (const [source, english] of errorsWithoutHasOwn) {
      const expected = english === null ? message(language, "unexpected") :
        language === "en" ? english : source;
      assert.equal(mathError(language, source), expected);
      legacyCases++;
    }
    for (const [source, english] of outcomesWithoutHasOwn) {
      assert.equal(mathOutcome(language, source), language === "en" ? english : source);
      legacyCases++;
    }
  }
  // Negative control: the previous lookup depended on this missing method.
  assert.throws(() => Object.hasOwn({}, "key"), TypeError);
  // Negative control: a truthiness/normal lookup mistakes inherited keys for translations.
  assert.notEqual(({ "Vô nghiệm": "No solution" }).constructor, "constructor");
} finally {
  Object.hasOwn = hasOwn;
}
console.log(`${legacyCases} compatibility lookup cases pass without Object.hasOwn.`);

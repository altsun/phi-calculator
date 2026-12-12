import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../docs/style.css", import.meta.url), "utf8");
const tokens = (css, selector) => {
  const match = css.split("\n").find(line => line.startsWith(selector + "{"));
  assert.ok(match, selector);
  return Object.fromEntries([...match.matchAll(/--([\w-]+):([^;}]+)/g)].map(([, k, v]) => [k, v]));
};
const rgb = hex => {
  assert.match(hex, /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i);
  const digits = hex.slice(1).toLowerCase();
  return (digits.length === 3 ? [...digits].map(c => c + c) : digits.match(/../g))
    .map(channel => parseInt(channel, 16) / 255);
};
const spread = hex => Math.max(...rgb(hex)) - Math.min(...rgb(hex));
const luminance = hex => rgb(hex).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) /
  (Math.min(luminance(a), luminance(b)) + 0.05);
const carbonBaseline = {
  body: "#16191f", panel: "#22262f", screen: "#10141b", ink: "#f0f4fa", muted: "#afbfda",
  line: "#444e62", key: "#343d4d", science: "#252d3d", accent: "#a8baff", "accent-text": "#102050",
  mark: "#b1c0ff", shadow: "#0007", error: "#ffc0c5", grid: "#9bacc437",
};
const previousLight = { accent: "#1c48bd", mark: "#1d3d99" };
const pairs = [
  ["accent-text", "accent", 4.5],
  ...["body", "panel", "screen", "key", "science"].map(bg => ["accent", bg, 3]),
  ...["panel", "screen", "science"].map(bg => ["mark", bg, 4.5]),
];
function verify(light, carbon) {
  assert.deepEqual(carbon, carbonBaseline);
  for (const key of ["accent", "mark"]) {
    assert.ok(spread(light[key]) <= 0.55 * spread(previousLight[key]), key + " should be muted");
  }
  return pairs.map(([fg, bg, threshold]) => {
    const ratio = contrast(light[fg], light[bg]);
    assert.ok(ratio >= threshold, `${fg}/${bg}: ${ratio.toFixed(2)} < ${threshold}`);
    return ratio;
  });
}
const light = tokens(css, ":root");
const carbon = tokens(css, ':root[data-theme="carbon"]');
const ratios = verify(light, carbon);
assert.throws(() => verify({ ...light, accent: previousLight.accent }, carbon), /muted/);
assert.throws(() => verify({ ...light, accent: "#c5d5e4" }, carbon), /accent-text\/accent/);
assert.throws(() => verify(light, { ...carbon, accent: light.accent }), { name: "AssertionError" });
console.log(`${ratios.length} bounded contrast pairs pass (minimum ${Math.min(...ratios).toFixed(2)}:1); Carbon unchanged; 3 negative controls rejected.`);

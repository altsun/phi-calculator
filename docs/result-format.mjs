import { Q, display } from "./math.mjs";

// Formatting only: the evaluator and its exact values are never changed.
export const normalizeResultFormat = value => value === "decimal" ? "decimal" : "fraction";
export const normalizeDigitGrouping = value => value !== false;
export const digitSeparator = language => language === "en" ? "," : "\u202f";

function decimalText(magnitude, places) {
  if (!places) return String(magnitude);
  const digits = magnitude.toString().padStart(places + 1, "0");
  const fraction = digits.slice(-places).replace(/0+$/, "");
  return digits.slice(0, -places) + (fraction ? "." + fraction : "");
}

export function formatRational(value, format) {
  if (format !== "decimal" || value.d === 1n) return String(value);
  const n = value.n < 0n ? -value.n : value.n, d = value.d;
  const sign = value.n < 0n ? "-" : "";
  let rest = d, twos = 0, fives = 0;
  while (rest % 2n === 0n) { rest /= 2n; twos++; }
  while (rest % 5n === 0n) { rest /= 5n; fives++; }
  // Q limits canonical numerator/denominator to 256 decimal digits,
  // hence the finite factor counts and output length are bounded.
  if (rest === 1n) {
    const places = Math.max(twos, fives);
    return sign + decimalText(n * 10n ** BigInt(places) / d, places);
  }
  // Repeating decimal: 12 fractional places after any leading fractional
  // zeros, rounded half away from zero. Tiny values never round to zero.
  let places = 12, probe = n;
  while (probe * 10n < d) { probe *= 10n; places++; }
  const scaled = n * 10n ** BigInt(places);
  const rounded = scaled / d + (2n * (scaled % d) >= d ? 1n : 0n);
  return "≈ " + sign + decimalText(rounded, places);
}

export function describeResult(value) {
  return { value: display(value), resultKind: value instanceof Q ? "exact" : "approximate" };
}

function exactHistoryValue(entry) {
  if (entry.resultKind !== "exact" || typeof entry.value !== "string" ||
      !/^-?(?:0|[1-9][0-9]{0,255})(?:\/[1-9][0-9]{0,255})?$/.test(entry.value)) return null;
  try {
    const [n, d = "1"] = entry.value.split("/");
    const q = new Q(BigInt(n), BigInt(d));
    return String(q) === entry.value ? q : null;
  } catch { return null; }
}

// Legacy history contains only rendered strings. Never infer exactness from
// an untyped old decimal, and never evaluate the old expression on selection.
export function renderResult(entry, format) {
  return resultGroups(entry, format, false)[0];
}

// Joining without a separator must reproduce the original rendering exactly.
// Only split complete numeric literals. Never evaluate or convert old strings.
export function resultGroups(entry, format, grouping) {
  const q = exactHistoryValue(entry);
  const approximate = entry.resultKind === "approximate";
  const text = q ? formatRational(q, format) : approximate ? "≈ " + entry.value : entry.value;
  if (!grouping || (!q && !approximate && entry.resultKind !== undefined)) return [text];
  const match = /^((?:≈ )?-?)(0|[1-9][0-9]{0,255})(?:(\.[0-9]{1,850})|\/([1-9][0-9]{0,255}))?$/.exec(text);
  if (!match) return [text];
  const [,prefix,whole,decimal,denominator] = match;
  const groups = [prefix];
  function appendInteger(digits) {
    const lead = digits.length % 3 || 3;
    groups[groups.length-1] += digits.slice(0,lead);
    for (let i=lead; i<digits.length; i+=3) groups.push(digits.slice(i,i+3));
  }
  appendInteger(whole);
  if (denominator) {
    groups[groups.length-1] += "/";
    appendInteger(denominator);
  }
  if (decimal) groups[groups.length-1] += decimal;
  return groups;
}

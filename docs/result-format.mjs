import { Q, display } from "./math.mjs";

// Formatting only: the evaluator and its exact values are never changed.
export const normalizeResultFormat = value => value === "decimal" ? "decimal" : "fraction";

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
  if (entry.resultKind === "approximate") return "≈ " + entry.value;
  const q = exactHistoryValue(entry);
  return q ? formatRational(q, format) : entry.value;
}

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Q, parse, evaluate } from '../../docs/math.mjs';

const magnitude = x => x < 0n ? -x : x;

function verify(n, d, { n: rn, d: rd }) {
  assert(rd > 0n, 'positive-denominator');
  assert.equal(rn * d, n * rd, 'cross-product-value');
  // Independent oracle: no gcd/remainder loop. Enumerate possible common
  // divisors via exact divisibility, bounded here to the small square.
  for (let factor = 2n; factor <= rd; factor++) {
    assert(factor * (magnitude(rn) / factor) !== magnitude(rn)
      || factor * (rd / factor) !== rd, 'lowest-terms');
  }
}

const rows = new Map();
let accepted = 0;
let rejected = 0;
for (let n = -32n; n <= 32n; n++) {
  for (let d = -32n; d <= 32n; d++) {
    const key = `${n},${d}`;
    if (!d) {
      assert.throws(() => new Q(n, d), /Không thể chia cho 0/);
      rows.set(key, 'reject');
      rejected++;
      continue;
    }
    const q = new Q(n, d);
    verify(n, d, q);
    assert.deepEqual(new Q(q.n, q.d), q, 'idempotent');
    rows.set(key, `${q.n},${q.d}`);
    accepted++;
  }
}

for (const [src, expected] of [['6/-8', '-3/4'], ['-6/-8', '3/4'], ['0/-8', '0']]) {
  assert.equal(evaluate(parse(src)).toString(), expected);
}
assert.throws(() => evaluate(parse('7/0')), /Không thể chia cho 0/);

const edge = 10n ** 255n;
assert.deepEqual(new Q(edge, -edge), new Q(-1n));
assert.equal(new Q(edge, 1n).n, edge);
assert.throws(() => new Q(edge * 10n, 1n), /Kết quả chính xác quá lớn/);
assert.throws(() => new Q(1n, edge * 10n), /Kết quả chính xác quá lớn/);

verify(6n, -8n, { n: -3n, d: 4n });
for (const [n, d, message] of [
  [3n, -4n, /positive-denominator/],
  [3n, 4n, /cross-product-value/],
  [-6n, 8n, /lowest-terms/],
]) assert.throws(() => verify(6n, -8n, { n, d }), message);

if (process.argv[2]) {
  for (const line of readFileSync(process.argv[2], 'utf8').trim().split(/\r?\n/)) {
    const match = /^(-?\d+,-?\d+),(reject|-?\d+,\d+)$/.exec(line);
    assert(match, `Malformed Lean output: ${line}`);
    assert.equal(match[2], rows.get(match[1]), `Different or unexpected Lean row: ${line}`);
    rows.delete(match[1]);
  }
  assert.equal(rows.size, 0, 'missing Lean cases');
  console.log('PASS: complete Lean/JS differential');
} else {
  console.log('NOT RUN: Lean/JS differential (no Lean output supplied)');
}
console.log(`PASS: ${accepted} valid, ${rejected} zero denominators, 3 deliberate-invalid controls, calculator and digit-cap regressions`);

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Q, parse, evaluate } from '../../docs/math.mjs';

const magnitude = x => x < 0n ? -x : x;
const normalize = (n, d) => new Q(n, d);

function verify(n, d, { n: rn, d: rd }, bezout) {
  assert(rd > 0n, 'positive-denominator');
  assert.equal(rn * d, n * rd, 'cross-product-value');
  if (bezout) {
    // Any common positive divisor divides this linear combination, hence 1.
    // Certificates are supplied by construction, not computed from Q or GCD.
    const [u, v] = bezout;
    assert.equal(u * magnitude(rn) + v * rd, 1n, 'lowest-terms');
  } else {
    // Independent oracle: enumerate exact divisors only in the small square.
    for (let factor = 2n; factor <= rd; factor++) {
      assert(factor * (magnitude(rn) / factor) !== magnitude(rn)
        || factor * (rd / factor) !== rd, 'lowest-terms');
    }
  }
}

function verifyIdempotent(f, q) {
  const result = f(q.n, q.d);
  assert(result.n === q.n && result.d === q.d, 'idempotent');
}

function verifyZero(f, n) {
  assert.throws(() => f(n, 0n), /Không thể chia cho 0/, 'zero-denominator');
}

const rows = new Map();
let accepted = 0;
let rejected = 0;
function record(n, d, expected, bezout) {
  const key = `${n},${d}`;
  assert(!rows.has(key), 'duplicate input fixture');
  if (d === 0n) {
    verifyZero(normalize, n);
    rows.set(key, 'reject');
    rejected++;
    return;
  }
  const q = normalize(n, d);
  verify(n, d, q, bezout);
  verifyIdempotent(normalize, q);
  assert.deepEqual([q.n, q.d], expected, 'independent known answer');
  // Every expected row is derived independently of Q.
  rows.set(key, expected.join(','));
  accepted++;
}

// Independent small-domain expected-value oracle: search for the minimum
// positive denominator admitting the exact cross product. Such a pair must
// be reduced (a common divisor would contradict minimality); |d| is always
// a candidate for nonzero d. Neither this nor verify calls the production GCD.
function smallOracle(n, d) {
  if (d === 0n) return undefined;
  for (let rd = 1n; rd <= magnitude(d); rd++) {
    const rn = n * rd / d;
    if (rn * d === n * rd) return [rn, rd];
  }
  assert.fail('small oracle has no candidate');
}

for (let n = -32n; n <= 32n; n++) {
  for (let d = -32n; d <= 32n; d++) record(n, d, smallOracle(n, d));
}
assert.equal(accepted, 4160);
assert.equal(rejected, 65);

// Large independent known answers: consecutive k=e+1 and e satisfy
// k-e=1. A component equal to 1 is trivially coprime. Multiplying both
// inputs by a nonzero factor preserves the cross product and these answers.
const edge = 10n ** 255n;
const k = edge + 1n;
const e = edge;
const bigCases = [
  [k, e, k, e, 1n, -1n],
  [-k, e, -k, e, 1n, -1n],
  [k, -e, -k, e, 1n, -1n],
  [-k, -e, k, e, 1n, -1n],
  [e, -e, -1n, 1n, 1n, 0n],
  [e, 1n, e, 1n, 0n, 1n],
  [1n, -e, -1n, e, 1n, 0n],
  [0n, -(10n * e), 0n, 1n, 0n, 1n],
  [10n * e, 10n * e, 1n, 1n, 1n, 0n],
  [e * k, -(e * e), -k, e, 1n, -1n],
  [-(e * k), -(e * e), k, e, 1n, -1n],
];
for (const [n, d, rn, rd, u, v] of bigCases) {
  // Validate the precomputed certificate and known answer separately.
  verify(n, d, { n: rn, d: rd }, [u, v]);
  record(n, d, [rn, rd], [u, v]);
}
record(e, 0n);
record(-e, 0n);
assert.equal(accepted, 4171);
assert.equal(rejected, 67);

for (const [src, expected] of [['6/-8', '-3/4'], ['-6/-8', '3/4'], ['0/-8', '0']]) {
  assert.equal(evaluate(parse(src)).toString(), expected);
}
assert.throws(() => evaluate(parse('7/0')), /Không thể chia cho 0/);

// Lean is unbounded. The actual JS cap is applied to the reduced pair,
// not to input size. Verify oversize reduced numerator AND denominator with
// both signs, separately from the Lean/JS common-domain comparison.
for (const sign of [-1n, 1n]) {
  assert.throws(() => normalize(sign * e * 10n, 1n), /Kết quả chính xác quá lớn/, 'digit-cap-numerator');
  assert.throws(() => normalize(1n, sign * e * 10n), /Kết quả chính xác quá lớn/, 'digit-cap-denominator');
}

// Known-valid and targeted defective outputs. Every negative test must fail
// for its intended reason, not because the checker crashed.
verify(6n, -8n, { n: -3n, d: 4n });
verifyIdempotent(normalize, normalize(-3n, 4n));
verifyZero(normalize, 0n);
for (const [n, d, message] of [
  [3n, -4n, /positive-denominator/],
  [0n, 0n, /positive-denominator/],
  [3n, 4n, /cross-product-value/],
  [-6n, 8n, /lowest-terms/],
]) assert.throws(() => verify(6n, -8n, { n, d }), message);

assert.throws(() => verify(k, e, { n: 2n * k, d: 2n * e }, [1n, -1n]),
  /lowest-terms/);
assert.throws(() => verifyIdempotent(() => ({ n: -6n, d: 8n }), { n: -3n, d: 4n }),
  /idempotent/);
assert.throws(() => verifyZero(() => ({ n: 0n, d: 1n }), 0n), /zero-denominator/);

function compareRows(expected, output) {
  const remaining = new Map(expected);
  for (const line of output.trim().split(/\r?\n/)) {
    const match = /^(-?\d+,-?\d+),(reject|-?\d+,\d+)$/.exec(line);
    assert(match, `Malformed Lean output: ${line}`);
    assert(remaining.has(match[1]), `Unexpected or duplicate Lean input: ${match[1]}`);
    assert.equal(match[2], remaining.get(match[1]), `Different Lean row: ${line}`);
    remaining.delete(match[1]);
  }
  assert.equal(remaining.size, 0, 'missing Lean cases');
}

// Exercise the bridge without fabricating a Lean run. Only a real compiler
// output passed through the CLI can be reported as a Lean/JS differential.
const bridgeFixture = new Map([['6,-8', '-3,4'], ['0,0', 'reject']]);
const good = '6,-8,-3,4\n0,0,reject\n';
compareRows(bridgeFixture, good);
for (const [bad, message] of [
  ['6,-8,3,4\n0,0,reject\n', /Different Lean row/],
  ['6,-8,-3,4\n0,0,0,1\n', /Different Lean row/],
  ['6,-8,-3,4\n', /missing Lean cases/],
  [good + '6,-8,-3,4\n', /Unexpected or duplicate Lean input/],
  [good + '1,2,1,2\n', /Unexpected or duplicate Lean input/],
  ['6,-8,not-a-pair\n0,0,reject\n', /Malformed Lean output/],
]) assert.throws(() => compareRows(bridgeFixture, bad), message);

if (process.argv[2]) {
  compareRows(rows, readFileSync(process.argv[2], 'utf8'));
  console.log(`PASS: complete Lean/JS differential (${rows.size} rows)`);
} else {
  console.log('NOT RUN: Lean/JS differential (no Lean output supplied)');
}
console.log(`PASS: ${accepted} valid, ${rejected} zero denominators (13 added BigInt cases); 7 deliberate-invalid controls, 6 bridge controls, calculator and 4 digit-cap rejections`);

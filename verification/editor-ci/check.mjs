import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workflow = readFileSync(new URL('../../.github/workflows/editor-checks.yml', import.meta.url), 'utf8');

// Flow-style JSON is also YAML. Reject additional top-level trigger blocks rather
// than guessing how they might affect the routing model.
const parts = [...workflow.matchAll(/^on: (\{[\s\S]*?^\})$/gm)];
assert.equal(parts.length, 1, 'one JSON-compatible event block required');
assert.equal([...workflow.matchAll(/^on\s*:/gm)].length, 1);
const events = JSON.parse(parts[0][1]);

function admitted(config, event, base, paths) {
  const rule = config[event];
  if (!rule || !rule.branches.includes(base)) return false;
  return paths.some(path => rule.paths.some(pattern => pattern.endsWith('/**')
    ? path.startsWith(pattern.slice(0, -2))
    : pattern === path));
}

function inspect(config) {
  assert.deepEqual(Object.keys(config), ['pull_request'], 'only pull requests may run');
  const { branches, paths } = config.pull_request;
  assert.deepEqual(Object.keys(config.pull_request).sort(), ['branches', 'paths']);
  assert.equal(new Set(branches).size, branches.length);
  assert.equal(new Set(paths).size, paths.length);
  assert.ok(paths.every(p => /^[\w./-]+(?:\/\*\*)?$/.test(p)), 'unsupported pattern');
}

const paths = [
  // Independent policy labels assigned by path purpose, not by admission pattern.
  ['docs/app.mjs', true], ['docs/editor.mjs', true], ['docs/math.mjs', true],
  ['docs/style.css', true], ['docs/sub/asset.svg', true],
  ['verification/editor-ci/check.mjs', true],
  ['verification/check-editor-state-space.mjs', true],
  ['verification/check-key-sequences.mjs', true],
  ['verification/check-touch-editing.mjs', true],
  ['verification/check-quadratic-factor.mjs', true],
  ['.github/workflows/editor-checks.yml', true],
  ['README.md', false], ['docs-other/app.mjs', false],
  ['verification/editor-ci-other/check.mjs', false],
  ['verification/lean/Fraction.lean', false],
  ['.github/workflows/lean-fractions.yml', false],
];

function verify(config) {
  inspect(config);
  let cases = 0, accepted = 0;
  const masks = 1 << paths.length;
  const policyMask = paths.reduce((mask, [, expected], index) => mask | (+expected << index), 0);
  for (const event of ['pull_request', 'push', 'workflow_dispatch', 'pull_request_target']) {
    for (const branch of ['main', 'feature', 'main-preview']) {
      for (let subset = 0; subset < masks; subset += 1) {
        const changed = paths.filter((_, i) => (subset & (1 << i)) !== 0).map(([path]) => path);
        const expected = event === 'pull_request' && branch === 'main' && (subset & policyMask) !== 0;
        assert.equal(admitted(config, event, branch, changed), expected, 'routing mismatch: ' + [event, branch, subset]);
        accepted += Number(expected);
        cases++;
      }
    }
  }
  assert.ok(accepted > 0 && accepted < cases, 'accepted and rejected cases must both be reachable');
  return { cases, accepted };
}

const controls = [
  { ...events, push: events.pull_request },
  { pull_request: { ...events.pull_request, branches: ['main', 'feature'] } },
  { pull_request: { ...events.pull_request, paths: events.pull_request.paths.filter(p => p !== 'docs/**') } },
  { pull_request: { ...events.pull_request, paths: [...events.pull_request.paths, 'README.md'] } },
  { pull_request: { ...events.pull_request, paths: events.pull_request.paths.filter(p => p !==
    'verification/check-quadratic-factor.mjs') } },
];
const { cases, accepted } = verify(events);
for (const control of controls) {
  assert.throws(() => verify(control), { name: 'AssertionError', message: /only pull requests|routing mismatch/ });
}
console.log(cases + ' routing cases; ' + accepted + ' accepted; ' + controls.length + ' negative controls rejected.');

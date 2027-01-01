import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workflow = readFileSync(new URL('../../.github/workflows/editor-checks.yml', import.meta.url), 'utf8')
  .replace(/\r\n/g, '\n');

// The editor check is mandatory for every pull request to main. It must not
// depend on path filtering; preserve this always-on routing contract.
const onBlocks = [...workflow.matchAll(/^on:\s*\n((?:[ \t]+.*(?:\n|$))*)/gm)];
assert.equal(onBlocks.length, 1, 'one on block required');
const onBody = onBlocks[0][1];
const triggerKeys = [...onBody.matchAll(/^  ([a-z_]+):/gm)].map(match => match[1]);
assert.deepEqual(triggerKeys, ['pull_request'], 'only pull requests may run');
assert.equal(/^    paths:/m.test(onBody), false, 'pull_request must not be path-filtered');
const branchMatch = onBody.match(/^    branches:\s*\[([^\]]*)\]\s*$/m);
assert.ok(branchMatch, 'branches list required');
const branches = branchMatch[1].split(',').map(value => value.trim().replace(/^['"]|['"]$/g, ''));
assert.ok(branches.every(Boolean), 'empty branch entry');
assert.equal(new Set(branches).size, branches.length, 'duplicate branch entry');

const events = { pull_request: { branches } };

function admitted(config, event, base) {
  return event === 'pull_request' && config.pull_request.branches.includes(base);
}

function inspect(config) {
  assert.deepEqual(Object.keys(config), ['pull_request'], 'only pull requests may run');
  assert.equal(Object.hasOwn(config.pull_request, 'paths'), false, 'path filtering must stay removed');
  assert.ok(config.pull_request.branches.includes('main'), 'main must be admitted');
  assert.equal(new Set(config.pull_request.branches).size, config.pull_request.branches.length,
    'duplicate branch entry');
}

const paths = [
  ['docs/app.mjs'], ['docs/editor.mjs'], ['docs/math.mjs'], ['docs/style.css'],
  ['docs/sub/asset.svg'], ['verification/editor-ci/check.mjs'],
  ['verification/check-editor-state-space.mjs'], ['verification/check-key-sequences.mjs'],
  ['verification/check-touch-editing.mjs'], ['verification/check-quadratic-factor.mjs'],
  ['.github/workflows/editor-checks.yml'], ['README.md'], ['docs-other/app.mjs'],
  ['verification/editor-ci-other/check.mjs'], ['verification/lean/Fraction.lean'],
  ['.github/workflows/lean-fractions.yml'], ['.github/merge-gate/profile.v1.json'],
  ['.github/workflows/merge-gate-trigger.yml'],
];

function verify(config) {
  inspect(config);
  let cases = 0;
  let accepted = 0;
  const masks = 1 << paths.length;
  for (const event of ['pull_request', 'push', 'workflow_dispatch', 'pull_request_target']) {
    for (const branch of ['main', 'feature', 'main-preview']) {
      for (let subset = 0; subset < masks; subset += 1) {
        const changed = paths.filter((_, i) => (subset & (1 << i)) !== 0).flat();
        const expected = event === 'pull_request' && branch === 'main';
        assert.equal(admitted(config, event, branch, changed), expected,
          'routing mismatch: ' + [event, branch, subset]);
        accepted += Number(expected);
        cases += 1;
      }
    }
  }
  assert.ok(accepted > 0 && accepted < cases, 'accepted and rejected cases must both be reachable');
  return { cases, accepted };
}

const controls = [
  { ...events, push: events.pull_request },
  { pull_request: { ...events.pull_request, branches: ['main', 'feature'] } },
  { pull_request: { branches: [...branches, 'main'] } },
  { pull_request: { ...events.pull_request, paths: ['docs/**'] } },
  { pull_request: { ...events.pull_request, branches: [] } },
];
const { cases, accepted } = verify(events);
for (const control of controls) {
  assert.throws(() => verify(control), {
    name: 'AssertionError',
    message: /only pull requests|path filtering|routing mismatch|main must be admitted|duplicate/,
  });
}
console.log(cases + ' routing cases; ' + accepted + ' accepted; ' + controls.length + ' negative controls rejected.');

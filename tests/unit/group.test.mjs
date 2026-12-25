import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load.mjs';

const run = load('plan', 'group');

test('the parts of a group study add up to the length chosen', () => {
  for (const hour of [45, 60, 90])
    for (const mins of [
      [10, 13, 11, 8, 8, 10],
      [10, 40, 10],
      [10, 8, 8, 8, 8, 8, 10],
    ]) {
      const parts = run(`roundUp(${JSON.stringify(mins)}, ${hour})`);
      assert.equal(
        parts.reduce((a, b) => a + b),
        hour,
      );
      assert.ok(parts.every(p => p > 0));
    }
});

test('an automatic plan shares forty minutes evenly', () => {
  assert.deepEqual(run('shareOut(40, 3)'), [13, 13, 14]);
  assert.deepEqual(run('shareOut(40, 1)'), [40]);
});

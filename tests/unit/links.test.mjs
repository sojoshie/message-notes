import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const run = load('bible', 'links');
const refs = (t, printed = []) =>
  run(`findRefs(${JSON.stringify(t)}, ${JSON.stringify(printed)}).map(x => x.r)`);

test('references are found in ordinary writing', () => {
  assert.deepEqual(refs('see 1 John 4:19 and Rom 8:2, 10-11; 12:1.'), [
    '1 John 4:19',
    'Rom. 8:2',
    'Rom. 8:10-11',
    'Rom. 12:1',
  ]);
  assert.deepEqual(refs('cf. 1 Cor. 13:4-7; cf. Micah 6:6-8; 4:1-3'), [
    '1 Cor. 13:4-7',
    'Micah 6:6-8',
    'Micah 4:1-3',
  ]);
  assert.deepEqual(refs('Rom. 8:2, 2 Cor. 3:6'), ['Rom. 8:2', '2 Cor. 3:6']);
  assert.deepEqual(refs('S. S. 1:4a. 2 John 9. Psalm 19 is about creation'), [
    'S. S. 1:4',
    '2 John 1:9',
    'Psa. 19',
  ]);
});

test('ordinary words and numbers are left alone', () => {
  for (const t of [
    'Message 12',
    'we walked for 6 hours',
    'the job 3 hours',
    'at 3:16 today',
    'vol. 12 ch. 9',
    '1st 3: early',
  ])
    assert.deepEqual(refs(t), [], t);
});

test('a bare verse in a point is settled by the verses printed under it', () => {
  const printed = ['Rom. 8:4', 'Rom. 8:6', 'Rom. 8:9-10', 'Rev. 4:11'];
  assert.deepEqual(refs('a point—vv. 4, 6, 9-10; Rev. 4:11.', printed), [
    'Rom. 8:4',
    'Rom. 8:6',
    'Rom. 8:9-10',
    'Rev. 4:11',
  ]);
  assert.deepEqual(refs('a point—8:6:', printed), ['Rom. 8:6']);
  assert.deepEqual(refs('a point—v. 30.', printed), []);
});

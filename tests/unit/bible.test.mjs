import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const run = load('bible');
const refs = q => run(`looseRefs(${JSON.stringify(q)}).map(r => r.r)`);

test('a reference becomes an address on the Recovery Version site', () => {
  assert.equal(run(`bibPath('Luke 14:26')`), '42_Luke_14.htm#Luk14-26');
  assert.equal(run(`bibPath('1 John 4:19')`), '62_1John_4.htm#FJo4-19');
  assert.equal(run(`bibPath('Jude 3')`), '65_Jude_1.htm#Jde1-3');
});

test('impossible references are refused', () => {
  for (const r of ['Luke 25:1', 'Nowhere 1:1', 'Luke 0:1', '../../etc'])
    assert.equal(run(`bibPath(${JSON.stringify(r)})`), null);
});

test('references can be typed loosely', () => {
  for (const q of ['eph 2:10', 'eph 2 10', 'eph210', 'ephesians 2.10'])
    assert.equal(refs(q)[0], 'Eph. 2:10', q);
  assert.equal(refs('first john 4 19')[0], '1 John 4:19');
  assert.equal(refs('eph 2 10-12')[0], 'Eph. 2:10-12');
});

test('ordinary words are not references', () => {
  for (const q of ['hello', 'the 3 of us', '']) assert.deepEqual(refs(q), []);
});

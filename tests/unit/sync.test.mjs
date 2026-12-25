import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const run = load('sync');
// Merges two devices' items in both directions, so every test also checks that they end up the same.
function merge(mac, phone) {
  const [a, b, again] = run(`(() => {
    const mac = ${JSON.stringify(mac)}, phone = ${JSON.stringify(phone)};
    const a = structuredCopy(mac), b = structuredCopy(phone);
    syMerge(a, phone); syMerge(b, mac);
    return [a, b, syMerge(a, b)];
    function structuredCopy(x) { return JSON.parse(JSON.stringify(x)); }
  })()`);
  assert.deepEqual(
    Object.fromEntries(Object.entries(a).sort()),
    Object.fromEntries(Object.entries(b).sort()),
    'both devices agree',
  );
  assert.equal(again, false, 'merging again changes nothing');
  return a;
}

test('a newer change replaces the older one', () => {
  const m = merge({ 'stars/1.I': [1, { mac: 1 }] }, { 'stars/1.I': [null, { mac: 1, phone: 1 }] });
  assert.equal(m['stars/1.I'][0], null);
});

test('items made on each device are all kept', () => {
  const m = merge({ 'notes/1.I': ['one', { mac: 1 }] }, { 'notes/1.II': ['two', { phone: 1 }] });
  assert.deepEqual(Object.keys(m).sort(), ['notes/1.I', 'notes/1.II']);
});

test('highlights made on both devices are combined', () => {
  const m = merge(
    { 'marks/1.I': [[[0, 5, 'y']], { mac: 1 }] },
    { 'marks/1.I': [[[6, 9, 'g']], { phone: 1 }] },
  );
  assert.deepEqual(m['marks/1.I'][0], [
    [0, 5, 'y'],
    [6, 9, 'g'],
  ]);
});

test('writing beats deleting when neither device saw the other', () => {
  const m = merge({ 'notes/1.I': [null, { mac: 2 }] }, { 'notes/1.I': ['kept', { mac: 1, phone: 1 }] });
  assert.equal(m['notes/1.I'][0], 'kept');
});

test('an older version cannot delete the short version of an answer', () => {
  const e = { 's/a': [null, { mac: 1, phone: 1 }], 'a/a': ['kept', { mac: 1 }] };
  assert.deepEqual(Object.keys(run(`syItems(${JSON.stringify({ v: 1, e })})`)), ['a/a']);
  assert.deepEqual(Object.keys(run(`syItems(${JSON.stringify({ v: 1, say: 1, e })})`)), ['s/a', 'a/a']);
});

test('a question finished on either device stays finished, with every link', () => {
  const q = (links, done) => ({ msg: 1, text: 'Why?', links, done });
  const m = merge({ 'q/a': [q(['1.I'], true), { mac: 1 }] }, { 'q/a': [q(['1.II'], false), { phone: 1 }] });
  assert.deepEqual(m['q/a'][0], q(['1.I', '1.II'], true));
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const run = load('outline-pdf');
// The Mac app sends each word as [left, right, top, height, italic, text].
const line = (y, x, text) => {
  let left = x;
  return text.split(' ').map(word => {
    const right = left + word.length * 6;
    const w = [left, right, y, 12, 0, word];
    left = right + 6;
    return w;
  });
};
const page = lines => lines.flatMap(([x, text], i) => line(60 + i * 16, x, text));

test('an outline is read into messages, points and verses', () => {
  const pages = [
    page([
      [200, 'Message One'],
      [200, 'Abiding in the Vine'],
      [60, 'Scripture Reading: John 15:4-5'],
      [60, 'I. A branch lives by staying joined:'],
      [90, 'A. It remains where it already is.'],
      [90, 'B. Whatever it needs is in the vine—'],
      [110, 'and comes by way of the joining.'],
      [60, 'John 15:9 — As the Father hath loved me'],
      [60, 'II. Fruit is the result of life.'],
    ]),
  ];
  const { msgs, warn } = run(`parseOutline(${JSON.stringify(pages)})`);
  assert.deepEqual(warn, []);
  assert.equal(msgs.length, 1);
  assert.equal(msgs[0].title, 'Abiding in the Vine');
  assert.equal(msgs[0].reading, 'John 15:4-5');
  assert.deepEqual(
    msgs[0].points.map(p => p.id),
    ['1.I', '1.I.A', '1.I.B', '1.II'],
  );
  assert.match(msgs[0].points[2].t, /in the vine—and comes/);
  assert.equal(msgs[0].points[2].v[0][0], 'John 15:9');
});

test('a document without messages gives nothing, not an error', () => {
  assert.deepEqual(run(`parseOutline([${JSON.stringify(page([[60, 'Just a letter.']]))}])`).msgs, []);
});

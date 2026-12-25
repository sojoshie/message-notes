import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const run = load('bible', 'links', 'speak');
const j = JSON.stringify;

test('references are understood the way people say them', () => {
  const refs = t => run(`spokenRefs(${j(t)})`);
  assert.deepEqual(refs('In Romans chapter eight verse two we read'), ['Rom. 8:2']);
  assert.deepEqual(refs('First Corinthians six verse seventeen'), ['1 Cor. 6:17']);
  assert.deepEqual(refs('Psalm chapter one hundred and nineteen verse one hundred five'), ['Psa. 119:105']);
  assert.deepEqual(refs('John 15 verses 4 through 5'), ['John 15:4-5']);
  assert.deepEqual(refs('I have two sisters and one brother'), []);
});

test('a verse said without its reference is recognized', () => {
  const verse = 'The LORD is my shepherd; I shall not want.';
  const said = t => run(`quotedIn(${j(t)}, [['Psa. 23:1', ${j(verse)}]])`);
  assert.deepEqual(said('You know, the Lord is my shepherd, I shall not want, and that is enough'), [
    'Psa. 23:1',
  ]);
  assert.deepEqual(said('A shepherd looks after his sheep'), []);
});

test('filler words and repeated words are counted', () => {
  assert.deepEqual(run(`fillersIn('Um, the the vine, you know, um, gives life. Holy holy!')`), [
    ['um', 2],
    ['you know', 1],
    ['repeated words', 1],
  ]);
});

test('time and pace', () => {
  assert.equal(run('clock(75)'), '1:15');
  assert.equal(run('clock(-5)'), '+0:05');
  assert.equal(run(`pace('one two three four five', 2)`), 150);
});

test('only silences between words count as long pauses', () => {
  const loud = [];
  // speaking for 3 s, quiet for 3 s, speaking for 3 s, then quiet to the end
  for (let t = 0; t < 14000; t += 100) loud.push([t, t < 3000 || (t > 6000 && t < 9000) ? 0.8 : 0.1]);
  assert.equal(run(`longPauses(${j(loud)})`), 1);
});

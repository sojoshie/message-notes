import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const run = load('bible', 'links', 'finds');
const each = (fn, lines, expected) => {
  for (const t of lines) assert.equal(run(`${fn}(${JSON.stringify(t)})`), expected, `${fn}: ${t}`);
};

test('prayers are found whoever they are spoken to, and in the middle of a line', () => {
  each(
    'isPrayer',
    [
      'Lord, open my eyes',
      'Father God, I love You',
      'Holy Spirit, lead me today',
      'Slow me down Lord!',
      'Thank You for this meal',
      'Praise the Lord for a quiet morning',
      'Hallelujah, the rain stopped!',
      'Keep me near all day',
      'A good word. May I remember it.',
      'We have nothing apart from You',
      'Any line at all #prayer',
    ],
    true,
  );
});

test('lines about the Lord are not taken for prayers', () => {
  each(
    'isPrayer',
    [
      'The Lord leads His sheep',
      'He is the Lord of the harvest',
      'We should thank the Lord every day',
      'You need to choose a time',
      '“Lord, teach us to pray” (Luke 11:1)',
      'Is He your Lord?',
      'Jesus walked by the lake',
    ],
    false,
  );
});

test('prayers are sorted into thanks, asking and confessing', () => {
  each('prayerKind', ['Thank You Lord for bread', 'Praise the Lord!'], 'thank');
  each('prayerKind', ['Lord, help me listen', 'Make my heart soft'], 'ask');
  each('prayerKind', ['Lord, forgive my hurry'], 'confess');
});

test('things to practice are found', () => {
  each(
    'isWalk',
    [
      'Read one psalm before breakfast',
      'We need to call our neighbors',
      'Never skip the quiet time',
      'Our words must be kind',
      'Any line at all #practice',
    ],
    true,
  );
  each(
    'isWalk',
    [
      'The vine gives life to the branch',
      'We don’t need to earn it',
      'What should we do first?',
      'Three things you need to know:',
      'Lord, help me read more',
    ],
    false,
  );
});

test('questions are found, except those that are quoted', () => {
  assert.deepEqual(run(`asksIn('A branch stays. How does it stay? Why there??')`), [
    'How does it stay?',
    'Why there??',
  ]);
  assert.deepEqual(run(`asksIn('He said “Do you love Me?” three times')`), []);
  each('askKind', ['Am I resting?', 'How often do we rest?'], 'self');
  each('askKind', ['What is the vine?', 'Why four times?'], 'find');
});

test('ministry books are found by name or initials, with their place', () => {
  const books = t => run(`booksIn(${JSON.stringify(t)}).map(x => [x.b, x.t])`);
  assert.deepEqual(books('See LS of Genesis msg. 5 and CWWN vol. 12, ch. 2'), [
    ['Life-study of Genesis', 'LS of Genesis msg. 5'],
    ['The Collected Works of Watchman Nee', 'CWWN vol. 12, ch. 2'],
  ]);
  assert.deepEqual(books('Read The Economy of God, chapter 4'), [
    ['The Economy of God', 'The Economy of God, chapter 4'],
  ]);
  assert.deepEqual(books('Hymns, #100'), [['Hymns', 'Hymns, #100']]);
  assert.deepEqual(books('a picture of the tree of life'), []);
});

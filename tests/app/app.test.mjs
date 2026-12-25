// Drives the real app on a throwaway folder with the sample training. Run scripts/build.sh --test first.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { after, before, describe, it } from 'node:test';

const root = fileURLToPath(new URL('../../', import.meta.url));
const binary = join(root, 'build/test/Message Notes.app/Contents/MacOS/MessageNotes');
const host = join(root, 'build/test/phone-host');
const options = {
  skip: existsSync(binary) ? false : 'needs a Mac and scripts/build.sh --test',
  timeout: 60000,
};
const run = promisify(execFile);
const sample = JSON.parse(readFileSync(join(root, 'examples/sample-training.json'), 'utf8'));
const typed = readFileSync(join(root, 'examples/sample-notes.txt'), 'utf8');
const pause = 'const w = t => new Promise(r => setTimeout(r, t));';

// Each test has its own folder, so a few can run at the same time.
const tests = [];
const test = (...t) => tests.push(t);

const made = [];
after(() => made.forEach(dir => rmSync(dir, { recursive: true, force: true })));
function newDevice() {
  const dir = mkdtempSync(join(tmpdir(), 'message-notes-'));
  made.push(dir);
  for (const d of ['mac', 'cloud', 'local']) mkdirSync(join(dir, d));
  writeFileSync(join(dir, 'mac/outline.json'), JSON.stringify(sample.messages));
  writeFileSync(
    join(dir, 'mac/library.json'),
    JSON.stringify({ v: 1, active: 'w2027', trainings: [{ id: 'w2027', name: sample.name, msgs: 2 }] }),
  );
  return dir;
}
const result = stdout => {
  const m = stdout.match(/success\(([\s\S]*?)\)\n?(?:script finished\n?)?$/);
  assert.ok(m, `the page did not answer: ${stdout.slice(0, 400)}`);
  return JSON.parse(m[1]);
};
async function mac(dir, js, more = {}) {
  const env = {
    ...process.env,
    MESSAGE_NOTES_DIR: join(dir, 'mac'),
    MESSAGE_NOTES_PHONE: join(dir, 'cloud'),
    TEST_WAIT: '2',
    TEST_PNG: join(dir, 'mac.png'),
    TEST_JS: `${pause} ${js}`,
    ...more,
  };
  return result((await run(binary, { env, timeout: 45000 })).stdout);
}
async function phone(dir, js, more = {}) {
  const env = {
    ...process.env,
    PHONE_LOCAL: join(dir, 'local'),
    PHONE_CLOUD: join(dir, 'cloud'),
    SCRIPT: join(dir, 'cloud/Message Notes.js'),
    OFFSCREEN: '1',
    TEST_WAIT: '3',
    TEST_PNG: join(dir, 'phone.png'),
    TEST_JS: js,
    ...more,
  };
  return (await run(host, { env, timeout: 45000 })).stdout;
}
const notesOn = f => JSON.parse(readFileSync(f, 'utf8')).notes;
const turnOn = "await native.postMessage({ op: 'phone', do: 'on' }); await syStart(); await w(400);";

// The first launch of a new build is slow while macOS checks it.
before(async () => existsSync(binary) && (await mac(newDevice(), 'return JSON.stringify(1);')), {
  timeout: 60000,
});

test('typed notes land on the right points', options, async () => {
  const dir = newDevice();
  const out = await mac(
    dir,
    `const { out } = placeNotes(linesFromText(${JSON.stringify(typed)}), 1);
     return JSON.stringify(Object.fromEntries([...out].map(([id, l]) => [id, l.map(x => plain(x.h))])));`,
  );
  assert.deepEqual(out['1.I'], ['Remain, not strive.']);
  assert.deepEqual(out['1.I.A'].slice(1), ['Q: What does it mean to simply remain?', 'A: To stop leaving.']);
  assert.ok(out['1.I.B.1'].includes('John 15:4 on a card'));
  assert.deepEqual(out['1.I.B.2'], ['“But the fruit of the Spirit is love, joy, peace” (Gal. 5:22)']);
  assert.deepEqual(out['1.II.A'], ['A quiet week is not wasted!']);
  assert.deepEqual(out['2'], ['Friday']);
  assert.deepEqual(out['2.III.B'], ['Call two friends this week. Heb. 10:24-25']);
});

test('notes are saved to disk as you type', options, async () => {
  const dir = newDevice();
  await mac(
    dir,
    `S.ui.msg = 1; setView('outline'); focusNote('1.I.A'); document.execCommand('insertText', false, 'Hello');
     await w(1500); return JSON.stringify(1);`,
  );
  assert.equal(notesOn(join(dir, 'mac/notes.json'))['1.I.A'], 'Hello');
});

test('every reference in a message is linked with one button, and Undo puts it back', options, async () => {
  const [button, linked, undone] = await mac(
    newDevice(),
    `S.notes['1.I.A'] = 'see John 15:9 and Eph. 2:10'; S.notes['1.II'] = 'and Gal. 5:22'; S.ui.msg = 1; setView('outline');
     const button = $('#lkall').textContent;
     linkMessage();
     const linked = (S.notes['1.I.A'] + S.notes['1.II']).match(/<a /g).length;
     $('#toast button').click();
     return JSON.stringify([button, linked, S.notes['1.I.A']]);`,
  );
  assert.deepEqual([button, linked, undone], ['Link 3 verses', 3, 'see John 15:9 and Eph. 2:10']);
});

test('a reference typed in one note is filled in from another', options, async () => {
  const [a, b] = await mac(
    newDevice(),
    `S.ui.msg = 1; setView('outline'); focusNote('1.I.A');
     document.execCommand('insertText', false, 'john 15:4');
     focusNote('1.II.A'); document.execCommand('insertText', false, 'elsewhere');
     expandVerse(); await w(300);
     return JSON.stringify([plain(S.notes['1.I.A']), S.notes['1.II.A']]);`,
  );
  assert.match(a, /^“Abide in me.*” \(John 15:4\)$/);
  assert.equal(b, 'elsewhere');
});

test('a quote goes to the cursor, and empty lines at the end are cleaned up', options, async () => {
  const [quoted, tidied] = await mac(
    newDevice(),
    `S.notes['1.I.A'] = '<ul><li>first</li><li>second</li></ul>'; S.notes['1.I.B'] = 'kept<div><br></div><div><br></div>';
     S.ui.msg = 1; setView('outline');
     const ed = $('.note', rowOf('1.I.A')); ed.focus(); getSelection().collapse($('li', ed).firstChild, 5); await w(100);
     toggleVerses('1.I', true); pickVerse('1.I~0'); quoteSel(); await w(200);
     const quoted = $$('li', ed).map(x => x.textContent.slice(0, 9));
     const other = $('.note', rowOf('1.I.B')); caretEnd(other); await w(50); other.blur(); await w(100);
     return JSON.stringify([quoted, S.notes['1.I.B']]);`,
  );
  assert.deepEqual(quoted, ['first', '“Abide in', 'second']);
  assert.equal(tidied, 'kept');
});

test('a linked verse can be cut, and hiding verses leaves nothing selected', options, async () => {
  const [note, bar, picked] = await mac(
    newDevice(),
    `S.notes['1.I.A'] = 'one <a class="ref" data-ref="1.I~0" contenteditable="false">John 15:4</a> two';
     S.ui.msg = 1; setView('outline');
     const ed = $('.note', rowOf('1.I.A')); ed.focus(); getSelection().selectAllChildren($('a', ed));
     cutKey(new KeyboardEvent('keydown')); await w(100);
     const note = plain(S.notes['1.I.A']).replace(/\\s+/g, ' ');
     ed.blur(); setCur('1.I'); toggleVerses('1.I', true); pickVerse('1.I~0'); await w(100); toggleVerses('1.I'); await w(100);
     return JSON.stringify([note, $('.float').classList.contains('show'), !!wholeV()]);`,
  );
  assert.deepEqual([note, bar, picked], ['one two', false, false]);
});

test('Review gathers prayers, things to practice, questions and books', options, async () => {
  const dir = newDevice();
  const out = await mac(
    dir,
    `S.notes['1.I'] = '<ul><li>Lord, keep me near today</li><li>We need to rest first</li><li>Why a vine?</li><li>LS of John msg. 4</li></ul>';
     S.ui.msg = 1; const o = {};
     for (const k of Object.keys(IX)) { openIx(k); await w(30); o[k] = $$('#ixb .prr').length; }
     openIx('walk'); $('[data-a=wkadd]').click(); $('[data-a=wkdid]').click();
     pray(cardsOf(1), 'Message 1'); const parts = new Set(deck.cards.map(c => c.part)); stepPray('x');
     await w(900); return JSON.stringify([o, [...parts]]);`,
  );
  const [rows, parts] = out;
  assert.equal(rows.prayers, 1);
  assert.equal(rows.asks, 1);
  assert.ok(rows.walk >= 1 && rows.books >= 1);
  assert.deepEqual(parts, ['word', 'ask', 'live']);
  const walk = Object.values(JSON.parse(readFileSync(join(dir, 'mac/notes.json'), 'utf8')).walk);
  assert.equal(walk[0].text, 'We need to rest first');
  assert.equal(walk[0].days.length, 1);
});

test('speaking practice is timed, written down and kept', options, async () => {
  const dir = newDevice();
  const env =
    'In John chapter fifteen verse four, um, I see that I only need to remain. Yesterday I tried to work first.';
  const [phase, heads, named] = await mac(
    dir,
    `talkOn({ kind: 'message', m: 1, goal: 30 }); $('[data-t=go]').click(); await w(300);
     talk.at -= 28000; await w(400); $('[data-t=stop]').click(); await w(400);
     const r = [talk.phase, pointers(talk).map(x => x.h), allSaid(talk.text).named];
     closeTalk(); await w(900); return JSON.stringify(r);`,
    { TEST_TALK: env },
  );
  assert.equal(phase, 'done');
  assert.deepEqual(named, ['John 15:4']);
  assert.ok(heads.some(h => h.startsWith('Good timing')));
  assert.equal(JSON.parse(readFileSync(join(dir, 'mac/notes.json'), 'utf8')).talks[0].text, env);
});

test('what you practice reaches the phone, and days checked on both are kept', options, async () => {
  const dir = newDevice();
  const day = d => `Object.values(S.walk)[0].days.push('2026-01-0${d}'); save(); await w(2500);`;
  await mac(
    dir,
    `S.walk.w1 = { m: 1, go: '1.I', text: 'Rest first', plan: '', days: [], d: '2026-01-01', end: '' }; save(); ${turnOn} return JSON.stringify(1);`,
  );
  await phone(dir, 'return 1');
  await phone(dir, `${day(1)} return 1`, { OFFLINE: '1' });
  await mac(dir, `${day(2)} return JSON.stringify(1);`);
  await phone(dir, 'await w(1500); return 1');
  await mac(dir, 'await w(1500); return JSON.stringify(1);');
  const { walk } = JSON.parse(readFileSync(join(dir, 'mac/notes.json'), 'utf8'));
  assert.deepEqual(walk.w1.days, ['2026-01-01', '2026-01-02']);
});

test('the Mac and the phone keep both versions of a note', options, async () => {
  const dir = newDevice();
  await mac(dir, `S.notes['1.I'] = 'start'; save(); ${turnOn} return JSON.stringify(1);`);
  await phone(dir, 'return 1');
  await phone(dir, `S.notes['1.I'] = 'start, from the phone'; save(); await w(2500); return 1`, {
    OFFLINE: '1',
  });
  await mac(
    dir,
    `S.notes['1.I'] = 'start, and quite a bit more from the Mac'; save(); await w(2500); return JSON.stringify(1);`,
  );
  await phone(dir, 'await w(1500); return 1');
  await mac(dir, 'await w(1500); return JSON.stringify(1);');
  const a = notesOn(join(dir, 'mac/notes.json'))['1.I'];
  assert.match(a, /from the Mac/);
  assert.match(a, /from the phone/);
  assert.equal(notesOn(join(dir, 'local/Message Notes/w2027/notes.json'))['1.I'], a);
});

test('the phone page fills the screen even when it was loaded out of sight', options, async () => {
  const dir = newDevice();
  await mac(dir, `${turnOn} return JSON.stringify(1);`);
  await phone(dir, 'await w(2000); return 1');
  const report = JSON.parse(readFileSync(join(dir, 'cloud/Message Notes/phone-check.json'), 'utf8'));
  assert.ok(report.page.main[3] > 500, `page height ${report.page.main[3]}`);
  assert.deepEqual(report.page.errors, []);
});

test('a phone widget opens the notes instead of staying blank', options, async () => {
  const dir = newDevice();
  await mac(dir, `${turnOn} return JSON.stringify(1);`);
  assert.match(await phone(dir, 'return 1', { WIDGET: '1' }), /WIDGET Message Notes/);
});

// Scriptable runs one script at a time, so one that never finishes keeps the notes from opening again.
test('closing the phone page ends the script, so it can be opened again', options, async () => {
  const dir = newDevice();
  await mac(dir, `${turnOn} return JSON.stringify(1);`);
  const type = text => `S.notes['1.I'] = ${JSON.stringify(text)}; save(); return 1`;
  assert.match(await phone(dir, type('first')), /script finished, timers left: 0, questions left: 0/);
  assert.equal(notesOn(join(dir, 'local/Message Notes/w2027/notes.json'))['1.I'], 'first');
  assert.match(
    await phone(dir, `S.notes['1.I'] += ', second'; save(); await w(1500); return 1`, {
      FROZEN: '1',
      AFTER: '4',
    }),
    /script finished, timers left: 0/,
  );
  assert.match(await phone(dir, `return S.notes['1.I']`), /first, second/);
});

const guide = {
  v: 1,
  messages: [
    {
      n: 1,
      aim: 'See that abiding is enjoyable.',
      pray: [{ r: 'John 15:4', p: 'Abide in me', w: 'Turn it into a prayer.' }],
      stops: [
        {
          q: 'How does a branch live?',
          min: 25,
          read: 'I, I.A',
          ids: ['1.I', '1.I.A', '1.IX'],
          verses: [{ r: 'John 15:5', p: 'I am the vine', w: '' }],
          ask: ['When did you last enjoy this?'],
          cover: ['Joined <b>already</b>'],
          note: { id: '1.nowhere', t: 'gone' },
        },
        { q: 'A question nobody has added', min: 15 },
        { min: 5 },
      ],
      close: 'Each person thanks Him.',
    },
    { n: 9, stops: [{ q: 'No such message' }] },
  ],
};
const study = `S.ui.msg = 1; openIx('group'); await w(200);`;

test(
  'Group study shows a guide, and answers written there are saved with the question',
  options,
  async () => {
    const dir = newDevice();
    writeFileSync(join(dir, 'mac/guide.json'), JSON.stringify(guide));
    const page = await mac(
      dir,
      `S.questions.push(newQ('How does a branch live?', 1), newQ('Another question', 1)); ${study}
     const ed = $('#gs1 .ans');
     ed.focus();
     document.execCommand('insertText', false, 'By staying joined.');
     $('[data-a=gsadd]').click();
     await w(1500);
     return JSON.stringify({
       stops: $$('.gsk').length,
       points: $$('.gsp').map(p => p.dataset.id),
       phrase: $('#gs0 .gm').textContent,
       cover: $('.gsc').textContent,
       minutes: $('.gsbar').innerText.match(/\\d+(?= min)/g).map(Number),
       other: $$('.gsrest').length,
       questions: S.questions.map(q => q.text),
       errors: $('#ixb').innerText.includes('undefined'),
     });`,
    );
    assert.deepEqual(page, {
      stops: 2,
      points: ['1.I', '1.I.A'],
      phrase: 'Abide in me',
      cover: 'Joined <b>already</b>',
      minutes: [10, 25, 15, 10],
      other: 1,
      questions: ['How does a branch live?', 'Another question', 'A question nobody has added'],
      errors: false,
    });
    const saved = JSON.parse(readFileSync(join(dir, 'mac/notes.json'), 'utf8'));
    assert.equal(saved.questions[0].answer, 'By staying joined.');
    assert.equal(saved.questions[2].answer, '');
  },
);

test('Group study makes its own plan when a training has no guide', options, async () => {
  const [points, questions, broken] = await mac(
    newDevice(),
    `const look = () => [$$('.gsk').length, $('.gsbar').innerText.match(/\\d+(?= min)/g).reduce((a, b) => a + +b, 0)];
     ${study}
     const a = look();
     S.questions.push(newQ('What does the vine supply to the branch?', 1), newQ('How do we remain in His love?', 1));
     drawIx();
     const b = look();
     return JSON.stringify([a, b, readGuide({ messages: [null, { n: 1 }, { n: 1, stops: 'x' }] }).size + readGuide(null).size]);`,
  );
  assert.deepEqual(points, [3, 60]);
  assert.deepEqual(questions, [2, 60]);
  assert.equal(broken, 0);
});

test('your own study questions lead when the guide was written before them', options, async () => {
  const dir = newDevice();
  writeFileSync(join(dir, 'mac/guide.json'), JSON.stringify(guide));
  const out = await mac(
    dir,
    `S.questions.push(newQ('What does the vine supply?', 1), newQ('How do we remain?', 1)); ${study}
     return JSON.stringify([$$('.gss .gsa').length, $$('.gsk').length, $$('.gsmore > div > .gst').map(b => b.textContent), $('.gsaim').textContent]);`,
  );
  assert.deepEqual(out, [
    2,
    2,
    ['How does a branch live?', 'A question nobody has added'],
    'See that abiding is enjoyable.',
  ]);
});

test('a plan the app makes starts from the point a question quotes', options, async () => {
  const out = await mac(
    newDevice(),
    `S.notes['1.I.B'] = 'Lord, everything the branch needs is in You';
     S.questions.push(newQ('“A branch lives by staying joined to the vine.” Explain.', 1), newQ('What do John 15:4 and 15:9 and I.B.2 say about our living?', 1));
     ${study}
     const [a, b] = studyOf(1).stops;
     return JSON.stringify([a.ids, a.read, a.cover.length, a.hard[0], a.verses.map(v => v.r), a.note?.id, b.ids[0], b.verses.map(v => v.r)]);`,
  );
  assert.deepEqual(out[0], ['1.I', '1.I.A', '1.I.B']);
  assert.equal(out[1], 'I, I.A, I.B');
  assert.equal(out[2], 2);
  assert.match(out[3], /^Read I aloud/);
  assert.deepEqual(out[4], ['John 15:4', 'John 15:5']);
  assert.equal(out[5], '1.I.B');
  assert.equal(out[6], '1.I.B.2');
  assert.ok(out[7].includes('John 15:4') && out[7].includes('John 15:9'));
});

test('a question keeps its part of the guide after a small change of wording', options, async () => {
  const dir = newDevice();
  writeFileSync(join(dir, 'mac/guide.json'), JSON.stringify(guide));
  const out = await mac(
    dir,
    `S.questions.push(newQ('How does the branch live and grow?', 1)); ${study}
     const { stops, rest } = studyOf(1);
     return JSON.stringify([stops[0].q, !!stops[0].mine, stops[0].cover, rest.length]);`,
  );
  assert.deepEqual(out, ['How does the branch live and grow?', true, ['Joined <b>already</b>'], 0]);
});

test('choosing a question, or a quote in its answer, goes to its point in the outline', options, async () => {
  const out = await mac(
    newDevice(),
    `S.questions.push(newQ('What does the vine supply?', 1), newQ('Another', 1));
     S.questions[0].answer = '<blockquote>' + quote('1.I.B') + '</blockquote><div>My own words</div><blockquote>' + quote('1.I.A') + '</blockquote>';
     S.ui.msg = 1;
     setView('questions');
     await w(300);
     const [a, b] = $$('.ws .qa'), at = [];
     const say = async el => { el.click(); await w(120); at.push(srcSel); };
     await say($('.qt', a));
     await say($$('a.ref', a).at(-1));
     getSelection().removeAllRanges();
     const before = S.questions[0].answer;
     dimSoon();
     await w(100);
     const gray = [...CSS.highlights.get('quoted')].map(String).join(' ');
     return JSON.stringify([at, gray.includes('My own words'), gray.length > 40, before === S.questions[0].answer]);`,
  );
  assert.deepEqual(out, [['1.I.B', '1.I.A'], false, true, true]);
});

test('a short version to speak is kept beside the answer, and Undo removes it', options, async () => {
  const dir = newDevice();
  const g = structuredClone(guide);
  g.messages[0].stops[0].say = {
    one: 'It stays joined.',
    pts: [{ t: 'He is the vine.', r: 'John 15:5' }],
    me: '',
  };
  writeFileSync(join(dir, 'mac/guide.json'), JSON.stringify(g));
  const out = await mac(
    dir,
    `S.questions.push(newQ('How does a branch live?', 1), newQ('Something else entirely?', 1));
     S.questions[0].answer = 'My full answer';
     S.questions[1].answer = '<div>The branch only has to stay joined to the vine.</div><div>Lord, keep me in Your love today.</div>';
     S.ui.msg = 1;
     setView('questions');
     await w(200);
     const q = S.questions[0], off = !$('.say').innerText.includes('It stays joined.');
     setAnswers(true);
     const shown = off && $('.say').innerText.includes('It stays joined.') && !q.say;
     $('[data-a=saymake]').click();
     const made = [q.say, q.answer];
     $('#toast button').click();
     const undone = q.say;
     $('[data-a=saymake]').click();
     $$('[data-a=saymake]').at(-1).click();
     await w(1200);
     return JSON.stringify([shown, made, undone, plain(S.questions[1].say)]);`,
  );
  assert.equal(out[0], true);
  assert.match(out[1][0], /It stays joined\..*data-ref="1[^"]*~\d+".*John 15:5/);
  assert.equal(out[1][1], 'My full answer');
  assert.equal(out[2], '');
  assert.equal(out[3], 'The branch only has to stay joined to the vine. Lord, keep me in Your love today.');
  const saved = JSON.parse(readFileSync(join(dir, 'mac/notes.json'), 'utf8'));
  assert.match(saved.questions[0].say, /It stays joined/);
});

test('the version to speak aims for a minute, and its time follows what you type', options, async () => {
  const [short, minute, long, typed, drafted] = await mac(
    newDevice(),
    `const words = n => '<div>' + 'word '.repeat(n) + '</div>';
     S.questions.push({ ...newQ('Why?', 1), say: words(20) }, { ...newQ('How?', 1), answer: Array.from({ length: 30 }, (_, i) => '<div>Line ' + i + ' tells about thing' + i + ' and matter' + i + ' in life' + i + '</div>').join('') });
     S.ui.msg = 1;
     setView('questions');
     await w(200);
     const ed = $('.sayt'), of = n => sayTime(words(n)), out = [of(20), of(130), of(200)];
     ed.innerHTML = words(130);
     ed.dispatchEvent(new InputEvent('input', { bubbles: true }));
     const d = draftSay(S.questions[1]);
     return JSON.stringify([...out, $('.sayh .quiet').textContent, d.pts.length]);`,
  );
  assert.equal(short, 'About 10 seconds. Aim for 1 minute.');
  assert.equal(minute, 'About 1 minute');
  assert.equal(long, 'About 1 minute 30 seconds. Aim for 1 minute.');
  assert.equal(typed, 'About 1 minute');
  assert.equal(drafted, 8);
});

test('typing help: capitals, spelling, gray words and Undo', options, async () => {
  const type = (text, wait, js) =>
      mac(newDevice(), js, {
        TEST_WAIT: String(wait),
        TEST_KEYS: ['click:.row.lv0 .note', 'why', 'why', 'why']
          .concat([...text].map(c => ({ ' ': 'SP', '|': 'TAB', '^': 'menu:Undo', _: 'why' })[c] || c))
          .join(','),
      }),
    read =
      "await w(300); return JSON.stringify([editing().innerText.replace(/\\u00a0/g, ' ').trim(), G.own]);";
  const [fixed, undone, offered] = await Promise.all([
    type('i recieve it. yes dont ', 8, read),
    type('we recieve ___^__', 7, read),
    type('bran', 4, 'await w(300); return JSON.stringify([editing().innerText, ghBox.innerText]);'),
  ]);
  assert.deepEqual(fixed, ["I receive it. Yes don't", []]);
  assert.deepEqual(undone, ['We recieve', ['recieve']]);
  assert.equal(offered[0], 'Bran');
  assert.match(offered[1], /^ch/);
});

test('typing help leaves the right things alone', options, async () => {
  const [starts, not, fixes] = await mac(
    newDevice(),
    `const l = { bad: true, fix: '' };
     return JSON.stringify([
       ['', '- ', 'That is it. ', '“Yes.” ', 'What? '].map(startsSentence),
       ['wait... ', 'see Eph. ', 'cf. ', '1. ', 'and '].map(startsSentence),
       [chooseFix('abt', { ...l, fix: 'alt' }), chooseFix('teh', { ...l, fix: 'the' }), chooseFix('branch', { bad: false }), chooseFix('dont', l)],
     ]);`,
  );
  assert.ok(starts.every(Boolean));
  assert.ok(!not.some(Boolean));
  assert.deepEqual(fixes, ['', 'the', '', "don't"]);
});

test('a wide numeral stays beside its point when the point has a note', options, async () => {
  const gaps = await mac(
    newDevice(),
    `S.notes['1.I'] = 'note'; S.ui.msg = 1; setView('outline'); draw();
     return JSON.stringify([15, 20, 26].map(fs => { S.ui.fs = fs; applyUI(); const l = $('.has .lab'), r = document.createRange(); l.textContent = 'VIII.'; r.selectNodeContents(l); return Math.abs(r.getClientRects()[0].top - $('.has .txt').getClientRects()[0].top); }));`,
  );
  assert.ok(
    gaps.every(x => x < 8),
    String(gaps),
  );
});

test('Group study adds points to the answer and shows what it still needs', options, async () => {
  const dir = newDevice();
  const g = structuredClone(guide);
  Object.assign(g.messages[0].stops[0], {
    cover: ['Joined already', 'Supplied by the vine'],
    also: [
      { id: '1.I.A', r: 'John 15:5', any: ['joined'] },
      { id: '1.I.B', r: 'John 15:4', any: ['supplies'] },
    ],
    lead: [{ t: 'Can someone connect the vine with our daily life?', id: '1.I' }],
  });
  writeFileSync(join(dir, 'mac/guide.json'), JSON.stringify(g));
  const out = await mac(
    dir,
    `S.notes['1.I'] = 'A note of mine';
     S.questions.push(newQ('How does a branch live?', 1));
     S.questions[0].answer = 'We are joined to Him.';
     ${study}
     const q = S.questions[0], box = () => $$('.gsck li').map(l => l.className), out = [];
     out.push($$('.gsck').length, $('.gs').innerText.includes('Can someone connect the vine'));
     $('[data-a=gscheck]').click();
     out.push(box());
     $('.gscw .gq[data-h=point]').click();
     out.push(box(), q.answer.startsWith('We are joined to Him.'), /data-ref="1\\.I\\.B"/.test(q.answer));
     $('#toast button').click();
     await w(600);
     out.push(box(), q.answer);
     $('.gq[data-h=note]').click();
     out.push(q.answer.includes('A note of mine'));
     $$('.gsbx')[1].click();
     out.push(box(), normalize(JSON.parse(JSON.stringify(S))).questions[0].ticks);
     $('[data-a=gsq][data-k="1.I"]', $$('.gss')[1])?.click();
     return JSON.stringify(out);`,
  );
  assert.deepEqual(out.slice(0, 3), [0, true, ['on', '']]);
  assert.deepEqual(out.slice(3, 6), [['on', 'on'], true, true]);
  assert.deepEqual(out.slice(6, 8), [['on', ''], 'We are joined to Him.']);
  assert.equal(out[8], true);
  assert.deepEqual(out[9], ['on', 'on']);
  assert.deepEqual(Object.values(out[10]), [1]);
});

test('the hour keeps going while you look something up', options, async () => {
  const [chip, at, whole, noReset] = await mac(
    newDevice(),
    `${study}
     $('#gsgo').click();
     clk.since -= 15 * 60000;
     S.ui.msg = 2;
     S.ui.view = 'outline';
     draw();
     const chip = $('#hour').hidden ? '' : $('#hour').textContent;
     $('#hour').click();
     await w(200);
     $('#gslen').value = '90';
     $('#gslen').dispatchEvent(new Event('change', { bubbles: true }));
     const at = [S.ui.msg, $('#gsnow').textContent.slice(0, 2), $('.gsbar .on b').textContent];
     $('#gsreset').click();
     return JSON.stringify([chip.slice(0, 9), at, $('#gsnow').textContent, $('#gsreset').hidden]);`,
  );
  assert.equal(chip, 'Message 1');
  assert.equal(at[0], 1);
  assert.ok(['74', '75'].includes(at[1]));
  // Fifteen minutes in is still the prayer when the study is ninety minutes long, or the moment after it.
  assert.ok(['Pray', '1'].includes(at[2]));
  assert.deepEqual([whole, noReset], ['90:00', true]);
});

test('the short version of an answer reaches the phone', options, async () => {
  const dir = newDevice();
  await mac(
    dir,
    `S.questions.push({ ...newQ('Why?', 1), answer: 'Full', say: '<div>Short</div>' }); save(); ${turnOn} return JSON.stringify(1);`,
  );
  assert.match(
    await phone(dir, "await w(600); return S.questions[0].say + '|' + S.questions[0].answer"),
    /Short.*\|Full/,
  );
});

test('the phone gets the group study guide too', options, async () => {
  const dir = newDevice();
  writeFileSync(join(dir, 'mac/guide.json'), JSON.stringify(guide));
  await mac(dir, `${turnOn} return JSON.stringify(1);`);
  assert.match(
    await phone(
      dir,
      `S.ui.msg = 1; openIx('group'); return $('.gsaim').textContent + (main.scrollWidth <= main.clientWidth ? ' fits' : ' too wide')`,
    ),
    /abiding is enjoyable\. fits/,
  );
});

describe('the app', { concurrency: 3 }, () => tests.forEach(t => it(...t)));

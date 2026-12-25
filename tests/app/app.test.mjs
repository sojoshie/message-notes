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

describe('the app', { concurrency: 3 }, () => tests.forEach(t => it(...t)));

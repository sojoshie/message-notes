'use strict';
/* ---------- trainings, and settings shared by all of them ---------- */
const $ = (s, r = document) => r.querySelector(s),
  $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s =>
  String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const native = PHONE ? phoneLink : window.webkit?.messageHandlers?.app;
const LIBKEY = 'message-notes-library';
const readLS = k => {
  try {
    return JSON.parse(localStorage.getItem(k) || 'null');
  } catch {
    return null;
  }
};
const packed = JSON.parse(document.getElementById('data').textContent); // empty in the Mac app; a browser copy carries one training
const embedded = Array.isArray(packed) ? packed : packed.messages;
const FIRST = 'w2027'; // id of the training stored in the main folder. It must not change, or notes from the first versions would not be found
const G = (() => {
  const o = (native ? window.__LIB__ : readLS(LIBKEY)) || {},
    g = {
      v: 1,
      active: '',
      trainings: [],
      ui: null,
      fonts: { read: 'Charter', note: '' },
      keys: {},
      cols: {},
      typing: { caps: true, fix: true, words: true, taken: 0 },
      own: [], // words to leave as typed
      answers: false, // suggested answers
    };
  if (Array.isArray(o.trainings))
    g.trainings = o.trainings
      .filter(t => t && /^[a-z0-9]+$/.test(t.id))
      .map(t => ({
        id: t.id,
        name: String(t.name || 'Training').slice(0, 120),
        msgs: +t.msgs || 0,
        added: String(t.added || ''),
      }));
  const here = native ? window.__IDS__ || [] : embedded.length ? [FIRST] : [];
  for (const id of here)
    if (!g.trainings.some(t => t.id === id))
      g.trainings.push({
        id,
        name: packed.name || (id === FIRST ? 'My training' : 'Recovered training'),
        msgs: 0,
        added: '',
      });
  if (g.trainings.some(t => t.id === o.active)) g.active = o.active;
  if (o.ui && typeof o.ui === 'object')
    g.ui = {
      theme: o.ui.theme === 'dark' ? 'dark' : 'light',
      layout: o.ui.layout === 'below' ? 'below' : 'beside',
      fs: Math.min(32, Math.max(12, +o.ui.fs || 16)),
    };
  for (const k of ['read', 'note'])
    if (typeof o.fonts?.[k] === 'string') g.fonts[k] = o.fonts[k].replace(/[^\w\s-]/g, '').slice(0, 60);
  if (o.keys && typeof o.keys === 'object')
    for (const [k, v] of Object.entries(o.keys)) if (Array.isArray(v)) g.keys[k] = v.map(String);
  g.wide = !!o.wide;
  g.answers = o.answers === true;
  for (const k of ['caps', 'fix', 'words']) if (o.typing?.[k] === false) g.typing[k] = false;
  g.typing.taken = Math.min(5, +o.typing?.taken || 0);
  if (Array.isArray(o.own)) g.own = o.own.filter(w => typeof w === 'string' && w.length < 60).slice(-400);
  for (const k of ['nav', 'q', 'o']) if (Number.isFinite(o.cols?.[k])) g.cols[k] = o.cols[k];
  return g;
})();
const T = native ? window.__T__ || '' : embedded.length ? FIRST : '',
  D = (native ? window.__OUTLINE__ : embedded) || [];
const libProblem =
  G.active && T !== G.active
    ? 'That training’s outline could not be read, so another one was opened. Its notes were kept.'
    : '';
G.active = T;
const training = () => G.trainings.find(t => t.id === T) || { name: 'Message Notes' };
async function saveLib() {
  const json = JSON.stringify(G);
  try {
    if (native) await native.postMessage({ op: 'lib', json });
    else localStorage.setItem(LIBKEY, json);
    return true;
  } catch {
    toast('Your settings could not be saved.');
    return false;
  }
}
async function openTraining(id) {
  if (id === T) return $('#dlg').close();
  if (!(await flush())) return;
  G.active = id;
  if (!(await saveLib())) {
    G.active = T;
    return;
  }
  if (native) native.postMessage({ op: 'open', id });
  else location.reload();
}
const niceName = f =>
  f
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Za-z])(\d)/g, '$1 $2')
    .replace(/(\d)([A-Za-z])/g, '$1 $2')
    .replace(/\b(outlines?|expanded|final|pdf)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim() || 'New training';
async function importTraining() {
  if (!native) return toast('Importing a PDF needs the Mac app.');
  const d = $('#dlg');
  let r;
  d.innerHTML = '<h2>Reading the PDF…</h2><p class="quiet" style="margin:0">This takes a few seconds.</p>';
  try {
    r = await native.postMessage({ op: 'pickPDF' });
  } catch {
    libraryDialog();
    return toast('That PDF could not be opened. If it needs a password, save an unlocked copy first.');
  }
  if (!r) return libraryDialog();
  const { msgs, warn } = parseOutline(r.pages),
    pts = msgs.reduce((n, m) => n + m.points.length, 0);
  if (!msgs.length) {
    d.innerHTML = `<h2>No outlines found</h2><p style="margin:0 0 12px">The app looks for lines such as “Message One”, then points numbered I, A, 1, a. This PDF ${r.pages.some(p => p.length) ? 'doesn’t have them' : 'has no readable text and may be a scan'}. Nothing was imported.</p><div class="bar end"><button data-c>Back</button></div>`;
    $('[data-c]', d).onclick = libraryDialog;
    if (!d.open) d.showModal();
    return;
  }
  const nv = m => m.verses.length + m.points.reduce((n, p) => n + p.v.length, 0);
  d.innerHTML = `<h2>Import this training?</h2><label class="fld">Name<input id="tname" value="${esc(niceName(r.file))}"></label><p class="quiet" style="margin:10px 0 4px">${msgs.length} messages, ${pts} outline points, ${msgs.reduce((n, m) => n + nv(m), 0)} verses</p>
<div class="pv" style="max-height:38vh">${msgs.map(m => `<div class="imp"><b>${m.n}</b><span>${esc(m.title || 'Untitled')}</span><span class="quiet">${m.points.length} points</span></div>`).join('')}${
    warn.length
      ? `<p style="margin:10px 0 2px"><b>Worth checking against the PDF</b></p>${warn
          .slice(0, 12)
          .map(w => `<div>${esc(w)}</div>`)
          .join('')}`
      : ''
  }</div><div class="bar end"><button data-c>Cancel</button><button class="primary" data-ok>Import and open</button></div>`;
  $('[data-c]', d).onclick = libraryDialog;
  $('[data-ok]', d).onclick = async () => {
    const id = 't' + Date.now().toString(36),
      name = $('#tname').value.trim() || 'New training';
    try {
      await native.postMessage({ op: 'add', id, outline: JSON.stringify(msgs) });
    } catch {
      return toast('The training could not be saved.');
    }
    G.trainings.push({ id, name, msgs: msgs.length, added: stamp() });
    openTraining(id);
  };
  if (!d.open) d.showModal();
  $('#tname').select();
}
function libraryDialog() {
  const d = $('#dlg');
  d.innerHTML = `<h2>Trainings</h2><div class="lib">${G.trainings.map(t => `<div class="tr ${t.id === T ? 'on' : ''}"><button class="op" data-t="${t.id}"><b>${esc(t.name)}</b><span class="quiet">${t.msgs} messages${t.id === T ? ', open now' : ''}</span></button><button class="quiet" data-r="${t.id}">Rename</button>${t.id === FIRST || t.id === T ? '' : `<button class="quiet" data-x="${t.id}">Remove</button>`}</div>`).join('')}${G.trainings.length ? '' : '<p class="quiet" style="margin:0">No trainings yet.</p>'}</div><p class="quiet" style="margin:12px 0 0">Each training keeps its own notes, highlights and questions.</p><div class="bar end"><button data-c>Close</button><button class="primary" data-i>Import outline PDF</button></div>`;
  $('[data-c]', d).onclick = () => d.close();
  $('[data-i]', d).onclick = importTraining;
  $$('[data-t]', d).forEach(b => (b.onclick = () => openTraining(b.dataset.t)));
  $$('[data-r]', d).forEach(
    b =>
      (b.onclick = () => {
        const t = G.trainings.find(x => x.id === b.dataset.r),
          f = document.createElement('form');
        f.className = 'tr';
        f.innerHTML = `<input value="${esc(t.name)}" aria-label="Training name"><button class="primary">Save</button>`;
        b.closest('.tr').replaceWith(f);
        $('input', f).select();
        f.onsubmit = e => {
          e.preventDefault();
          t.name = $('input', f).value.trim() || t.name;
          saveLib();
          applyUI();
          libraryDialog();
        };
      }),
  );
  $$('[data-x]', d).forEach(
    b =>
      (b.onclick = () => {
        const t = G.trainings.find(x => x.id === b.dataset.x);
        d.innerHTML = `<h2>Remove ${esc(t.name)}?</h2><p style="margin:0">Its outline, notes, highlights and answers will move to the Trash.</p><div class="bar end"><button data-c>Cancel</button><button class="primary" data-ok>Move to Trash</button></div>`;
        $('[data-c]', d).onclick = libraryDialog;
        $('[data-ok]', d).onclick = async () => {
          try {
            if (native) await native.postMessage({ op: 'remove', id: t.id });
          } catch {
            return toast('It could not be moved to the Trash, so nothing was removed.');
          }
          G.trainings = G.trainings.filter(x => x !== t);
          await saveLib();
          libraryDialog();
        };
      }),
  );
  if (!d.open) d.showModal();
}

/* ---------- fonts ---------- */
const FONTS = [
  'Charter',
  'New York',
  'Georgia',
  'Palatino',
  'Baskerville',
  'San Francisco',
  'Avenir Next',
  'Helvetica Neue',
  'Verdana',
];
const fontCSS = n =>
  n === 'San Francisco'
    ? 'var(--sans)'
    : n === 'New York'
      ? 'ui-serif, "New York", Georgia, serif'
      : `"${n}", Charter, Georgia, serif`;
function applyFonts() {
  const s = document.documentElement.style;
  s.setProperty('--serif', fontCSS(G.fonts.read || 'Charter'));
  s.setProperty('--note', fontCSS(G.fonts.note || G.fonts.read || 'Charter'));
}

/* ---------- shortcuts ---------- */
const MAC = /Mac/.test(navigator.platform);
const outV = () => S.ui.view === 'outline',
  qV = () => S.ui.view === 'questions';
const ACTS = {
  // name, default keys, what it does, where it applies
  jump: ['Search or jump', ['cmd+k', 'cmd+f'], () => palette()],
  quote: ['Quote what’s selected', ['cmd+j'], () => quoteSel()],
  qpoint: ['Add the outline point only', ['alt+cmd+1'], () => quoteSrc('point'), qV],
  qnote: ['Add my note only', ['alt+cmd+2'], () => quoteSrc('note'), qV],
  sdown: ['Choose the next point or verse', ['alt+cmd+arrowdown'], () => stepSrc(1), qV],
  sup: ['Choose the previous point or verse', ['alt+cmd+arrowup'], () => stepSrc(-1), qV],
  wide: ['Show or hide the outline beside it', ['cmd+\\'], () => wideQ(), qV],
  collect: ['Select several pieces of text', ['cmd+shift+j'], () => collect()],
  verse: [
    'Turn a reference into the full verse',
    ["cmd+'"],
    () => expandVerse(),
    () => S.ui.view !== 'index',
  ],
  linkrefs: ['Link every reference in this note', [], () => linkRefs(), () => S.ui.view !== 'index'],
  linkall: [
    'Link every verse in this message',
    ['cmd+shift+l'],
    () => linkMessage(),
    () => S.ui.view !== 'index',
  ],
  date: ['Today’s date', ['cmd+;'], () => insertDate(), () => S.ui.view !== 'index'],
  ask: ['Send to a study question', ['cmd+shift+k'], () => askSel(), outV],
  next: [
    'Next point or question',
    ['cmd+enter', 'alt+arrowdown'],
    () => (qV() ? stepQ(1) : step(1)),
    () => S.ui.view !== 'index',
  ],
  prev: [
    'Previous point or question',
    ['cmd+shift+enter', 'alt+arrowup'],
    () => (qV() ? stepQ(-1) : step(-1)),
    () => S.ui.view !== 'index',
  ],
  verses: [
    'Show or hide its verses',
    ['cmd+e'],
    () => (qV() ? srcVerses() : toggleVerses(S.ui.cur)),
    () => S.ui.view !== 'index',
  ],
  star: ['Star it', ['cmd+d'], () => star(S.ui.cur), outV],
  y: ['Yellow', ['ctrl+1'], () => format('y')],
  g: ['Green', ['ctrl+2'], () => format('g')],
  b: ['Blue', ['ctrl+3'], () => format('b')],
  p: ['Pink', ['ctrl+4'], () => format('p')],
  B: ['Bold', ['cmd+b'], () => format('B')],
  U: ['Underline', ['cmd+u'], () => format('U')],
  I: ['Italic, in notes', ['cmd+i'], () => format('I')],
  x: ['Clear formatting', ['ctrl+0'], () => format('x')],
  v1: ['Outline', ['cmd+1'], () => setView('outline')],
  v2: ['Questions', ['cmd+2'], () => setView('questions')],
  v3: ['Review', ['cmd+3'], () => (S.ui.view === 'index' ? openIx('overview') : setView('index'))],
  ixgroup: ['Group study', ['alt+cmd+5'], () => openIx('group')],
  ixprayers: ['Prayers', ['cmd+4'], () => openIx('prayers')],
  ixwalk: ['Daily walk', ['cmd+5'], () => openIx('walk')],
  ixasks: ['My questions', ['cmd+6'], () => openIx('asks')],
  ixspeak: ['Speaking', ['cmd+7'], () => openIx('speak')],
  ixscripture: ['Scripture', ['cmd+8'], () => openIx('scripture')],
  ixbooks: ['Ministry books', ['cmd+9'], () => openIx('books')],
  ixnotes: ['Notes', ['alt+cmd+6'], () => openIx('notes')],
  ixtags: ['Tags', ['alt+cmd+7'], () => openIx('tags')],
  ixhighlights: ['Marks', ['alt+cmd+8'], () => openIx('highlights')],
  ixstars: ['Starred', ['alt+cmd+9'], () => openIx('stars')],
  lib: ['Trainings', ['cmd+o'], () => libraryDialog()],
  dark: ['Dark or light screen', [], () => toggleTheme()],
};
const SECTIONS = [
    // how the shortcuts are listed in Settings; [action, other wording here]
    ['Go to', ['jump', 'v1', 'v2', 'v3', 'lib', 'next', 'prev']],
    [
      'Review',
      [
        'ixgroup',
        'ixprayers',
        'ixwalk',
        'ixasks',
        'ixspeak',
        'ixscripture',
        'ixbooks',
        'ixnotes',
        'ixtags',
        'ixhighlights',
        'ixstars',
      ],
    ],
    ['Quote', ['quote', 'collect', 'ask']],
    [
      'Questions tab',
      [
        ['quote', 'Add the chosen verse, or the point and my note'],
        'qpoint',
        'qnote',
        'sdown',
        'sup',
        'wide',
      ],
    ],
    ['The point you’re on', ['verses', 'star']],
    ['Writing', ['verse', 'linkrefs', 'linkall', 'date', 'B', 'I', 'U', 'x']],
    ['Highlighters', ['y', 'g', 'b', 'p']],
    ['Screen', ['dark']],
  ],
  TYPED = [
    ['@', 'Add a verse or a point: @eph 2 10, @2b3'],
    ['#', 'Tag a note: #grace. See Review > Tags'],
    ['/', 'Choose what to insert'],
    ['- Space', 'Start a bulleted list'],
    ['1. Space', 'Start a numbered list'],
    ['Tab', 'Indent. ⇧Tab moves it back'],
    ['Tab or →', 'Adds the gray words at the cursor. Esc hides them'],
    ['⌘Z', 'Right after a spelling fix, puts your word back'],
    ['->', 'Makes an arrow →'],
    ['⌘X', 'With nothing selected, cuts the whole line'],
  ];
const keysFor = a => G.keys[a] || ACTS[a][1];
function combo(e) {
  const code = e.code || '',
    k = e.key.toLowerCase(),
    key = /^[a-z]$/.test(k)
      ? k
      : /^Key[A-Z]$/.test(code)
        ? code[3].toLowerCase()
        : /^Digit\d$/.test(code)
          ? code[5]
          : k === ' '
            ? 'space'
            : k;
  const cmd = e.metaKey || (!MAC && e.ctrlKey),
    ctrl = MAC && e.ctrlKey;
  return [ctrl && 'ctrl', e.altKey && 'alt', e.shiftKey && 'shift', cmd && 'cmd', key]
    .filter(Boolean)
    .join('+');
}
const canon = c => {
  const p = c.split('+'),
    k = p.pop() || '+';
  return ['ctrl', 'alt', 'shift', 'cmd']
    .filter(m => p.includes(m))
    .concat(k)
    .join('+');
};
const SYM = {
  ctrl: '⌃',
  alt: '⌥',
  shift: '⇧',
  cmd: '⌘',
  enter: 'Return',
  arrowdown: '↓',
  arrowup: '↑',
  arrowleft: '←',
  arrowright: '→',
  space: 'Space',
  backspace: '⌫',
};
const showKey = c =>
  canon(c)
    .split('+')
    .map(k => SYM[k] || (k.length === 1 ? k.toUpperCase() : k))
    .join('');
const keyHint = a => keysFor(a).map(showKey).join(' or ') || 'None';
let rec = null; // set while a new shortcut is being pressed
addEventListener(
  'keydown',
  e => {
    if (rec) rec(e);
  },
  true,
);
$('#dlg').addEventListener('close', () => {
  rec = null;
  sendMenu();
});
const actFor = c =>
  Object.keys(ACTS).find(a => keysFor(a).some(k => canon(k) === c) && (!ACTS[a][3] || ACTS[a][3]()));
const TAKEN = new Set(
  ['q', 'w', 'h', 'm', 'c', 'v', 'x', 'a', 'z', 's', 'p', '=', '+', '-', ','].flatMap(k => [
    'cmd+' + k,
    'shift+cmd+z',
  ]),
);

function settingsDialog(sec = 'look') {
  rec = null;
  sendMenu();
  const d = $('#dlg'),
    pick = (id, v, first) =>
      `<select id="${id}">${first ? `<option value="">${first}</option>` : ''}${[...new Set([...FONTS, ...(v && !FONTS.includes(v) ? [v] : [])])].map(f => `<option ${f === v ? 'selected' : ''}>${esc(f)}</option>`).join('')}<option value="*">Another font…</option></select>`;
  const tabs = `<div class="bar"><button data-s="look" ${sec === 'look' ? 'autofocus' : ''} aria-pressed="${sec === 'look'}">Text and layout</button><button data-s="write" ${sec === 'write' ? 'autofocus' : ''} aria-pressed="${sec === 'write'}">Writing</button><button data-s="keys" ${sec === 'keys' ? 'autofocus' : ''} aria-pressed="${sec === 'keys'}">Shortcuts</button>${native && !PHONE ? `<button data-s="phone" ${sec === 'phone' ? 'autofocus' : ''} aria-pressed="${sec === 'phone'}">iPhone</button>` : ''}</div>`;
  if (sec === 'phone') {
    d.innerHTML = `<h2>Settings</h2>${tabs}<div class="phonep"><p class="quiet">Looking for Scriptable…</p></div><div class="bar end"><button data-c>Done</button></div>`;
    phonePane($('.phonep', d));
  } else if (sec === 'write') {
    d.innerHTML = `<h2>Settings</h2>${tabs}<div class="writep"></div><div class="bar end"><button data-c>Done</button></div>`;
    writingPane($('.writep', d));
  } else if (sec === 'look') {
    d.innerHTML = `<h2>Settings</h2>${tabs}<label class="fld">Outline font${pick('f1', G.fonts.read)}</label><label class="fld">Notes and answers font${pick('f2', G.fonts.note, 'Same as outline')}</label>
<div class="fld">Text size<span><button data-z="-1" aria-label="Smaller">A−</button> <span id="zs">${S.ui.fs}</span> <button data-z="1" aria-label="Larger">A+</button></span></div>
<label class="fld">Screen<select id="th"><option value="light">Light</option><option value="dark" ${S.ui.theme === 'dark' ? 'selected' : ''}>Dark</option></select></label>
<label class="fld">Notes appear<select id="ly"><option value="beside">Beside the outline</option><option value="below" ${S.ui.layout === 'below' ? 'selected' : ''}>Below each point</option></select></label>
<div class="fprev"><div style="font-family:var(--serif)">A. A point in the outline looks like this</div><div style="font-family:var(--note)">Your notes and answers → look like this</div></div><div class="bar end"><button data-c>Done</button></div>`;
    for (const [id, k] of [
      ['f1', 'read'],
      ['f2', 'note'],
    ])
      $('#' + id).onchange = e => {
        const s = e.target;
        if (s.value === '*') {
          const i = document.createElement('input');
          i.placeholder = 'Font name, as shown in Font Book';
          i.onchange = () => {
            G.fonts[k] = i.value.replace(/[^\w\s-]/g, '').trim() || G.fonts[k];
            applyFonts();
            saveLib();
            settingsDialog();
          };
          s.replaceWith(i);
          return i.focus();
        }
        G.fonts[k] = s.value;
        applyFonts();
        saveLib();
      };
    $$('[data-z]', d).forEach(
      b =>
        (b.onclick = () => {
          zoom(+b.dataset.z);
          $('#zs').textContent = S.ui.fs;
        }),
    );
    $('#th').onchange = e => {
      S.ui.theme = e.target.value;
      applyUI();
      save();
    };
    $('#ly').onchange = e => {
      S.ui.layout = e.target.value;
      applyUI();
      save();
    };
  } else {
    d.innerHTML = `<h2>Settings</h2>${tabs}<p class="quiet" id="kmsg" style="margin:0 0 6px">Choose a shortcut, then press the new keys.</p><div class="keyl">${SECTIONS.map(
      ([t, l]) =>
        `<h3>${t}</h3>${l
          .map(x => {
            const a = [x].flat()[0];
            return `<div><span>${[x].flat()[1] || ACTS[a][0]}</span><button data-key-for="${a}">${keyHint(a)}</button></div>`;
          })
          .join('')}`,
    ).join(
      '',
    )}<h3>While typing a note or answer</h3>${TYPED.map(([k, t]) => `<div class="typed"><span>${esc(t)}</span><kbd>${esc(k)}</kbd></div>`).join('')}</div><div class="bar end"><button data-reset>Reset all</button><button data-c>Done</button></div>`;
    const msg = t => {
      $('#kmsg').textContent = t;
    };
    $$('[data-key-for]', d).forEach(
      b =>
        (b.onclick = () => {
          const a = b.dataset.keyFor;
          $$('.rec', d).forEach(x => {
            x.classList.remove('rec');
            x.textContent = keyHint(x.dataset.keyFor);
          });
          b.classList.add('rec');
          b.textContent = 'Press keys…';
          msg('Press the new keys. Delete removes the shortcut, and Esc cancels.');
          setTimeout(sendMenu);
          rec = e => {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (['Meta', 'Shift', 'Control', 'Alt'].includes(e.key)) return;
            if (e.key === 'Escape') return settingsDialog('keys');
            const c = canon(combo(e));
            let note = '';
            if (e.key === 'Backspace' && !e.metaKey && !e.ctrlKey) G.keys[a] = [];
            else {
              if (!/ctrl|alt|cmd|\bf\d/.test(c))
                return msg('Include ⌘, ⌥ or ⌃, so the shortcut doesn’t get in the way of typing.');
              if (TAKEN.has(c))
                return msg(`${showKey(c)} is used by the Mac or by the app’s own menu. Try another.`);
              const was = Object.keys(ACTS).find(x => x !== a && keysFor(x).some(k => canon(k) === c));
              if (was) {
                G.keys[was] = keysFor(was).filter(k => canon(k) !== c);
                note = `${showKey(c)} moved here from “${ACTS[was][0]}”.`;
              }
              G.keys[a] = [c];
            }
            saveLib();
            applyUI();
            settingsDialog('keys');
            if (note) $('#kmsg').textContent = note;
          };
        }),
    );
    $('[data-reset]', d).onclick = () => {
      G.keys = {};
      saveLib();
      applyUI();
      settingsDialog('keys');
    };
  }
  $$('[data-s]', d).forEach(b => (b.onclick = () => settingsDialog(b.dataset.s)));
  $('[data-c]', d).onclick = () => d.close();
  if (!d.open) d.showModal();
}

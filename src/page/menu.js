/* ---------- the Mac menu bar: the page says what goes in it, so it always matches your own shortcuts ---------- */
const DOES = {
  // menu items that aren't shortcuts
  settings: () => settingsDialog(),
  iphone: () => settingsDialog('phone'),
  keys: () => settingsDialog('keys'),
  import: () => importTraining(),
  innotes: () => notesDialog(),
  print: () => printView(),
  md: () => saveFile(`training-notes-${stamp()}.md`, markdown()),
  backup: () =>
    saveFile(
      `training-notes-backup-${stamp()}.json`,
      JSON.stringify({ ...S, training: { id: T, name: training().name } }),
    ),
  restore: () => $('#file').click(),
  layout: () => {
    S.ui.layout = S.ui.layout === 'below' ? 'beside' : 'below';
    applyUI();
    save();
  },
  theme: () => toggleTheme(),
  library: () => libraryDialog(),
  allv: () => {
    const m = D.find(x => x.n === S.ui.msg),
      ids = [String(m.n), ...m.points.map(p => p.id)],
      on = !ids.every(i => open.has(i) || !P.get(i).v.length);
    ids.forEach(i => (on ? open.add(i) : open.delete(i)));
    S.ui.view = 'outline';
    draw();
  },
  nav: () => {
    S.ui.nonav = !S.ui.nonav;
    applyUI();
    save();
  },
  bigger: () => zoom(1),
  smaller: () => zoom(-1),
  mprev: () => stepMsg(-1),
  mnext: () => stepMsg(1),
  at: () => typeIn('@'),
  tag: () => typeIn('#'),
  ul: () => inEd(() => document.execCommand('insertUnorderedList')),
  ol: () => inEd(() => document.execCommand('insertOrderedList')),
  bq: () => inEd(() => document.execCommand('formatBlock', false, 'blockquote')),
  pray: () => pray(cardsOf(S.ui.msg), 'Message ' + S.ui.msg),
  today: () => pray(todays(), 'Today’s portion'),
  bible: () => openBible(),
  addq: () => {
    if (!qV()) setView('questions');
    pasteDialog();
  },
};
function inEd(f) {
  const ed = editing();
  if (!ed?.matches('.note,.ans,.rvt')) return toast('Click in a note or answer first.');
  f();
  keep(ed);
}
function typeIn(c) {
  inEd(() => {
    const s = getSelection(),
      before = s.anchorNode?.nodeType === 3 ? s.anchorNode.data.slice(0, s.anchorOffset) : '';
    document.execCommand('insertText', false, (/[\p{L}\d]$/u.test(before) ? ' ' : '') + c);
    if (!at) atInput({ data: c }, editing());
  });
}
function stepMsg(d) {
  const m = D[D.findIndex(x => x.n === S.ui.msg) + d];
  if (!m) return;
  allV = false;
  S.ui.msg = m.n;
  findQ = '';
  if (outV()) S.ui.cur = String(m.n);
  draw();
  main.scrollTop = 0;
  save();
}
const MENUS = () => [
  // [title, action, shown with a tick]; null is a line
  ['Message Notes', [['Settings…', 'settings']]],
  [
    'File',
    [
      ['Trainings…', 'lib'],
      ['Import Outline PDF…', 'import'],
      ['Import Typed Notes…', 'innotes'],
      null,
      ['Back Up Notes…', 'backup'],
      ['Restore a Backup…', 'restore'],
      ['Sync with iPhone…', 'iphone'],
      ['Export Notes as Text…', 'md'],
      null,
      ['Print or Save as PDF…', 'print'],
    ],
  ],
  ['Edit', [['Find or Jump…', 'jump']]],
  [
    'Insert',
    [
      ['Verse or Point…', 'at'],
      ['Tag…', 'tag'],
      ['Today’s Date', 'date'],
      null,
      ['Fill In or Link Typed Verse', 'verse'],
      ['Link All References in This Note', 'linkrefs'],
      null,
      ['Quote What’s Selected', 'quote'],
      ['Outline Point Only', 'qpoint'],
      ['My Note Only', 'qnote'],
      ['Send to a Study Question…', 'ask'],
      null,
      ['Add Study Questions…', 'addq'],
    ],
  ],
  [
    'Format',
    [
      ['Bold', 'B'],
      ['Italic', 'I'],
      ['Underline', 'U'],
      null,
      ['Yellow Highlight', 'y'],
      ['Green Highlight', 'g'],
      ['Blue Highlight', 'b'],
      ['Pink Highlight', 'p'],
      ['Clear Formatting', 'x'],
      null,
      ['Bulleted List', 'ul'],
      ['Numbered List', 'ol'],
      ['Quote Block', 'bq'],
    ],
  ],
  [
    'View',
    [
      ['Outline', 'v1', outV()],
      ['Questions', 'v2', qV()],
      ['Review', 'v3', S.ui.view === 'index'],
      null,
      ['Message List', 'nav', !S.ui.nonav],
      ['Outline Beside Questions', 'wide', !G.wide],
      ['Notes Beside Outline', 'layout', S.ui.layout !== 'below'],
      null,
      ['Show or Hide This Point’s Verses', 'verses'],
      ['Show or Hide All Verses', 'allv'],
      null,
      ['Larger Text', 'bigger'],
      ['Smaller Text', 'smaller'],
      ['Dark Screen', 'dark', S.ui.theme === 'dark'],
    ],
  ],
  [
    'Go',
    [
      ['Next Point or Question', 'next'],
      ['Previous Point or Question', 'prev'],
      ['Next Message', 'mnext'],
      ['Previous Message', 'mprev'],
      null,
      ['Choose Next Point or Verse', 'sdown'],
      ['Choose Previous Point or Verse', 'sup'],
      null,
      ['Star This Point', 'star'],
      ['Pray Over This Message', 'pray'],
      ['Today’s Portion', 'today'],
    ],
  ],
  [
    'Help',
    [
      ['Keyboard Shortcuts', 'keys'],
      ['Recovery Version Online', 'bible'],
    ],
  ],
];
let menuWas = '',
  menuDue = 0;
const FIXED = { settings: 'cmd+,', print: 'cmd+p', bigger: 'cmd++', smaller: 'cmd+-' },
  BLANKOK = new Set(['settings', 'lib', 'import', 'dark', 'keys', 'bible']);
function sendMenu() {
  // while a new shortcut is being recorded, the menu gives up its own keys
  if (!native || menuDue) return;
  menuDue = setTimeout(() => {
    menuDue = 0;
    const l = MENUS().map(([t, x]) => ({
        t,
        items: x.map(i => {
          if (!i) return { line: true };
          const [n, a, on] = i,
            k = rec ? '' : ACTS[a] ? keysFor(a).find(c => /cmd|ctrl/.test(c)) || '' : FIXED[a] || '';
          return {
            n,
            a,
            on: !!on,
            off: D.length ? !!(ACTS[a]?.[3] && !ACTS[a][3]()) : !BLANKOK.has(a),
            k: k ? canon(k) : '',
          };
        }),
      })),
      j = JSON.stringify(l);
    if (j !== menuWas) {
      menuWas = j;
      native.postMessage({ op: 'menu', menus: l });
    }
  }, 30);
}
function runMenu(a) {
  if ($('#dlg').open || $('#pray').open || $('#pal').open) return;
  atClose();
  $('.menu').classList.remove('show');
  const act = ACTS[a];
  if (act) {
    if (!act[3] || act[3]()) act[2]();
  } else DOES[a]?.();
}

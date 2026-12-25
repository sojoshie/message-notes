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
  talk: () => talkOn({ kind: 'message', m: S.ui.msg }),
  layout: () => {
    S.ui.layout = S.ui.layout === 'below' ? 'beside' : 'below';
    applyUI();
    save();
  },
  theme: () => toggleTheme(),
  tcaps: () => setTyping('caps'),
  tfix: () => setTyping('fix'),
  twords: () => setTyping('words'),
  answers: () => setAnswers(),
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
  if (!ed?.matches('.note,.ans,.sayt,.rvt')) return toast('Click in a note or answer first.');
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
  [
    'Edit',
    [
      ['Find or Jump…', 'jump'],
      null,
      ['Capital Letters', 'tcaps', G.typing.caps],
      ['Fix Spelling', 'tfix', G.typing.fix],
      ['Suggest Words', 'twords', G.typing.words],
    ],
  ],
  [
    'Insert',
    [
      ['Verse or Point…', 'at'],
      ['Tag…', 'tag'],
      ['Today’s Date', 'date'],
      null,
      ['Turn Reference Into Full Verse', 'verse'],
      ['Link Verses in This Note', 'linkrefs'],
      ['Link Verses in This Whole Message', 'linkall'],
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
      ['Suggested Answers', 'answers', G.answers],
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
    'Review',
    [
      ...[
        'group',
        'prayers',
        'walk',
        'asks',
        'speak',
        '',
        'scripture',
        'books',
        'notes',
        'tags',
        'highlights',
        'stars',
      ].map(k =>
        k
          ? [IX[k][0].replace(/ (\w)/, m => m.toUpperCase()), 'ix' + k, S.ui.view === 'index' && ixTab === k]
          : null,
      ),
      null,
      ['Pray Over This Message', 'pray'],
      ['Today’s Portion', 'today'],
      ['Speak on This Message', 'talk'],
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
/* the ⋯ menu: how it looks first, then what to do with your notes */
const ICON = {
  // drawn on an 18-point square
  layout: '<rect x="2" y="3" width="14" height="12" rx="2.5"/><path d="M9.5 3v12M12 6.5h1.5M12 9h1.5"/>',
  allv: '<path d="M3 5h12M6 9h9M6 13h9M3 9h.01M3 13h.01"/>',
  nav: '<rect x="2" y="3" width="14" height="12" rx="2.5"/><path d="M7 3v12"/>',
  library: '<path d="M3 4.5h4l1.5 2H15v8H3z"/>',
  innotes: '<path d="M9 2.5v8M6 7.8l3 3 3-3M3 12v2.5h12V12"/>',
  print: '<path d="M5 6.5v-4h8v4M5 12.5H3v-6h12v6h-2M5 10.5h8v5H5z"/>',
  md: '<path d="M5 2.5h5.5L14 6v9.5H5zM10.5 2.5V6H14M7.5 9.5h4M7.5 12h4"/>',
  backup: '<path d="M9 11.5v-8M6 6.3l3-3 3 3M3 12v2.5h12V12"/>',
  restore: '<path d="M3.5 9a5.5 5.5 0 1 0 1.8-4.1L3.5 6.5M3.5 3v3.5H7M9 6v3.2l2.2 1.3"/>',
  settings:
    '<path d="M3 5.5h6M13 5.5h2M3 12.5h2M9 12.5h6"/><circle cx="11" cy="5.5" r="1.8"/><circle cx="7" cy="12.5" r="1.8"/>',
  keys: '<rect x="2" y="4.5" width="14" height="9" rx="2"/><path d="M5 7.5h.01M8 7.5h.01M11 7.5h.01M13.5 7.5h.01M6 10.7h6"/>',
};
function menuHTML() {
  const dark = S.ui.theme === 'dark',
    item = (a, n, k = '') =>
      `<button role="menuitem" data-m="${a}"><svg viewBox="0 0 18 18" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[a]}</svg><span>${n}</span>${k ? `<kbd>${k}</kbd>` : ''}</button>`;
  return `<div class="mtop"><div class="seg" role="group" aria-label="Screen"><button data-th="light" aria-pressed="${!dark}">Light</button><button data-th="dark" aria-pressed="${dark}">Dark</button></div><div class="seg" role="group" aria-label="Text size"><button data-zm="-1" aria-label="Smaller text"><small>A</small></button><output>${S.ui.fs}</output><button data-zm="1" aria-label="Larger text">A</button></div></div>
<div class="mg">${item('layout', S.ui.layout === 'below' ? 'Put notes beside the outline' : 'Put notes below each point')}${item('allv', 'Show or hide all verses')}${item('nav', S.ui.nonav ? 'Show the message list' : 'Hide the message list')}</div>
<div class="mg">${item('library', 'Trainings', keysFor('lib')[0] ? showKey(keysFor('lib')[0]) : '')}${item('innotes', 'Import typed notes')}${item('print', 'Print or save as PDF', '⌘P')}${item('md', 'Export notes as text')}</div>
<div class="mg">${item('backup', 'Back up notes')}${item('restore', 'Restore a backup')}</div>
<div class="mg">${item('settings', 'Settings', native ? '⌘,' : '')}${item('keys', 'Keyboard shortcuts')}</div>`;
}
function showMenu(on = !$('.menu').classList.contains('show')) {
  if (on) $('.menu').innerHTML = menuHTML();
  $('.menu').classList.toggle('show', on);
  $('#mbtn').setAttribute('aria-expanded', on);
}
$('.menu').addEventListener('click', e => {
  const b = e.target.closest('[data-th],[data-zm]');
  if (!b) return;
  e.stopPropagation(); // these stay open, so you can see what they do
  if (b.dataset.zm) zoom(+b.dataset.zm);
  else if (S.ui.theme !== b.dataset.th) toggleTheme();
  showMenu(true);
});
function menuKey(d) {
  const l = $$('.menu button').filter(b => b.offsetHeight);
  l[
    (l.indexOf(document.activeElement) +
      d +
      l.length +
      (d < 0 && l.indexOf(document.activeElement) < 0 ? 1 : 0)) %
      l.length
  ].focus();
}

/* ---------- the message list slides out from the left edge when it is hidden ---------- */
let navDue = 0;
const navPeek = on => document.body.classList.toggle('peeknav', on);
if (!PHONE) {
  document.addEventListener('mousemove', e => {
    const b = document.body.classList;
    if (!(b.contains('nonav') || innerWidth <= 1000) || b.contains('blank') || e.buttons || $('dialog[open]'))
      return;
    const top = $('header').offsetHeight,
      out = b.contains('peeknav'),
      want = out
        ? e.clientX < $('nav').offsetWidth + 24 && e.clientY > top - 40
        : e.clientX <= 8 && e.clientY > top;
    if (want === out) {
      clearTimeout(navDue);
      navDue = 0;
    } else navDue ||= setTimeout(() => ((navDue = 0), navPeek(want)), want ? 90 : 260);
  });
  document.documentElement.addEventListener('mouseleave', () => {
    if (!document.body.classList.contains('peeknav')) (clearTimeout(navDue), (navDue = 0));
  });
}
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
  if ($$('dialog').some(d => d.open)) return;
  atClose();
  showMenu(false);
  const act = ACTS[a];
  if (act) {
    if (!act[3] || act[3]()) act[2]();
  } else DOES[a]?.();
}

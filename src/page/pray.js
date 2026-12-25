/* ---------- praying: one thing at a time, large and quiet ----------
   Praise first, then the verses phrase by phrase, then what you asked for, then something to live. */
const PART = { praise: 'Praise and thank', word: 'Pray the Word', ask: 'Ask', live: 'Live it out' };
const SAY = {
  praise: [
    'Pray it again, or thank Him for something from today.',
    ['Thank You, Lord, for ', 'Lord, I praise You that '],
  ],
  word: [
    'Turn the words into your own prayer.',
    ['Lord, thank You that ', 'Lord, make this real in ', 'Lord, I need You as '],
  ],
  ask: ['Bring it to Him again.', ['Lord, I still ask You to ', 'Lord, thank You that You are ']],
  live: [
    'Ask Him for the grace to live this today.',
    ['Lord, today when I ', 'Lord, remind me to ', 'Lord, live this out in me '],
  ],
};
const prayerCard = p => ({
    m: p.m,
    key: 'p:' + sq(p.t).slice(0, 40),
    part: p.kind === 'thank' ? 'praise' : 'ask',
    h: p.h,
    home: p.go,
    from: p.k === 'Prayer' ? 'My prayer' : 'My prayer, ' + p.k,
  }),
  walkPray = w => ({
    m: w.m,
    key: 'w:' + sq(w.text).slice(0, 40),
    part: 'live',
    h: esc(w.text),
    home: w.go,
    from: w.plan ? 'I’ll practice this: ' + w.plan : 'To practice' + (w.go ? ', ' + label(w.go) : ''),
  });
function wordCards(n) {
  // key verses, then points you marked, in outline order
  const v = keyVerses(n)
      .slice(0, 6)
      .map(o => ({ m: n, part: 'word', key: o.key })),
    t = takeaways(n)
      .flatMap(g => g.items)
      .filter(i => !isPrayer(plain(i.h)) && !v.some(x => vHome(x.key) === i.id))
      .slice(0, 3)
      .map(i => ({ m: n, part: 'word', key: i.id, h: i.h, mine: i.mine }));
  return [...v, ...t].sort((a, b) => keyRank(vHome(a.key) || String(n)) - keyRank(vHome(b.key) || String(n)));
}
const oldest = l => [...l].sort((a, b) => (S.seen[a.key] || '').localeCompare(S.seen[b.key] || ''));
function liveCards(n) {
  const on = Object.values(S.walk).filter(w => !w.end && (!n || w.m === n));
  return on.length
    ? on.map(walkPray)
    : walks()
        .filter(l => !n || l.m === n)
        .map(l => walkPray({ m: l.m, go: l.go, text: l.t, plan: '' }));
}
function cardsOf(n) {
  const mine = prayersOf(n).map(prayerCard);
  return [
    ...oldest(mine.filter(c => c.part === 'praise')).slice(0, 2),
    ...wordCards(n),
    ...oldest(mine.filter(c => c.part === 'ask')).slice(0, 2),
    ...oldest(liveCards(n)).slice(0, 1),
  ];
}
function todays() {
  // a short portion from every message: something to thank Him for, three to pray over, one to live
  const d = stamp(),
    ms = D.filter(m => idsOf(m.n).some(touched)).map(m => m.n),
    word = ms.flatMap(wordCards),
    mine = prayers().map(prayerCard),
    live = liveCards(),
    by = new Map([...mine, ...word, ...live].map(c => [c.m + '/' + c.key, c]));
  if (S.today?.d === d) {
    const l = S.today.keys.map(k => by.get(k)).filter(Boolean);
    if (l.length > S.today.keys.length / 2) return l;
  }
  const mix = c => {
      let h = 7;
      for (const x of d + c.m + c.key) h = (h * 31 + x.charCodeAt(0)) >>> 0;
      return h;
    },
    take = (l, n) => oldest([...l].sort((a, b) => mix(a) - mix(b))).slice(0, n),
    l = [
      ...take(
        mine.filter(c => c.part === 'praise'),
        1,
      ),
      ...take(word, 3),
      ...take(
        mine.filter(c => c.part === 'ask'),
        1,
      ),
      ...take(live, 1),
    ];
  S.today = { d, keys: l.map(c => c.m + '/' + c.key) };
  save();
  return l;
}
function phrases(h) {
  const l = [];
  for (const x of h.replace(/([,;:.!?][”’]?)\s+/g, '$1\n').split('\n')) {
    const w = plain(x).split(' ').length;
    if (l.length && (w < 3 || plain(l.at(-1)).split(' ').length < 3)) l[l.length - 1] += ' ' + x;
    else l.push(x);
  }
  return l;
}
let deck = null,
  slow = true; // phrase by phrase
function pray(cards, name) {
  if (!cards.length) return toast('Nothing to pray over yet. Mark or quote a few verses first.');
  deck = { cards, name, i: 0, ph: 0, wrote: [] };
  drawPray();
  if (!$('#pray').open) $('#pray').showModal();
  $('#pray .pc').focus();
}
const steps = () => {
  // a line for each card, gathered under what it is for
  const { cards, i } = deck;
  let h = '',
    was = '';
  cards.forEach((c, n) => {
    if (c.part !== was)
      h += `${was ? '</div></div>' : ''}<div class="pp ${cards[i]?.part === c.part ? 'on' : ''}"><span>${PART[c.part]}</span><div>`;
    was = c.part;
    h += `<button data-pi="${n}" class="${n < i ? 'did' : n === i ? 'now' : ''}" aria-label="${PART[c.part]}, ${n + 1} of ${cards.length}"></button>`;
  });
  return `<div class="pps">${h}</div></div></div>`;
};
function drawPray() {
  const { cards, i, name } = deck,
    d = $('#pray'),
    top = `<div class="ptop"><span class="quiet">${esc(name)}</span><button data-p="x">Close <kbd>Esc</kbd></button></div>${steps()}`;
  if (i >= cards.length) {
    const n = cards[0].m,
      one = cards.every(c => c.m === n),
      live = cards.find(c => c.part === 'live');
    d.innerHTML = `${top}<div class="pc" tabindex="-1"><div class="pb"><p class="pv1">Amen.</p>${
      deck.wrote.length
        ? `<div class="pctx"><b>What I prayed</b>${deck.wrote.map(t => `<div>${esc(t)}</div>`).join('')}</div>`
        : ''
    }${one && plain(rv(n).take) ? `<div class="pctx"><b>What I want to keep</b><div>${rv(n).take}</div></div>` : ''}${
      live ? `<div class="pctx"><b>To live today</b><div>${live.h}</div></div>` : ''
    }</div></div><div class="pbot"><button data-p="-1">Back</button><span></span><button class="primary" data-p="x">Finish</button></div>`;
    fadeIn([$('.pb', d)], 8);
    return;
  }
  const c = cards[i],
    v = c.part === 'word' && /^x:|~/.test(c.key),
    home = v ? vHome(c.key) : c.part === 'word' ? c.key : c.home,
    p = home && P.get(home),
    note = home && c.part === 'word' && path(home) && S.notes[home],
    ph = v
      ? phrases(c.key.startsWith('x:') ? esc(vText(c.key)) : pieceHTML(c.key, 0, vText(c.key).length))
      : [],
    by = slow && ph.length > 1;
  deck.n = by ? ph.length : 0;
  if (deck.ph > deck.n) deck.ph = deck.n;
  S.seen[c.key] = stamp();
  save();
  const [ask, starts] = SAY[c.part];
  d.innerHTML = `${top}
<div class="pc" tabindex="-1"><div class="pb"><div class="pv1 ${by && deck.ph < deck.n ? 'slow' : ''}">${v ? ph.map((x, n) => `<span data-ph="${n}" class="${n === deck.ph ? 'now' : ''}">${x}</span>`).join(' ') : `<span class="now">${c.h}</span>`}</div>
<p class="pref">${esc(v ? vRef(c.key) : c.from || (c.mine ? 'My note, ' : '') + label(c.key))}${v ? bibBtn(vRef(c.key)) : ''}</p>
<div class="pw"><label for="pt">${ask}</label><textarea id="pt" rows="1" placeholder="Write it here if it helps. It’s saved with this message."></textarea><div class="pst">${starts.map(s => `<button data-st="${esc(s)}">${esc(s.trim())}…</button>`).join('')}</div></div></div>
${p ? `<aside><b>${esc(label(home))}</b><div>${esc(path(home) ? trimRefs(p.t) : p.m.title)}</div>${note ? `<b>My note</b><div class="mine">${note}</div>` : ''}</aside>` : ''}</div>
<div class="pbot"><button data-p="-1" ${i || deck.ph ? '' : 'disabled'}>Back <kbd>←</kbd></button>${ph.length > 1 ? `<button class="quiet" data-p="slow" aria-pressed="${slow}">Phrase by phrase</button>` : '<span></span>'}<button class="primary" data-p="1">${by && deck.ph < deck.n ? 'Next phrase' : i === cards.length - 1 ? 'Amen' : 'Next'} <kbd>→</kbd></button></div>`;
}
function phrase() {
  // move the emphasis without drawing the page again
  const { ph, n, cards, i } = deck;
  $('#pray .pv1').classList.toggle('slow', ph < n);
  $$('#pray [data-ph]').forEach((x, k) => x.classList.toggle('now', k === ph));
  $('#pray [data-ph].now')?.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
  $('#pray .pbot .primary').firstChild.data =
    ph < n ? 'Next phrase ' : i === cards.length - 1 ? 'Amen ' : 'Next ';
  $('#pray [data-p="-1"]').disabled = !i && !ph;
}
function keepPrayer() {
  const t = $('#pray textarea'),
    c = deck.cards[deck.i];
  if (!t?.value.trim()) return;
  addPrayer(t.value, c.m, c.part === 'word' ? c.key : c.home);
  deck.wrote.push(t.value.trim());
  t.value = '';
}
function stepPray(s) {
  if (s === 'x') {
    keepPrayer();
    return $('#pray').close();
  }
  if (s === 'slow') {
    slow = !slow;
    deck.ph = 0;
    return drawPray();
  }
  const d = +s;
  if (deck.n && ((d > 0 && deck.ph < deck.n) || (d < 0 && deck.ph > 0))) {
    deck.ph += d;
    return phrase();
  }
  goPray(deck.i + d);
}
function goPray(i) {
  if (i < 0 || i > deck.cards.length) return;
  keepPrayer();
  deck.i = i;
  deck.ph = 0;
  drawPray();
  fadeIn([$('#pray .pc')], 8);
  $('#pray .pc').focus();
}
$('#pray').addEventListener('click', e => {
  const b = e.target.closest('[data-p],[data-pi],[data-st],[data-ph],[data-a=bible]');
  if (!b) return;
  if (b.dataset.a) return;
  if (b.dataset.pi) return goPray(+b.dataset.pi);
  if (b.dataset.ph) {
    if (!deck.n) return;
    deck.ph = +b.dataset.ph;
    return phrase();
  }
  if (b.dataset.st) {
    const t = $('#pray textarea');
    t.value = t.value.trim() ? t.value.trimEnd() + ' ' + b.dataset.st : b.dataset.st;
    t.focus();
    return grow(t);
  }
  stepPray(b.dataset.p);
});
const grow = t => {
  t.style.height = 'auto';
  t.style.height = t.scrollHeight + 2 + 'px';
};
$('#pray').addEventListener('input', e => e.target.matches('textarea') && grow(e.target));
$('#pray').addEventListener('keydown', e => {
  const typing = e.target.matches('textarea');
  if (!typing && (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ')) {
    if (e.target.matches('button') && e.key === ' ') return;
    e.preventDefault();
    stepPray(1);
  } else if (!typing && (e.key === 'ArrowLeft' || e.key === 'ArrowUp')) {
    e.preventDefault();
    stepPray(-1);
  } else if (typing && e.key === 'Enter' && e.metaKey) {
    e.preventDefault();
    goPray(deck.i + 1);
  }
});
$('#pray').addEventListener('cancel', e => {
  e.preventDefault();
  stepPray('x');
});
$('#pray').addEventListener('close', () => {
  deck = null;
  if (S.ui.view === 'index') {
    drawNav();
    drawIx();
  }
});

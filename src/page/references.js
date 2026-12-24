/* ---------- verses you can call up by reference: the outline's, and ones you pasted in yourself ---------- */
let MYV = null,
  MYVat = '';
function myVerses() {
  // lines such as “…” (John 6:44) in your notes and answers
  const at =
    Object.keys(S.notes).length +
    ':' +
    S.questions.length +
    ':' +
    JSON.stringify(S.notes).length +
    ':' +
    S.questions.reduce((n, q) => n + q.answer.length, 0);
  if (MYV && MYVat === at) return MYV;
  MYVat = at;
  MYV = new Map();
  buildV();
  const put = (h, w) => {
    for (const l of linesFromHTML(h)) {
      const m = l.t.match(
          /^["“](.{12,1200})["”]\s*\(\s*((?:[1-3] ?)?[A-Z][A-Za-z. ]*\d{1,3}:\d{1,3}(?:[-–]\d{1,3})?)\s*\)/,
        ),
        r = m && refsIn(m[2])[0];
      if (r && !/^\.\.\.|\.\.\.$/.test(m[1]) && !findVerse(r)) {
        if (!MYV.has(r.r)) MYV.set(r.r, { ...r, t: m[1].trim(), at: [] });
        MYV.get(r.r).at.push(w);
      }
    }
  };
  for (const id of ORDER) if (S.notes[id]) put(S.notes[id], { m: P.get(id).m.n, id });
  for (const q of S.questions) if (q.answer) put(q.answer, { m: q.msg, q: q.id });
  return MYV;
}
function verseHTML(r) {
  // “text” (Eph. 2:10)
  const k = findVerse(r);
  if (k) return k.map(x => lineFor(x[0], [[x[1], x[2]]])).join(' ');
  const m = myVerses().get(r.r);
  return m ? `“${esc(m.t)}” (${bibChip(m.r)})` : null;
}
const verseRef = r => {
  const k = findVerse(r);
  return k ? chipFor(k[0][0], r.r) : bibChip(r.r);
};
function verseHits(q) {
  // verses to offer for what was typed: with their words when the outline or your notes have them, otherwise as a link
  const out = [],
    has = r => out.some(o => o.k === r.r),
    put = r => {
      const h = !has(r) && verseHTML(r);
      if (h) out.push({ v: r, k: r.r, t: plain(h).replace(/\s*\([^()]*\)$/, '') });
    },
    refs = looseRefs(q);
  buildV();
  const link = r => {
    if (!has(r) && bibPath(r.r))
      out.push({
        v: r,
        k: r.r,
        link: 1,
        t: r.v
          ? 'Not printed in this outline. Adds a link to the Recovery Version online.'
          : 'The whole chapter, as a link to the Recovery Version online.',
      });
  };
  if (refs.length) {
    const known = [...VMAP.keys(), ...myVerses().keys()],
      more = r =>
        known
          .filter(k => k.startsWith(`${r.book} ${r.c}:${r.v || ''}`))
          .map(k => refsIn(k)[0])
          .filter(Boolean)
          .sort((a, b) => a.v - b.v)
          .slice(0, 30)
          .forEach(put),
      full = refs.filter(r => r.v),
      ch = refs.filter(r => !r.v);
    if (ch.length) {
      ch.slice(0, 2).forEach(more);
      full.forEach(put);
      ch.slice(0, 2).forEach(link);
      full.slice(0, 2).forEach(link);
    } else {
      full.forEach(put);
      full.slice(0, 3).forEach(link);
      full.slice(0, 2).forEach(more);
    }
    return out;
  }
  const low = q.toLowerCase().trim().replace(/'/g, '’');
  if (low.length < 4 || /\d/.test(low)) return out;
  for (const [k, l] of VMAP) {
    const [key, a, b] = l[0];
    if (blockText(key).slice(a, b).toLowerCase().includes(low)) {
      put(refsIn(k)[0]);
      if (out.length > 5) return out;
    }
  }
  for (const v of myVerses().values()) if (v.t.toLowerCase().includes(low)) put(v);
  return out.slice(0, 6);
}

/* ---------- Review: what to keep from each message, and praying over it ---------- */
const idsOf = n => ORDER.filter(i => i.split('.')[0] === String(n)),
  rv = n => (S.review[n] ||= { take: '' }),
  hideKey = (id, t = '') => id + '|' + sq(t).slice(0, 24);
function markedPoint(p, mk) {
  // the point with your marked words in bold, so a short phrase keeps its meaning
  const t = trimRefs(p.t),
    end = p.t.startsWith(t) ? t.length : p.t.length;
  if (end > 320) return mk.map(([, s, e]) => `<b>${esc(p.t.slice(s, e))}</b>`).join(' … ');
  let h = '',
    at = 0;
  for (const [, s, e] of mk) {
    if (s >= end) break;
    h += esc(p.t.slice(at, s)) + `<b>${esc(p.t.slice(s, Math.min(e, end)))}</b>`;
    at = Math.min(e, end);
  }
  return h + esc(p.t.slice(at, end));
}
function takeaways(n) {
  // what you marked, bolded or starred, under each main point
  const out = [];
  let top = null;
  for (const id of idsOf(n)) {
    const p = P.get(id);
    if (p.lv === 0) {
      top = { id, items: [] };
      out.push(top);
    }
    if (!top) {
      top = { id, items: [] };
      out.push(top);
    }
    const put = (h, mine, key) => {
        if (!S.hide[key]) top.items.push({ id, h, mine, key, head: !mine && id === top.id && !!path(id) });
      },
      mk = mergeRanges((S.marks[id] || []).map(([s, e]) => [id, s, e]));
    if (mk.length) put(markedPoint(p, mk), 0, hideKey(id));
    else if (S.stars[id]) put(esc(trimRefs(p.t)), 0, hideKey(id));
    if (S.notes[id])
      for (const l of linesFromHTML(S.notes[id]))
        if (/<b>/.test(l.h) && !/^["“]/.test(l.t)) {
          const d = document.createElement('div');
          d.innerHTML = l.h;
          put(
            l.t.length > 240
              ? $$('b', d)
                  .map(b => esc(b.textContent.trim()))
                  .filter(Boolean)
                  .join(' … ')
              : l.h,
            1,
            hideKey(id, l.t),
          );
        }
  }
  return out.filter(g => g.items.length);
}
const vText = key => (key.startsWith('x:') ? myVerses().get(key.slice(2))?.t : blockText(key)),
  vRef = key => (key.startsWith('x:') ? key.slice(2) : refOf(key)),
  vHome = key =>
    key.startsWith('x:')
      ? myVerses()
          .get(key.slice(2))
          ?.at.find(a => a.id)?.id
      : key.split('~')[0];
function keyVerses(n) {
  // chosen ones first, then those you marked or quoted most
  const sc = new Map(),
    add = (k, w) => {
      const r = vRef(k),
        o = sc.get(r);
      if (o) {
        o.w += w;
        if (S.keep[k]) o.key = k;
      } else sc.set(r, { key: k, w });
    };
  const text =
    idsOf(n)
      .map(i => S.notes[i] || '')
      .join('') +
    S.questions
      .filter(q => q.msg === n)
      .map(q => q.answer)
      .join('');
  for (const id of idsOf(n))
    P.get(id).v.forEach((_, i) => {
      const k = id + '~' + i,
        c = text.split(`data-ref="${k}"`).length - 1,
        w = (S.keep[k] ? 1000 : 0) + (S.marks[k]?.length ? 3 : 0) + c * 2;
      if (w) add(k, w);
    });
  for (const v of myVerses().values()) {
    const c = v.at.filter(a => a.m === n).length;
    if (c) add('x:' + v.r, c * 2 + (S.keep['x:' + v.r] ? 1000 : 0));
  }
  const l = [...sc.values()].filter(o => !S.hide[o.key]).sort((a, b) => b.w - a.w),
    read = D.find(m => m.n === n)
      .verses.map((_, i) => n + '~' + i)
      .filter(k => !S.hide[k] && !sc.has(vRef(k)));
  return [...l, ...(l.length < 3 ? read.slice(0, 3 - l.length).map(key => ({ key, w: 0 })) : [])];
}
const prayersOf = n => prayers().filter(p => p.m === n);
const speaker = n => {
  const l = S.notes[n] && linesFromHTML(S.notes[n])[0]?.t;
  return l && l.length < 60 && /\d{1,2}\/\d{1,2}/.test(l) ? l : '';
};
let allV = false;
function overview() {
  const m = D.find(x => x.n === S.ui.msg),
    n = m.n,
    tk = takeaways(n),
    kv = keyVerses(n),
    pr = prayersOf(n),
    ql = qsOf(n),
    show = allV ? kv : kv.slice(0, 6);
  return `<div class="ovh"><div><p class="kick quiet"><select id="ovm" aria-label="Message">${D.map(x => `<option value="${x.n}" ${x.n === n ? 'selected' : ''}>Message ${x.n}</option>`).join('')}</select><button data-a="ovstep" data-d="-1" aria-label="Previous message" ${m === D[0] ? 'disabled' : ''}>‹</button><button data-a="ovstep" data-d="1" aria-label="Next message" ${m === D.at(-1) ? 'disabled' : ''}>›</button>${speaker(n) ? ' · ' + esc(speaker(n)) : ''}</p><h1>${esc(m.title)}</h1></div><div class="ovb"><button class="primary" data-a="pray">Pray over this message</button><button data-a="today">Today’s portion</button></div></div>
<h2>What I want to keep</h2><div class="ed rvt" contenteditable="true" spellcheck="true" data-rv="${n}" role="textbox" aria-multiline="true" aria-label="What I want to keep from this message" data-ph="In a sentence or two, what do you want to carry into your living?">${rv(n).take}</div>
<h2>Major points</h2>${
    tk.length
      ? tk
          .map(
            g =>
              `<div class="tg"><button class="tgh" data-go="${g.id}"><b>${esc(path(g.id) || 'General')}</b><span>${esc(path(g.id) ? trimRefs(P.get(g.id).t) : 'General notes')}</span></button>${g.items
                .filter(i => !i.head)
                .map(
                  i =>
                    `<div class="ti ${i.mine ? 'me' : ''}"><button class="loc" data-go="${i.id}" title="Open in the outline">${esc(path(i.id) || 'General')}</button><div>${i.h}</div><button class="hid" data-a="rvhide" data-k="${esc(i.key)}" aria-label="Leave this out" title="Leave this out">×</button></div>`,
                )
                .join('')}</div>`,
          )
          .join('')
      : `<p class="quiet">Nothing is marked in this message yet, so here are its main points. Text you bold, highlight or star will take their place.</p>${m.points
          .filter(p => !p.lv)
          .map(
            p =>
              `<div class="tg"><button class="tgh" data-go="${p.id}"><b>${esc(p.l)}</b><span>${esc(trimRefs(p.t))}</span></button></div>`,
          )
          .join('')}`
  }
<h2>Key verses</h2>${show.map(({ key }) => `<div class="kv"><button class="st ${S.keep[key] ? 'on' : ''}" data-a="rvkeep" data-k="${esc(key)}" aria-pressed="${!!S.keep[key]}" title="${S.keep[key] ? 'Chosen as a key verse' : 'Choose as a key verse'}" aria-label="Key verse">${S.keep[key] ? '★' : '☆'}</button><div><b class="r">${esc(vRef(key))}</b>${bibBtn(vRef(key))} ${key.startsWith('x:') ? esc(vText(key)) : `<span data-key="${key}">${paint(key)}</span>`}</div><button class="hid" data-a="rvhide" data-k="${esc(key)}" aria-label="Leave this out" title="Leave this out">×</button></div>`).join('')}${kv.length > 6 ? `<button class="quiet" data-a="rvall">${allV ? 'Show fewer' : `Show all ${kv.length}`}</button>` : ''}
<h2>Prayers</h2>${pr.map(prayerRow).join('')}<form class="bar prf"><input placeholder="Lord, …" aria-label="Write a prayer"><button>Add prayer</button></form>
${ql.length ? `<h2>Study questions</h2><p><button data-a="rvq" class="lnk">${ql.filter(q => q.done).length} of ${ql.length} finished</button></p>` : ''}${Object.keys(S.hide).some(k => +k.split(/[.~|]/)[0] === n || k.startsWith('x:')) ? '<p><button class="quiet" data-a="rvback">Bring back everything left out</button></p>' : ''}`;
}
const prayerRow = p =>
  `<div class="prr"><div>${p.h}</div><button class="loc" ${p.q ? `data-oq="${p.q}"` : p.go ? `data-go="${p.go}"` : 'disabled'}>${esc(p.k)}</button>${p.pid ? `<button class="hid" data-a="prdel" data-k="${p.pid}" aria-label="Delete prayer" title="Delete">×</button>` : ''}</div>`;
function addPrayer(text, n, key) {
  text = text.trim();
  if (!text) return;
  S.prayers.push({
    id: 'p' + Date.now().toString(36) + S.prayers.length,
    m: n,
    key: key || '',
    text,
    d: stamp(),
  });
  save();
}

/* one thing at a time, large and quiet */
let deck = null;
const cardsOf = n => {
  const v = keyVerses(n)
      .slice(0, 8)
      .map(o => ({ m: n, key: o.key })),
    t = takeaways(n)
      .flatMap(g => g.items)
      .filter(i => !v.some(x => vHome(x.key) === i.id))
      .slice(0, 5)
      .map(i => ({ m: n, key: i.id, h: i.h, mine: i.mine }));
  return [...v, ...t].sort((a, b) => keyRank(vHome(a.key) || String(n)) - keyRank(vHome(b.key) || String(n)));
};
function todays() {
  // five from every message with notes: the ones you have gone longest without seeing
  const d = stamp(),
    all = D.filter(m => idsOf(m.n).some(touched)).flatMap(m => cardsOf(m.n)),
    by = new Map(all.map(c => [c.m + '/' + c.key, c]));
  if (S.today?.d === d) {
    const l = S.today.keys.map(k => by.get(k)).filter(Boolean);
    if (l.length) return l;
  }
  const mix = s => {
      let h = 7;
      for (const c of d + s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      return h;
    },
    l = [...by]
      .sort((a, b) => (S.seen[a[1].key] || '').localeCompare(S.seen[b[1].key] || '') || mix(a[0]) - mix(b[0]))
      .slice(0, 5);
  S.today = { d, keys: l.map(x => x[0]) };
  save();
  return l.map(x => x[1]);
}
function phrases(h) {
  const l = [];
  for (const x of h.replace(/([,;:.!?][”’]?)\s+/g, '$1\n').split('\n')) {
    const w = plain(x).split(' ').length;
    if (l.length && (w < 3 || plain(l.at(-1)).split(' ').length < 3)) l[l.length - 1] += ' ' + x;
    else l.push(x);
  }
  return l.map(x => `<span>${x}</span>`).join('');
}
function pray(cards, name) {
  if (!cards.length) return toast('Nothing to pray over yet. Mark or quote a few verses first.');
  deck = { cards, name, i: 0 };
  drawPray();
  if (!$('#pray').open) $('#pray').showModal();
  $('#pray .pc').focus();
}
function drawPray() {
  const { cards, i, name } = deck,
    d = $('#pray');
  if (i >= cards.length) {
    const n = cards[0].m,
      one = cards.every(c => c.m === n);
    d.innerHTML = `<div class="ptop"><span class="quiet">${esc(name)}</span><button data-p="x">Close</button></div><div class="pc" tabindex="-1"><div class="pv1"><span>Amen.</span></div>${one && plain(rv(n).take) ? `<div class="pctx"><b>What I want to keep</b><div>${rv(n).take}</div></div>` : ''}</div><div class="pbot"><button data-p="-1">Back</button><span></span><button class="primary" data-p="x">Finish</button></div>`;
    return;
  }
  const c = cards[i],
    v = /^x:|~/.test(c.key),
    home = v ? vHome(c.key) : c.key,
    p = home && P.get(home),
    note = home && S.notes[home];
  S.seen[c.key] = stamp();
  save();
  d.innerHTML = `<div class="ptop"><span class="quiet">${esc(name)}</span><span class="quiet">${i + 1} of ${cards.length}</span><button data-p="x">Close</button></div>
<div class="pc" tabindex="-1"><div class="pv1">${v ? phrases(c.key.startsWith('x:') ? esc(vText(c.key)) : pieceHTML(c.key, 0, vText(c.key).length)) : `<span>${c.h}</span>`}</div><p class="pref">${esc(v ? vRef(c.key) : (c.mine ? 'My note, ' : '') + label(c.key))}${v ? bibBtn(vRef(c.key)) : ''}</p>
${v && p ? `<div class="pctx"><b>${esc(label(home))}</b><div>${esc(path(home) ? trimRefs(p.t) : p.m.title)}</div></div>` : ''}${note && path(home) ? `<div class="pctx"><b>My note</b><div class="mine">${S.notes[home]}</div></div>` : ''}
<textarea rows="2" placeholder="Turn it into a prayer, if you like. It’s saved with this message." aria-label="Your prayer"></textarea></div>
<div class="pbot"><button data-p="-1" ${i ? '' : 'disabled'}>Back</button><span class="quiet">← →</span><button class="primary" data-p="1">Next</button></div>`;
}
function stepPray(s) {
  const t = $('#pray textarea'),
    c = deck.cards[deck.i];
  if (t?.value.trim()) {
    addPrayer(t.value, c.m, c.key);
    t.value = '';
  }
  if (s === 'x') {
    $('#pray').close();
    return;
  }
  const i = deck.i + +s;
  if (i < 0 || i > deck.cards.length) return;
  deck.i = i;
  drawPray();
  $('#pray .pc').focus();
  $('#pray').scrollTop = 0;
}
$('#pray').addEventListener('click', e => {
  const b = e.target.closest('[data-p]');
  if (b) stepPray(b.dataset.p);
});
$('#pray').addEventListener('keydown', e => {
  const typing = e.target.matches('textarea');
  if (!typing && (e.key === 'ArrowRight' || e.key === ' ')) {
    if (e.target.matches('button') && e.key === ' ') return;
    e.preventDefault();
    stepPray(1);
  } else if (!typing && e.key === 'ArrowLeft') {
    e.preventDefault();
    stepPray(-1);
  }
});
$('#pray').addEventListener('cancel', e => {
  e.preventDefault();
  stepPray('x');
});
$('#pray').addEventListener('close', () => {
  deck = null;
  if (S.ui.view === 'index') draw();
});

/* ---------- choosing a point beside your answer ---------- */
let srcSel = null,
  srcIds = [];
const spOf = id => $(`#srcl .sp[data-id="${id}"]`);
function selSrc(id, show) {
  $$('#srcl .sp.sel').forEach(x => x.classList.remove('sel'));
  srcSel = id;
  const r = spOf(id);
  if (!r) return;
  r.classList.add('sel');
  if (show) {
    const b = r.getBoundingClientRect(),
      w = $('.src').getBoundingClientRect(),
      top = w.top + $('.srch').offsetHeight + 8;
    if (b.top < top || b.bottom > w.bottom - 20) $('.src').scrollTop += b.top - top;
  }
}
function stepSrc(d) {
  // down through the points, and the verses of any point that shows them
  if (G.wide) return wideQ(false);
  const line = srcIds.flatMap(id => [
      id,
      ...(srcOpen.has(id) ? P.get(id).v.map((_, i) => id + '~' + i) : []),
    ]),
    k = line[line.indexOf(wholeV() || srcSel) + d];
  if (!k) return;
  clearTray();
  hideFloat();
  if (!k.includes('~')) return selSrc(k, true);
  selSrc(k.split('~')[0]);
  pickVerse(k).scrollIntoView({ block: 'nearest' });
}
function markUsed() {
  const a = curQ()?.answer || '';
  $$('#srcl .sp').forEach(r =>
    r.classList.toggle(
      'used',
      a.includes(`data-ref="${r.dataset.id}"`) || a.includes(`data-ref="${r.dataset.id}~`),
    ),
  );
}
function quoteSrc(how, id = srcSel) {
  // the selected point, your note on it, or both together
  if (G.wide) {
    wideQ(false);
    return toast('Choose a point on the right, then quote it.');
  }
  if (!id) return toast('Choose a point on the right first.');
  if (how === 'note' && !S.notes[id]) return toast(`You have no note on ${label(id)}.`);
  const note = S.notes[id] && how !== 'point';
  insertAnswer((how === 'note' ? '' : quote(id)) + (note ? quoteNote(id) : ''));
  selSrc(id);
  markUsed();
  $('#toast').firstChild.data =
    how === 'note'
      ? `Your note on ${label(id)} added.`
      : note
        ? `${label(id)} and your note added.`
        : `${label(id)} added.`;
}
function wideQ(on = !G.wide) {
  G.wide = on;
  saveLib();
  const v = $('.qv');
  if (!v) return;
  v.classList.toggle('wide', on);
  $('#wideb').outerHTML = wideBtn();
  if (!on && srcSel) selSrc(srcSel, true);
}
const wideBtn = () =>
  `<button id="wideb" class="quiet" data-a="wide" aria-pressed="${!!G.wide}" title="${keyHint('wide')}"><svg viewBox="0 0 18 18" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="2" y="3" width="14" height="12" rx="2.5"/><path d="M11 3v12"/></svg>${PHONE ? 'Add from outline' : G.wide ? 'Show outline' : 'Hide outline'}</button>`;
function ovGo(n) {
  S.ui.msg = n;
  allV = false;
  save();
  drawNav();
  drawIx();
  main.scrollTop = 0;
}
document.addEventListener('change', e => {
  if (e.target.id === 'ovm') ovGo(+e.target.value);
});

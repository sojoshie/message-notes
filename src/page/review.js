/* ---------- Review: what to keep from each message ---------- */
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

/* the lines you have written, read once and kept until something changes */
let LN = null;
function myLines() {
  if (LN) return LN;
  LN = [];
  const put = (h, w) => {
    const seen = new Set();
    for (const l of linesFromHTML(h))
      if (!seen.has(l.t)) {
        seen.add(l.t);
        LN.push({ ...w, h: l.h, t: l.t });
      }
  };
  for (const id of ORDER) if (S.notes[id]) put(S.notes[id], { m: P.get(id).m.n, go: id, k: label(id) });
  for (const q of S.questions)
    if (q.answer)
      put(q.answer.replace(/<blockquote>.*?<\/blockquote>/gs, ''), { m: q.msg, q: q.id, k: qName(q) });
  LN.sort((a, b) => a.m - b.m);
  return LN;
}
const outKey = (l, kind) => `${l.go || l.m}|${kind}|${sq(l.t).slice(0, 40)}`, // remembers a line you left out
  linesThat = (test, kind) => myLines().filter(l => test(l.t) && !S.hide[outKey(l, kind)]);
function prayers() {
  // lines spoken to the Lord, and prayers written while praying
  const out = linesThat(isPrayer, 'pr').map(l => ({ ...l, kind: prayerKind(l.t), out: outKey(l, 'pr') }));
  for (const p of S.prayers)
    out.push({
      m: p.m,
      pid: p.id,
      go: p.key && !p.key.startsWith('x:') && P.has(p.key.split('~')[0]) ? p.key.split('~')[0] : '',
      k: p.key ? vRefSafe(p.key) : 'Prayer',
      h: esc(p.text).replace(/\n/g, '<br>'),
      t: p.text,
      kind: prayerKind(p.text),
    });
  return out.sort((a, b) => a.m - b.m);
}
const vRefSafe = k =>
  k.startsWith('x:')
    ? k.slice(2)
    : k.includes('~')
      ? blockText(k) == null
        ? 'Prayer'
        : vRef(k)
      : P.has(k)
        ? label(k)
        : 'Prayer';
const walks = () => linesThat(isWalk, 'wk').filter(l => !isPrayer(l.t)),
  asks = () => linesThat(isAsk, 'qs'),
  bookLines = () => {
    // ministry books named in your notes, and hymns and books named in the outline
    const by = new Map(),
      add = (b, w) => (by.has(b) ? by.get(b).push(w) : by.set(b, [w]));
    for (const l of myLines()) for (const b of booksIn(l.t)) add(b.b, { ...l, mark: b.t });
    for (const id of ORDER)
      for (const b of booksIn(P.get(id).t))
        add(b.b, {
          m: P.get(id).m.n,
          go: id,
          k: label(id),
          t: P.get(id).t,
          h: esc(trimRefs(P.get(id).t)),
          mark: b.t,
          outline: 1,
        });
    return new Map(
      [...by].sort((a, b) => a[0].replace(/^The /, '').localeCompare(b[0].replace(/^The /, ''))),
    );
  };

/* the parts of Review: [name, title, how many] */
const IX = {
  overview: ['This message', () => ''],
  group: ['Group study', () => ''],
  prayers: ['Prayers', () => prayers().length],
  walk: ['Daily walk', () => walks().length],
  asks: ['My questions', () => asks().length],
  speak: ['Speaking', () => S.talks.length],
  scripture: ['Scripture', () => ''],
  books: ['Ministry books', () => [...bookLines().values()].flat().length],
  notes: ['Notes', () => Object.keys(S.notes).length],
  tags: ['Tags', () => tagMap().size],
  highlights: ['Marks', () => Object.values(S.marks).reduce((n, l) => n + l.length, 0)],
  stars: ['Starred', () => Object.keys(S.stars).length],
};
let ixTab = 'overview',
  ixQ = '',
  ixTag = '',
  ixCol = '',
  ixKind = '',
  ixMsg = 0; // 0 shows every message
const oneMsg = () => ixTab === 'overview' || ixTab === 'group'; // parts that show a single message
function openIx(k) {
  ixTab = k;
  ixQ = '';
  ixKind = '';
  S.ui.view === 'index' ? (applyUI(), drawNav(), drawIndex()) : setView('index');
  main.scrollTop = 0;
  fadeIn([main.firstElementChild], 6);
}
function ixNav() {
  const row = k => {
    const c = IX[k][1](),
      key = keysFor(k === 'overview' ? 'v3' : 'ix' + k)[0];
    return `<button data-ix="${k}" class="${ixTab === k ? 'on' : ''}"><span>${IX[k][0]}</span><span class="cnt">${c || ''}</span><kbd>${key ? showKey(key) : ''}</kbd></button>`;
  };
  return `<div class="ixn">${['overview', 'group', 'prayers', 'walk', 'asks', 'speak'].map(row).join('')}<h3>Look up</h3>${['scripture', 'books', 'notes', 'tags', 'highlights', 'stars'].map(row).join('')}<h3>Messages</h3></div>${oneMsg() ? '' : `<button data-im="0" class="${ixMsg ? '' : 'on'}"><span class="n">•</span><span>All messages</span><span></span></button>`}`;
}
function drawIndex() {
  const only = ixMsg && !oneMsg() ? D.find(m => m.n === ixMsg) : null;
  main.innerHTML = `<div class="ix ${ixTab === 'group' ? 'gs' : ''}"><div class="bar ixbar">${Object.entries(
    IX,
  )
    .map(([k, [n]]) => `<button data-ix="${k}" aria-pressed="${ixTab === k}">${n}</button>`)
    .join(
      '',
    )}</div>${oneMsg() ? '' : `<div class="ixh"><div><h1>${IX[ixTab][0]}</h1>${only ? `<p class="quiet">Message ${only.n}. ${esc(only.title)} <button class="lnk" data-im="0">Show all messages</button></p>` : ''}</div>${ixTab === 'speak' ? '' : `<input id="ixq" type="search" placeholder="${ixTab === 'scripture' ? 'Filter, such as Eph. 1' : 'Filter'}" value="${esc(ixQ)}" aria-label="Filter">`}</div>`}<div id="ixb"></div></div>`;
  drawIx();
}
const hereM = x => !ixMsg || x.m === ixMsg;
function byMsg(l, f) {
  // each message’s title beside its lines
  return D.map(m => {
    const x = l.filter(i => i.m === m.n);
    return x.length
      ? `<section class="grp"><h2><span class="quiet">Message ${m.n}</span>${esc(m.title)}</h2><div>${x.map(f).join('')}</div></section>`
      : '';
  }).join('');
}
const pills = (l, now = ixKind) =>
  `<div class="bar pills">${l.map(([k, n, c]) => `<button data-kind="${k}" aria-pressed="${now === k}">${n}${c == null ? '' : ` <span class="cnt">${c}</span>`}</button>`).join('')}</div>`;
const locBtn = (l, full) =>
    `<button class="loc" ${l.q ? `data-oq="${l.q}"` : l.go ? `data-go="${l.go}"` : 'disabled'} title="${l.q ? 'Open the question' : l.go ? 'Open in the outline' : ''}">${esc(full ? l.k : l.k.replace(/^Msg \d+ · /, '').replace('general', 'General'))}</button>`,
  outBtn = (k, what) =>
    `<button class="hid" data-a="rvhide" data-k="${esc(k)}" aria-label="${what}" title="${what}">×</button>`;
const prayerRow = p =>
  `<div class="prr"><div>${p.h}</div>${locBtn(p)}${p.pid ? `<button class="hid" data-a="prdel" data-k="${p.pid}" aria-label="Delete prayer" title="Delete">×</button>` : outBtn(p.out, 'Not a prayer')}</div>`;

const PRK = { thank: 'Praise and thanks', ask: 'Asking', confess: 'Confessing' };
function prayersView(q) {
  const all = prayers().filter(hereM),
    l = all.filter(p => (!ixKind || p.kind === ixKind) && (!q || p.t.toLowerCase().includes(q)));
  return `${pills([['', 'All', all.length], ...Object.entries(PRK).map(([k, n]) => [k, n, all.filter(p => p.kind === k).length])])}
<div class="lead"><button class="primary" data-a="praythese" ${l.length ? '' : 'disabled'}>Pray through ${ixKind || q || ixMsg ? 'these' : 'them'}</button><form class="prf"><input placeholder="Lord, …" aria-label="Write a prayer for Message ${ixMsg || S.ui.msg}"><button>Add to Message ${ixMsg || S.ui.msg}</button></form></div>${
    byMsg(l, prayerRow) ||
    `<p class="empty">${all.length ? 'No prayers match.' : 'Lines in your notes that speak to the Lord are gathered here: thanking, praising, asking and confessing. Add #prayer to a line to include it yourself.'}</p>`
  }`;
}

/* ---------- daily walk: things the messages ask of us, and the few you choose to practice ---------- */
const week = () =>
  [6, 5, 4, 3, 2, 1, 0].map(i => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    return stamp(d);
  });
const walkOn = l => Object.entries(S.walk).find(([, w]) => w.text === l.t && !w.end);
function walkCard([id, w]) {
  const today = stamp(),
    on = w.days.includes(today);
  return `<article class="wk" data-wid="${id}"><p class="wt">${esc(w.text)}</p><label><span>When and where</span><input data-plan value="${esc(w.plan)}" placeholder="Such as: on the way to work"></label>
<div class="wd" aria-label="Last seven days">${week()
    .map(
      d =>
        `<i class="${w.days.includes(d) ? 'did' : ''} ${d === today ? 'now' : ''}" title="${d}">${'SMTWTFS'[new Date(d + 'T12:00').getDay()]}</i>`,
    )
    .join(
      '',
    )}<button data-a="wkdid" class="${on ? 'on' : 'primary'}" aria-pressed="${on}">${on ? '✓ Done today' : 'I did this today'}</button></div>
<div class="wo">${locBtn({ go: w.go, k: w.go ? label(w.go) : `Msg ${w.m}` }, 1)}<span></span><button data-a="wkpray">Pray</button><button data-a="wkend">Finish</button><button data-a="wkdel">Remove</button></div></article>`;
}
const walkRow = l => {
  const on = walkOn(l);
  return `<div class="prr"><div>${l.h}</div>${locBtn(l)}<button class="add ${on ? 'on' : ''}" data-a="wkadd" data-t="${esc(l.t)}" data-w="${l.go || ''}" data-n="${l.m}" ${on ? 'disabled' : ''}>${on ? 'Practicing' : 'Practice this'}</button>${l.outline ? '<span></span>' : outBtn(outKey(l, 'wk'), 'Not something to do')}</div>`;
};
let walkMore = false;
function walkView(q) {
  const hit = l => hereM(l) && (!q || l.t.toLowerCase().includes(q)),
    mine = walks().filter(hit),
    act = Object.entries(S.walk).filter(([, w]) => !w.end),
    done = Object.entries(S.walk).filter(([, w]) => w.end),
    out = ORDER.filter(id => path(id) && NEED.test(trimRefs(P.get(id).t)))
      .map(id => ({
        m: P.get(id).m.n,
        go: id,
        k: label(id),
        t: trimRefs(P.get(id).t),
        h: esc(trimRefs(P.get(id).t)),
        outline: 1,
      }))
      .filter(hit);
  return `<h2 class="big">What I’m practicing</h2>${act.length ? `<div class="wks">${act.map(walkCard).join('')}</div>` : '<p class="empty">Choose one or two things from the list below. Say when and where you’ll do it, then check it off each day.</p>'}${
    done.length
      ? `<p class="quiet">Finished: ${done.map(([id, w]) => `<button class="lnk" data-a="wkagain" data-k="${id}" title="Practice it again">${esc(w.text.length > 60 ? w.text.slice(0, 58) + '…' : w.text)}</button>`).join(', ')}</p>`
      : ''
  }
<h2 class="big">From my notes</h2>${byMsg(mine, walkRow) || '<p class="empty">Lines that tell you to do something, such as “Exercise our spirit” or “We need to…”, are gathered here. Add #practice to a line to include it yourself.</p>'}
${out.length ? `<h2 class="big">From the outline <button class="lnk" data-a="wkmore">${walkMore ? 'Hide' : `Show ${out.length}`}</button></h2>${walkMore ? byMsg(out, walkRow) : ''}` : ''}`;
}
function walkAdd(text, m, go) {
  const id = 'w' + Date.now().toString(36);
  S.walk[id] = { m, go, text, plan: '', days: [], d: stamp(), end: '' };
  save();
  drawIx();
  main.scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
  $(`[data-wid="${id}"] input`)?.focus({ preventScroll: true });
}

/* ---------- my questions ---------- */
const askHTML = l => {
  // the question itself stands out from the words around it
  let h = '',
    at = 0;
  for (const { s, e } of askSpans(l.t)) {
    h += esc(l.t.slice(at, s)) + `<mark class="qm">${esc(l.t.slice(s, e))}</mark>`;
    at = e;
  }
  return h + esc(l.t.slice(at));
};
function asksView(q) {
  const all = asks()
      .filter(hereM)
      .map(l => ({ ...l, kind: asksIn(l.t).some(x => askKind(x) === 'self') ? 'self' : 'find' })),
    l = all.filter(x => (!ixKind || x.kind === ixKind) && (!q || x.t.toLowerCase().includes(q)));
  return (
    pills([
      ['', 'All', all.length],
      ['find', 'To find out', all.filter(x => x.kind === 'find').length],
      ['self', 'To ask myself', all.filter(x => x.kind === 'self').length],
    ]) +
    (byMsg(l, x => {
      const t = asksIn(x.t).join(' ') || x.t,
        has = S.questions.find(y => y.text === t);
      return `<div class="prr"><div>${askHTML(x)}</div>${locBtn(x)}<button class="add" ${has ? `data-oq="${has.id}"` : `data-a="askadd" data-t="${esc(t)}" data-w="${x.go || ''}" data-n="${x.m}"`}>${has ? (plain(has.answer) ? 'See my answer' : 'Open') : 'Answer it'}</button>${outBtn(outKey(x, 'qs'), 'Leave this out')}</div>`;
    }) ||
      `<p class="empty">${all.length ? 'No questions match.' : 'Questions you write in your notes are gathered here, so you can come back and answer them.'}</p>`)
  );
}
function askAdd(text, m, go) {
  const q = newQ(text, m);
  if (go) q.links = [go];
  S.questions.push(q);
  save();
  openQ(q);
  caretEnd($('.ans', qaOf(q.id)));
}

/* ---------- ministry books ---------- */
function booksView(q) {
  const l = [...bookLines()]
    .map(([b, x]) => [b, x.filter(i => hereM(i) && (!q || (b + ' ' + i.t).toLowerCase().includes(q)))])
    .filter(x => x[1].length);
  const line = w => {
    const i = w.t.indexOf(w.mark);
    return i < 0
      ? w.h
      : `${esc(w.t.slice(0, i))}<mark class="bm">${esc(w.mark)}</mark>${esc(w.t.slice(i + w.mark.length))}`;
  };
  return (
    l
      .map(
        ([b, x]) =>
          `<section class="grp"><h2>${esc(b)}<span class="quiet">${x.length === 1 ? 'Named once' : `Named ${x.length} times`}</span></h2><div>${x.map(w => `<div class="prr ${w.outline ? 'ol2' : ''}"><div>${line(w)}</div>${locBtn(w, 1)}<span></span></div>`).join('')}</div></section>`,
      )
      .join('') ||
    `<p class="empty">Books you mention are gathered here, such as “LS of Genesis msg. 5”, “CWWN vol. 12” or “The Economy of God ch. 4”.</p>`
  );
}

/* ---------- look up ---------- */
const NOTEK = {
  prayer: ['Prayers', isPrayer],
  walk: ['To practice', t => isWalk(t) && !isPrayer(t)],
  ask: ['Questions', isAsk],
  book: ['Ministry books', t => booksIn(t).length > 0],
};
function notesView(q, group, hit) {
  const f = NOTEK[ixKind]?.[1],
    ids = ORDER.filter(noted).filter(i => !ixMsg || P.get(i).m.n === ixMsg),
    has = (id, t) => linesFromHTML(S.notes[id]).some(l => t(l.t));
  return (
    pills([
      ['', 'All'],
      ...Object.entries(NOTEK).map(([k, [n, t]]) => [
        k,
        `<i class="k-${k}"></i>${n}`,
        ids.filter(i => has(i, t)).length,
      ]),
    ]) +
    (group(
      ids.filter(i => hit(i) && (!f || has(i, f))),
      i => card(i),
    ) ||
      `<p class="empty">${ids.length ? 'No notes match.' : 'Notes you write on any point are collected here.'}</p>`)
  );
}
function marksView(q, group) {
  const keys = ORDER.flatMap(id => [id, ...P.get(id).v.map((_, i) => id + '~' + i)]).filter(k => S.marks[k]);
  const by = new Map();
  for (const k of keys)
    for (const x of [...S.marks[k]].sort((a, b) => a[0] - b[0])) {
      const t = blockText(k).slice(x[0], x[1]);
      if ((ixCol ? x[2] === ixCol : true) && (!q || t.toLowerCase().includes(q))) {
        const id = k.split('~')[0];
        if (!by.has(id)) by.set(id, []);
        by.get(id).push(
          `<div><span class="${CLS[x[2]]}">${esc(t)}</span>${k.includes('~') ? ` <span class="quiet">${esc(P.get(id).v[k.split('~')[1]][0])}</span>` : ''}</div>`,
        );
      }
    }
  return (
    `<div class="bar"><button data-col="" aria-pressed="${!ixCol}">All</button>${Object.keys(CNAME)
      .map(
        c =>
          `<button data-col="${c}" aria-pressed="${c === ixCol}"><span class="h${c}">${CNAME[c]}</span></button>`,
      )
      .join(
        '',
      )}<button data-col="U" aria-pressed="${ixCol === 'U'}">Underlined</button><button data-col="B" aria-pressed="${ixCol === 'B'}">Bold</button></div>` +
    (group(
      [...by.keys()],
      id =>
        `<div class="card"><button class="loc" data-go="${id}">${esc(label(id))}</button><div class="o" style="color:inherit">${by.get(id).join('')}</div></div>`,
    ) || '<p class="empty">No marks to show. Select outline text and choose a color.</p>')
  );
}
function scriptureView(q) {
  let h = '';
  const lr = looseRefs(q),
    ns = lr.length ? lr.map(r => normRef(r.r)) : [normRef(q)];
  let book = '',
    c = 0;
  for (const s of withMine()) {
    if (q && !ns.some(n => normRef(s.r).startsWith(n))) continue;
    if (s.book !== book) {
      book = s.book;
      h += `<h2>${esc(book)}</h2>`;
    }
    c++;
    h += `<div class="sref"><span><b>${esc(s.r)}</b>${bibBtn(s.r)}</span><div>${q && s.key ? `<div class="vline">${paint(s.key)}</div>` : ''}${s.at.map(([id, i]) => `<button data-go="${id}" data-k="${id}~${i}" class="${noted(id) ? 'noted' : ''}" title="${noted(id) ? 'You have notes here' : ''}">${esc(label(id))}</button>`).join('')}${s.mine.map(w => `<button class="noted" ${w.q ? `data-oq="${w.go}"` : `data-go="${w.go}"`}>${esc(w.t)}</button>`).join('')}</div></div>`;
  }
  return (
    `<p class="quiet">${c} passages, with every point that cites them. Bold means your own notes or answers.</p>` +
    h
  );
}
function drawIx() {
  const q = ixQ.toLowerCase().trim(),
    group = (ids, f) =>
      byMsg(
        ids.map(id => ({ m: P.get(id).m.n, id })),
        x => f(x.id),
      ),
    hit = id =>
      (!ixMsg || P.get(id).m.n === ixMsg) &&
      (!q || (P.get(id).t + ' ' + plain(S.notes[id] || '')).toLowerCase().includes(q));
  $('#ixb').innerHTML = {
    overview,
    group: groupView,
    prayers: () => prayersView(q),
    walk: () => walkView(q),
    asks: () => asksView(q),
    speak: () => speakView(),
    scripture: () => scriptureView(q),
    books: () => booksView(q),
    notes: () => notesView(q, group, hit),
    tags: () => tagsView(q),
    highlights: () => marksView(q, group),
    stars: () =>
      group(
        ORDER.filter(i => S.stars[i] && hit(i)),
        i => card(i),
      ) || '<p class="empty">No starred points to show. Star a point in the outline to keep it here.</p>',
  }[ixTab]();
  clkDraw();
  dimSoon();
}

/* ---------- one message at a glance ---------- */
function overview() {
  const m = D.find(x => x.n === S.ui.msg),
    n = m.n,
    tk = takeaways(n),
    kv = keyVerses(n),
    pr = prayersOf(n),
    ql = qsOf(n),
    wl = walks().filter(l => l.m === n),
    as = asks().filter(l => l.m === n),
    show = allV ? kv : kv.slice(0, 5),
    head = (id, items) =>
      `<div class="tg"><button class="tgh ${path(id) ? '' : 'gen'}" data-go="${id}">${path(id) ? `<b>${esc(path(id))}</b><span>${esc(trimRefs(P.get(id).t))}</span>` : '<span>General notes</span>'}</button>${items}</div>`;
  return `<div class="ovh"><div><p class="kick quiet"><select id="ovm" aria-label="Message">${D.map(x => `<option value="${x.n}" ${x.n === n ? 'selected' : ''}>Message ${x.n}</option>`).join('')}</select><button data-a="ovstep" data-d="-1" aria-label="Previous message" ${m === D[0] ? 'disabled' : ''}>‹</button><button data-a="ovstep" data-d="1" aria-label="Next message" ${m === D.at(-1) ? 'disabled' : ''}>›</button>${speaker(n) ? ' ' + esc(speaker(n)) : ''}</p><h1>${esc(m.title)}</h1></div><div class="ovb"><button class="primary" data-a="pray">Pray over this message</button><button data-a="today">Today’s portion</button><button data-a="talkmsg">Speak on it</button><button data-ix="group">Study together</button></div></div>
<div class="ovg"><div>
<h2>What I want to keep</h2><div class="ed rvt" contenteditable="true" spellcheck="true" data-rv="${n}" role="textbox" aria-multiline="true" aria-label="What I want to keep from this message" data-ph="In a sentence or two, what do you want to carry into your living?">${rv(n).take}</div>
<h2>Major points</h2>${
    tk.length
      ? tk
          .map(g =>
            head(
              g.id,
              g.items
                .filter(i => !i.head)
                .map(
                  i =>
                    `<div class="ti ${i.mine ? 'me' : ''}"><button class="loc" data-go="${i.id}" title="Open in the outline">${i.id === g.id ? '<span aria-label="Open">↗</span>' : esc(path(i.id).split('.').slice(1).join('.') || path(i.id))}</button><div>${i.h}</div>${outBtn(i.key, 'Leave this out')}</div>`,
                )
                .join(''),
            ),
          )
          .join('')
      : `<p class="quiet">Nothing is marked in this message yet, so here are its main points. Text you bold, highlight or star will take their place.</p>${m.points
          .filter(p => !p.lv)
          .map(p => head(p.id, ''))
          .join('')}`
  }</div><div>
<h2>Key verses</h2>${show.map(({ key }) => `<div class="kv"><button class="st ${S.keep[key] ? 'on' : ''}" data-a="rvkeep" data-k="${esc(key)}" aria-pressed="${!!S.keep[key]}" title="${S.keep[key] ? 'Chosen as a key verse' : 'Choose as a key verse'}" aria-label="Key verse">${S.keep[key] ? '★' : '☆'}</button><div><b class="r">${esc(vRef(key))}</b> ${key.startsWith('x:') ? esc(vText(key)) : `<span data-key="${key}">${paint(key)}</span>`}${bibBtn(vRef(key))}</div>${outBtn(key, 'Leave this out')}</div>`).join('')}${kv.length > 5 ? `<button class="lnk" data-a="rvall">${allV ? 'Show fewer' : `Show all ${kv.length}`}</button>` : ''}
<h2>Prayers</h2>${pr.slice(0, 6).map(prayerRow).join('')}${pr.length > 6 ? `<button class="lnk" data-ixm="prayers">See all ${pr.length}</button>` : ''}<form class="bar prf"><input placeholder="Lord, …" aria-label="Write a prayer"><button>Add prayer</button></form>
${wl.length ? `<h2>To practice</h2>${wl.slice(0, 4).map(walkRow).join('')}<button class="lnk" data-ixm="walk">${wl.length > 4 ? `See all ${wl.length}` : 'Open Daily walk'}</button>` : ''}
${
  as.length
    ? `<h2>My questions</h2>${as
        .slice(0, 4)
        .map(x => `<div class="prr"><div>${askHTML(x)}</div>${locBtn(x)}<span></span></div>`)
        .join(
          '',
        )}<button class="lnk" data-ixm="asks">${as.length > 4 ? `See all ${as.length}` : 'Open My questions'}</button>`
    : ''
}
${ql.length ? `<h2>Study questions</h2><p><button data-a="rvq" class="lnk">${ql.filter(q => q.done).length} of ${ql.length} finished</button></p>` : ''}${Object.keys(S.hide).some(k => +k.split(/[.~|]/)[0] === n || k.startsWith('x:')) ? '<p><button class="quiet" data-a="rvback">Bring back everything left out</button></p>' : ''}</div></div>`;
}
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
function ovGo(n) {
  S.ui.msg = n;
  allV = false;
  save();
  drawNav();
  drawIx();
  main.scrollTop = 0;
  fadeIn([$('#ixb')], 6);
}
document.addEventListener('change', e => {
  if (e.target.id === 'ovm') ovGo(+e.target.value);
});
function ixClick(b) {
  // buttons that belong to Review; true when one was handled
  if (speakClick(b) || groupClick(b)) return true;
  const d = b.dataset,
    wid = b.closest('[data-wid]')?.dataset.wid,
    w = wid && S.walk[wid],
    again = () => {
      save();
      drawIx();
      return true;
    };
  if (d.ix) return (openIx(d.ix), true);
  if (d.ixm) {
    ixMsg = S.ui.msg;
    return (openIx(d.ixm), true);
  }
  if (d.im != null) {
    ixMsg = +d.im;
    if (ixMsg) S.ui.msg = ixMsg;
    drawNav();
    drawIndex();
    main.scrollTop = 0;
    fadeIn([$('#ixb')], 6);
    return true;
  }
  if (d.kind != null) {
    ixKind = d.kind;
    drawIx();
    fadeIn($$('#ixb > :not(.pills,.lead)'), 4);
    return true;
  }
  switch (d.a) {
    case 'praythese': {
      const q = ixQ.toLowerCase().trim();
      pray(
        prayers()
          .filter(p => hereM(p) && (!ixKind || p.kind === ixKind) && (!q || p.t.toLowerCase().includes(q)))
          .map(prayerCard),
        ixKind ? PRK[ixKind] : 'My prayers',
      );
      return true;
    }
    case 'wkadd':
      return (walkAdd(d.t, +d.n, d.w), true);
    case 'wkmore':
      walkMore = !walkMore;
      drawIx();
      return true;
    case 'wkdid': {
      const t = stamp();
      w.days = w.days.includes(t) ? w.days.filter(x => x !== t) : [...w.days, t].slice(-400);
      return again();
    }
    case 'wkend':
      w.end = stamp();
      toast('Finished. It’s kept in the list below.', 'Undo', () => {
        w.end = '';
        again();
      });
      return again();
    case 'wkagain':
      S.walk[d.k].end = '';
      return again();
    case 'wkdel':
      delete S.walk[wid];
      toast('Removed.', 'Undo', () => {
        S.walk[wid] = w;
        again();
      });
      return again();
    case 'wkpray':
      return (pray([walkPray(w)], 'Daily walk'), true);
    case 'askadd':
      return (askAdd(d.t, +d.n, d.w), true);
  }
  return false;
}
document.addEventListener('input', e => {
  if (!e.target.matches?.('[data-plan]')) return;
  S.walk[e.target.closest('[data-wid]').dataset.wid].plan = e.target.value;
  save();
});

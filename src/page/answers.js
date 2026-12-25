/* ---------- answers: a short version to speak, points and verses in their own colors, the outline that follows the
   question you are on, and a check of what an answer still needs ---------- */
const stopOf = q => {
  const { stops, rest } = studyOf(q.msg);
  return [...stops, ...rest].find(s => s.mine === q);
};

/* ---------- the short version ---------- */
const sayHTML = o => {
  const point = p => {
    const ref = p.r && asRef(p.r) ? ` (${verseRef(asRef(p.r))})` : '';
    return p.more ? `<li><b>${esc(p.t)}</b>${ref} ${esc(p.more)}</li>` : `<li>${esc(p.t)}${ref}</li>`;
  };
  return [
    `<div><b>${esc(o.one)}</b></div>`,
    o.pts.length ? `<ul>${o.pts.map(point).join('')}</ul>` : '',
    ...[o.end, o.me].map(x => (x ? `<div>${esc(x)}</div>` : '')),
  ].join('');
};
const readSay = o =>
  gStr(o?.one)
    ? {
        one: o.one,
        pts: (Array.isArray(o.pts) ? o.pts : [])
          .map(p => ({ t: gStr(p?.t), r: gStr(p?.r), more: gStr(p?.more) }))
          .filter(p => p.t)
          .slice(0, 8),
        end: gStr(o.end),
        me: gStr(o.me),
      }
    : null;
function draftSay(q) {
  // your own lines from the answer, each with the verse beside it. Nothing in the answer changes
  const lines = linesFromHTML(q.answer).map(l => ({
      quote: /^[“"]/.test(l.t),
      r: findRefs(l.t)[0]?.r || '',
      t: l.t
        .replace(/\(?(?:my note, )?Msg \d+ · (?:general|[IVX]+(?:\.\w+)*)\)?/g, '')
        .replace(/\(\s*(?:[1-3] )?[A-Z][\w. ]*\d+:[\d:,; -]+\)/g, '')
        .replace(/^(?:[-–•*→\s]|\d+[.)]\s)+|\(\s*\)|[\s,;]+$/g, '')
        .replace(/\s+/g, ' ')
        .trim(),
    })),
    about = new Set(words(q.text)),
    near = l => new Set(words(l.t).filter(w => about.has(w))).size,
    beside = i =>
      lines[i].r || (lines[i - 1]?.quote && lines[i - 1].r) || (lines[i + 1]?.quote && lines[i + 1].r) || '',
    own = lines
      .map((l, i) => ({ ...l, i, r: beside(i) }))
      .filter(
        l =>
          !l.quote &&
          l.t.split(' ').length > 3 &&
          l.t.split(' ').length < 34 &&
          !/[“”]/.test(l.t) &&
          !/[?:]$/.test(l.t),
      ),
    point = [...q.answer.matchAll(/data-ref="([^"~]+)"/g)].map(m => m[1]).filter(i => P.has(i) && path(i)),
    me = own.find(l => isPrayer(l.t)),
    mine = own.filter(l => !isPrayer(l.t)),
    best = [...mine].sort((a, b) => near(b) + (b.r ? 1 : 0) - near(a) - (a.r ? 1 : 0) || a.i - b.i),
    one = point[0] ? gist(point[0]) : best[0]?.t;
  if (!one) return null;
  // enough for about a minute: your own lines first, then points you quoted
  const pts = [];
  let left = 125 - wordsIn(`${one} ${me?.t || ''}`);
  const quoted = [...new Set(point)].map(i => ({ i: 1e6, t: gist(i), r: bareRef(P.get(i).v[0]?.[0] || '') }));
  for (const l of [...best, ...quoted]) {
    if (left < 8 || pts.length > 7) break;
    if ([one, ...pts.map(p => p.t)].some(t => alike(l.t, t) >= 0.6)) continue;
    pts.push(l);
    left -= wordsIn(l.t) + (l.r ? 3 : 0);
  }
  pts.sort((a, b) => a.i - b.i);
  return { one, pts: pts.map(({ t, r }) => ({ t, r })), me: me?.t || '' };
}
const wordsIn = t => t.split(/\s+/).filter(Boolean).length;
const sayHide = q => 'say|' + q.id,
  sayFor = q => stopOf(q)?.say || null,
  sayShown = q => G.answers && !S.hide[sayHide(q)], // suggestions are off until you turn them on
  sayOf = q => {
    // what to speak from: your short version, or the one suggested
    const s = !q.say && sayShown(q) && sayFor(q);
    return q.say || (s ? sayHTML(s) : '');
  };
function sayTime(h) {
  // at an easy pace of 130 words a minute. A reference takes about three words to say
  const n = wordsIn(
      plain(h.replace(/<a [^>]*>.*?<\/a>/g, ' one two three ').replace(/<\/(?:div|li)>|<br>/g, ' ')).replace(
        /[()]/g,
        ' ',
      ),
    ),
    s = Math.max(5, Math.round((n / 130) * 12) * 5);
  if (s >= 50 && s <= 70) return 'About 1 minute';
  const min = Math.floor(s / 60);
  return `About ${[min && many(min, 'minute'), s % 60 && `${s % 60} seconds`].filter(Boolean).join(' ')}. Aim for 1 minute.`;
}
const sayTick = ed => {
  const t = ed.parentElement.querySelector('.sayh .quiet');
  if (t) t.textContent = sayTime(ed.innerHTML);
};
function sayBlock(q) {
  const head = (h, more = '') =>
    `<div class="sayh"><b>To speak</b><span class="quiet">${h ? sayTime(h) : ''}</span>${more}</div>`;
  if (q.say)
    return `<div class="say">${head(q.say)}<div class="ed sayt" contenteditable="true" spellcheck="true" data-ed="say" data-ph="Say it in one sentence. Then a few points, each with a verse." role="textbox" aria-multiline="true" aria-label="Short version to speak: ${esc(q.text)}">${q.say}</div></div>`;
  const s = sayFor(q);
  if (s && sayShown(q)) {
    const h = sayHTML(s);
    return `<div class="say">${head(h)}<div class="sayt">${h}</div><p class="quiet">${s.me ? 'A suggestion from the outline and your notes.' : 'A suggestion from the outline and your notes. Finish with one line of your own experience.'}</p><div class="sayo"><button data-a="saymake">Use and edit</button><button class="quiet" data-a="sayhide">Hide</button></div></div>`;
  }
  return s || plain(q.answer).trim().length > 60
    ? '<div class="say none"><button data-a="saymake">Make a one-minute version to speak</button></div>'
    : '<div class="say none"></div>';
}
const sayDraw = q => $$(`.qa[data-qid="${q.id}"] .say`).forEach(x => (x.outerHTML = sayBlock(q)));
function sayClick(b) {
  const a = b.dataset.a;
  if (a !== 'saymake' && a !== 'sayhide') return false;
  const q = S.questions.find(x => x.id === b.closest('.qa').dataset.qid);
  if (a === 'sayhide') {
    S.hide[sayHide(q)] = 1;
    save();
    sayDraw(q);
    toast('Hidden.', 'Undo', () => {
      delete S.hide[sayHide(q)];
      save();
      sayDraw(q);
    });
    return true;
  }
  const o = sayFor(q) || draftSay(q);
  if (!o) return (toast('Write a few lines in the answer first.'), true);
  q.say = sayHTML(o);
  save();
  sayDraw(q);
  caretEnd($('.sayt', qaOf(q.id)));
  toast('One-minute version ready to edit. Your full answer is unchanged.', 'Undo', () => {
    q.say = '';
    save();
    sayDraw(q);
  });
  return true;
}

/* ---------- in an answer, points are gray and verses brown, so your own words stand out. Only the color on screen changes ---------- */
function quoteRanges(ed) {
  const at = [],
    w = document.createTreeWalker(ed, 4);
  let t = '',
    n;
  while ((n = w.nextNode())) {
    at.push([n, t.length]);
    t += n.data;
  }
  const out = [];
  let last = 0;
  for (const a of $$('a.ref', ed)) {
    const s = at.find(([x]) => a.contains(x))?.[1];
    if (s == null || /^my note/.test(a.textContent)) continue;
    const m = /(["”])\s*\(\s*$/.exec(t.slice(0, s));
    if (!m) continue;
    let from = -1;
    if (m[1] === '"') from = t.lastIndexOf('"', m.index - 1);
    else
      for (let i = m.index - 1, deep = 1; i >= last; i--) {
        if (t[i] === '”') deep++;
        else if (t[i] === '“' && !--deep) {
          from = i;
          break;
        }
      }
    if (from < last) from = t.indexOf('“', last);
    if (from < 0 || from >= m.index) continue;
    last = m.index + 1;
    for (const [x, p] of at) {
      const b = Math.max(from, p),
        e = Math.min(last, p + x.length);
      if (b >= e || x.parentElement.closest('b,strong,a')) continue; // what you made bold stays dark
      const r = document.createRange();
      r.setStart(x, b - p);
      r.setEnd(x, e - p);
      out.push([r, !!a.dataset.bib || !!a.dataset.ref?.includes('~')]);
    }
  }
  return out;
}
let dimT = 0;
function dimSoon() {
  if (!CSS.highlights) return;
  cancelAnimationFrame(dimT);
  dimT = requestAnimationFrame(() => {
    const l = $$('main .ans').flatMap(quoteRanges);
    for (const [k, verse] of [
      ['quoted', false],
      ['verse', true],
    ]) {
      const x = l.filter(r => r[1] === verse).map(r => r[0]);
      x.length ? CSS.highlights.set(k, new Highlight(...x)) : CSS.highlights.delete(k);
    }
  });
}

/* ---------- the outline beside your answers goes to what you select ---------- */
let atQ = '';
function pointFor(q) {
  // the point this question is about: what it quotes, what your answer quotes first, or the closest one
  const m = P.get(String(q.msg)).m,
    here = i => i && P.has(i) && P.get(i).m === m && path(i);
  return (
    quotedPoint(q.text, m) ||
    [...q.answer.matchAll(/data-ref="([^"~]+)/g)].map(x => x[1]).find(here) ||
    q.links.find(here) ||
    stopOf(q)?.ids.find(here) ||
    ''
  );
}
function showPoint(key) {
  const [id, v] = key.split('~');
  if (!id || !qV() || !srcIds.includes(id)) return;
  if (G.wide) return void (srcSel = id);
  if (v != null && !srcOpen.has(id)) {
    srcOpen.add(id);
    spOf(id).outerHTML = srcRow(id);
    markUsed();
  }
  selSrc(id);
  const el = (v != null && $(`#srcl [data-vk="${key}"]`)) || spOf(id),
    b = el.getBoundingClientRect(),
    w = $('.src').getBoundingClientRect(),
    top = w.top + $('.srch').offsetHeight + 12;
  if (b.top < top || b.bottom > w.bottom - 20)
    $('.src').scrollTo({
      top: $('.src').scrollTop + b.top - top,
      behavior: calm.matches ? 'auto' : 'smooth',
    });
  $$('#srcl .flash').forEach(x => x.classList.remove('flash'));
  void el.offsetWidth;
  el.classList.add('flash');
}
function jumpTo(q) {
  atQ = q.id;
  showPoint(pointFor(q));
}
function sourceAt(ed, a, node) {
  // where the words you clicked came from: the link in this quote, or the next one in it
  if (a) return a.dataset.ref || '';
  if (!node || !ed.contains(node)) return '';
  let top = node.nodeType === 1 ? node : node.parentElement;
  top = top.closest('blockquote') || top.closest('li,p,div');
  if (!top || top === ed || !ed.contains(top)) return '';
  return $$('a.ref[data-ref]', top).find(x => node.compareDocumentPosition(x) & 4)?.dataset.ref || '';
}
document.addEventListener('click', e => {
  const qa = qV() && e.target.closest?.('.ws .qa');
  if (
    !qa ||
    !getSelection().isCollapsed ||
    (e.target.closest('button,select,label') && !e.target.closest('a.ref'))
  )
    return;
  const q = S.questions.find(x => x.id === qa.dataset.qid),
    ed = e.target.closest('.ans,.sayt'),
    key = ed && sourceAt(ed, e.target.closest('a.ref'), getSelection().anchorNode);
  if (key) {
    atQ = q.id;
    showPoint(key);
  } else if (atQ !== q.id) jumpTo(q);
});

/* ---------- adding points, notes and verses to an answer from Group study ---------- */
const gsLive = new Map(); // the questions on the page: key → { s, n }
const inAns = (h, key, how) =>
  new RegExp(
    `data-ref="${key.replace(/[.~]/g, '\\$&')}"[^>]*>${how === 'note' ? '' : '(?!my note)'}${how === 'note' ? 'my note' : ''}`,
  ).test(h);
const gqBtn = (key, how, name, q) => {
  const on = q && inAns(q.answer, key, how);
  return `<button class="gq ${on ? 'in' : ''}" data-a="gsq" data-k="${key}" data-h="${how}" data-n="${name}">${on ? '✓ ' + (/^Add/.test(name) ? 'In our answer' : name) : name}</button>`;
};
function gsQuote(root, html, count = 1) {
  // puts it at the cursor if you were writing in this answer, otherwise at the end
  const k = root.dataset.stop,
    y = main.scrollTop,
    busy = editing();
  if (!$('.gsa', root)) {
    const { s, n } = gsLive.get(k),
      q = newQ(s.q, n);
    S.questions.push(q);
    drawNav();
    drawIx();
    main.scrollTop = y;
    root = $(`.qa[data-qid="${q.id}"]`)?.closest('[data-stop]');
    if (!root) return;
  }
  const f = $('.gsa .gst', root),
    ed = $('.ans', root);
  if (f.getAttribute('aria-expanded') !== 'true') {
    f.setAttribute('aria-expanded', true);
    gsShut.set(f.dataset.k, true);
  }
  insertBlocks(ed, html, count, ' to our answer');
  if (busy !== ed) document.activeElement.blur();
  main.scrollTop = y;
  gsFresh(root.dataset.stop);
}
function gsQuoteSel() {
  // words selected on the page
  const n = getSelection().anchorNode,
    root =
      (n?.nodeType === 1 ? n : n?.parentElement)?.closest('[data-stop]') ||
      (trayRoot?.isConnected ? trayRoot : null),
    p = pickedSource();
  if (!root || !p) return toast('Select words in a point, note or verse, then quote them.');
  doneQuoting();
  gsQuote(root, p.html, p.n);
}
let trayRoot = null;
document.addEventListener('selectionchange', () => {
  const n = getSelection().anchorNode;
  if (S.ui.view === 'index' && n)
    trayRoot = (n.nodeType === 1 ? n : n.parentElement)?.closest('[data-stop]') || trayRoot;
});

/* ---------- checking an answer against what a full one touches ----------
   It compares words, so it can miss something you said another way. A box can always be ticked or cleared by hand. */
function samePlace(a, b) {
  const [x, y] = [a, b].map(r => bareRef(r).match(/^(.+?):(\d+)(?:-(\d+)(?!\d*:))?/));
  return !!x && !!y && x[1] === y[1] && +x[2] <= +(y[3] || y[2]) && +y[2] <= +(x[3] || x[2]);
}
const kin = (a, b) => {
  // the same word in another form, such as judge and judging
  const [s, l] = a.length < b.length ? [a, b] : [b, a];
  return a === b || (s.length > 3 && l.length - s.length < 4 && l.startsWith(s));
};
function coverParts(s, n) {
  // each thing to touch, with the point and verse that go with it
  return s.cover.map((raw, i) => {
    const more = s.also?.[i],
      w = [...new Set(words(raw.replace(/\([^()]*\)/g, '')))],
      share = x => {
        const y = words(x);
        return w.filter(z => y.some(k => kin(z, k))).length;
      },
      named = `${n}.${raw.match(/\(([IVX]+(?:\.\w+)*)\)/)?.[1]}`,
      top = (l, f) => l.map((x, j) => [f(x) - j / 100, x]).sort((a, b) => b[0] - a[0])[0]?.[1],
      id = more ? more.id : P.has(named) ? named : top(s.ids, x => share(P.get(x).t)) || '',
      pool = [
        ...(more ? [] : s.verses.map(v => ({ r: bareRef(v.r), key: v.key || verseKey(v.r, n) }))),
        ...(P.has(id) ? P.get(id).v.map((v, j) => ({ r: bareRef(v[0]), key: id + '~' + j })) : []),
      ].filter(v => v.key),
      key = more?.r && verseKey(more.r, n),
      verse = more ? key && { r: more.r, key } : top(pool, v => share(blockText(v.key)));
    return {
      t: raw,
      k: sq(raw).slice(0, 40),
      w,
      any: more?.any || [],
      id: P.has(id) ? id : '',
      verse: verse || null,
      pool,
    };
  });
}
const lower = x =>
  x
    .toLowerCase()
    .replace(/[^\p{L}\d]+/gu, ' ')
    .trim();
function answerSays(q) {
  const h = `${q.answer} ${q.say || ''}`,
    lines = linesFromHTML(h).map(l => l.t),
    t = lines.join(' \n ');
  return {
    h,
    low: ` ${lower(t)} `,
    w: [...new Set(words(t))],
    me: lines.some(l => !/^[“"]/.test(l) && (isPrayer(l) || /(?:^|\s)(?:I|me|my)\s/.test(l))),
    refs: [
      ...new Set([
        ...[...h.matchAll(/data-ref="([^"~]+~\d+)"/g)].map(m => (blockText(m[1]) == null ? '' : refOf(m[1]))),
        ...findRefs(t).map(x => x.r),
      ]),
    ].filter(Boolean),
  };
}
function checkOf(s, n, q) {
  // [{ …part, on, by: the verse in your answer that supports it, own: it needs your own experience }]
  const a = answerSays(q),
    says = x => {
      if (x === '@me') return a.me;
      if (x === '@verse') return a.refs.length > 0;
      return x.split('+').every(y => a.low.includes(' ' + lower(y)));
    };
  return coverParts(s, n).map(c => {
    const said =
        c.any.some(says) ||
        (c.id && s.also?.filter(x => x.id === c.id).length === 1 && inAns(a.h, c.id, 'point')) ||
        (c.w.length > 1 && c.w.filter(x => a.w.some(y => kin(x, y))).length / c.w.length >= 0.75),
      hand = q.ticks?.[c.k];
    return {
      ...c,
      own: c.any[0] === '@me',
      on: hand == null ? !!said : !!hand,
      by:
        [c.verse, ...(s.also?.length && c.pool.length > 3 ? [] : c.pool)]
          .filter(Boolean)
          .find(v => a.refs.some(r => samePlace(r, v.r)))?.r || '',
    };
  });
}
function gsNext(x, q) {
  // what this one still needs
  if (x.own) return x.on ? '' : 'Add a line from your own experience.';
  if (x.on && x.by) return `With ${esc(x.by)}`;
  const verse = x.verse && !x.by ? gqBtn(x.verse.key, 'verse', esc(x.verse.r), q) : '';
  if (x.on) return verse && `No verse with it yet. Add: ${verse}`;
  return `Not found yet. Add: ${x.id && path(x.id) ? gqBtn(x.id, 'point', path(x.id), q) : ''}${verse}`;
}
function gsCheck(s, n) {
  const q = s.mine,
    head = on =>
      `<h4>A full answer touches${q ? ` <button class="gscb" data-a="gscheck" aria-pressed="${on}">${on ? 'Stop checking' : 'Check our answer'}</button>` : ''}</h4>`;
  if (!q || !S.ui.check)
    return head(false) + `<ul class="gsc">${s.cover.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  const l = checkOf(s, n, q),
    k = l.filter(x => x.on).length,
    noV = l.find(x => x.on && !x.by && x.verse && !x.own);
  return `${head(true)}<p class="gscn"><b>${k} of ${l.length}</b> in our answer${k < l.length ? '' : noV ? '. Add a verse to finish it.' : ', each with a verse. Now say it aloud.'}</p>
<ul class="gsck">${l
    .map(
      (x, i) =>
        `<li class="${x.on ? 'on' : ''}"><button class="gsbx" data-a="gstick" data-i="${i}" role="checkbox" aria-checked="${x.on}" aria-label="${esc(x.t)}">${x.on ? '✓' : ''}</button><div>${esc(x.t)}<small>${gsNext(x, q)}</small></div></li>`,
    )
    .join(
      '',
    )}</ul><p class="quiet">This compares words. If you said it another way, tick the box yourself.</p>`;
}
function gsFresh(k) {
  // after the answer changes: the check, and which quotes are already in it
  const root = $(`[data-stop="${k}"]`),
    o = gsLive.get(k);
  if (!root || !o) return;
  const c = $('.gscw', root);
  if (c) c.innerHTML = gsCheck(o.s, o.n);
  for (const b of $$('.gq', root)) {
    if (b.closest('.gscw')) continue;
    b.outerHTML = gqBtn(b.dataset.k, b.dataset.h, b.dataset.n, o.s.mine);
  }
}
let freshT = 0;
function gsSoon(el) {
  // an answer changed, by typing, adding a quote or undoing
  const k = el.closest('[data-stop]')?.dataset.stop;
  if (!k) return;
  clearTimeout(freshT);
  freshT = setTimeout(() => gsFresh(k), 400);
}
function answerClick(b) {
  // true when one of these buttons was handled
  if (sayClick(b)) return true;
  const root = b.closest('[data-stop]'),
    o = root && gsLive.get(root.dataset.stop);
  if (!o) return false;
  switch (b.dataset.a) {
    case 'gsq': {
      const { k, h } = b.dataset;
      if (o.s.mine && inAns(o.s.mine.answer, k, h)) toast('This is already in our answer.');
      else gsQuote(root, h === 'note' ? quoteNote(k) : quote(k));
      return true;
    }
    case 'gspoints': {
      // open what to read, where every point and note can be added
      const f = $('.gst', root);
      f.setAttribute('aria-expanded', true);
      gsShut.set(f.dataset.k, true);
      f.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
      return true;
    }
    case 'gscheck':
      S.ui.check = !S.ui.check;
      save();
      for (const k of gsLive.keys()) gsFresh(k);
      return true;
    case 'gstick': {
      const c = checkOf(o.s, o.n, o.s.mine)[b.dataset.i];
      (o.s.mine.ticks ||= {})[c.k] = c.on ? 0 : 1;
      save();
      gsFresh(root.dataset.stop);
      $(`.gsbx[data-i="${b.dataset.i}"]`, root)?.focus({ preventScroll: true });
      return true;
    }
  }
  return false;
}

/* ---------- more questions for the group ---------- */
function leadsFor(s, n) {
  // made from the points, verses and notes when the guide has none
  if (s.lead?.length) return s.lead;
  const out = [],
    ids = s.ids.filter(i => path(i)),
    put = (t, id) => out.length < 3 && !out.some(x => alike(x.t, t) > 0.6) && out.push({ t, id });
  for (const l of asks())
    if (
      l.m === n &&
      ids.includes(l.go) &&
      askKind(l.t) === 'find' &&
      alike(l.t, s.q) < 0.35 &&
      l.t.length < 160
    )
      put(l.t, l.go);
  const far = ids
    .map(id => [id, P.get(id).v.findIndex(v => !sharedWords(v[1], P.get(id).t))])
    .filter(x => x[1] >= 0);
  for (const [id, i] of far.slice(0, 1)) {
    const g = gist(id);
    put(
      `Can someone explain how ${bareRef(P.get(id).v[i][0])} connects with ${g.length < 95 ? `“${g.replace(/[“”]/g, '')}”` : path(id)}?`,
      id,
    );
  }
  if (s.note)
    put(`One of our notes says, “${s.note.t.replace(/[.!]$/, '')}.” Can someone give an example?`, s.note.id);
  if (ids.length > 1) put(`What does ${path(ids[1])} add to ${path(ids[0])}?`, ids[1]);
  return out;
}

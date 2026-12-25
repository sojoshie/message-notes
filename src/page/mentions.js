/* ---------- @ and # while writing: a small list at the cursor. What you type stays in your note, so nothing takes the cursor away ---------- */
let at = null; // { ed, mode, list, i, tags }
const AT = {
  '@': /(?:^|[^\p{L}\d_@])@([^@\n]{0,60})$/u,
  '#': /(?:^|[^\p{L}\d_#&\/])#([\p{L}\d-]*)$/u,
  '/': /(?:^|\s)\/([a-z]*)$/i,
};
const SLASH = [
  ['Verse', 'Type a reference, such as eph 2 10', () => typeIn('@')],
  ['Point', 'Type its number, such as 2b3, or any words', () => typeIn('@')],
  ['Tag', 'Gather notes on one subject', () => typeIn('#')],
  ['Bullets', 'Bulleted list', () => DOES.ul()],
  ['Numbers', 'Numbered list', () => DOES.ol()],
  ['Quote', 'Set these words apart', () => DOES.bq()],
  ['Date', 'Today’s date', () => insertDate()],
  ['Link references', 'Link every verse named in this note', () => linkRefs()],
  ['Link the whole message', 'Link every verse in this message’s notes', () => linkMessage()],
];
function atText(ed, mode) {
  // the @… or #… just before the cursor
  const s = getSelection(),
    n = s.anchorNode;
  if (!s.isCollapsed || n?.nodeType !== 3 || !ed.contains(n)) return null;
  const m = n.data
    .slice(0, s.anchorOffset)
    .replace(/\u00a0/g, ' ')
    .match(AT[mode]);
  return m && !/^\s/.test(m[1])
    ? { n, a: s.anchorOffset - m[1].length - 1, b: s.anchorOffset, q: m[1] }
    : null;
}
function atClose() {
  at = null;
  $('#at').classList.remove('show');
}
function atInput(e, ed) {
  if (at) {
    const f = at.ed === ed && atText(ed, at.mode);
    if (f) return atDraw(f);
    atClose();
  }
  const mode = e.data?.at(-1);
  if (!AT[mode] || ed.matches('.qt')) return;
  const f = atText(ed, mode);
  if (!f) return;
  buildCorpus();
  at = { ed, mode, list: [], i: -1, tags: mode === '#' ? tagMap() : null };
  atDraw(f);
}
function atDraw(f) {
  const q = f.q.trim(),
    low = q.toLowerCase();
  let none;
  if (at.mode === '/') {
    at.list = SLASH.filter(
      c =>
        c[0].toLowerCase().includes(low) ||
        c[1]
          .toLowerCase()
          .split(' ')
          .some(w => w.startsWith(low)),
    ).map(c => ({ cmd: c[2], k: c[0], t: c[1] }));
    at.i = at.list.length ? 0 : -1;
    if (!at.list.length) return atClose();
  } else if (at.mode === '#') {
    const l = [...at.tags]
      .map(([tag, x]) => ({ tag, n: x.length }))
      .filter(x => x.tag.includes(low))
      .sort(
        (a, b) => b.tag.startsWith(low) - a.tag.startsWith(low) || b.n - a.n || a.tag.localeCompare(b.tag),
      );
    if (/\p{L}/u.test(low) && !at.tags.has(low)) l.push({ tag: low, fresh: true });
    at.list = l;
    at.i = low && !l[0]?.fresh && l[0]?.tag !== low && l.length ? 0 : -1;
    none = 'Type a word to use as a tag, such as #grace.';
  } else {
    if (q) {
      const v = verseHits(q),
        l = search(q, true);
      at.list = (
        looseRefs(q).length ? [...v, ...l.slice(0, 4)] : [...l.slice(0, 12), ...v, ...l.slice(12)]
      ).slice(0, 30);
    } else
      at.list =
        qV() && at.ed.matches('.ans') && srcSel && !G.wide
          ? [
              {
                id: srcSel,
                k: label(srcSel),
                t: path(srcSel) ? P.get(srcSel).t : P.get(srcSel).m.title,
                sub: 'The point chosen on the right',
              },
            ]
          : [];
    at.i = q && at.list.length ? 0 : -1;
    none = q
      ? 'Nothing matches. Press Esc to keep what you typed.'
      : 'Type a verse (eph 2 10), a point number (2b3) or any words.';
  }
  const row =
    at.mode === '#'
      ? r =>
          `<span class="k">#${esc(r.tag)}</span><span class="quiet">${r.fresh ? 'New tag. Press Space to keep going.' : `Used ${r.n === 1 ? 'once' : r.n + ' times'}`}</span>`
      : r =>
          `<span class="k">${esc(r.k)}</span><span><span class="clamp">${esc(r.t)}</span>${r.sub ? `<small class="clamp1 quiet">${q ? 'My note: ' : ''}${esc(r.sub)}</small>` : ''}</span>`;
  $('#at .res').innerHTML =
    at.list.map((r, i) => `<button data-n="${i}" tabindex="-1">${row(r)}</button>`).join('') ||
    `<p class="quiet">${none}</p>`;
  $('#at .res').scrollTop = 0;
  atMark();
  $('#at').classList.add('show');
  atPlace(f);
}
function atHow(r) {
  if (r.cmd) return [['', 'Choose', '↩']];
  if (r.link) return [['', 'Add a link', '↩']]; // what can be added, and the key for each
  if (at.mode === '#') return at.tags.size || at.list.length ? [['', 'Add tag', '↩']] : [];
  if (r.v)
    return [
      ['', 'Add the verse', '↩'],
      ['note', 'Reference only', '⌥↩'],
    ];
  if (!at.ed.matches('.ans')) return [['', 'Add a link', '↩']];
  return [
    ['', 'Link', '↩'],
    ['quote', 'Outline point', '⇧↩'],
    ...(S.notes[r.id]
      ? [
          ['note', 'My note', '⌥↩'],
          ['both', 'Both', '⌘↩'],
        ]
      : []),
  ];
}
function atMark() {
  $$('#at .res button').forEach((b, i) => {
    b.setAttribute('aria-selected', i === at.i);
    if (i === at.i) b.scrollIntoView({ block: 'nearest' });
  });
  const r = at.list[at.i];
  $('#at .foot').innerHTML =
    (r
      ? atHow(r)
          .map(([h, n, k]) => `<button data-how="${h}" tabindex="-1">${n} <kbd>${k}</kbd></button>`)
          .join('')
      : at.mode === '#'
        ? '<span>Tagged notes are in Review &gt; Tags</span>'
        : at.list.length
          ? '<span>↓ to choose</span>'
          : '') + '<span class="esc">Close <kbd>Esc</kbd></span>';
}
function atPlace(f = at && atText(at.ed, at.mode)) {
  if (!f) return;
  const r = document.createRange();
  r.setStart(f.n, f.a);
  r.setEnd(f.n, f.a + 1);
  const c = r.getBoundingClientRect(),
    el = $('#at'),
    up = innerHeight - c.bottom < 330 && c.top - 48 > innerHeight - c.bottom,
    room = (up ? c.top - 48 : innerHeight - c.bottom) - 18;
  el.style.maxHeight = Math.min(340, room) + 'px';
  el.style.left = Math.max(8, Math.min(c.left - 10, innerWidth - el.offsetWidth - 10)) + 'px';
  el.style.top = up ? 'auto' : c.bottom + 6 + 'px';
  el.style.bottom = up ? innerHeight - c.top + 6 + 'px' : 'auto';
}
function atPick(how = '', i = at.i) {
  const { ed, mode } = at,
    r = at.list[i],
    f = atText(ed, mode);
  atClose();
  if (!r || !f) return;
  const { n } = f,
    sib = n.previousSibling,
    alone =
      !(n.data.slice(0, f.a) + n.data.slice(f.b)).trim() &&
      (n.parentNode === ed
        ? (!sib || /^(BR|DIV|BLOCKQUOTE|UL|OL)$/.test(sib.nodeName)) && !n.nextSibling
        : n.parentNode.nodeName === 'DIV' && n.parentNode.childNodes.length === 1);
  const s = getSelection(),
    g = document.createRange();
  g.setStart(n, f.a);
  g.setEnd(n, f.b);
  s.removeAllRanges();
  s.addRange(g);
  const block = h => {
      document.execCommand('delete');
      caret = { ed, r: s.getRangeAt(0).cloneRange() };
      insertAnswer(h);
    },
    line = h => {
      document.execCommand('insertHTML', false, h + '&nbsp;');
      keep(ed);
    };
  if (r.cmd) {
    document.execCommand('delete');
    keep(ed);
    return r.cmd();
  }
  if (r.link) return line(bibChip(r.v.r));
  if (mode === '#') {
    document.execCommand('insertText', false, `#${r.tag} `);
    return keep(ed);
  }
  if (r.v)
    return ed.matches('.ans') && alone && how !== 'note'
      ? block(`<blockquote>${verseHTML(r.v)}</blockquote>`)
      : line(how === 'note' ? verseRef(r.v) : verseHTML(r.v));
  if (!how || !ed.matches('.ans')) return line(chip(r.id));
  const note = S.notes[r.id];
  if (how === 'note' && !note) toast('You have no note on that point, so the point was added.');
  block(
    how === 'note' && note ? quoteNote(r.id) : quote(r.id) + (how === 'both' && note ? quoteNote(r.id) : ''),
  );
}
document.addEventListener(
  'keydown',
  e => {
    if (!at || e.isComposing) return;
    if (!at.ed.isConnected) return atClose();
    const k = e.key,
      n = at.list.length,
      stop = () => {
        e.preventDefault();
        e.stopImmediatePropagation();
      };
    if (k === 'Escape') {
      stop();
      return atClose();
    }
    if ((k === 'ArrowDown' || k === 'ArrowUp') && n && !e.metaKey && !e.altKey) {
      stop();
      at.i = k === 'ArrowDown' ? (at.i + 1) % n : (at.i <= 0 ? n : at.i) - 1;
      return atMark();
    }
    if (k === 'Enter' || (k === 'Tab' && !e.shiftKey)) {
      if (at.i < 0) return atClose();
      stop();
      atPick(
        k === 'Tab' ? '' : e.metaKey || e.ctrlKey ? 'both' : e.shiftKey ? 'quote' : e.altKey ? 'note' : '',
      );
    }
  },
  true,
);
$('#at').addEventListener('mousedown', e => {
  e.preventDefault();
  const b = e.target.closest('button');
  if (!b || !at) return;
  if (b.dataset.n) atPick('', +b.dataset.n);
  else atPick(b.dataset.how);
});
$('#at').addEventListener('mouseover', e => {
  const b = e.target.closest('[data-n]');
  if (b && at && +b.dataset.n !== at.i && (e.movementX || e.movementY)) {
    at.i = +b.dataset.n;
    atMark();
  }
});
document.addEventListener('selectionchange', () => {
  if (at && !atText(at.ed, at.mode)) atClose();
});
document.addEventListener('focusout', e => {
  if (at && e.target === at.ed) atClose();
});
document.addEventListener(
  'scroll',
  e => {
    if (at && e.target.id !== 'at' && !e.target.closest?.('#at')) atPlace();
  },
  true,
);

/* ---------- tags: #word in a note, an answer or a takeaway ---------- */
const TAGRE = /(?:^|[^\p{L}\d_#&\/])#([\p{L}\d-]*\p{L}[\p{L}\d-]*)/gu,
  tagsIn = t => [...new Set([...t.matchAll(TAGRE)].map(m => m[1].toLowerCase()))];
function tagMap() {
  // tag → places that use it, in outline order
  const map = new Map(),
    add = (h, w) => {
      if (h?.includes('#'))
        for (const t of tagsIn(plain(h))) map.has(t) ? map.get(t).push(w) : map.set(t, [w]);
    };
  for (const m of D) {
    for (const id of idsOf(m.n)) add(S.notes[id], { id });
    for (const q of qsOf(m.n)) add(q.answer, { q });
    add(S.review[m.n]?.take, { m: m.n });
  }
  return new Map([...map].sort((a, b) => a[0].localeCompare(b[0])));
}
function tagsView(q) {
  const all = tagMap();
  if (!all.has(ixTag)) ixTag = '';
  if (!all.size)
    return '<p class="empty">Tags gather notes on one subject from every message. Type # and a word in any note or answer, such as #grace, and it appears here.</p>';
  const text = w =>
      w.id
        ? P.get(w.id).t + ' ' + plain(S.notes[w.id])
        : w.q
          ? w.q.text + ' ' + plain(w.q.answer)
          : plain(rv(w.m).take),
    f = q.replace(/^#/, '');
  const row = w =>
    w.id
      ? card(w.id)
      : w.q
        ? `<div class="card"><button class="loc" data-oq="${w.q.id}">${esc(qName(w.q))}</button><div class="o">${esc(w.q.text)}</div><div class="mine">${w.q.answer}</div></div>`
        : `<div class="card"><b class="loc">Msg ${w.m} · What I want to keep</b><div class="mine">${rv(w.m).take}</div></div>`;
  return (
    `<div class="bar tagb">${[...all].map(([t, l]) => `<button data-tag="${esc(t)}" aria-pressed="${t === ixTag}">#${esc(t)} <span class="quiet">${l.length}</span></button>`).join('')}</div>` +
    ([...all]
      .filter(([t]) => !ixTag || t === ixTag)
      .map(([t, l]) => [t, t.includes(f) ? l : l.filter(w => text(w).toLowerCase().includes(q))])
      .filter(x => x[1].length)
      .map(([t, l]) => `<h2>#${esc(t)}</h2>${l.map(row).join('')}`)
      .join('') || '<p class="empty">Nothing tagged matches that.</p>')
  );
}
if (window.CSS?.highlights && window.Highlight) {
  // color tags as you type, without changing the note itself
  const hl = new Highlight(),
    loose = new Highlight(); // references that aren’t links yet
  CSS.highlights.set('tag', hl);
  CSS.highlights.set('loose', loose);
  const kinds = Object.fromEntries(['ask', 'book', 'prayer', 'walk'].map(k => [k, new Highlight()]));
  for (const [k, h] of Object.entries(kinds)) CSS.highlights.set(k, h);
  const inReview = () => {
    // questions and ministry books stand out in the notes gathered in Review, and prayers when you ask for them
    for (const h of Object.values(kinds)) h.clear();
    if (S.ui.view !== 'index' || ixTab !== 'notes') return;
    for (const box of $$('#ixb .mine')) {
      const lines = new Map();
      const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
      for (let n; (n = w.nextNode()); ) {
        const b = n.parentElement.closest('li,div,p,blockquote');
        if (b.matches('blockquote')) continue;
        lines.has(b) ? lines.get(b).push(n) : lines.set(b, [n]);
      }
      for (const nodes of lines.values()) {
        const t = nodes.map(n => n.data).join(''),
          put = (k, s, e) => {
            const r = new Range(),
              at = (x, f) => {
                for (const n of nodes) {
                  if (x <= n.length) return r[f](n, x);
                  x -= n.length;
                }
              };
            at(s, 'setStart');
            at(e, 'setEnd');
            kinds[k].add(r);
          };
        for (const { s, e } of askSpans(t)) put('ask', s, e);
        for (const { s, e } of booksIn(t)) put('book', s, e);
        if ((ixKind === 'prayer' || ixKind === 'walk') && NOTEK[ixKind][1](t.trim()))
          put(ixKind, 0, t.length);
      }
    }
  };
  let due = 0;
  const run = () => {
    due = 0;
    hl.clear();
    inReview();
    loose.clear();
    if ($('dialog[open]')) return; // WebKit would color words in the dialog too
    const w = document.createTreeWalker($('main'), NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode()); ) {
      if (
        /\d/.test(n.data) &&
        n.parentElement.closest('.note,.ans,.sayt,.rvt') &&
        !n.parentElement.closest('a')
      )
        for (const { s, e } of findRefs(n.data)) {
          const r = new Range();
          r.setStart(n, s);
          r.setEnd(n, e);
          loose.add(r);
        }
      if (n.data.includes('#') && n.parentElement.closest('.note,.ans,.sayt,.rvt,.mine'))
        for (const m of n.data.matchAll(TAGRE)) {
          const r = new Range(),
            b = m.index + m[0].length;
          r.setStart(n, b - m[1].length - 1);
          r.setEnd(n, b);
          hl.add(r);
        }
    }
  };
  new MutationObserver(() => {
    due ||= requestAnimationFrame(run);
  }).observe($('main'), { childList: true, subtree: true, characterData: true });
  for (const d of $$('dialog'))
    new MutationObserver(run).observe(d, { attributes: true, attributeFilter: ['open'] });
}

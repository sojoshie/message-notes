/* ---------- finding references in ordinary writing: “Rom. 8:2, 10-11; 12:1”, “v. 5”, “Psalm 19” ---------- */
const HEADRE =
    /(?<![\p{L}\d])(?:([1-3])\s?)?(Song of S(?:ongs|olomon)|S\. ?S\.|[A-Za-z][a-z]+)\.?\s?(\d{1,3})(?!\d)(?::(\d{1,3})(?!\d))?/gu,
  RANGERE = /\s?[-–—]\s?(?:(\d{1,3}):)?(\d{1,3})(?!\d|:\d)[a-f]?(?![a-z])/y,
  MORERE = /\s*([;,])\s*(?:(\d{1,3}):)?(\d{1,3})(?!\d|:\d)[a-f]?(?!\.?\s?[A-Za-z])/y,
  BARERE = /(?<![\d:.\p{L}])(?:vv?\.\s?(\d{1,3})|(\d{1,3}):(\d{1,3}))(?!\d|:\d)[a-f]?(?![a-z])/gu;
const NOTBOOK = new Set(['son', 'act', 'mar', 'job', 'hos', 'hag', 'lam', 'num', 'is']); // words that need a verse number too
function bookOf(num, word) {
  const w = word.toLowerCase().replace(/\s+/g, ' ');
  if (/^(song of s|s\. ?s\.)/.test(w)) return 'S. S.';
  const full = { psalm: 'psalms', jn: 'john', mt: 'matthew', mk: 'mark', lk: 'luke', ps: 'psalms' }[w] || w;
  if (full.length < 3) return null;
  const i = FULL.findIndex(f => f.toLowerCase().startsWith((num ? num + ' ' : '') + full));
  return i < 0 ? null : BOOKS[i];
}
function findRefs(t, printed = []) {
  // [{ s, e, r }] in order. `printed` is the point's own list of verses, which settles a bare “v. 5” or “2:10”
  const out = [],
    put = (s, e, book, c, v, z) => {
      const r = `${book} ${c}${v ? ':' + v + (z > v ? '-' + z : '') : ''}`;
      if (bibPath(r) && (!v || v < 177)) out.push({ s, e, r });
    },
    range = at => {
      RANGERE.lastIndex = at;
      const m = RANGERE.exec(t);
      return m
        ? { e: RANGERE.lastIndex, z: m[1] ? 0 : +m[2] }
        : { e: at + (/^[a-f](?![a-z])/.exec(t.slice(at)) ? 1 : 0), z: 0 };
    },
    more = (at, book, c) => {
      // “, 10-11; 12:1” carries on from the book before it
      for (let m; (MORERE.lastIndex = at), (m = MORERE.exec(t)); ) {
        if (!m[2] && m[1] === ';') break;
        if (m[2]) c = +m[2];
        const s = at + m[0].search(/\d/),
          d = range(at + m[0].replace(/[a-f]$/, '').length);
        put(s, d.e, book, c, +m[3], d.z);
        at = d.e;
      }
      return at;
    };
  HEADRE.lastIndex = 0;
  for (let m; (m = HEADRE.exec(t)); ) {
    const book = bookOf(m[1], m[2]),
      low = /^[a-z]/.test(m[2]),
      again = () => (HEADRE.lastIndex = m.index + m[0].indexOf(m[2]) + m[2].length);
    if (!book || (!m[4] && (low || NOTBOOK.has(m[2].toLowerCase())))) {
      again();
      continue;
    }
    const end = m.index + m[0].length;
    if (!m[4]) {
      const one = CHAPS[BOOKS.indexOf(book)] === 1; // 2 John 9
      one ? put(m.index, end, book, 1, +m[3]) : put(m.index, end, book, +m[3], 0);
      continue;
    }
    const d = range(end);
    put(m.index, d.e, book, +m[3], +m[4], d.z);
    HEADRE.lastIndex = more(d.e, book, +m[3]);
  }
  if (printed.length) {
    const list = printed.map(r => r.replace(/^cf\. /, '').match(/^(.+) (\d+):(\d+)/)).filter(Boolean);
    BARERE.lastIndex = 0;
    for (let m; (m = BARERE.exec(t)); ) {
      const s = m.index,
        end = s + m[0].replace(/[a-f]$/, '').length;
      if (out.some(o => s < o.e && end > o.s)) continue;
      const v = +(m[1] || m[3]),
        k = list.find(x => +x[3] === v && (!m[2] || x[2] === m[2]));
      if (!k) continue;
      const d = range(end);
      put(s, d.e, k[1], +k[2], v, d.z);
      BARERE.lastIndex = more(d.e, k[1], +k[2]);
    }
  }
  return out.sort((a, b) => a.s - b.s);
}
const pointLinks = new Map();
function pointRefs(id) {
  if (!pointLinks.has(id)) {
    const p = P.get(id);
    pointLinks.set(
      id,
      findRefs(
        p.t,
        p.v.map(v => v[0]),
      ),
    );
  }
  return pointLinks.get(id);
}
const asRef = r => {
  const m = r.match(/^(.+) (\d+)(?::(\d+))?/);
  return m && { r, book: m[1], c: +m[2], v: +(m[3] || 0) };
};

/* a reference in the outline: a click shows the verse there */
function peekRef(a) {
  const r = a.dataset.r,
    id = a.closest('[data-id]')?.dataset.id || S.ui.cur,
    here = P.get(id).v.findIndex(v => v[0].replace(/^cf\. /, '') === r),
    at = here >= 0 ? [[id + '~' + here]] : r.includes(':') ? findVerse(asRef(r)) : null,
    key = at?.[0][0],
    mine = !at && myVerses().get(r);
  peekShow(
    a,
    `<div data-id="${key ? key.split('~')[0] : id}"><b class="sl">${esc(r)}</b><div class="so">${at ? at.map(([k, s, e]) => (s == null ? paint(k) : pieceHTML(k, s, e))).join(' ') : mine ? esc(mine.t) : '<span class="quiet">This one isn’t printed in your outline.</span>'}</div><div class="ops">${S.ui.view === 'index' ? '' : `${at || mine ? `<button data-a="refquote" data-r="${esc(r)}">${qV() ? 'Add verse to answer' : 'Quote in note'}</button>` : ''}<button data-a="refadd" data-r="${esc(r)}">Add a link only</button>`}<button data-a="bible" data-r="${esc(r)}">Read online ↗</button></div></div>`,
  );
}
function addRef(r, whole) {
  // from the box above: into the answer, or the note you are on
  hidePeek();
  const x = asRef(r),
    h = whole ? verseHTML(x) : verseRef(x);
  if (qV()) return insertAnswer(whole ? `<blockquote>${h}</blockquote>` : h);
  const ed = caretNote() || $('.note', rowOf(S.ui.cur));
  insertBlocks(ed, `<div>${h}</div>`);
}

/* ---------- turning references already typed into links ---------- */
const plainText = el => {
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT),
    l = [];
  for (let n; (n = w.nextNode()); ) if (/\d/.test(n.data) && !n.parentElement.closest('a')) l.push(n);
  return l;
};
function linkIn(el) {
  // returns how many were linked
  let k = 0;
  for (const n of plainText(el)) {
    const l = findRefs(n.data);
    if (!l.length) continue;
    let h = '',
      at = 0;
    for (const { s, e, r } of l) {
      h += esc(n.data.slice(at, s)) + verseRef(asRef(r));
      at = e;
      k++;
    }
    const t = document.createElement('template');
    t.innerHTML = h + esc(n.data.slice(at));
    n.replaceWith(t.content);
  }
  return k;
}
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
function linkRefs() {
  const ed =
    editing() ||
    (outV() && $('.note', rowOf(S.ui.cur) || document)) ||
    (qV() && curQ() && $('.ans', qaOf(curQ().id)));
  if (!ed?.matches('.note,.ans,.sayt,.rvt')) return toast('Click in a note or answer first.');
  const was = ed.innerHTML,
    k = linkIn(ed);
  if (!k) return toast('No references to link here. The app looks for ones such as Rom. 7:25.');
  keep(ed);
  qSteps.push({ key: edKey(ed), b: was, a: ed.innerHTML });
  ed.focus({ preventScroll: true });
  toast(`${many(k, 'reference')} linked.`, 'Undo', () => {
    if (ed.isConnected) undoQuote(ed, false);
  });
}
function writingIn(n) {
  // everything you have written for one message: its notes, answers and takeaway
  return [
    ...idsOf(n)
      .filter(id => S.notes[id])
      .map(id => ({ get: () => S.notes[id], set: h => (S.notes[id] = h) })),
    ...qsOf(n)
      .filter(q => q.answer)
      .map(q => ({ get: () => q.answer, set: h => (q.answer = h) })),
    ...(S.review[n]?.take ? [{ get: () => rv(n).take, set: h => (rv(n).take = h) }] : []),
  ];
}
function looseCount(n) {
  const d = document.createElement('div');
  let k = 0;
  for (const w of writingIn(n)) {
    d.innerHTML = w.get();
    for (const t of plainText(d)) k += findRefs(t.data).length;
  }
  return k;
}
function redrawKept() {
  const y = main.scrollTop,
    w = $('.ws')?.scrollTop;
  document.activeElement.blur();
  draw();
  main.scrollTop = y;
  if ($('.ws')) $('.ws').scrollTop = w;
}
function linkMessage() {
  const n = S.ui.msg,
    d = document.createElement('div'),
    was = [];
  let k = 0;
  for (const w of writingIn(n)) {
    const h = w.get();
    d.innerHTML = h;
    const c = linkIn(d);
    if (!c) continue;
    k += c;
    was.push([w, h]);
    w.set(d.innerHTML);
  }
  if (!k) return toast(`Every reference in Message ${n} is already linked.`);
  save();
  redrawKept();
  toast(`${many(k, 'reference')} linked in Message ${n}.`, 'Undo', () => {
    was.forEach(([w, h]) => w.set(h));
    save();
    redrawKept();
  });
}
const linkAllBtn = () => {
  const k = D.length ? looseCount(S.ui.msg) : 0;
  return `<button id="lkall" class="lnkall" data-a="linkall" ${k ? '' : 'hidden'} title="Links every verse you typed in this message’s notes and answers ${keyHint('linkall')}">Link ${many(k, 'verse')}</button>`;
};
let lkDue = 0;
function linkAllSoon() {
  // the button keeps count while you write
  clearTimeout(lkDue);
  lkDue = setTimeout(() => {
    if ($('#lkall')) $('#lkall').outerHTML = linkAllBtn();
  }, 600);
}

/* ---------- a reference becomes the full verse, wherever you are when you ask for it ---------- */
let refEd = null; // where you last typed a reference
document.addEventListener('input', e => {
  const n = getSelection().anchorNode;
  if (e.target.matches?.('.note,.ans') && n?.nodeType === 3 && /\d:\d/.test(n.data)) refEd = e.target;
});
const lineOf = (n, ed) => {
  const b = (n.nodeType === 1 ? n : n.parentElement).closest('li,blockquote,div,p');
  return b && ed.contains(b) ? b : ed;
};
function refSpots(ed) {
  // references that don’t have their words yet: typed ones, and links
  const out = [];
  for (const n of plainText(ed))
    for (const { s, e, r } of findRefs(n.data)) {
      const g = document.createRange();
      const paren = n.data[s - 1] === '(' && n.data[e] === ')';
      g.setStart(n, s - paren);
      g.setEnd(n, e + paren);
      if (!/[”"]\s*\($/.test(n.data.slice(0, s))) out.push({ g, r, n });
    }
  for (const a of $$('a.ref', ed)) {
    const r = chipRef(a);
    if (r && !filled(a)) out.push({ a, r, n: a });
  }
  return out;
}
const chipRef = a =>
    a.dataset.bib ||
    (a.dataset.ref?.includes('~')
      ? findRefs(a.textContent)[0]?.r || refOf(a.dataset.ref).replace(/^cf\. /, '')
      : null),
  filled = a => a.previousSibling?.nodeType === 3 && /[”"]\s*\($/.test(a.previousSibling.data);
function wordsFor(r, a) {
  const x = asRef(r);
  return x?.v
    ? verseHTML(x) || (a?.dataset.ref ? lineFor(a.dataset.ref, [[0, blockText(a.dataset.ref).length]]) : null)
    : null;
}
function fillSpot(ed, { g, a, r }) {
  // put the verse’s own words in place of its reference
  const h = wordsFor(r, a);
  if (!h) return false;
  const was = ed.innerHTML,
    here = editing() === ed;
  if (!g) {
    g = document.createRange();
    g.selectNode(a);
    const p = a.previousSibling,
      n = a.nextSibling;
    if (p?.nodeType === 3 && n?.nodeType === 3 && p.data.endsWith('(') && n.data.startsWith(')')) {
      g.setStart(p, p.length - 1);
      g.setEnd(n, 1);
    }
  }
  const t = document.createElement('template');
  t.innerHTML = h;
  const last = t.content.lastChild;
  g.deleteContents();
  g.insertNode(t.content);
  keep(ed);
  qSteps.push({ key: edKey(ed), b: was, a: ed.innerHTML });
  if (here) {
    const s = getSelection();
    s.removeAllRanges();
    const c = document.createRange();
    c.setStartAfter(last);
    s.addRange(c);
  }
  const id = ed.closest('.row')?.dataset.id;
  toast(`${r} filled in${!here && id ? ` at ${path(id) || 'the general notes'}` : ''}.`, 'Undo', () => {
    if (ed.isConnected) undoQuote(ed, false);
  });
  return true;
}
function expandVerse() {
  hideFloat();
  const s = getSelection(),
    ed = editing()?.matches('.note,.ans') ? editing() : null;
  const inChip = ed && s.rangeCount && !s.isCollapsed ? $('a.ref', s.getRangeAt(0).cloneContents()) : null;
  if (inChip) {
    const a = $$('a.ref', ed).find(x => s.getRangeAt(0).intersectsNode(x));
    hidePeek();
    return fillChip(a);
  }
  if (ed && s.isCollapsed && s.anchorNode.nodeType === 3) {
    // typed just before the cursor, however loosely
    const n = s.focusNode,
      o = s.focusOffset,
      m = n.data
        .slice(0, o)
        .match(
          /\(?((?:[1-3]\s?)?(?:Song of Songs|S\. ?S\.|[A-Za-z]+)\.?\s?\d{1,3}(?:[:.\s]\s?\d{1,3}(?:\s?[-–]\s?\d{1,3})?)?)\)?\s?$/,
        ),
      r = m && looseRefs(m[1].replace(/\u00a0/g, ' '))[0];
    if (r) {
      const h = verseHTML(r) || bibChip(r.r);
      s.setBaseAndExtent(n, m.index, n, o);
      document.execCommand('insertHTML', false, h + '&nbsp;');
      return keep(ed);
    }
  }
  // otherwise the nearest one: this line, this note, then the last place you typed one
  const pickIn = el => {
    const l = refSpots(el);
    if (!l.length) return null;
    if (el !== ed) return l.reverse().find(x => wordsFor(x.r, x.a)) || null;
    const off = (n, o) => {
        const q = document.createRange();
        q.selectNodeContents(el);
        q.setEnd(n, o);
        return q.toString().length;
      },
      here = off(s.focusNode, s.focusOffset),
      line = lineOf(s.focusNode, el),
      far = x => {
        const a = x.g
          ? off(x.g.startContainer, x.g.startOffset)
          : off(x.a.parentNode, [...x.a.parentNode.childNodes].indexOf(x.a));
        return (lineOf(x.n, el) === line ? 0 : 1e6) + Math.abs(here - a);
      };
    return l.filter(x => wordsFor(x.r, x.a)).sort((a, b) => far(a) - far(b))[0] || null;
  };
  const places = [ed, refEd, caret?.ed].filter((x, i, l) => x?.isConnected && l.indexOf(x) === i);
  for (const el of places) {
    const x = pickIn(el);
    if (x) return fillSpot(el, x);
  }
  const none = places.flatMap(refSpots)[0];
  toast(
    none
      ? `${none.r} isn’t printed in this outline, so its words can’t be filled in. You can still link it.`
      : 'No reference to fill in. Type one such as Eph 2:10 in a note first.',
  );
}
function fillChip(a) {
  const ed = a.closest('.note,.ans'),
    r = chipRef(a);
  if (!ed || !r) return;
  if (filled(a)) return toast('Its words are already here.');
  if (!fillSpot(ed, { a, r })) toast(`${r} isn’t printed in this outline, so its words can’t be filled in.`);
}

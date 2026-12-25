/* ---------- help while you type: capitals, spelling, and words from the outline. Each can be turned off in Settings.
   The iPhone's own keyboard already does this, so there it stays off ---------- */
const TYPES = '.note,.ans,.sayt,.rvt',
  tyOn = k => !PHONE && G.typing[k],
  TYW = /\p{L}(?:[\p{L}'’]*\p{L})?/gu,
  tyLow = w => w.toLowerCase().replace(/’/g, "'"),
  APOS = Object.fromEntries(
    "don't didn't doesn't isn't wasn't aren't weren't couldn't wouldn't shouldn't hasn't haven't hadn't can't won't I'm I've you're they're we've you've that's what's"
      .split(' ')
      .map(w => [w.replace("'", '').toLowerCase(), w]),
  ),
  // words of the ministry that dictionaries don’t have
  OURS = new Set('indwelt sonize sonized sonizing sonship deified enlivened'.split(' ')),
  SHORT = new Set('vs v vv cf eg e.g ie i.e etc msg msgs vol p pp ch chs mr mrs dr st no fn'.split(' ')),
  BOOKENDS = new Set(BOOKS.filter(b => b.endsWith('.')).map(b => b.replace(/^\d |\.$/g, '').toLowerCase()));

// capitalized in outlines, but everyday words too
const NOTNAMES = new Set(
  'job author herein overcomer advocate perfecter emancipator holies thes sam mark acts'.split(' '),
);

/* the words of the outline and of your notes, in order */
let TY = null,
  tyEd = null;
function tyRead(texts) {
  // [text, message, point] → words with what follows them
  const o = {
    w: [],
    l: [],
    end: [],
    msg: [],
    id: [],
    first: [],
    n: new Map(),
    form: new Map(),
    two: new Map(),
  };
  for (const [t, msg, id] of texts) {
    let last = 0,
      first = true;
    for (const m of t.matchAll(TYW)) {
      const i = o.w.length;
      if (i && !first && /[^\s\-–"“”‘’'()]/.test(t.slice(last, m.index))) o.end[i - 1] = true;
      o.first.push(first || /[.!?:;“"]\s*$/.test(t.slice(0, m.index)));
      o.w.push(m[0]);
      o.l.push(tyLow(m[0]));
      o.end.push(false);
      o.msg.push(msg);
      o.id.push(id);
      last = m.index + m[0].length;
      first = false;
    }
    if (o.w.length) o.end[o.w.length - 1] = true;
  }
  o.l.forEach((l, i) => {
    o.n.set(l, (o.n.get(l) || 0) + 1);
    if (!o.first[i] && o.w[i] !== o.w[i].toUpperCase()) {
      const f = o.form.get(l) || o.form.set(l, {}).get(l);
      f[o.w[i]] = (f[o.w[i]] || 0) + 1;
    }
    if (i && !o.end[i - 1]) {
      const k = o.l[i - 1] + ' ' + l;
      o.two.has(k) ? o.two.get(k).push(i) : o.two.set(k, [i]);
    }
  });
  // names are always capitalized in the outline, even in the middle of a sentence
  o.names = new Map();
  for (const [l, f] of o.form) {
    const [w, n] = Object.entries(f).sort((a, b) => b[1] - a[1])[0],
      all = Object.values(f).reduce((a, b) => a + b);
    if (
      n > 1 &&
      n / all > 0.97 &&
      /^\p{Lu}\p{Ll}{2,}$/u.test(w) &&
      !/ing$/.test(l) &&
      !NOTNAMES.has(l) &&
      !BOOKENDS.has(l)
    )
      o.names.set(l, w);
  }
  return o;
}
function tyWords() {
  TY ||= {
    out: tyRead(
      ORDER.flatMap(id => {
        const p = P.get(id),
          m = p.m.n;
        return [[p.t || p.m.title, m, id], ...p.v.map(v => [v[1], m, id])];
      }),
    ),
  };
  TY.mine ||= tyRead([
    ...Object.entries(S.notes).map(([id, h]) => [plain(h), +id.split('.')[0], id]),
    ...S.questions.map(q => [plain(q.answer), q.msg, '']),
  ]);
  return TY;
}
document.addEventListener('focusin', e => {
  if (e.target.matches?.(TYPES) && e.target !== tyEd) {
    tyEd = e.target;
    if (TY) TY.mine = null; // what you wrote since then counts too
  }
});

/* ---------- where the cursor is ---------- */
function tyLine(ed) {
  // the text before the cursor on its own line
  const s = getSelection();
  if (!s.rangeCount || !ed.contains(s.anchorNode)) return null;
  const r = document.createRange(),
    box = document.createElement('div');
  r.setStart(ed, 0);
  r.setEnd(s.getRangeAt(0).startContainer, s.getRangeAt(0).startOffset);
  box.append(r.cloneContents());
  box.innerHTML = box.innerHTML
    .replace(/(?:<\/[^>]+>)+$/, '')
    .replace(/<(?:div|p|li|ul|ol|blockquote|br)\b[^>]*>|<\/(?:div|p|li|ul|ol|blockquote)>/g, '\n');
  return box.textContent
    .replace(/\u00a0/g, ' ')
    .split('\n')
    .at(-1);
}
function startsSentence(t) {
  if (/^[\s\-–•*→"“‘'([]*$/.test(t)) return true;
  if (!/[.!?…]["”’')\]]*\s+["“‘([]*$/.test(t) || /(?:\.\.+|…)["”’')\]]*\s+["“‘([]*$/.test(t)) return false;
  const m = t.match(/([\p{L}\d.]+)\.\s+["“‘([]*$/u);
  if (!m) return true;
  const w = m[1].toLowerCase();
  return !(SHORT.has(w) || BOOKENDS.has(w) || /^(?:\p{L}|\d+|[ivx]+)$/u.test(w));
}
const tyHere = e =>
  !PHONE && !tyBusy && !at && !e.isComposing && e.target.matches?.(TYPES) ? e.target : null;

/* ---------- capitals ---------- */
let tyBusy = false,
  tyCap = null, // the capital just made
  tyLeave = null; // a place where you took it back
function tyPut(t) {
  tyBusy = true;
  document.execCommand('insertText', false, t);
  tyBusy = false;
}
document.addEventListener(
  'beforeinput',
  e => {
    const ed = tyHere(e);
    if (!ed) return;
    if (e.inputType === 'deleteContentBackward' || e.inputType === 'historyUndo') {
      if (tyCap?.ed === ed && tyLine(ed) === tyCap.line + tyCap.c) tyLeave = tyCap;
      return;
    }
    if (e.inputType !== 'insertText' || !tyOn('caps') || !/^\p{Ll}$/u.test(e.data || '')) return;
    const line = tyLine(ed);
    if (line == null || !startsSentence(line)) return;
    if (tyLeave?.ed === ed && tyLeave.line === line) return;
    const c = e.data.toUpperCase();
    if (c.length !== 1) return;
    e.preventDefault();
    tyPut(c);
    tyCap = { ed, line, c };
    tyLeave = null;
  },
  true,
);

/* ---------- spelling ---------- */
function editsApart(a, b, max = 2) {
  // letters changed, missing, added or swapped
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2 = [],
    p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        c[j] = Math.min(c[j], p2[j - 2] + 1);
    }
    [p2, p] = [p, c];
  }
  return p[b.length];
}
function nearWord(l) {
  // the one outline word this must be
  if (l.length < 5) return '';
  const { out } = tyWords(),
    max = l.length > 8 ? 2 : 1;
  let best = [],
    d = max + 1;
  for (const w of out.n.keys()) {
    if (w.length < 5 || w[0] !== l[0]) continue;
    const x = editsApart(l, w, max);
    if (x < d) ((d = x), (best = [w]));
    else if (x === d && x <= max) best.push(w);
  }
  return best.length === 1 ? best[0] : '';
}
const sameLetters = (a, b) => [...a].sort().join('') === [...b].sort().join('');
function chooseFix(l, r) {
  // l: the word in small letters. r: what the Mac's spelling checker says of it
  if (APOS[l]) return APOS[l];
  if (!r?.bad) return '';
  const near = nearWord(l),
    mac = r.fix || '';
  if (near && near.at(-1) === l.at(-1)) return near;
  // a bigger guess counts only when it is a word used in the training
  const sure =
    l.length > 3 ? editsApart(l, tyLow(mac)) === 1 || tyKnown(tyLow(mac)) : sameLetters(l, tyLow(mac));
  return mac && !/[\s-]/.test(mac) && sure ? mac : '';
}
const likeTyped = (w, to) => (/^\p{Lu}/u.test(w) ? to[0].toUpperCase() + to.slice(1) : to);
const tyKnown = l => {
  const { out, mine } = tyWords();
  return G.own.includes(l) || OURS.has(l) || out.n.has(l) || (mine.n.get(l) || 0) > 2;
};
let tyLast = null; // the last word changed for you
function tySwap(x, to) {
  // x: { ed, n, a, w }. Changes the word and leaves the cursor where it was
  const s = getSelection(),
    end = x.a + x.w.length;
  if (!x.n.isConnected || editing() !== x.ed || !s.isCollapsed || x.n.data.slice(x.a, end) !== x.w)
    return false;
  const [n, o] = [s.anchorNode, s.anchorOffset];
  if (n === x.n && o > x.a && o < end) return false;
  s.setBaseAndExtent(x.n, x.a, x.n, end);
  tyPut(to);
  if (n === x.n && o >= end) {
    const m = s.anchorNode;
    if (m.nodeType === 3) s.collapse(m, Math.min(m.length, s.anchorOffset + o - end));
  } else if (n.isConnected) s.collapse(n, o);
  tyLast = { ...x, to };
  if (CSS.highlights && x.n.isConnected && x.n.data.slice(x.a, x.a + to.length) === to) {
    const r = document.createRange();
    r.setStart(x.n, x.a);
    r.setEnd(x.n, x.a + to.length);
    CSS.highlights.set('fixed', new Highlight(r)); // a brief underline shows what changed
    clearTimeout(tySwap.t);
    tySwap.t = setTimeout(() => CSS.highlights.delete('fixed'), 2500);
  }
  return true;
}
function wordAt(ed, n, o) {
  // the word that ends at o
  if (n?.nodeType !== 3 || !ed.contains(n) || n.parentElement.closest('a')) return null;
  const t = n.data.slice(0, o),
    m = t.match(/[\p{L}'’]*\p{L}$/u);
  if (!m) return null;
  const w = m[0].replace(/^['’]+/, ''),
    a = o - w.length;
  if (
    /[\p{L}\d#@/_.&-]$/u.test(t.slice(0, a)) ||
    (!a &&
      n.previousSibling?.nodeType === 1 &&
      !/^(BR|DIV|UL|OL|BLOCKQUOTE)$/.test(n.previousSibling.nodeName))
  )
    return null;
  return w ? { ed, n, a, w } : null;
}
function tyFinish(x) {
  // a word has just been finished
  if (!x) return;
  const l = tyLow(x.w);
  if (tyLast && tyLast.n === x.n && tyLast.a === x.a && tyLast.w === x.w) return tyMine(x.w); // typed again on purpose
  if (G.own.includes(l)) return;
  if (tyOn('caps')) {
    if (/^i(?:'(?:m|ll|ve|d))?$/.test(l) && x.w[0] === 'i') return void tySwap(x, 'I' + x.w.slice(1));
    const { out, mine } = tyWords(),
      own = mine.form.get(l) || {},
      name = x.w === l && (own[l] || 0) <= (own[out.names.get(l)] || 0) && out.names.get(l);
    if (name) return void tySwap(x, name);
  }
  if (!tyOn('fix') || l.length < 2 || !/^\p{L}[\p{Ll}'’]+$/u.test(x.w) || (tyKnown(l) && !APOS[l])) return;
  if (APOS[l]) return void tySwap(x, likeTyped(x.w, APOS[l]));
  native?.postMessage({ op: 'spell', word: x.w }).then(r => {
    const to = chooseFix(l, r);
    if (!to || tyLow(to) === l) return;
    tySwap(x, likeTyped(x.w, (tyOn('caps') && tyWords().out.names.get(tyLow(to))) || to));
  }, console.warn);
}
function tyMine(w) {
  // leave this word alone from now on
  const l = tyLow(w);
  tyLast = null;
  if (G.own.includes(l)) return;
  G.own = [...G.own, l].slice(-400);
  saveLib();
  toast(`“${w}” will be left as you type it.`, 'Undo', () => {
    G.own = G.own.filter(x => x !== l);
    saveLib();
  });
}
document.addEventListener(
  'keydown',
  e => {
    if (e.key !== 'Enter' || !tyHere(e)) return;
    const s = getSelection();
    if (s.isCollapsed) tyFinish(wordAt(e.target, s.anchorNode, s.anchorOffset));
  },
  true,
);

/* ---------- the rest of a word, or the next few words, in gray at the cursor ---------- */
let gh = null, // { ed, n, o, add, from }
  ghQuiet = false;
const ghBox = document.createElement('div');
ghBox.id = 'ghost';
ghBox.setAttribute('aria-hidden', 'true');
document.body.append(ghBox);
function ghHide() {
  gh = null;
  ghBox.className = '';
}
function bestWord(part, before, msg) {
  // the likeliest word that starts this way: what follows the last word first, then this message, then everywhere
  const { out, mine } = tyWords(),
    l = tyLow(part);
  let best = '',
    top = 0;
  const seen = new Set();
  for (const [src, k] of [
    [out, 1],
    [mine, 2],
  ])
    for (const [w, n] of src.n) {
      if (!w.startsWith(l) || w.length < l.length + 2 || seen.has(w)) continue;
      const pair = before
          ? (out.two.get(before + ' ' + w)?.length || 0) + (mine.two.get(before + ' ' + w)?.length || 0)
          : 0,
        all = (out.n.get(w) || 0) + (mine.n.get(w) || 0);
      if (src === mine && !out.n.has(w) && n < 3) continue; // may be a slip
      seen.add(w);
      if (!pair && (l.length < 3 || all < 2)) continue;
      if ((out.n.get(l) || 0) + (mine.n.get(l) || 0) >= all) continue; // already a word, and a likelier one
      const here = tyIn(w, msg),
        v = pair * 12 + here * 3 + all * k;
      if (v > top) ((top = v), (best = w));
    }
  return best && (out.names.get(best) || best);
}
function tyIn(w, msg) {
  const { out } = tyWords();
  if (!out.per) {
    out.per = new Map();
    out.l.forEach((x, i) => out.per.set(out.msg[i] + x, (out.per.get(out.msg[i] + x) || 0) + 1));
  }
  return out.per.get(msg + w) || 0;
}
function nextWords(ctx, id, msg) {
  // up to five words that follow these in the outline or your notes
  const [a, b] = ctx.slice(-2);
  if (!b) return '';
  const { out, mine } = tyWords(),
    plainPair = [a, b].every(w => w.length < 4 || STOP.has(w)),
    found = new Map();
  let sum = 0;
  for (const src of [out, mine])
    for (const i of src.two.get(a + ' ' + b) || []) {
      if (src.end[i] || src.w[i + 1] == null) continue;
      const three = ctx.length > 2 && src.l[i - 2] === ctx.at(-3) && !src.end[i - 2];
      if (plainPair && !three) continue;
      const v = (three ? 6 : 1) + (src.id[i] === id ? 6 : src.msg[i] === msg ? 3 : 0),
        k = src.l[i + 1],
        f = found.get(k) || { v: 0, top: 0 };
      f.v += v;
      sum += v;
      if (v > f.top) Object.assign(f, { top: v, src, i });
      found.set(k, f);
    }
  const f = [...found.values()].sort((x, y) => y.v - x.v)[0];
  if (!f || f.v < sum * 0.3) return '';
  const words = [];
  for (let j = f.i + 1; j < f.src.w.length && words.length < 5; j++) {
    words.push(/^\p{Lu}+$/u.test(f.src.w[j]) && f.src.w[j].length > 1 ? f.src.l[j] : f.src.w[j]);
    if (f.src.end[j]) break;
  }
  while (words.length > 1 && STOP.has(tyLow(words.at(-1)))) words.pop(); // don’t stop at “of the”
  return words.length === 1 && words[0].length < 3 ? '' : words.join(' ');
}
function ghMake(ed, line) {
  // { add } goes after the cursor; { from, add } takes the place of a word being misspelled
  const row = ed.closest('.row')?.dataset.id,
    q = ed.closest('.qa') && S.questions.find(x => x.id === ed.closest('.qa').dataset.qid),
    id = row || (q && pointFor(q)) || '',
    msg = q?.msg || +(row || '').split('.')[0] || S.ui.msg,
    open = line.split(/[.!?;:,"“”()]/).at(-1),
    ctx = (open.match(TYW) || []).map(tyLow),
    part = (open.match(/[\p{L}'’]+$/u) || [''])[0];
  if (/[#@/][^\s]*$/.test(line)) return null;
  if (!part) {
    const t = /\s$/.test(line) && nextWords(ctx, id, msg);
    return t ? { add: t } : null;
  }
  if (part.length < 2) return null;
  const w = bestWord(part, ctx.at(-2), msg);
  if (w) return { add: w.slice(part.length), word: w };
  if (part.length > 5 && !tyKnown(tyLow(part))) {
    const near = nearStart(tyLow(part), msg);
    if (near) return { from: part, add: likeTyped(part, near) };
  }
  const t = tyKnown(tyLow(part)) && ctx.length > 1 && nextWords(ctx, id, msg);
  return t ? { add: ' ' + t } : { ask: part.length > 3 ? part : '' };
}
function nearStart(l, msg) {
  // “rightou” can only be on its way to “righteousness”
  const { out } = tyWords();
  let best = '',
    top = 0;
  for (const [w, n] of out.n) {
    if (n < 2 || w[0] !== l[0] || w.length <= l.length) continue;
    if (Math.min(...[-1, 0, 1].map(d => editsApart(l, w.slice(0, l.length + d), 1))) > 1) continue;
    const v = n + tyIn(w, msg) * 3;
    if (v > top) ((top = v), (best = w));
  }
  return best && (out.names.get(best) || best);
}
function ghSpot(ed) {
  // only at the end of a line, so it never covers your words
  const s = getSelection(),
    n = s.anchorNode,
    o = s.anchorOffset;
  if (!s.isCollapsed || n?.nodeType !== 3 || !o || !ed.contains(n) || n.data.slice(o).trim()) return null;
  let x = n;
  while (x !== ed && !x.nextSibling && !BLOCK.test(x.nodeName)) x = x.parentNode;
  const after = x === ed || BLOCK.test(x.nodeName) ? null : x.nextSibling;
  return !after || after.nodeName === 'BR' || BLOCK.test(after.nodeName) ? { n, o } : null;
}
function ghSoon(ed) {
  ghHide();
  if (!tyOn('words') || ghQuiet || !D.length) return;
  const at = ghSpot(ed),
    line = at && tyLine(ed);
  if (!line) return;
  const g = ghMake(ed, line);
  if (!g) return;
  if (g.add) return ghShow({ ed, ...at, ...g });
  if (!g.ask || !native) return;
  native.postMessage({ op: 'spell', word: g.ask, part: true }).then(r => {
    const s = getSelection(),
      w = (r?.more || []).find(
        x => tyLow(x).startsWith(tyLow(g.ask)) && x.length > g.ask.length + 1 && !/[\s-]/.test(x),
      );
    if (w && !gh && !r.whole && s.anchorNode === at.n && s.anchorOffset === at.o && editing() === ed)
      ghShow({ ed, ...at, add: w.slice(g.ask.length) });
  }, console.warn);
}
function ghShow(g) {
  const r = document.createRange();
  r.setStart(g.n, g.o - 1);
  r.setEnd(g.n, g.o);
  const c = [...r.getClientRects()].at(-1);
  if (!c) return;
  const css = getComputedStyle(g.n.parentElement),
    box = g.ed.getBoundingClientRect(),
    edge = box.right - parseFloat(getComputedStyle(g.ed).paddingRight),
    key = G.typing.taken < 5 ? '<kbd>Tab</kbd>' : '';
  for (const k of ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing'])
    ghBox.style[k] = css[k];
  const draw = t => {
    ghBox.innerHTML = `<span>${esc(t).replace(/^ /, '&nbsp;')}</span>${key}`;
    ghBox.className = 'show';
    ghBox.style.left = c.right + 'px';
    return c.right + ghBox.offsetWidth <= edge + 2;
  };
  if (g.from || !draw(g.add)) {
    // no room on this line: fewer words, or just below it
    while (!g.from && !g.word && / \S+ /.test(g.add + ' ') && g.add.trim().includes(' ')) {
      g.add = g.add.replace(/ \S+$/, '');
      if (draw(g.add)) break;
    }
    if (g.from || c.right + ghBox.offsetWidth > edge + 2) {
      draw(g.from ? g.add : (g.word || g.add).trim());
      ghBox.className = 'show under';
      ghBox.style.left =
        Math.max(box.left, Math.min(c.right - 20, innerWidth - ghBox.offsetWidth - 10)) + 'px';
      ghBox.style.top = c.bottom + 3 + 'px';
      return void (gh = g);
    }
  }
  ghBox.style.top = c.top + (c.height - ghBox.offsetHeight) / 2 + 'px';
  gh = g;
}
function ghTake() {
  const { ed, n, o, add, from } = gh,
    s = getSelection();
  ghHide();
  if (from) s.setBaseAndExtent(n, o - from.length, n, o);
  tyPut(add);
  if (G.typing.taken < 5) {
    G.typing.taken++;
    saveLib();
  }
  tyFinish(wordAt(ed, s.anchorNode, s.anchorOffset));
  ghSoon(ed);
}
document.addEventListener(
  'keydown',
  e => {
    if (!gh || e.isComposing) return;
    const free = !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey;
    if (free && (e.key === 'Tab' || e.key === 'ArrowRight')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return ghTake();
    }
    if (free && e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      ghQuiet = true;
    }
    if (e.key.length > 1) ghHide();
  },
  true,
);
document.addEventListener('input', e => {
  const ed = tyHere(e);
  if (!ed) return tyBusy || ghHide();
  if (e.inputType === 'historyUndo') {
    // taking back a change means you want the word as it was
    const x = tyLast;
    if (x && x.ed === ed && x.n.isConnected && x.n.data.slice(x.a, x.a + x.w.length) === x.w) {
      const s = getSelection();
      if (!s.isCollapsed) s.collapseToEnd();
      tyMine(x.w);
    }
    return ghHide();
  }
  if (e.inputType === 'insertText' && e.data && !/[\p{L}\d'’]$/u.test(e.data)) {
    ghQuiet = false;
    const s = getSelection();
    if (e.data.length === 1 && s.isCollapsed) tyFinish(wordAt(ed, s.anchorNode, s.anchorOffset - 1));
  }
  /^(insertText|deleteContentBackward)$/.test(e.inputType) ? ghSoon(ed) : ghHide();
});
document.addEventListener('selectionchange', () => {
  const s = getSelection();
  if (gh && (s.anchorNode !== gh.n || s.anchorOffset !== gh.o)) ghHide();
});
for (const t of ['focusout', 'scroll', 'mousedown']) document.addEventListener(t, () => gh && ghHide(), true);
addEventListener('resize', ghHide);

/* ---------- the switches ---------- */
const WRITING = [
  ['caps', 'Capital letters', 'Start sentences and names, such as God and Christ, with a capital.'],
  ['fix', 'Fix spelling', 'Correct a word when you finish it. ⌘Z puts yours back, and the app remembers.'],
  [
    'words',
    'Suggest words',
    'Gray words from the outline and your notes. Tab adds them, and Esc hides them.',
  ],
];
const setTyping = (k, on = !G.typing[k]) => {
  G.typing[k] = on;
  ghHide();
  saveLib();
  sendMenu();
};
const setAnswers = (on = !G.answers) => {
  G.answers = on;
  saveLib();
  sendMenu();
  const y = main.scrollTop;
  if (D.length && S.ui.view !== 'outline') draw();
  main.scrollTop = y;
};
const switchHTML = (id, on, t, d) =>
  `<label class="tog"><input type="checkbox" data-sw="${id}" ${on ? 'checked' : ''}><span><b>${t}</b><small>${d}</small></span></label>`;
function writingPane(d) {
  d.innerHTML =
    (PHONE
      ? ''
      : `<h3>While typing</h3>${WRITING.map(([k, t, x]) => switchHTML(k, G.typing[k], t, x)).join('')}`) +
    `<h3>Study questions</h3>${switchHTML('answers', G.answers, 'Suggested answers', 'Show a one-minute answer to speak from with each question.')}` +
    (G.own.length
      ? `<h3>Words left as you type them</h3><p class="own">${G.own.map(w => `<button data-own="${esc(w)}" title="Remove">${esc(w)} ×</button>`).join('')}</p>`
      : '');
  d.onchange = e => {
    const k = e.target.dataset.sw;
    if (k === 'answers') setAnswers(e.target.checked);
    else if (k) setTyping(k, e.target.checked);
  };
  d.onclick = e => {
    const w = e.target.dataset.own;
    if (!w) return;
    G.own = G.own.filter(x => x !== w);
    saveLib();
    writingPane(d);
  };
}

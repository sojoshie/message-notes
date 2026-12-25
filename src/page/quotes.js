/* ---------- selecting and quoting ---------- */
const supsOf = key =>
  key.includes('~')
    ? [...blockText(key).matchAll(/(^|[\s—“‘(])(\d{1,3})(?=\s?[A-Za-z“‘(])/g)].map(m => [
        m.index + m[1].length,
        m.index + m[0].length,
        +m[2],
      ])
    : [];
function refOf(key, s = 0, e = Infinity) {
  // the exact verses a selection covers, not the whole passage
  const [id, i] = key.split('~');
  if (i == null) return label(id);
  const full = P.get(id).v[i][0].replace(/^cf\. /, ''),
    m = full.match(/^(.*?) (\d+):(\d+)/),
    sup = supsOf(key);
  if (!m || !sup.length) return full;
  let c = +m[2],
    v = +m[3];
  const at = [[0, c, v]];
  for (const [p, , n] of sup) {
    if (n <= v) c++;
    v = n;
    at.push([p, c, v]);
  }
  if (s <= 0 && e >= blockText(key).length) return full;
  const a = at.filter(x => x[0] <= s).at(-1),
    z = at.filter(x => x[0] < e).at(-1);
  return `${m[1]} ${a[1]}:${a[2]}` + (a[1] === z[1] ? (a[2] === z[2] ? '' : '-' + z[2]) : `-${z[1]}:${z[2]}`);
}
function trimRefs(t) {
  // a whole point reads better without its list of references
  const i = t.lastIndexOf('—');
  if (i < 1) return t;
  const tail = t.slice(i + 1);
  return /\d/.test(tail) &&
    /^(?:cf\.|vv?\.|footnote|note|Hymns|#\d+|[1-3](?= [A-Z])|S\. S\.|[A-Z][a-z]+\.?|\d[\d:,a-z-]*|[\s;,.:])+$/.test(
      tail,
    )
    ? t.slice(0, i).trim()
    : t;
}
function pieceHTML(key, s, e) {
  const t = blockText(key),
    sup = supsOf(key);
  let h = '',
    p = s;
  for (const [a, b] of sup)
    if (a >= s && b <= e) {
      h += esc(t.slice(p, a)) + `<sup>${t.slice(a, b)}</sup>`;
      p = b;
    }
  h += esc(t.slice(p, e));
  const start = s === 0 || sup.some(x => x[0] === s || x[1] === s);
  return (
    (start ? '' : '...') +
    h +
    (e >= t.length ||
    sup.some(x => x[0] >= e && !t.slice(e, x[0]).trim()) ||
    /[.,;:!?”’)]$/.test(t.slice(0, e))
      ? ''
      : '...')
  );
}
const chipFor = (key, text) => `<a class="ref" data-ref="${key}" contenteditable="false">${esc(text)}</a>`;
const lineFor = (key, parts) => {
  // “text” (Eph. 2:10)
  const len = blockText(key).length,
    whole = parts.length === 1 && parts[0][0] <= 0 && parts[0][1] >= len;
  const txt =
    whole && !key.includes('~')
      ? esc(trimRefs(blockText(key)))
      : parts
          .map(([s, e]) => pieceHTML(key, s, e))
          .join(' ')
          .replace(/\.\.\. \.\.\./g, '...');
  return `“${txt}” (${chipFor(key, refOf(key, parts[0][0], parts.at(-1)[1]))})`;
};
const keyRank = key => {
  const [id, i] = key.split('~');
  return ORDER.indexOf(id) * 1000 + (i == null ? 0 : +i + 1);
};
function linesFor(items) {
  // one line per verse or point, in outline order
  const by = new Map();
  for (const [k, s, e] of items) by.set(k, [...(by.get(k) || []), [s, e]]);
  return [...by]
    .sort((a, b) => keyRank(a[0]) - keyRank(b[0]))
    .map(([k, p]) =>
      lineFor(
        k,
        p.sort((a, b) => a[0] - b[0]),
      ),
    );
}
const asQuotes = (lines, plainNote) =>
  lines.map(l => (plainNote ? `<div>${l}</div>` : `<blockquote>${l}</blockquote>`)).join('');

/* several selections at once: hold Command while selecting */
let tray = []; // [key, start, end], or { note, text, range } from your own notes
const trayKeys = () => tray.filter(Array.isArray),
  trayNotes = () => tray.filter(x => !Array.isArray(x));
function mergeRanges(l) {
  const out = [];
  for (const [k, s, e] of [...l].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]))) {
    const p = out.at(-1);
    if (p && p[0] === k && s <= p[2]) p[2] = Math.max(p[2], e);
    else out.push([k, s, e]);
  }
  return out;
}
const picked = () => mergeRanges([...trayKeys(), ...selectedNow()]);
function textAt(key, o) {
  const el = $(`[data-key="${key}"]`);
  if (!el) return;
  const w = document.createTreeWalker(el, 4);
  let n, last;
  while ((n = w.nextNode())) {
    last = n;
    if (o <= n.length) return [n, o];
    o -= n.length;
  }
  return last && [last, last.length];
}
function drawTray() {
  const rs = [];
  const whole = new Set(
    trayKeys()
      .filter(isWholeV)
      .map(x => x[0]),
  );
  $$('[data-vk]').forEach(p => p.classList.toggle('vsel', whole.has(p.dataset.vk)));
  for (const x of tray)
    if (Array.isArray(x)) {
      if (isWholeV(x)) continue;
      const a = textAt(x[0], x[1]),
        z = textAt(x[0], x[2]);
      if (a && z) {
        const r = document.createRange();
        r.setStart(...a);
        r.setEnd(...z);
        rs.push(r);
      }
    } else rs.push(x.range);
  if (CSS.highlights)
    rs.length ? CSS.highlights.set('tray', new Highlight(...rs)) : CSS.highlights.delete('tray');
}
const isWholeV = x => Array.isArray(x) && x[0].includes('~') && x[1] === 0 && x[2] === blockText(x[0]).length,
  wholeV = () => (tray.length === 1 && isWholeV(tray[0]) ? tray[0][0] : null);
function pickVerse(key) {
  // a click takes the whole verse, ready to quote or highlight; dragging still takes part of it
  tray = [[key, 0, blockText(key).length]];
  const p = $(`[data-vk="${key}"]`);
  lastBox = p.getBoundingClientRect();
  drawTray();
  qV() ? hideFloat() : showFloat();
  return p;
}
function clearTray() {
  if (tray.length) {
    tray = [];
    drawTray();
  }
}
function noteSel() {
  // text selected in a note shown beside a question. Notes you are writing are left alone, so formatting them always works
  const s = getSelection();
  if (!s.rangeCount || s.isCollapsed) return null;
  const el = n => (n.nodeType === 1 ? n : n.parentElement)?.closest('.mine[data-note]'),
    a = el(s.anchorNode);
  if (!a || a !== el(s.focusNode)) return null;
  const raw = s.toString().trim(),
    t = raw.replace(/\s+/g, ' ');
  let html = esc(t);
  if (/\n/.test(raw)) html = rangeHTML(s.getRangeAt(0)); // several lines: keep the bullets
  return t
    ? {
        html,
        note: a.dataset.note,
        text: t,
        range: s.getRangeAt(0).cloneRange(),
      }
    : null;
}
function collect() {
  const l = selectedNow(),
    n = l.length ? null : noteSel();
  if (!l.length && !n) return tray.length ? showFloat() : toast('Select some text first.');
  tray = [...mergeRanges([...trayKeys(), ...l]), ...trayNotes(), ...(n ? [n] : [])];
  lastBox = getSelection().getRangeAt(0).getBoundingClientRect();
  getSelection().removeAllRanges();
  drawTray();
  showFloat();
}
function collectWhole(key) {
  // Command-click takes a whole verse or point, or lets it go
  const has = tray.findIndex(x => x[0] === key && x[1] === 0 && x[2] === blockText(key).length);
  if (has >= 0) tray.splice(has, 1);
  else tray = [...mergeRanges([...trayKeys(), [key, 0, blockText(key).length]]), ...trayNotes()];
  lastBox = $(`[data-key="${key}"]`).getBoundingClientRect();
  drawTray();
  tray.length ? showFloat() : hideFloat();
}
function pickedSource() {
  // everything selected, ready to quote
  const l = picked(),
    notes = [...trayNotes(), ...(selectedNow().length ? [] : [noteSel()].filter(Boolean))];
  if (!l.length && !notes.length) return null;
  const nl = notes.map(n => `${n.html} (${chipFor(n.note, 'my note, ' + label(n.note))})`),
    lines = [...linesFor(l), ...nl],
    last = l.length ? (selectedNow().at(-1) || trayKeys().at(-1))[0].split('~')[0] : notes.at(-1).note;
  return { id: last, n: lines.length, html: asQuotes(lines), plain: asQuotes(lines, true) };
}
const doneQuoting = () => {
  clearTray();
  getSelection().removeAllRanges();
  hideFloat();
};
function quoteSel() {
  const p = pickedSource();
  if (!p && qV()) return quoteSrc('both');
  if (!p) return toast('Click a verse, or select some outline text, then quote it.');
  const ed = editing();
  if (qV()) {
    if (ed && !tray.length) return toast('Select text in the outline or notes on the right.');
    doneQuoting();
    return insertAnswer(p.html);
  }
  if (S.ui.view === 'index' && ixTab === 'group') return gsQuoteSel();
  if (!outV()) return;
  if (ed && !tray.length) return toast('Select outline or verse text to quote it here.');
  doneQuoting();
  const to = caretNote() || $('.note', rowOf(p.id)),
    r = to.closest('.row'),
    id = r.dataset.id;
  setCur(id);
  insertBlocks(to, p.plain, p.n, id === p.id ? '' : ` at your cursor, in ${path(id) || 'the general notes'}`);
  const b = r.getBoundingClientRect(),
    m = main.getBoundingClientRect();
  if (b.top > m.bottom - 80 || b.bottom < m.top + 60) r.scrollIntoView({ block: 'center' });
}
function askSel() {
  let p = pickedSource();
  const c = S.ui.cur;
  if (!p && c) p = { id: c, html: quote(c) + (S.notes[c] ? quoteNote(c) : '') };
  if (!p) return toast('Select some text first.');
  linkDialog(p.id, p);
  doneQuoting();
}

/* put quotes on their own lines, after the line you were last typing on */
let caret = null;
document.addEventListener('selectionchange', () => {
  const s = getSelection();
  if (!s.rangeCount) return;
  const n = s.anchorNode,
    ed = (n.nodeType === 1 ? n : n.parentElement)?.closest('.ans,.note');
  if (ed && s.isCollapsed) caret = { ed, r: s.getRangeAt(0).cloneRange() };
});
function caretNote() {
  // the note you were writing in, until you press Esc or scroll away from it
  const ed = caret?.ed;
  if (!ed?.isConnected || caret.left || !ed.matches('.note')) return null;
  const b = ed.closest('.row').getBoundingClientRect(),
    m = main.getBoundingClientRect();
  return b.bottom > m.top + 20 && b.top < m.bottom - 20 ? ed : null;
}
function placeCaret(ed) {
  const c = caret,
    s = getSelection();
  ed.focus({ preventScroll: true });
  if (c?.ed === ed && ed.contains(c.r.startContainer)) {
    s.removeAllRanges();
    s.addRange(c.r);
    s.collapseToEnd();
  } else caretEnd(ed);
  return s;
}
/* Quotes are placed straight on the page, which the editor's own undo doesn't see, so ⌘Z looks here first.
   An entry applies only while the text is exactly as the quote left it; typing after it is undone by the editor. */
const qSteps = [],
  edKey = ed => ed.closest('.qa')?.dataset.qid || ed.closest('[data-id]')?.dataset.id;
function undoQuote(ed, back) {
  const from = back ? 'b' : 'a',
    to = back ? 'a' : 'b',
    key = edKey(ed),
    i = qSteps.findLastIndex(x => x.key === key && !!x.undone === back && x[from] === ed.innerHTML);
  if (i < 0) return false;
  const x = qSteps[i];
  ed.innerHTML = x[to];
  x.undone = !back;
  caretEnd(ed);
  keep(ed);
  if (S.ui.view === 'questions') markUsed();
  $('#toast').classList.remove('show');
  return true;
}
function insertBlocks(ed, html, count = 1, where = '') {
  const was = ed.innerHTML;
  const BL = /^(DIV|P|UL|OL|BLOCKQUOTE)$/,
    s = placeCaret(ed),
    t = document.createElement('template');
  t.innerHTML = html + '<div><br></div>';
  let n = s.anchorNode,
    ref = null;
  const li = (n.nodeType === 1 ? n : n.parentElement).closest('li'),
    inList = li && ed.contains(li) && ![...t.content.children].some(x => $('ul,ol,div,blockquote', x));
  if (inList)
    for (const x of [...t.content.children]) {
      // in a list, each quote is the next item
      const i = document.createElement('li');
      i.append(...x.childNodes);
      x.replaceWith(i);
    }
  const last = t.content.lastChild,
    added = [...t.content.children].slice(0, -1);
  if (inList) {
    if (li.textContent.trim()) li.after(t.content);
    else li.replaceWith(t.content);
  } else {
    if (n === ed) ref = ed.childNodes[s.anchorOffset - 1] || null;
    else {
      let top = null;
      for (let x = n; x !== ed; x = x.parentNode) if (/^(UL|OL|BLOCKQUOTE)$/.test(x.nodeName)) top = x;
      if (top) ref = top;
      else {
        while (n.parentNode !== ed && !BL.test(n.parentNode.nodeName) && !BL.test(n.nodeName))
          n = n.parentNode;
        ref = n;
        if (
          n.parentNode !== ed &&
          !BL.test(n.nodeName) &&
          ![...n.parentNode.children].some(x => BL.test(x.nodeName))
        )
          ref = n.parentNode;
      }
    }
    while (
      ref?.nextSibling &&
      !BL.test(ref.nodeName) &&
      ref.nodeName !== 'BR' &&
      !BL.test(ref.nextSibling.nodeName) &&
      ref.nextSibling.nodeName !== 'BR'
    )
      ref = ref.nextSibling;
    const blank = ref && ref.nodeType === 1 && /^(DIV|P)$/.test(ref.nodeName) && !ref.textContent.trim();
    if (blank) ref.replaceWith(t.content);
    else if (ref) ref.after(t.content);
    else ed.prepend(t.content);
  }
  if (inList && last.nextElementSibling) {
    // between two bullets, no empty one is left behind
    const q = last.previousElementSibling;
    last.remove();
    s.selectAllChildren(q);
    s.collapseToEnd();
  }
  const nx = last.nextSibling;
  if (nx && nx.nodeType === 1 && /^(DIV|P|LI)$/.test(nx.nodeName) && !nx.textContent.trim()) nx.remove();
  if (last.isConnected) s.collapse(last, 0);
  keep(ed);
  qSteps.push({ key: edKey(ed), b: was, a: ed.innerHTML });
  if (qSteps.length > 60) qSteps.shift();
  toast((count > 1 ? `${count} quotes added` : 'Quote added') + where + '.', 'Undo', () => {
    if (ed.isConnected) {
      added.forEach(x => x.remove());
      keep(ed);
    }
  });
}

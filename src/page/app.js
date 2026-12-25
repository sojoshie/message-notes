const COL = {
  y: 'rgba(255, 212, 0, 0.45)',
  g: 'rgba(64, 200, 110, 0.36)',
  b: 'rgba(70, 160, 255, 0.32)',
  p: 'rgba(255, 95, 150, 0.32)',
};
const CNAME = { y: 'Yellow', g: 'Green', b: 'Blue', p: 'Pink' };

/* ---------- outline lookup ---------- */
const P = new Map(),
  ORDER = [];
for (const m of D) {
  P.set(String(m.n), {
    id: String(m.n),
    m,
    lv: -1,
    l: '',
    t: 'Scripture reading: ' + m.reading,
    v: m.verses,
  });
  ORDER.push(String(m.n));
  for (const p of m.points) {
    p.m = m;
    P.set(p.id, p);
    ORDER.push(p.id);
  }
}
const path = id => id.split('.').slice(1).join('.');
const label = id => 'Msg ' + id.split('.')[0] + (path(id) ? ' · ' + path(id) : ' · general');

/* ---------- state and saving ---------- */
const KEY = 'message-notes-' + T;
const blank = () => ({
  v: 1,
  notes: {},
  marks: {},
  stars: {},
  questions: [],
  review: {},
  prayers: [],
  walk: {}, // what you chose to practice
  talks: [], // speaking practice
  keep: {},
  hide: {},
  seen: {},
  today: null,
  ui: { msg: 1, view: 'outline', layout: 'beside', theme: 'light', fs: 16, hour: 60 },
});
function clean(html) {
  // keep only the formatting this app makes
  const doc = new DOMParser().parseFromString('<body>' + html, 'text/html');
  const ok = new Set([
    'B',
    'STRONG',
    'I',
    'EM',
    'U',
    'UL',
    'OL',
    'LI',
    'DIV',
    'P',
    'BR',
    'SPAN',
    'A',
    'BLOCKQUOTE',
    'SUP',
  ]);
  for (const e of [...doc.body.querySelectorAll('*')]) {
    if (
      ['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'SVG', 'MATH', 'TEMPLATE'].includes(e.tagName.toUpperCase())
    ) {
      e.remove();
      continue;
    }
    if (!ok.has(e.tagName)) {
      e.replaceWith(...e.childNodes);
      continue;
    }
    const bg = e.style.backgroundColor,
      ref = e.dataset.ref,
      bib = e.dataset.bib;
    for (const a of [...e.attributes]) e.removeAttribute(a.name);
    if (bg) e.style.backgroundColor = bg;
    if (e.tagName === 'A') {
      if (ref && blockText(ref) != null) {
        e.className = 'ref';
        e.dataset.ref = ref;
        e.contentEditable = 'false';
      } else if (bib && bibPath(bib)) {
        e.className = 'ref bib';
        e.dataset.bib = bib;
        e.setAttribute('href', RCV + bibPath(bib));
        e.contentEditable = 'false';
      } else e.replaceWith(...e.childNodes);
    }
  }
  return doc.body.innerHTML;
}
const ticksOf = t => {
  // what you ticked by hand when checking an answer
  const l = Object.entries(t && typeof t === 'object' ? t : {}).filter(([, v]) => v === 0 || v === 1);
  return l.length ? { ticks: Object.fromEntries(l) } : {};
};
function normalize(o) {
  if (!o || typeof o !== 'object' || typeof o.notes !== 'object' || !o.notes) throw Error('not a notes file');
  const s = blank();
  for (const [k, h] of Object.entries(o.notes)) if (P.has(k) && typeof h === 'string') s.notes[k] = clean(h);
  for (const [k, l] of Object.entries(o.marks || {}))
    if (blockText(k) != null && Array.isArray(l))
      s.marks[k] = l.filter(
        x =>
          Array.isArray(x) &&
          Number.isInteger(x[0]) &&
          Number.isInteger(x[1]) &&
          x[0] < x[1] &&
          'ygbpUB'.includes(x[2]),
      );
  for (const k of Object.keys(o.stars || {})) if (P.has(k)) s.stars[k] = 1;
  if (Array.isArray(o.questions))
    s.questions = o.questions.map(q => ({
      msg: D.some(m => m.n === q.msg) ? q.msg : +(q.links?.[0] || '1').split('.')[0],
      id: String(q.id).replace(/\W/g, ''),
      text: String(q.text || ''),
      answer: clean(String(q.answer || '')),
      say: clean(String(q.say || '')), // a short version to speak
      ...ticksOf(q.ticks),
      links: (q.links || []).filter(i => P.has(i)),
      done: !!q.done,
    }));
  for (const [k, r] of Object.entries(o.review || {}))
    if (D.some(m => String(m.n) === k)) s.review[k] = { take: clean(String(r?.take || '')) };
  if (Array.isArray(o.prayers))
    s.prayers = o.prayers
      .filter(p => p && typeof p.text === 'string' && D.some(m => m.n === p.m))
      .map(p => ({
        id: String(p.id).replace(/\W/g, ''),
        m: p.m,
        key: String(p.key || ''),
        text: p.text,
        d: String(p.d || ''),
      }));
  s.prayers.forEach(p => {
    if (p.key && !p.key.startsWith('x:') && blockText(p.key) == null) p.key = '';
  });
  for (const [k, w] of Object.entries(o.walk || {}))
    if (/^\w+$/.test(k) && typeof w?.text === 'string')
      s.walk[k] = {
        m: D.some(m => m.n === w.m) ? w.m : 1,
        go: P.has(w.go) ? w.go : '',
        text: w.text,
        plan: String(w.plan || ''),
        days: (Array.isArray(w.days) ? w.days : []).filter(d => /^\d{4}-\d\d-\d\d$/.test(d)),
        d: String(w.d || ''),
        end: String(w.end || ''),
      };
  if (Array.isArray(o.talks)) s.talks = o.talks.map(talkFrom).filter(Boolean);
  for (const f of ['keep', 'hide']) for (const k of Object.keys(o[f] || {})) s[f][k] = 1;
  for (const [k, d] of Object.entries(o.seen || {})) if (typeof d === 'string') s.seen[k] = d;
  if (o.today && Array.isArray(o.today.keys))
    s.today = { d: String(o.today.d), keys: o.today.keys.map(String) };
  const u = o.ui || {};
  s.ui = {
    msg: D.some(m => m.n === u.msg) ? u.msg : 1,
    view: ['outline', 'questions', 'index'].includes(u.view) ? u.view : 'outline',
    layout: u.layout === 'below' ? 'below' : 'beside',
    theme: u.theme === 'dark' ? 'dark' : 'light',
    fs: Math.min(32, Math.max(12, +u.fs || 16)),
    cur: P.has(u.cur) ? u.cur : null,
    q: u.q,
    nonav: !!u.nonav,
    hour: HOUR.includes(u.hour) ? u.hour : 60,
    check: !!u.check,
  };
  return s;
}
function blockText(key) {
  const [id, i] = key.split('~'),
    p = P.get(id);
  return p && (i == null ? p.t : p.v[i]?.[1]);
}

let S,
  loadProblem = '';
try {
  const raw = native ? window.__SAVED__ : JSON.parse(localStorage.getItem(KEY) || 'null');
  S = raw ? normalize(raw) : blank();
} catch (e) {
  S = blank();
  loadProblem = 'Your saved notes could not be read. The old copy was kept.';
  try {
    localStorage.setItem(KEY + '-damaged-' + Date.now(), localStorage.getItem(KEY));
  } catch {}
}
if (G.ui) Object.assign(S.ui, G.ui);
let timer,
  dirty = false,
  corpusStale = true;
const status = (t, bad) => {
  const e = $('#status');
  e.textContent = t;
  e.classList.toggle('bad', !!bad);
};
function save() {
  if (!D.length) return;
  dirty = true;
  corpusStale = true;
  LN = null;
  status('Saving…');
  syLater();
  clearTimeout(timer);
  timer = setTimeout(flush, 350);
}
async function flush() {
  clearTimeout(timer);
  if (!dirty) return true;
  dirty = false;
  const json = JSON.stringify(S);
  try {
    if (native) await native.postMessage({ op: 'save', id: T, json });
    else localStorage.setItem(KEY, json);
    if (!dirty) status('Saved');
    return true;
  } catch (e) {
    dirty = true;
    status('Not saved', true);
    toast('Your notes could not be saved. Use the menu to back them up now.');
    return false;
  }
}
window.flushNotes = flush;
addEventListener('pagehide', flush);
addEventListener('visibilitychange', () => document.hidden && flush());
if (!native)
  addEventListener('storage', e => {
    if (e.key === KEY) {
      clearTimeout(timer);
      dirty = false;
      toast('These notes changed in another window. Reload this one before you keep typing.');
      status('Reload needed', true);
    }
  });

let tt;
function toast(msg, act, fn) {
  const t = $('#toast');
  t.textContent = msg;
  clearTimeout(tt);
  if (act) {
    const b = document.createElement('button');
    b.textContent = act;
    b.onclick = () => {
      fn();
      t.classList.remove('show');
    };
    t.append(b);
  }
  t.classList.add('show');
  tt = setTimeout(() => t.classList.remove('show'), 6000);
}

/* ---------- marks on the outline ---------- */
const cover = (l, s, e, k) => {
  let p = s;
  for (const [a, b] of l.filter(x => x[2] === k).sort((x, y) => x[0] - y[0])) if (a <= p) p = Math.max(p, b);
  return p >= e;
};
const cut = (l, s, e, ks) =>
  l.flatMap(x =>
    !ks.includes(x[2]) || x[1] <= s || x[0] >= e
      ? [x]
      : [
          [x[0], s, x[2]],
          [e, x[1], x[2]],
        ].filter(y => y[0] < y[1]),
  );
function add(l, s, e, k) {
  l = cut(l, s, e, 'ygbp'.includes(k) ? 'ygbp' : k);
  for (const x of l.filter(x => x[2] === k && (x[1] === s || x[0] === e))) {
    s = Math.min(s, x[0]);
    e = Math.max(e, x[1]);
    l = l.filter(y => y !== x);
  }
  return [...l, [s, e, k]];
}
const CLS = { y: 'hy', g: 'hg', b: 'hb', p: 'hp', U: 'mu', B: 'mb' };
function paint(key) {
  // text of a point or verse, with its marks. References in a point are links
  const t = blockText(key),
    l = S.marks[key] || [],
    refs = key.includes('~') ? [] : pointRefs(key),
    sup = supsOf(key).map(x => x.slice(0, 2));
  const pts = [
    ...new Set([
      0,
      t.length,
      ...l.flatMap(x => [x[0], x[1]]),
      ...sup.flat(),
      ...refs.flatMap(x => [x.s, x.e]),
    ]),
  ]
    .filter(x => x <= t.length)
    .sort((a, b) => a - b);
  let h = '';
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]],
      c = l
        .filter(x => x[0] <= a && x[1] >= b)
        .map(x => CLS[x[2]])
        .join(' ');
    let s = esc(t.slice(a, b));
    if (sup.some(x => x[0] <= a && x[1] >= b)) s = `<sup>${s}</sup>`;
    const ref = refs.find(x => x.s <= a && x.e >= b);
    if (ref) s = `<a class="ol" data-r="${esc(ref.r)}">${s}</a>`;
    h += c ? `<span class="${c}">${s}</span>` : s;
  }
  return h;
}
function selectedNow() {
  // selected outline ranges as [key, start, end]
  const sel = getSelection();
  if (!sel.rangeCount || sel.isCollapsed) return [];
  const r = sel.getRangeAt(0),
    out = [];
  for (const el of $$('[data-key]')) {
    if (!r.intersectsNode(el)) continue;
    const len = el.textContent.length,
      off = (n, o) => {
        const q = document.createRange();
        q.selectNodeContents(el);
        q.setEnd(n, o);
        return q.toString().length;
      };
    let s = el.contains(r.startContainer) ? off(r.startContainer, r.startOffset) : 0,
      e = el.contains(r.endContainer) ? off(r.endContainer, r.endOffset) : len;
    const t = el.textContent;
    while (s < e && /\s/.test(t[s])) s++;
    while (e > s && /\s/.test(t[e - 1])) e--;
    if (s >= e) continue;
    const verse = el.dataset.key.includes('~'),
      w = verse ? /[\p{L}’']/u : /[\p{L}\p{N}’']/u;
    if (verse) {
      const x = supsOf(el.dataset.key).find(x => x[0] < e && x[1] >= e);
      if (x && x[0] > s) {
        e = x[0];
        while (e > s && /\s/.test(t[e - 1])) e--;
      }
    } // ran into the next verse’s number
    while (s > 0 && w.test(t[s]) && w.test(t[s - 1])) s--;
    while (e < t.length && w.test(t[e - 1]) && w.test(t[e])) e++; // whole words
    out.push([el.dataset.key, s, e]);
  }
  return out;
}
function reselect(l) {
  const a = textAt(l[0][0], l[0][1]),
    z = textAt(l.at(-1)[0], l.at(-1)[2]);
  if (a && z) getSelection().setBaseAndExtent(...a, ...z);
}
const undoStack = [];
function mark(k, keep = true) {
  const l = picked();
  if (!l.length) return false;
  undoStack.push(l.map(([key]) => [key, S.marks[key]]));
  if (undoStack.length > 200) undoStack.shift();
  const off = k !== 'x' && l.every(([key, s, e]) => cover(S.marks[key] || [], s, e, k));
  for (const [key, s, e] of l) {
    const cur = S.marks[key] || [],
      n = k === 'x' ? cut(cur, s, e, 'ygbpUB') : off ? cut(cur, s, e, k) : add(cur, s, e, k);
    if (n.length) S.marks[key] = n;
    else delete S.marks[key];
    $$(`[data-key="${key}"]`).forEach(x => (x.innerHTML = paint(key)));
  }
  if (tray.length) {
    tray = l;
    getSelection().removeAllRanges();
    drawTray();
  } else if (keep) reselect(l);
  else getSelection().removeAllRanges();
  save();
  return true;
}
function pageUndo(back) {
  // from the Edit menu: true when the page undid something itself
  if ($('#pal').open || $('#dlg').open || $('#pray').open || $('#talk').open) return false;
  const ed = editing();
  if (ed) return undoQuote(ed, back);
  if (
    S.ui.view !== 'outline' ||
    back ||
    document.activeElement.matches('input,textarea') ||
    !undoStack.length
  )
    return false;
  undoMark();
  return true;
}
function undoMark() {
  const u = undoStack.pop();
  if (!u) return;
  for (const [key, old] of u) {
    if (old) S.marks[key] = old;
    else delete S.marks[key];
    $$(`[data-key="${key}"]`).forEach(x => (x.innerHTML = paint(key)));
  }
  save();
}

/* ---------- formatting: one set of buttons for the outline and your notes ---------- */
let pen = null;
const editing = () => (document.activeElement?.isContentEditable ? document.activeElement : null);
function setPen(k) {
  pen = pen === k ? null : k;
  document.body.classList.toggle('pen', !!pen);
  $$('.tools [data-f]').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === pen));
}
function format(k, sticky) {
  const ed = editing();
  if (ed && !(tray.length && getSelection().isCollapsed)) {
    if (k === 'B') document.execCommand('bold');
    else if (k === 'U') document.execCommand('underline');
    else if (k === 'I') document.execCommand('italic');
    else if (k === 'x') {
      document.execCommand('removeFormat');
      document.execCommand('hiliteColor', false, 'transparent');
    } else {
      if (getSelection().isCollapsed && sticky) return setPen(k);
      const now = String(
        document.queryCommandValue('hiliteColor') || document.queryCommandValue('backColor'),
      ).replace(/\s/g, '');
      document.execCommand('hiliteColor', false, now === COL[k].replace(/\s/g, '') ? 'transparent' : COL[k]);
    }
    return;
  }
  if (k === 'I') return;
  if (!mark(k) && sticky && k !== 'x') setPen(k);
}
let lastBox = null;
function writingSel() {
  // words selected in the note or answer you are writing
  const ed = editing(),
    s = getSelection();
  return (
    !PHONE &&
    !tray.length &&
    ed?.matches('.note,.ans,.sayt,.rvt') &&
    s.rangeCount &&
    !s.isCollapsed &&
    ed.contains(s.anchorNode) &&
    !!s.toString().trim() &&
    !$('#peek').classList.contains('show')
  );
}
function showFloat() {
  const mine = writingSel();
  $('.float').classList.toggle('writing', mine);
  if (mine) {
    $('.float').classList.remove('noteonly');
    return placeFloat();
  }
  if (qV() && wholeV()) return hideFloat();
  const f = $('.float'),
    l = picked(),
    live = selectedNow().length,
    note = trayNotes().length || (!live && !editing() && noteSel());
  if (!(l.length || note) || (editing() && !tray.length)) return f.classList.remove('show');
  const n = tray.length + (live ? 1 : 0);
  f.classList.toggle('noteonly', !l.length);
  $('.cntr', f).textContent = tray.length ? `${n} selected` : '';
  $('[data-a=untray]', f).hidden = !tray.length;
  $('[data-a=quote]', f).textContent =
    qV() || S.ui.view === 'index' ? 'Quote in answer' : caretNote() ? 'Quote at cursor' : 'Quote in note';
  $('[data-a=quote]', f).title = keyHint('quote');
  $('[data-a=ask]', f).hidden = !outV();
  $('[data-a=ask]', f).title = keyHint('ask');
  $('[data-a=quote]', f).hidden =
    (S.ui.view === 'index' && !(ixTab === 'group' && trayRoot?.isConnected)) || (outV() && !l.length);
  placeFloat();
}
function placeFloat() {
  const f = $('.float'),
    s = getSelection(),
    r = s.rangeCount && !s.isCollapsed ? s.getRangeAt(0).getBoundingClientRect() : lastBox;
  if (!r) return;
  f.classList.add('show');
  f.style.left =
    Math.max(8, Math.min(innerWidth - f.offsetWidth - 8, r.left + r.width / 2 - f.offsetWidth / 2)) + 'px';
  f.style.top =
    (r.top > 100
      ? Math.min(innerHeight - 50, r.top - f.offsetHeight - 8)
      : Math.min(innerHeight - 50, Math.max(60, r.bottom + 8))) + 'px';
}
const hideFloat = () => $('.float').classList.remove('show');
let held = false, // the mouse button is down
  selDue = 0;
document.addEventListener('mousedown', () => (held = true), true);
document.addEventListener('mouseup', () => (held = false), true);
document.addEventListener('selectionchange', () => {
  // selecting with the keyboard brings up the same bar
  clearTimeout(selDue);
  if (PHONE || !editing() || tray.length) return;
  if (getSelection().isCollapsed) hideFloat();
  else if (!held) selDue = setTimeout(() => !held && writingSel() && showFloat(), 200);
});

/* ---------- outline view ---------- */
const main = $('main'),
  open = new Set();
const plain = h => {
  const d = document.createElement('div');
  d.innerHTML = h.replace(/<(div|p|li|br)\b/g, ' <$1');
  return d.textContent.replace(/\s+/g, ' ').trim();
};
const noted = id => !!S.notes[id];
const linked = id =>
  S.questions.filter(
    q =>
      q.links.includes(id) || q.answer.includes(`data-ref="${id}"`) || q.answer.includes(`data-ref="${id}~`),
  );
function acts(p) {
  const n = p.v.length,
    q = linked(p.id).length;
  return (
    (n
      ? `<button data-a="verses" aria-expanded="${open.has(p.id)}">${open.has(p.id) ? 'Hide' : 'Show'} ${n} verse${n > 1 ? 's' : ''}</button>`
      : '') +
    `<button class="more ${S.stars[p.id] ? 'on' : ''}" data-a="star" title="${S.stars[p.id] ? 'Remove star' : 'Star this point'} (⌘D)" aria-label="${S.stars[p.id] ? 'Remove star' : 'Star this point'}">${S.stars[p.id] ? '★' : '☆'}</button>` +
    `<button class="more ${q ? 'on' : ''}" data-a="link" title="${q ? `Used in ${q} question${q > 1 ? 's' : ''}` : 'Save this point for a study question'}">${q ? `${q} question${q > 1 ? 's' : ''}` : '+ Question'}</button>`
  );
}
const verses = p =>
  open.has(p.id)
    ? p.v
        .map(
          ([r], i) =>
            `<p data-vk="${p.id}~${i}"><b class="r">${esc(r)}</b> — <span class="vt" data-key="${p.id}~${i}">${paint(p.id + '~' + i)}</span>${bibBtn(r)}</p>`,
        )
        .join('')
    : '';
function row(p) {
  return `<section class="row lv${p.lv} ${noted(p.id) ? 'has' : ''} ${S.ui.cur === p.id ? 'cur' : ''}" data-id="${p.id}">
<div class="pt"><span class="lab">${p.l ? esc(p.l) + (p.l.endsWith(')') ? '' : '.') : ''}</span><div><span class="txt" data-key="${p.id}">${paint(p.id)}</span> <span class="acts">${acts(p)}</span></div></div>
<div class="note" contenteditable="true" spellcheck="true" role="textbox" aria-multiline="true" aria-label="Notes on ${esc(label(p.id))}" data-ph="${p.lv < 0 ? 'Speaker, date and general notes' : 'Write here'}">${S.notes[p.id] || ''}</div>
<div class="vs">${verses(p)}</div></section>`;
}
function drawOutline() {
  const m = D.find(x => x.n === S.ui.msg);
  if (!S.ui.cur || S.ui.cur.split('.')[0] !== String(m.n)) S.ui.cur = String(m.n);
  main.innerHTML =
    `<div class="msg">${splitter('o', 'Resize outline and notes')}<p class="kick">Message ${m.n}${linkAllBtn()}</p><h1>${esc(m.title)}</h1>` +
    [P.get(String(m.n)), ...m.points].map(row).join('') +
    `<div class="pager">${m.n > 1 ? `<button data-go="${m.n - 1}">← Message ${m.n - 1}</button>` : '<span></span>'}${m.n < D.length ? `<button data-go="${m.n + 1}">Message ${m.n + 1} →</button>` : ''}</div></div>`;
}
const rowOf = id => $(`.row[data-id="${id}"]`);
function setCur(id) {
  if (S.ui.cur === id && rowOf(id)?.classList.contains('cur')) return;
  $('.row.cur')?.classList.remove('cur');
  S.ui.cur = id;
  rowOf(id)?.classList.add('cur');
  save();
}
function caretEnd(el) {
  el.focus({ preventScroll: true });
  const s = getSelection();
  s.selectAllChildren(el);
  s.collapseToEnd();
}
function focusNote(id) {
  const r = rowOf(id);
  if (!r) return;
  setCur(id);
  if (PHONE) return r.scrollIntoView({ block: 'nearest' });
  const ed = $('.note', r);
  caret?.ed === ed ? placeCaret(ed) : caretEnd(ed); // back to where you were in it
  const b = r.getBoundingClientRect(),
    m = main.getBoundingClientRect();
  if (b.top < m.top + 70 || b.bottom > m.bottom - 90) glide(b.top - m.top - m.height * 0.3);
}
function step(d) {
  const ids = $$('.row').map(r => r.dataset.id),
    i = ids.indexOf(S.ui.cur) + d;
  if (ids[i]) focusNote(ids[i]);
}
function stepOut(d) {
  // the arrow keys, when you aren't writing: down through the points, and the verses of any point that shows them
  const line = $$('.row').flatMap(r => [r.dataset.id, ...$$('.vs [data-vk]', r).map(v => v.dataset.vk)]),
    k = line[line.indexOf(wholeV() || S.ui.cur) + d];
  if (!k) return;
  clearTray();
  hideFloat();
  setCur(k.split('~')[0]);
  const el = k.includes('~') ? $(`[data-vk="${k}"]`) : rowOf(k),
    b = el.getBoundingClientRect(),
    m = main.getBoundingClientRect();
  if (b.top < m.top + 70) glide(b.top - m.top - 90);
  else if (b.bottom > m.bottom - 60) glide(Math.min(b.bottom - m.bottom + 90, b.top - m.top - 90));
  if (k.includes('~')) pickVerse(k);
}
function dropPicked() {
  // nothing stays selected in verses that are being hidden
  clearTray();
  hideFloat();
  if (!editing()) getSelection().removeAllRanges();
}
function toggleVerses(id, force) {
  const p = P.get(id);
  if (!p.v.length) return;
  (force ?? !open.has(id)) ? open.add(id) : open.delete(id);
  if (!open.has(id)) dropPicked();
  const r = rowOf(id);
  if (r) {
    slide($('.vs', r), () => {
      $('.vs', r).innerHTML = verses(p);
      $('.acts', r).innerHTML = acts(p);
    });
    fadeIn($$('.vs p[data-vk]', r), -4);
  }
}
function go(id, key) {
  S.ui.view = 'outline';
  S.ui.msg = +id.split('.')[0];
  S.ui.cur = id;
  if (key?.includes('~')) open.add(id);
  draw();
  const r = rowOf(id),
    t = key ? $(`[data-key="${key}"]`) || r : r;
  const b = t.getBoundingClientRect(),
    m = main.getBoundingClientRect();
  main.scrollTop += b.top - m.top - m.height * 0.25;
  r.classList.add('flash');
  setTimeout(() => r.classList.remove('flash'), 1200);
  if (!PHONE) caretEnd($('.note', r));
  save();
}
function drawNav() {
  const ixv = S.ui.view === 'index';
  $('nav').innerHTML =
    (ixv ? ixNav() : '') +
    D.map(m => {
      const pre = m.n + '.',
        qv = S.ui.view === 'questions',
        ql = qsOf(m.n),
        on = ixv && !oneMsg() ? m.n === ixMsg : m.n === S.ui.msg;
      const c = qv
        ? ql.length
          ? `${ql.filter(q => q.done).length}/${ql.length}`
          : ''
        : Object.keys(S.notes).filter(k => k === String(m.n) || k.startsWith(pre)).length || '';
      return (
        `<button data-go="${m.n}" class="${on ? 'on' : ''}"><span class="n">${m.n}</span><span>${esc(m.title)}</span><span class="cnt" title="${qv ? 'Questions finished' : 'Points with notes'}">${c}</span></button>` +
        (on && outV()
          ? '<div class="sub">' +
            m.points
              .filter(p => !p.lv)
              .map(p => {
                const n = Object.keys(S.notes).filter(k => k === p.id || k.startsWith(p.id + '.')).length;
                return `<button data-go="${p.id}"><span class="n">${p.l}.</span><span>${esc(p.t)}</span><span class="cnt">${n || ''}</span></button>`;
              })
              .join('') +
            '</div>'
          : '')
      );
    }).join('');
}

/* ---------- search ---------- */
const STOP = new Set(
  'a an and are as at be been but by can did do does for from had has have he her him his how i in into is it its may me my not of on or our she should so than that the their them then there these they this those to unto us was we were what when where which who whom why will with would you your according explain describe mean means message say says'.split(
    ' ',
  ),
);
const stem = w => (w.length > 4 ? w.replace(/(?:ing|ed|es|s|ly)$/, '') : w.replace(/s$/, ''));
const words = s =>
  (
    s
      .toLowerCase()
      .replace(/’/g, "'")
      .match(/[\p{L}\d]+/gu) || []
  )
    .filter(w => !STOP.has(w))
    .map(stem)
    .filter(Boolean);
let corpus, df;
function buildCorpus() {
  if (corpus && (!corpusStale || at)) return;
  corpusStale = false;
  df = new Map();
  corpus = [];
  for (const id of ORDER) {
    const p = P.get(id),
      tf = new Map(),
      put = (s, w) => {
        for (const x of words(s)) tf.set(x, (tf.get(x) || 0) + w);
      };
    const note = S.notes[id] ? plain(S.notes[id]) : '';
    put(p.t, 1);
    if (note) put(note, 3);
    p.v.forEach(v => put(v[1], 0.25));
    for (const key of [id, ...p.v.map((_, i) => id + '~' + i)])
      for (const [a, b] of S.marks[key] || []) put(blockText(key).slice(a, b), 1);
    for (const w of tf.keys()) df.set(w, (df.get(w) || 0) + 1);
    corpus.push({ id, tf, note, len: [...tf.values()].reduce((a, b) => a + b, 0) });
  }
}
function rank(q, n = 25, mine = false) {
  buildCorpus();
  const ws = [...new Set(words(q))],
    N = corpus.length,
    avg = 60;
  return corpus
    .filter(c => !mine || c.note || Object.keys(S.marks).some(k => k.split('~')[0] === c.id) || S.stars[c.id])
    .map(c => {
      let s = 0;
      for (const w of ws) {
        const f = c.tf.get(w);
        if (f) s += (Math.log(1 + N / df.get(w)) * f * 2.2) / (f + 1.2 * (0.4 + (0.6 * c.len) / avg));
      }
      return { id: c.id, note: c.note, s };
    })
    .filter(x => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, n);
}
const ROM = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii'];
const CODES = ORDER.filter(i => path(i)).map(id => {
  const s = path(id).toLowerCase().split('.');
  return { id, m: +id.split('.')[0], a: s.join(''), b: ROM.indexOf(s[0]) + s.slice(1).join('') };
});
function byNumber(q) {
  // "2b3", "II.B.3", or "5 2b3" for another message
  q = q
    .toLowerCase()
    .trim()
    .replace(/\b(?:outline|point|pt)\b\.?/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const spaced = /^\d \w/.test(q)
    ? CODES.filter(c => c.m === S.ui.msg && (c.a === q.replace(/ /g, '') || c.b === q.replace(/ /g, ''))).map(
        c => c.id,
      )
    : [];
  let m = S.ui.msg;
  const x = q.match(/^(m|msg|message)?\s*(\d{1,2})(?:[\s:·]+(.*))?$/),
    other = x && D.some(d => d.n === +x[2]) ? x[2] : null;
  if (other && x[3]) {
    m = +other;
    q = x[3];
  } else if (other && x[1]) return [other];
  const whole = other && !x[3] ? [other] : [];
  q = q.replace(/[\s.()]/g, '');
  if (!q || q.length > 9) return [];
  const same = CODES.filter(c => c.m === m),
    hit = same.filter(c => c.a === q || c.b === q),
    more = same.filter(c => !hit.includes(c) && (c.a.startsWith(q) || c.b.startsWith(q)));
  if (!hit.length && !more.length && !other) {
    const g = q.match(/^m?(\d{1,2})(\w+)$/);
    if (g && D.some(d => d.n === +g[1]))
      hit.push(...CODES.filter(c => c.m === +g[1] && (c.a === g[2] || c.b === g[2])));
  }
  return [...new Set([...spaced, ...[...hit, ...more].slice(0, 8).map(c => c.id), ...whole])];
}
const normRef = s =>
  s
    .toLowerCase()
    .replace(/^cf\. /, '')
    .replace(/[.\s]/g, '');
let ALLV;
function search(q, only) {
  const out = [],
    seen = new Set(),
    push = (id, k, t, key, sub) => {
      const u = id + (key || '');
      if (!seen.has(u)) {
        seen.add(u);
        out.push({ id, k, t, key, sub });
      }
    };
  for (const id of byNumber(q)) push(id, label(id), path(id) ? P.get(id).t : P.get(id).m.title);
  const low = q.toLowerCase().trim();
  if (!only && low[0] === '#')
    for (const [t, l] of tagMap())
      if (t.includes(low.slice(1)))
        out.push({ tag: t, k: '#' + t, t: `Everything tagged #${t} (${l.length})` });
  if (!only && low.length > 1) {
    S.questions.forEach((x, i) => {
      if ((x.text + ' ' + plain(x.answer) + ' ' + plain(x.say || '')).toLowerCase().includes(low))
        out.push({ q: x.id, k: qName(x), t: x.text });
    });
    if (/\d/.test(low) && /[a-z]{2}/.test(low)) {
      const lr = looseRefs(q),
        ns = lr.length ? lr.map(r => normRef(r.r) + (r.v ? '' : ':')) : [normRef(q)];
      ALLV ||= ORDER.flatMap(id => P.get(id).v.map((v, i) => [id, i, v[0], normRef(v[0])]));
      for (const [id, i, r, k] of ALLV.filter(v => ns.some(n => v[3].startsWith(n))).slice(0, 10))
        push(id, label(id), blockText(id + '~' + i), id + '~' + i, r);
      for (const r of lr.slice(0, 2))
        out.push({ bib: r.r, k: r.r, t: 'Read in the Recovery Version online ↗' });
    }
  }
  if (low.length > 1) {
    buildCorpus();
    const lit = corpus
      .filter(c => c.note.toLowerCase().includes(low) || P.get(c.id).t.toLowerCase().includes(low))
      .sort((a, b) => !!b.note - !!a.note)
      .slice(0, 15);
    for (const c of lit) push(c.id, label(c.id), P.get(c.id).t, null, c.note);
    for (const c of rank(q, 15)) push(c.id, label(c.id), P.get(c.id).t, null, c.note);
  }
  return out.slice(0, 40);
}
let pal = { list: [], i: 0 };
function palette() {
  // Escape puts the cursor back where it was
  if ($('#pal').open) return $('#pal input').select();
  atClose();
  const d = $('#pal'),
    ed = editing(),
    g = getSelection();
  pal.back = ed && g.rangeCount ? { ed, r: g.getRangeAt(0).cloneRange() } : null;
  $('input', d).value = '';
  drawPal();
  d.showModal();
  $('input', d).focus();
}
function drawPal() {
  pal.list = search($('#pal input').value);
  pal.i = 0;
  $('#pal .res').innerHTML =
    pal.list
      .map(
        (r, i) =>
          `<button data-i="${i}" aria-selected="${!i}" tabindex="-1"><span class="k">${esc(r.k)}</span><span><span class="clamp">${esc(r.t)}</span>${r.sub ? `<small class="clamp">${r.key ? '' : 'Your note: '}${esc(r.sub)}</small>` : ''}</span></button>`,
      )
      .join('') || ($('#pal input').value ? '<p class="empty">Nothing matches that.</p>' : '');
}
function pickPal(i) {
  const r = pal.list[i];
  if (!r) return;
  pal.back = null;
  $('#pal').close();
  if (r.bib) return openBible(r.bib);
  if (r.tag) {
    ixTag = r.tag;
    ixMsg = 0;
    openIx('tags');
  } else if (r.q) openQ(S.questions.find(q => q.id === r.q));
  else go(r.id, r.key);
}

/* ---------- study questions: one worksheet per message, sources alongside ---------- */
const newQ = (text, msg = S.ui.msg) => ({
  id: 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
  msg,
  text,
  answer: '',
  say: '',
  links: [],
  done: false,
});
const qsOf = (m = S.ui.msg) => S.questions.filter(q => q.msg === m);
const curQ = () => qsOf().find(q => q.id === S.ui.q) || qsOf()[0];
const qName = q => `Msg ${q.msg} · Question ${qsOf(q.msg).indexOf(q) + 1}`;
const qaOf = id => $(`.qa[data-qid="${id}"]`);
const NUMW = 'one two three four five six seven eight nine ten eleven twelve'.split(' ');

function splitQs(t, msg) {
  // numbered list or one per line; "Message 3" lines switch message
  const head = /^\s*(?:message|msg\.?|lesson)\s+(\d{1,2}|[a-z]+)\b[^?]*$/i,
    num = /^\s*(?:\(?\d{1,3}[.):]|q\d*[.):]|[-•*])\s*/i,
    sub = /^\s*\(?[a-z][.)]\s/i;
  const L = t
      .replace(/\r/g, '')
      .split('\n')
      .filter(l => l.trim()),
    numbered = L.some(l => num.test(l)),
    out = [];
  let fresh = true;
  for (const l of L) {
    const h = l.match(head),
      n = h && (+h[1] || NUMW.indexOf(h[1].toLowerCase()) + 1);
    if (n && D.some(d => d.n === n)) {
      msg = n;
      fresh = true;
      continue;
    }
    if (!numbered || num.test(l)) out.push({ msg, text: l.replace(num, '').trim() });
    else if (fresh || !out.length) {
      if (/\?/.test(l) || l.trim().split(/\s+/).length > 6) out.push({ msg, text: l.trim() });
      else continue;
    } // a short heading above the list
    else out.at(-1).text += (sub.test(l) ? '\n' : ' ') + l.trim();
    fresh = false;
  }
  return out.filter(q => q.text);
}

/* links and quotes: a source is a point ("1.I.A") or one of its verses ("1.I.A~2") */
const srcLabel = key => (key.includes('~') ? `${refOf(key)} (${label(key.split('~')[0])})` : label(key));
const chip = key => chipFor(key, key.includes('~') ? refOf(key) : label(key));
const quote = key => asQuotes(linesFor([[key, 0, blockText(key).length]]));
const quoteNote = id => `<blockquote>${S.notes[id]} (${chipFor(id, 'my note, ' + label(id))})</blockquote>`;
const markPicks = id =>
  mergeRanges(
    Object.entries(S.marks)
      .filter(([k]) => k.split('~')[0] === id)
      .flatMap(([k, l]) => l.map(([s, e]) => [k, s, e])),
  );
function insertAnswer(html) {
  const q = curQ();
  if (!q) return toast('Add a question first.');
  const ed = $('.ans', qaOf(q.id));
  let s;
  if (html.startsWith('<blockquote')) {
    insertBlocks(ed, html, html.split('<blockquote').length - 1);
    s = getSelection();
  } else {
    s = placeCaret(ed);
    document.execCommand(
      'insertHTML',
      false,
      (/\S$/.test(s.anchorNode.nodeType === 3 ? s.anchorNode.data.slice(0, s.anchorOffset) : '')
        ? '&nbsp;'
        : '') +
        html +
        '&nbsp;',
    );
    keep(ed);
  }
  const w = $('.ws'),
    y = s.getRangeAt(0).getBoundingClientRect(),
    b = w.getBoundingClientRect(),
    el = y.height
      ? y
      : (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement).getBoundingClientRect();
  if (el.bottom > b.bottom - 40 || el.top < b.top + 20) w.scrollTop += el.top - b.top - b.height * 0.5;
  if (PHONE && !G.wide) document.activeElement.blur(); // still choosing from the outline: leave the keyboard down
}

/* worksheet */
let findQ = '',
  onlyMine = false,
  srcTab = 'msg';
const srcOpen = new Set();
const savedChips = q =>
  q.links.length
    ? `<div class="saved"><span class="quiet">Saved for this question</span>${q.links.map(id => `<span class="sv" data-id="${id}">${chip(id)}<button data-a="unlink" aria-label="Remove ${esc(label(id))}" title="Remove">×</button></span>`).join('')}</div>`
    : '';
function qaHTML(q, i) {
  return `<section class="qa ${q === curQ() ? 'on' : ''}" data-qid="${q.id}"><div class="qh"><span class="qn">${i + 1}.</span><div class="ed qt" contenteditable="plaintext-only" data-ed="text" role="textbox" aria-label="Question ${i + 1}">${esc(q.text)}</div></div>
<div class="qb"><div class="saves">${savedChips(q)}</div>${sayBlock(q)}<div class="ed ans" contenteditable="true" spellcheck="true" data-ed="answer" data-ph="Write your answer. Type @ for a verse or point, or / for more." role="textbox" aria-multiline="true" aria-label="Answer to question ${i + 1}">${q.answer}</div>
<div class="ops"><button data-a="done" aria-pressed="${q.done}">${q.done ? '✓ Finished' : 'Mark finished'}</button><button data-a="talkq" title="Answer it out loud in 60 seconds">Practice aloud</button><label class="quiet">Move to <select data-mv aria-label="Move question ${i + 1} to another message">${D.map(m => `<option value="${m.n}" ${m.n === q.msg ? 'selected' : ''}>Message ${m.n}</option>`).join('')}</select></label><button class="quiet" data-a="delq">Delete</button></div></div></section>`;
}
const qTally = () => {
  const l = qsOf(),
    n = l.filter(q => q.done).length;
  return `${n} of ${l.length} finished`;
};
function drawQuestions() {
  const m = D.find(x => x.n === S.ui.msg),
    l = qsOf();
  S.ui.q = curQ()?.id;
  main.innerHTML =
    `<div class="qv ${G.wide ? 'wide' : ''}"><div class="ws">${wideBtn()}<p class="kick quiet">Message ${m.n} study questions</p><h1>${esc(m.title)}</h1>` +
    (l.length
      ? `<div class="bar qbar"><span class="quiet" id="tally">${qTally()}</span><button data-a="paste">Add questions</button><button data-a="copyall">Copy answers</button>${linkAllBtn()}${l.some(q => q.answer.includes('data-')) ? '<span class="key"><span class="kpoint">Outline point</span><span class="kverse">Verse</span><span>My words</span></span>' : ''}</div>${l.map(qaHTML).join('')}`
      : `<div class="empty"><p>Paste this message’s questions and answer them here, with the outline and your notes alongside to link or quote.</p><p>You can also paste the questions for every message at once. Lines such as “Message 3” sort them into place.</p><p><button class="primary" data-a="paste">Add questions</button></p></div>`) +
    `</div>${splitter('q', 'Resize questions and outline')}<aside class="src" aria-label="Outline and notes to use in your answers"><div class="srch"><div class="bar"><button data-src="msg" aria-pressed="${srcTab === 'msg'}">This message</button><button data-src="sug" aria-pressed="${srcTab === 'sug'}">Suggested</button><label><input type="checkbox" id="om" ${onlyMine ? 'checked' : ''}>Only my notes and marks</label><button class="srcdone primary" data-a="wide">Done</button></div><input id="fq" type="search" placeholder="Search all messages" value="${esc(findQ)}" aria-label="Search all messages"></div><div id="srcl"></div></aside></div>`;
  drawSrc();
  atQ = '';
  dimSoon();
}
const touched = id => S.notes[id] || S.stars[id] || Object.keys(S.marks).some(k => k.split('~')[0] === id);
const kb = a => (keysFor(a)[0] ? `<kbd>${showKey(keysFor(a)[0])}</kbd>` : '');
function srcVerses(id = srcSel) {
  if (G.wide) return wideQ(false);
  const r = id && spOf(id);
  if (!r) return toast('Choose a point on the right first.');
  if (!P.get(id).v.length) return toast(`${label(id)} has no verses.`);
  srcOpen.has(id) ? (srcOpen.delete(id), dropPicked()) : srcOpen.add(id);
  r.outerHTML = srcRow(id);
  selSrc(id, true);
  markUsed();
  fadeIn($$('.sv2 p', spOf(id)), -4);
}
function srcRow(id) {
  const p = P.get(id),
    here = p.m.n === S.ui.msg,
    n = p.v.length,
    op = srcOpen.has(id),
    flat = findQ.trim() || srcTab === 'sug' || onlyMine;
  return `<div class="sp ${flat ? '' : 'lv' + p.lv} ${id === srcSel ? 'sel' : ''}" data-id="${id}"><div><b class="sl">${esc(here ? path(id) || 'General' : label(id))}</b> <span class="so" data-key="${id}">${paint(id)}</span>${srcTab === 'sug' && !findQ.trim() && WHY.get(id)?.length ? `<span class="why">Both mention ${esc(WHY.get(id).join(', '))}</span>` : ''}</div>${S.notes[id] ? `<div class="mine" data-note="${id}">${S.notes[id]}</div>` : ''}
<div class="ops"><span class="ql">Add to answer:</span>${S.notes[id] ? `<button data-a="iboth" title="Copies the outline point and your note into the answer">Outline point + my note ${kb('quote')}</button>` : ''}<button data-a="iquote" title="Copies the outline’s words into the answer">Outline point ${kb(S.notes[id] ? 'qpoint' : 'quote')}</button>${S.notes[id] ? `<button data-a="inote" title="Copies your note into the answer">My note ${kb('qnote')}</button>` : ''}${markPicks(id).length ? '<button data-a="imarks" title="Copies only the words you highlighted, underlined or bolded">Marked words</button>' : ''}<button data-a="ilink" title="Adds a short link to this point, without its words">Link only</button><span class="qs"></span>${n ? `<button data-a="sverses" aria-expanded="${op}">${op ? 'Hide' : 'Show'} ${n} verse${n > 1 ? 's' : ''} ${kb('verses')}</button>` : ''}<button data-a="peekopen">Open in outline</button><span class="usedt">In this answer</span></div>
${op ? `<div class="sv2">${p.v.map(([r], i) => `<p data-vk="${id}~${i}"><b>${esc(r)}</b> <span data-key="${id}~${i}">${paint(id + '~' + i)}</span> ${bibBtn(r)}<span class="va"><button data-a="iverse" data-k="${id}~${i}">Add verse to answer ${kb('quote')}</button><button data-a="iref" data-k="${id}~${i}">Reference only</button></span></p>`).join('')}</div>` : ''}</div>`;
}
function drawSrc() {
  const q = curQ(),
    m = D.find(x => x.n === S.ui.msg),
    f = findQ.trim();
  let ids,
    none = 'No matching points.';
  if (f) {
    const r = [...new Set(search(f, true).map(x => x.id))];
    ids = [...r.filter(i => P.get(i).m === m), ...r.filter(i => P.get(i).m !== m)];
  } else if (srcTab === 'sug') {
    ids = q ? suggest(q, onlyMine).map(x => x.id) : [];
    none = q
      ? 'No point is close enough to this question. Try searching above.'
      : 'Add a question to see related points.';
  } else ids = [String(m.n), ...m.points.map(p => p.id)];
  if (onlyMine) {
    ids = ids.filter(touched);
    none = 'You have no notes or marks here yet.';
  }
  srcIds = ids;
  if (!ids.includes(srcSel)) srcSel = ids[0] || null;
  $$('[data-src]').forEach(b => b.setAttribute('aria-pressed', !f && b.dataset.src === srcTab));
  $('#srcl').innerHTML =
    (!f && srcTab === 'sug' && q
      ? `<p class="quiet sfor">For question ${qsOf().indexOf(q) + 1}, closest first</p>`
      : '') +
    (ids
      .map(
        (id, i) =>
          (srcTab === 'sug' && !f && P.get(id).m !== m && (!i || P.get(ids[i - 1]).m === m)
            ? '<p class="quiet sfor">From other messages</p>'
            : '') + srcRow(id),
      )
      .join('') || `<p class="empty">${none}</p>`);
  markUsed();
}
function setQ(id) {
  if (S.ui.q === id && qaOf(id)?.classList.contains('on')) return;
  $('.qa.on')?.classList.remove('on');
  S.ui.q = id;
  qaOf(id)?.classList.add('on');
  markUsed();
  if (qV() && srcTab === 'sug' && !findQ.trim()) {
    drawSrc();
    $('.src').scrollTop = 0;
  }
  save();
}
function openQ(q) {
  S.ui.view = 'questions';
  S.ui.msg = q.msg;
  S.ui.q = q.id;
  draw();
  if (qsOf()[0] !== q) qaOf(q.id).scrollIntoView({ block: 'start' });
  jumpTo(q);
  save();
}
function stepQ(d) {
  const l = qsOf(),
    q = l[l.indexOf(curQ()) + d];
  if (q) {
    caretEnd($('.ans', qaOf(q.id)));
    qaOf(q.id).scrollIntoView({ block: 'nearest' });
    jumpTo(q);
  }
}

/* dialogs */
function pasteDialog() {
  const d = $('#dlg'),
    m = S.ui.msg;
  d.innerHTML = `<h2>Add questions to Message ${m}</h2><textarea rows="8" placeholder="1. First question&#10;2. Second question" aria-label="Questions"></textarea><p class="quiet" style="margin:8px 0">Paste a numbered list, or put one question on each line. To add several messages at once, put a line such as “Message 3” above each set.</p><div class="pv"></div><div class="bar" style="margin:8px 0 0;justify-content:flex-end"><button data-c>Cancel</button><button class="primary" data-ok disabled>Add questions</button></div>`;
  const t = $('textarea', d),
    b = $('[data-ok]', d);
  let l = [];
  t.oninput = () => {
    l = splitQs(t.value, m);
    const ms = [...new Set(l.map(q => q.msg))];
    b.disabled = !l.length;
    b.textContent = l.length ? `Add ${l.length} question${l.length > 1 ? 's' : ''}` : 'Add questions';
    $('.pv', d).innerHTML = ms
      .map(
        x =>
          `<b>Message ${x}</b><ol>${l
            .filter(q => q.msg === x)
            .map(q => `<li>${esc(q.text)}</li>`)
            .join('')}</ol>`,
      )
      .join('');
  };
  $('[data-c]', d).onclick = () => d.close();
  b.onclick = () => {
    const n = l.map(q => newQ(q.text, q.msg));
    S.questions.push(...n);
    d.close();
    openQ(n.find(q => q.msg === m) || n[0]);
  };
  d.showModal();
  t.focus();
}
function linkDialog(id, src) {
  // from the outline: save a point for a question, or quote selected text into its answer
  const d = $('#dlg'),
    m = P.get(id).m.n;
  const put = q => {
    q.answer += src.html + '<div><br></div>';
    d.close();
    save();
    toast(`Quoted in ${qName(q)}.`, 'Open', () => openQ(q));
  };
  const list = () => {
    const l = [...qsOf(m), ...S.questions.filter(q => q.msg !== m)];
    d.innerHTML = `<h2>${src ? 'Quote in which question?' : `Save ${esc(label(id))} for a question`}</h2><div class="res" style="margin:0">${l.map(q => `<button data-t="${q.id}" aria-selected="${!src && q.links.includes(id)}"><span class="k">${!src && q.links.includes(id) ? '✓ Saved' : q.msg === m ? 'Question ' + (qsOf(m).indexOf(q) + 1) : `Msg ${q.msg}, Q${qsOf(q.msg).indexOf(q) + 1}`}</span><span class="clamp">${esc(q.text)}</span></button>`).join('') || `<p class="empty">Message ${m} has no questions yet. Write the first one here.</p>`}</div><form class="bar" style="margin:10px 0 0"><input placeholder="New question for Message ${m}" aria-label="New question"><button class="primary">Add</button><button type="button" data-c>Close</button></form>`;
    $$('[data-t]', d).forEach(
      b =>
        (b.onclick = () => {
          const q = S.questions.find(x => x.id === b.dataset.t);
          if (src) return put(q);
          q.links = q.links.includes(id) ? q.links.filter(x => x !== id) : [...q.links, id];
          save();
          list();
        }),
    );
    $('form', d).onsubmit = e => {
      e.preventDefault();
      const v = $('form input', d).value.trim();
      if (!v) return;
      const q = newQ(v, m);
      S.questions.push(q);
      if (src) return put(q);
      q.links = [id];
      save();
      list();
    };
    $('[data-c]', d).onclick = () => d.close();
  };
  list();
  d.onclose = () => {
    const r = rowOf(id);
    if (r) $('.acts', r).innerHTML = acts(P.get(id));
    drawNav();
    d.onclose = null;
  };
  d.showModal();
}
function peekShow(a, html) {
  const el = $('#peek');
  el.innerHTML = html;
  hideFloat();
  el.classList.add('show');
  const r = a.getBoundingClientRect();
  el.style.left = Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, r.left)) + 'px';
  el.style.top =
    (r.bottom + el.offsetHeight + 12 < innerHeight
      ? r.bottom + 6
      : Math.max(52, r.top - el.offsetHeight - 6)) + 'px';
}
let peeked = null;
function peek(a) {
  // read a linked point without leaving the page
  const key = a.dataset.ref,
    [id, i] = key.split('~'),
    ans = S.ui.view === 'questions' && !a.closest('.src'),
    fill = i != null && a.closest('.note,.ans') && !filled(a);
  peeked = a;
  const html = `<div data-id="${id}"><b class="sl">${esc(srcLabel(key))}</b><div class="so">${paint(key)}</div>${i == null && S.notes[id] ? `<div class="mine" data-note="${id}">${S.notes[id]}</div>` : ''}<div class="ops">${fill ? `<button data-a="fillchip">Put the words here ${kb('verse')}</button>` : ''}<button data-a="peekopen" data-k="${key}">Open in outline</button>${i == null ? '' : `<button data-a="bible" data-r="${esc((refsIn(a.textContent)[0]?.r || refOf(key)).replace(/^cf\. /, ''))}">Read online ↗</button>`}${ans ? `<button data-a="${i == null ? 'iquote' : 'iverse'}" data-k="${key}">Add ${i == null ? 'outline point' : 'verse'} to answer</button>${i == null && S.notes[id] ? '<button data-a="inote">Add my note</button>' : ''}` : ''}</div></div>`;
  const q = ans && a.closest('.qa');
  if (q) setQ(q.dataset.qid);
  peekShow(a, html);
}
function selectChip(a) {
  // a clicked link is selected too, so ⌘X, ⌘C and Delete work on it
  const ed = a.closest('[contenteditable="true"]');
  if (!ed || PHONE) return;
  ed.focus({ preventScroll: true });
  const r = document.createRange(),
    s = getSelection();
  r.selectNode(a);
  s.removeAllRanges();
  s.addRange(r);
}
const hidePeek = () => $('#peek').classList.remove('show');
async function copyAnswers() {
  const m = D.find(x => x.n === S.ui.msg),
    l = qsOf();
  const h =
    `<h2>Message ${m.n}: ${esc(m.title)}</h2>` +
    l
      .map(
        (q, i) =>
          `<p><b>${i + 1}. ${esc(q.text).replace(/\n/g, '<br>')}</b></p>${(q.say ? [q.say, q.answer] : [q.answer]).map(h => `<div>${h.replace(/<a class="ref"[^>]*>(.*?)<\/a>/g, '[$1]')}</div>`).join('<br>')}`,
      )
      .join('');
  const t =
    `Message ${m.n}: ${m.title}\n\n` +
    l.map((q, i) => `${i + 1}. ${q.text}\n\n${q.say ? md(q.say) + '\n\n' : ''}${md(q.answer)}`).join('\n\n');
  if (native) {
    try {
      await native.postMessage({ op: 'copy', html: h, text: t });
      toast('Answers copied. Paste them anywhere.');
    } catch {
      toast('Copying did not work. Use Export notes as text in the menu.');
    }
    return;
  }
  const f = e => {
    e.preventDefault();
    e.stopImmediatePropagation();
    e.clipboardData.setData('text/html', h);
    e.clipboardData.setData('text/plain', t);
  };
  document.addEventListener('copy', f, true);
  const ok = document.execCommand('copy');
  document.removeEventListener('copy', f, true);
  toast(
    ok
      ? 'Answers copied. Paste them anywhere.'
      : 'Copying did not work. Use Export notes as text in the menu.',
  );
}

function card(id, ops, clampO = true) {
  const p = P.get(id),
    hl = Object.entries(S.marks)
      .filter(([k]) => k.split('~')[0] === id)
      .flatMap(([k, l]) =>
        l
          .filter(x => 'ygbp'.includes(x[2]))
          .map(x => `<span class="h${x[2]}">${esc(blockText(k).slice(x[0], x[1]))}</span>`),
      );
  return `<div class="card" data-id="${id}"><button class="loc" data-go="${id}">${esc(label(id))}${S.stars[id] ? ' ★' : ''}</button><div class="o ${clampO ? 'clamp' : ''}">${paint(id)}</div>${S.notes[id] ? `<div class="mine">${S.notes[id]}</div>` : ''}${ops && hl.length && clampO ? `<div class="mine">${hl.join(' … ')}</div>` : ''}${ops || ''}</div>`;
}

/* ---------- index ---------- */
let SCR;
function scripture() {
  if (SCR) return SCR;
  const by = new Map();
  for (const id of ORDER)
    P.get(id).v.forEach(([r, t], i) => {
      r = r.replace(/^cf\. /, '');
      if (!by.has(r)) {
        const m = r.match(/^(.*?) (\d+)(?::(\d+))?/);
        by.set(r, { r, book: m[1], c: +m[2], v: +(m[3] || 0), key: id + '~' + i, at: [] });
      }
      const o = by.get(r);
      if (!o.at.some(a => a[0] === id)) o.at.push([id, i]);
    });
  return (SCR = [...by.values()].sort(
    (a, b) => BOOKS.indexOf(a.book) - BOOKS.indexOf(b.book) || a.c - b.c || a.v - b.v,
  ));
}
const ALIAS = {
  ps: 'Psa.',
  mt: 'Matt.',
  mk: 'Mark',
  lk: 'Luke',
  jn: 'John',
  rm: 'Rom.',
  'song of songs': 'S. S.',
  's. s.': 'S. S.',
  ss: 'S. S.',
  phlm: 'Philem.',
  'song of solomon': 'S. S.',
};
const REFRE =
  /(?:([1-3])\s?)?(Song of S(?:ongs|olomon)|S\. ?S\.|[A-Z][a-z]+)\.?\s?(\d{1,3}):(\d{1,3})(?:\s?[-–]\s?(\d{1,3}))?/g;
function refsIn(t) {
  // “1 John 4:19”, “Rom 12:2”, “Colossians 3:2”
  const out = [];
  for (const m of t.matchAll(REFRE)) {
    const w = m[2].toLowerCase(),
      i = ALIAS[w]
        ? -1
        : w.length < 3
          ? -2
          : FULL.findIndex(f => f.toLowerCase().startsWith((m[1] ? m[1] + ' ' : '') + w)),
      b = i >= 0 ? BOOKS[i] : i === -1 ? (m[1] && w === 'jn' ? m[1] + ' John' : ALIAS[w]) : null;
    if (b) out.push({ r: `${b} ${m[3]}:${m[4]}${m[5] ? '-' + m[5] : ''}`, book: b, c: +m[3], v: +m[4] });
  }
  return out;
}
function withMine() {
  // passages cited in the outline, plus the ones in your notes and answers
  const by = new Map(scripture().map(s => [s.r, { ...s, mine: [] }])),
    put = (h, w) => {
      for (const x of refsIn(plain(h))) {
        if (!by.has(x.r)) by.set(x.r, { ...x, at: [], mine: [] });
        const o = by.get(x.r);
        if (!o.mine.some(y => y.go === w.go)) o.mine.push(w);
      }
    };
  for (const id of ORDER) if (S.notes[id]) put(S.notes[id], { go: id, t: 'My note, ' + label(id) });
  for (const q of S.questions) if (q.answer) put(q.answer, { go: q.id, q: 1, t: qName(q) });
  return [...by.values()].sort(
    (a, b) => BOOKS.indexOf(a.book) - BOOKS.indexOf(b.book) || a.c - b.c || a.v - b.v,
  );
}
/* ---------- drawing ---------- */
let shown = ''; // a short fade when the page changes, never while the window is hidden, so text can't get stuck out of sight
const EASE = 'cubic-bezier(0.22, 0.8, 0.3, 1)',
  calm = matchMedia('(prefers-reduced-motion: reduce)'),
  fadeIn = (l, y = 0) => {
    if (!document.hidden && !calm.matches)
      l.forEach(x =>
        x?.animate(
          [
            { opacity: 0, transform: y ? `translateY(${y}px)` : 'none' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 210, easing: EASE },
        ),
      );
  };
const glide = top =>
  main.scrollBy({
    top,
    behavior: calm.matches || document.hidden || !document.hasFocus() ? 'auto' : 'smooth',
  });
function slide(el, change) {
  // opens or closes a part of the page: what comes after it moves smoothly instead of jumping
  const h = el.offsetHeight,
    was = el.innerHTML;
  change();
  const now = el.offsetHeight;
  if (document.hidden || calm.matches || h === now) return;
  let gone;
  if (now < h) {
    gone = document.createElement('div');
    gone.className = 'gone';
    gone.inert = true;
    gone.innerHTML = was.replace(/ data-(?:vk|key)="[^"]*"/g, '');
    el.append(gone);
    gone.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, fill: 'forwards' });
  }
  el.style.overflow = 'hidden';
  el.animate([{ height: h + 'px' }, { height: now + 'px' }], {
    duration: Math.min(280, 150 + Math.abs(now - h) * 0.3),
    easing: EASE,
  }).onfinish = () => {
    el.style.overflow = '';
    gone?.remove();
  };
}
const still = () => document.documentElement.classList.toggle('still', document.hidden);
still();
document.addEventListener('visibilitychange', still);
function applyUI() {
  document.documentElement.dataset.theme = S.ui.theme;
  applyFonts();
  applyCols();
  document.body.classList.toggle('blank', !D.length);
  $('#lib span').textContent = training().name;
  document.title = training().name;
  const ui = { theme: S.ui.theme, layout: S.ui.layout, fs: S.ui.fs };
  if (JSON.stringify(ui) !== JSON.stringify(G.ui)) {
    G.ui = ui;
    saveLib();
  }
  $('.find kbd').textContent = keysFor('jump')[0] ? showKey(keysFor('jump')[0]) : '';
  document.documentElement.style.setProperty('--fs', S.ui.fs + 'px');
  sendMenu();
  document.body.classList.toggle('below', S.ui.layout === 'below' || innerWidth < 860);
  document.body.classList.toggle('nonav', S.ui.nonav);
  document.body.dataset.view = S.ui.view;
  $$('.tabs [data-view]').forEach(b => b.setAttribute('aria-selected', b.dataset.view === S.ui.view));
  $$('.tools [data-f],.float [data-f]').forEach(b => {
    const k = b.dataset.f;
    b.title = `${ACTS[k][0]} (${keyHint(k)})${CNAME[k] && b.closest('.tools') ? '. With nothing selected, picks up the highlighter' : ''}`;
  });
}
function draw() {
  atClose();
  clearTray();
  hideFloat();
  hidePeek();
  applyUI();
  if (!D.length) {
    $('nav').innerHTML = '';
    main.innerHTML = welcome();
    return;
  }
  ({ outline: drawOutline, questions: drawQuestions, index: drawIndex })[S.ui.view]();
  drawNav();
  if (S.ui.view !== 'outline') main.scrollTop = 0;
  const at = S.ui.view + S.ui.msg;
  clkDraw();
  if (at !== shown) fadeIn([main.firstElementChild]);
  shown = at;
}

/* ---------- export ---------- */
function md(html) {
  const d = document.createElement('div');
  d.innerHTML = html;
  const w = (n, dep) =>
    [...n.childNodes]
      .map(c => {
        if (c.nodeType === 3) return c.data.replace(/\u00a0/g, ' ');
        const t = c.tagName;
        if (t === 'BR') return '\n';
        if (c.dataset.bib) return `[${c.textContent}](${RCV + bibPath(c.dataset.bib)})`;
        if (t === 'UL' || t === 'OL') return '\n' + w(c, dep + 1);
        if (t === 'LI') return '  '.repeat(Math.max(0, dep - 1)) + '- ' + w(c, dep).trim() + '\n';
        const s = w(c, dep);
        if (!s.trim()) return s;
        if (t === 'SUP') return s + ' ';
        if (t === 'BLOCKQUOTE') return '\n\n> ' + s.trim().replace(/\n+/g, '\n> ') + '\n\n';
        if (t === 'DIV' || t === 'P') return '\n' + s;
        if (t === 'B' || t === 'STRONG') return `**${s.trim()}**${/\s$/.test(s) ? ' ' : ''}`;
        if (t === 'I' || t === 'EM') return `*${s.trim()}*${/\s$/.test(s) ? ' ' : ''}`;
        if (t === 'U') return `<u>${s}</u>`;
        if (c.style.backgroundColor && c.style.backgroundColor !== 'transparent') return `==${s}==`;
        return s;
      })
      .join('');
  return w(d, 0)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
function markdown() {
  let o = `# ${training().name}\n`;
  for (const m of D) {
    const ids = [String(m.n), ...m.points.map(p => p.id)].filter(
      i => S.notes[i] || S.stars[i] || Object.keys(S.marks).some(k => k.split('~')[0] === i),
    );
    if (!ids.length) continue;
    o += `\n## Message ${m.n}: ${m.title}\n`;
    for (const i of ids) {
      const p = P.get(i);
      o += `\n### ${path(i) ? path(i) + '. ' : ''}${S.stars[i] ? '★ ' : ''}${p.t}\n`;
      for (const [k, l] of Object.entries(S.marks))
        if (k.split('~')[0] === i) for (const x of l) o += `\n> ${blockText(k).slice(x[0], x[1])}\n`;
      if (S.notes[i]) o += '\n' + md(S.notes[i]) + '\n';
    }
  }
  const wk = Object.values(S.walk);
  if (wk.length)
    o += `\n## Daily walk\n${wk.map(w => `\n- ${w.text}${w.plan ? ` (${w.plan})` : ''}, ${many(w.days.length, 'day')}${w.end ? ', finished' : ''}`).join('')}\n`;
  const rl = D.filter(m => S.review[m.n]?.take || prayersOf(m.n).length);
  if (rl.length) {
    o += '\n## Review\n';
    for (const m of rl)
      o += `\n### Message ${m.n}: ${m.title}\n${S.review[m.n]?.take ? '\n' + md(S.review[m.n].take) + '\n' : ''}${prayersOf(
        m.n,
      )
        .map(p => '\n- ' + p.t)
        .join('')}\n`;
  }
  if (S.questions.length) {
    o += '\n## Study questions\n';
    for (const m of D) {
      const l = qsOf(m.n);
      if (l.length)
        o +=
          `\n### Message ${m.n}: ${m.title}\n` +
          l
            .map(
              (q, i) =>
                `\n**${i + 1}. ${q.text}**\n\n${q.say ? md(q.say) + '\n\n' : ''}${md(q.answer)}\n` +
                (q.links.length ? '\nSaved points: ' + q.links.map(label).join('; ') + '\n' : ''),
            )
            .join('');
    }
  }
  return o;
}
const stamp = (d = new Date()) => {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
async function saveFile(name, text) {
  if (native) {
    try {
      if (await native.postMessage({ op: 'export', name, text }))
        toast(
          PHONE
            ? 'Saved in the Files app: iCloud Drive > Scriptable > Message Notes > Exports.'
            : 'File saved.',
        );
    } catch {
      toast('That file could not be saved.');
    }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const printView = (window.printView = () => (native ? native.postMessage({ op: 'print' }) : print()));
function restore(f) {
  f.text()
    .then(t => {
      const raw = JSON.parse(t),
        from = raw.training,
        n = normalize(raw),
        other = from && from.id !== T,
        old = S,
        d = $('#dlg'),
        c = o => `${Object.keys(o.notes).length} notes and ${o.questions.length} questions`;
      d.innerHTML = `<h2>Replace your current notes?</h2><p style="margin:0 0 12px">The backup has ${c(n)}. You now have ${c(S)}. The backup will replace them.${other ? ` <b>This backup is from ${esc(from.name || 'another training')}, not the training you have open,</b> so its notes would land on the wrong points.` : ''}</p><div class="bar" style="margin:0;justify-content:flex-end"><button data-c>Cancel</button><button class="primary" data-ok>Replace</button></div>`;
      $('[data-c]', d).onclick = () => d.close();
      $('[data-ok]', d).onclick = () => {
        S = n;
        undoStack.length = 0;
        d.close();
        draw();
        save();
        toast('Backup restored.', 'Undo', () => {
          S = old;
          draw();
          save();
        });
      };
      d.showModal();
    })
    .catch(() => toast('That file is not a backup from this app.'));
}
/* ---------- events ---------- */
const star = id => {
  S.stars[id] ? delete S.stars[id] : (S.stars[id] = 1);
  const r = rowOf(id);
  if (r) $('.acts', r).innerHTML = acts(P.get(id));
  save();
};
const setView = v => {
  S.ui.view = v;
  draw();
  if (v === 'outline') rowOf(S.ui.cur)?.scrollIntoView({ block: 'center' });
  if (v === 'questions' && S.ui.q && qsOf()[0]?.id !== S.ui.q)
    qaOf(S.ui.q)?.scrollIntoView({ block: 'start' });
  save();
};
document.addEventListener('mousedown', e => {
  if (e.target.closest('.tools,.float')) e.preventDefault();
}); // keep the selection
document.addEventListener('click', e => {
  const t = e.target,
    b = t.closest('button,a.ref');
  if ((MAC ? e.metaKey : e.ctrlKey) && !b && t.closest('main')) return;
  if (!t.closest('#peek,a.ref,a.ol')) hidePeek();
  if (!t.closest('.menu,#mbtn')) showMenu(false);
  const ol = t.closest('a.ol');
  if (ol && getSelection().isCollapsed && !pen) {
    if (outV() && ol.closest('.row')) setCur(ol.closest('.row').dataset.id);
    return peekRef(ol);
  }
  {
    const sp = t.closest('#srcl .sp');
    if (sp) selSrc(sp.dataset.id);
  }
  {
    const v = !b && t.closest('[data-vk]');
    if (v && getSelection().isCollapsed && !pen) {
      if (outV()) {
        setCur(v.closest('.row').dataset.id);
        document.activeElement.blur();
      }
      return pickVerse(v.dataset.vk);
    }
  }
  if (!b) {
    const r = t.closest('.row');
    if (r && !t.closest('.note') && getSelection().isCollapsed && !pen) focusNote(r.dataset.id);
    return;
  }
  if (b.matches('a.ref')) {
    e.preventDefault();
    selectChip(b);
    return b.dataset.bib ? openBible(b.dataset.bib) : peek(b);
  }
  if (b.dataset.src) {
    srcTab = b.dataset.src;
    findQ = $('#fq').value = '';
    drawSrc();
    $('.src').scrollTop = 0;
    return;
  }
  const f = b.dataset.f;
  if (f) {
    format(f, !!b.closest('.tools'));
    if (b.closest('.float')) showFloat();
    return;
  }
  if (answerClick(b)) return;
  if (b.dataset.view) return setView(b.dataset.view);
  if (b.dataset.go) {
    document.body.classList.remove('shownav');
    const id = b.dataset.go;
    if (S.ui.view === 'index' && !oneMsg() && b.closest('nav')) {
      ixMsg = S.ui.msg = +id;
      drawNav();
      drawIndex();
      main.scrollTop = 0;
      return save();
    }
    if (S.ui.view !== 'outline' && b.closest('nav')) {
      allV = false;
      S.ui.msg = +id;
      findQ = '';
      draw();
      return save();
    }
    return go(id, b.dataset.k);
  }
  if (b.dataset.oq) return openQ(S.questions.find(x => x.id === b.dataset.oq));
  if (S.ui.view === 'index' && ixClick(b)) return;
  if (b.dataset.tag != null) {
    ixTag = ixTag === b.dataset.tag ? '' : b.dataset.tag;
    return drawIx();
  }
  if (b.dataset.col != null) {
    ixCol = b.dataset.col;
    return drawIx();
  }
  if (b.closest('#pal') && b.dataset.i) return pickPal(+b.dataset.i);
  const id = b.closest('[data-id]')?.dataset.id,
    qa = b.closest('.qa');
  if (qa) setQ(qa.dataset.qid);
  const q = curQ();
  switch (b.dataset.a) {
    case 'verses':
      setCur(id);
      return toggleVerses(id);
    case 'star':
      return star(id);
    case 'link':
      return linkDialog(id);
    case 'quote':
      return quoteSel();
    case 'ask':
      return askSel();
    case 'untray':
      return doneQuoting();
    case 'imarks':
      return insertAnswer(asQuotes(linesFor(markPicks(id))));
    case 'library':
      return libraryDialog();
    case 'import':
      return importTraining();
    case 'ilink':
      return insertAnswer(chip(id));
    case 'iquote':
      hidePeek();
      return insertAnswer(quote(id));
    case 'inote':
      hidePeek();
      return insertAnswer(quoteNote(id));
    case 'bible':
      return openBible(b.dataset.r);
    case 'fillchip':
      hidePeek();
      if (peeked?.isConnected) fillChip(peeked);
      return;
    case 'refquote':
      return addRef(b.dataset.r, true);
    case 'refadd':
      return addRef(b.dataset.r, false);
    case 'linkall':
      return linkMessage();
    case 'iref':
      return insertAnswer(chip(b.dataset.k));
    case 'iverse':
      hidePeek();
      doneQuoting();
      return insertAnswer(quote(b.dataset.k));
    case 'sverses':
      return srcVerses(id);
    case 'iboth':
      return quoteSrc('both', id);
    case 'wide':
      return wideQ();
    case 'hour':
      S.ui.msg = clk.m;
      return openIx('group');
    case 'pray':
      return pray(cardsOf(S.ui.msg), 'Message ' + S.ui.msg);
    case 'today':
      return pray(todays(), 'Today’s portion');
    case 'talkmsg':
      return talkOn({ kind: 'message', m: S.ui.msg });
    case 'talkq':
      return talkOn({ kind: 'question', m: q.msg, q: q.id });
    case 'ovstep': {
      const m = D[D.findIndex(x => x.n === S.ui.msg) + +b.dataset.d];
      if (m) ovGo(m.n);
      return;
    }
    case 'rvall':
      allV = !allV;
      return drawIx();
    case 'rvkeep': {
      const k = b.dataset.k;
      S.keep[k] ? delete S.keep[k] : (S.keep[k] = 1);
      save();
      return drawIx();
    }
    case 'rvhide': {
      const k = b.dataset.k;
      S.hide[k] = 1;
      save();
      drawIx();
      return toast('Left out of this review. Your notes haven’t changed.', 'Undo', () => {
        delete S.hide[k];
        save();
        drawIx();
      });
    }
    case 'rvback':
      for (const k of Object.keys(S.hide))
        if (
          +k.split(/[.~|]/)[0] === S.ui.msg ||
          (k.startsWith('x:') &&
            myVerses()
              .get(k.slice(2))
              ?.at.some(a => a.m === S.ui.msg))
        )
          delete S.hide[k];
      save();
      return drawIx();
    case 'rvq':
      return setView('questions');
    case 'prdel': {
      const i = S.prayers.findIndex(p => p.id === b.dataset.k),
        p = S.prayers[i];
      if (!p) return;
      S.prayers.splice(i, 1);
      save();
      drawIx();
      return toast('Prayer deleted.', 'Undo', () => {
        S.prayers.splice(i, 0, p);
        save();
        drawIx();
      });
    }
    case 'peekopen':
      hidePeek();
      return go(id, b.dataset.k);
    case 'copyall':
      return copyAnswers();
    case 'paste':
      return pasteDialog();
    case 'done':
      q.done = !q.done;
      b.textContent = q.done ? '✓ Finished' : 'Mark finished';
      b.setAttribute('aria-pressed', q.done);
      if (qV()) $('#tally').textContent = qTally();
      drawNav();
      return save();
    case 'delq': {
      const i = S.questions.indexOf(q),
        y = $('.ws').scrollTop;
      S.questions.splice(i, 1);
      S.ui.q = null;
      draw();
      $('.ws').scrollTop = y;
      save();
      return toast('Question deleted.', 'Undo', () => {
        S.questions.splice(i, 0, q);
        openQ(q);
      });
    }
    case 'unlink':
      q.links = q.links.filter(x => x !== id);
      $('.saves', qa).innerHTML = savedChips(q);
      return save();
    case 'find':
      return palette();
    case 'nav':
      navPeek(false);
      if (innerWidth <= 1000) document.body.classList.toggle('shownav');
      else {
        S.ui.nonav = !S.ui.nonav;
        applyUI();
        save();
      }
      return;
    case 'menu':
      return showMenu();
  }
  if (b.dataset.m) {
    showMenu(false);
    return DOES[b.dataset.m]?.();
  }
});
const toggleTheme = () => {
  S.ui.theme = S.ui.theme === 'dark' ? 'light' : 'dark';
  applyUI();
  save();
};
const zoom = (window.zoomText = d => {
  S.ui.fs = Math.min(32, Math.max(12, S.ui.fs + d));
  applyUI();
  save();
});
$('#file').onchange = e => {
  if (e.target.files[0]) restore(e.target.files[0]);
  e.target.value = '';
};
document.addEventListener('mousedown', e => {
  if ((MAC ? e.metaKey : e.ctrlKey) && e.target.closest('main') && !e.target.closest('button,a.ref')) {
    const l = selectedNow(),
      n = l.length ? null : noteSel();
    if (l.length || n) {
      tray = [...mergeRanges([...trayKeys(), ...l]), ...trayNotes(), ...(n ? [n] : [])];
      drawTray();
    }
  }
}); // the first, ordinary selection counts too
document.addEventListener('mousedown', e => {
  if (
    tray.length &&
    !(MAC ? e.metaKey : e.ctrlKey) &&
    e.target.closest('main') &&
    !e.target.closest('button')
  ) {
    clearTray();
    hideFloat();
  }
});
document.addEventListener('mouseup', e => {
  if (e.target.closest?.('.float,.tools,dialog,.menu')) return;
  const add =
    (MAC ? e.metaKey : e.ctrlKey) &&
    e.target.closest?.('main') &&
    !e.target.closest('button,a.ref,[contenteditable]'); // ⌘ held early for ⌘B must not take the words away from a note
  setTimeout(() => {
    const l = selectedNow();
    if (add) {
      if (l.length || noteSel()) {
        if (l.length && outV()) setCur(l.at(-1)[0].split('~')[0]);
        return pen && l.length ? (mark(pen, false), hideFloat()) : collect();
      }
      const k = e.target.closest('[data-vk]')?.dataset.vk || e.target.closest('[data-key]')?.dataset.key;
      if (k) return collectWhole(k);
    }
    if (l.length && !editing()) {
      if (outV()) setCur(l[0][0].split('~')[0]);
      if (pen) {
        mark(pen, false);
        return hideFloat();
      }
    }
    showFloat();
  });
});
main.addEventListener(
  'scroll',
  () => {
    if (!tray.length) hideFloat();
    hidePeek();
  },
  { passive: true, capture: true },
);
main.addEventListener('change', e => {
  if (e.target.matches('[data-mv]')) {
    const q = S.questions.find(x => x.id === e.target.closest('.qa').dataset.qid),
      from = q.msg;
    q.msg = +e.target.value;
    draw();
    save();
    toast(`Question moved to Message ${q.msg}.`, 'Undo', () => {
      q.msg = from;
      openQ(q);
    });
  }
});
addEventListener('resize', () => {
  hideFloat();
  applyUI();
});
main.addEventListener('focusin', e => {
  const a = e.target.closest?.('.qa');
  if (a) {
    setQ(a.dataset.qid);
    hideFloat();
  }
  if (e.target.matches('.note')) {
    setCur(e.target.closest('.row').dataset.id);
    hideFloat();
  }
});

function keep(el) {
  // store what is in an editor
  $$('a.ref:not([contenteditable])', el).forEach(a => (a.contentEditable = 'false'));
  const empty = !el.textContent.trim() && !$('li,a', el);
  if (empty && el.innerHTML && !$('div,br+br', el)) el.innerHTML = '';
  if (el.matches('.note')) {
    const r = el.closest('.row'),
      id = r.dataset.id,
      was = noted(id);
    if (empty) delete S.notes[id];
    else S.notes[id] = el.innerHTML;
    r.classList.toggle('has', !empty);
    if (was === empty) drawNav();
  } else if (el.dataset.rv) rv(el.dataset.rv).take = empty ? '' : el.innerHTML;
  else if (el.dataset.ed) {
    const q = S.questions.find(x => x.id === el.closest('.qa').dataset.qid);
    q[el.dataset.ed] = el.dataset.ed === 'text' ? el.innerText.trim() : empty ? '' : el.innerHTML;
  }
  if (el.matches('.ans')) dimSoon();
  if (el.matches('.sayt')) sayTick(el);
  gsSoon(el);
  save();
}
main.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'fq') {
    findQ = t.value;
    return drawSrc();
  }
  if (t.id === 'ixq') {
    ixQ = t.value;
    return drawIx();
  }
  if (t.id === 'om') {
    onlyMine = t.checked;
    return drawSrc();
  }
  if (!t.isContentEditable) return;
  if (e.data === '>') {
    const s = getSelection(),
      n = s.anchorNode,
      o = s.anchorOffset;
    if (n.nodeType === 3 && n.data.slice(0, o).endsWith('->')) {
      s.setBaseAndExtent(n, o - 2, n, o);
      document.execCommand('insertText', false, '→');
    }
  } // -> becomes an arrow
  hideFloat();
  keep(t);
  atInput(e, t);
  if (/\d/.test(e.data || '0')) linkAllSoon();
});
main.addEventListener('submit', e => {
  if (!e.target.matches('.prf')) return;
  e.preventDefault();
  addPrayer($('input', e.target).value, (!oneMsg() && ixMsg) || S.ui.msg);
  drawIx();
  $('.prf input').focus();
});
main.addEventListener('focusout', e => {
  if (e.target.matches?.('.qt') && srcTab === 'sug' && !findQ) drawSrc();
});
main.addEventListener('paste', e => {
  if (!e.target.closest?.('[contenteditable]')) return;
  e.preventDefault();
  const t = e.clipboardData.getData('text/plain');
  document.execCommand(
    'insertHTML',
    false,
    e.target.closest('.qt') ? esc(t.replace(/\s+/g, ' ')) : pasteHTML(t),
  );
});
main.addEventListener('drop', e => {
  if (editing() || e.target.closest?.('[contenteditable]')) e.preventDefault();
});

document.addEventListener('keydown', e => {
  if (e.isComposing) return;
  const cmd = e.metaKey || (e.ctrlKey && !/Mac/.test(navigator.platform)),
    k = e.key.toLowerCase(),
    ed = editing(),
    out = S.ui.view === 'outline',
    stop = () => e.preventDefault();
  if ($('#pal').open) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      stop();
      const n = pal.list.length;
      if (!n) return;
      pal.i = (pal.i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
      $$('#pal .res button').forEach((b, i) => {
        b.setAttribute('aria-selected', i === pal.i);
        if (i === pal.i) b.scrollIntoView({ block: 'nearest' });
      });
    } else if (e.key === 'Enter') {
      stop();
      pickPal(pal.i);
    } else if (e.key === 'Escape') {
      stop();
      $('#pal').close();
    }
    return;
  }
  if (e.key === 'Escape' && $('#dlg').open) {
    stop();
    return $('#dlg').close();
  }
  if (e.key === 'Escape' && e.target.matches?.('#fq,#ixq')) {
    stop();
    const t = e.target;
    if (!t.value) return t.blur();
    t.value = '';
    if (t.id === 'fq') {
      findQ = '';
      return drawSrc();
    }
    ixQ = '';
    return drawIx();
  }
  if ($('#dlg').open || $('#pray').open || $('#talk').open) return;
  if (cmd && k === 'x' && !e.shiftKey && !e.altKey && D.length && cutKey(e)) return;
  const act = actFor(canon(combo(e)));
  if (act && !D.length && !['lib', 'dark'].includes(act)) return stop();
  if (act) {
    stop();
    return ACTS[act][2]();
  }
  if (cmd && k === 'p') {
    stop();
    return printView();
  }
  if (cmd && k === 's') {
    stop();
    return flush();
  }
  if (native && cmd && (k === '=' || k === '+' || k === '-')) {
    stop();
    return zoom(k === '-' ? -1 : 1);
  }
  if (cmd && k === 'z' && !e.altKey && ed && undoQuote(ed, e.shiftKey)) return stop();
  if (cmd && k === 'z' && !ed && out && !document.activeElement.matches('input,textarea')) {
    stop();
    return undoMark();
  }
  if (e.key === 'Escape') {
    const first = pen || tray.length || $('.menu.show,.float.show,#peek.show');
    if (pen) setPen(pen);
    clearTray();
    showMenu(false);
    navPeek(false);
    hideFloat();
    hidePeek();
    if (ed && !first) {
      // done writing
      stop();
      if (caret) caret.left = true;
      ed.blur();
      getSelection().removeAllRanges();
    }
    return;
  }
  const free = !cmd && !e.ctrlKey && !e.altKey && !e.shiftKey;
  if (free && $('.menu.show') && /^Arrow(Up|Down)$/.test(e.key)) {
    stop();
    return menuKey(e.key === 'ArrowDown' ? 1 : -1);
  }
  if (free && !ed && D.length && !document.activeElement.matches('input,textarea,select,.split')) {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (d && (out || qV())) {
      stop();
      return out ? stepOut(d) : stepSrc(d);
    }
    if (out && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      const on = e.key === 'ArrowRight';
      stop();
      if (open.has(S.ui.cur) !== on) toggleVerses(S.ui.cur, on);
      return;
    }
    if (e.key === 'Enter' && !document.activeElement.matches('button,a')) {
      stop();
      if (qV()) return quoteSel();
      clearTray();
      hideFloat();
      return focusNote(S.ui.cur);
    }
  }
  if (free && ed?.matches('.note') && /^Arrow(Up|Down)$/.test(e.key) && getSelection().isCollapsed) {
    // past the first or last line of a note, the arrows go on to the next one
    const s = getSelection(),
      [n, o] = [s.anchorNode, s.anchorOffset];
    setTimeout(() => {
      if (editing() === ed && s.anchorNode === n && s.anchorOffset === o)
        step(e.key === 'ArrowDown' ? 1 : -1);
    });
  }
  if (ed && !ed.matches('.qt')) {
    const s = getSelection(),
      li =
        s.anchorNode &&
        (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement).closest('li');
    const bq =
      s.anchorNode &&
      (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement).closest('blockquote');
    if (e.key === 'Enter' && !e.shiftKey && bq && ed.contains(bq)) {
      stop();
      let n = bq.nextElementSibling;
      if (!n || n.textContent.trim() || n.nodeName !== 'DIV') {
        n = document.createElement('div');
        n.innerHTML = '<br>';
        bq.after(n);
      }
      s.collapse(n, 0);
      keep(ed);
      return;
    }
    if (e.key === 'Tab' && !li && !e.shiftKey) {
      stop();
      document.execCommand('insertUnorderedList');
      return;
    }
    if (e.key === 'Tab' && li && ed.contains(li)) {
      stop();
      document.execCommand(e.shiftKey ? 'outdent' : 'indent');
      return;
    }
    if (e.key === ' ' && !li && s.isCollapsed && s.anchorNode.nodeType === 3) {
      const before = s.anchorNode.data.slice(0, s.anchorOffset),
        prev = s.anchorNode.previousSibling;
      if (/^(-|\*|1\.)$/.test(before) && (!prev || prev.nodeName === 'BR' || prev.nodeName === 'DIV')) {
        stop();
        for (const _ of before) document.execCommand('delete');
        document.execCommand(before === '1.' ? 'insertOrderedList' : 'insertUnorderedList');
      }
    }
    return;
  }
  if (!D.length) return;
  // start typing with nothing focused: it goes to the current point
  if (
    out &&
    !cmd &&
    !e.ctrlKey &&
    !e.altKey &&
    e.key.length === 1 &&
    e.key !== ' ' &&
    !document.activeElement.closest('input,textarea,[contenteditable]')
  ) {
    hideFloat();
    focusNote(S.ui.cur);
  }
});
$('#pal input').addEventListener('input', drawPal);
$('#pal').addEventListener('close', () => {
  const b = pal.back;
  pal.back = null;
  if (b?.ed.isConnected) {
    b.ed.focus({ preventScroll: true });
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(b.r);
  }
});
$$('dialog').forEach(d =>
  d.addEventListener('mousedown', e => {
    if (e.target === d) {
      const r = d.getBoundingClientRect();
      if (d.matches('#pray,#talk')) return;
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
    }
  }),
);

document.execCommand('styleWithCSS', false, false);
{
  const c = S.ui.cur;
  draw();
  if (S.ui.view === 'outline' && c) rowOf(c)?.scrollIntoView({ block: 'center' });
}
status('Saved');
{
  const m = loadProblem || window.__PROBLEM__ || libProblem;
  if (m) toast(m);
}
syStart();

/* ---------- cut, copy and paste that keep bullets, bold and links ---------- */
let clipMem = null;
const bare = t => t.replace(/[\s•◦▪]+/g, '');
function rangeHTML(r) {
  const box = document.createElement('div');
  let c = r.commonAncestorContainer;
  if (c.nodeType !== 1) c = c.parentElement;
  if (/^(UL|OL)$/.test(c.nodeName)) {
    const l = document.createElement(c.nodeName);
    l.append(r.cloneContents());
    box.append(l);
  } else box.append(r.cloneContents());
  $$('li,div', box).forEach(x => {
    if (!x.textContent.trim() && !$('br', x)) x.remove();
  });
  return clean(box.innerHTML);
}
const inNote = n => (n?.nodeType === 1 ? n : n?.parentElement)?.closest('.note,.ans,.mine');
for (const t of ['cut', 'copy'])
  document.addEventListener(
    t,
    () => {
      const s = getSelection();
      if (s.rangeCount && !s.isCollapsed && inNote(s.anchorNode))
        clipMem = { t: bare(s.toString()), h: rangeHTML(s.getRangeAt(0)) };
    },
    true,
  );
function toClip(html, text) {
  clipMem = { t: bare(text), h: html };
  if (native) return native.postMessage({ op: 'copy', html, text });
  return navigator.clipboard?.writeText(text);
}
const BLOCK = /^(DIV|P|UL|OL|LI|BLOCKQUOTE)$/;
function cutKey(e) {
  // Command-X only ever cuts: what is selected or, with nothing selected, the whole line
  const s = getSelection(),
    ed = editing();
  if (!ed?.matches('.note,.ans,.sayt,.rvt') || !s.rangeCount) return false;
  if (s.isCollapsed) return cutLine(e, ed, s);
  // the browser won't cut into a link, so links at either end are taken whole
  const r = s.getRangeAt(0).cloneRange(),
    link = n => (n.nodeType === 1 ? n : n.parentElement).closest('a.ref'),
    a = link(r.startContainer),
    z = link(r.endContainer);
  if (a) r.setStartBefore(a);
  if (z) r.setEndAfter(z);
  if (!a && !z && !$('a.ref', r.cloneContents())) return false;
  e.preventDefault();
  const h = rangeHTML(r);
  toClip(h, plain(h));
  dropRange(ed, r);
  return true;
}
function dropRange(ed, r) {
  const s = getSelection(),
    was = ed.innerHTML;
  s.removeAllRanges();
  s.addRange(r);
  document.execCommand('delete');
  if (ed.innerHTML === was) {
    r.deleteContents();
    qSteps.push({ key: edKey(ed), b: was, a: ed.innerHTML });
  }
  keep(ed);
}
function cutLine(e, ed, s) {
  let n = s.anchorNode;
  if (n === ed) {
    // between two pieces: the line is the one the cursor comes after
    const before = ed.childNodes[s.anchorOffset - 1],
      after = ed.childNodes[s.anchorOffset];
    n = before && before.nodeName !== 'BR' && !BLOCK.test(before.nodeName) ? before : after || before;
  }
  if (!n || !ed.textContent.trim()) return false;
  e.preventDefault();
  const el = n.nodeType === 1 ? n : n.parentElement,
    b = el.closest('li,blockquote,div:not(.ed):not(.note),p'),
    r = document.createRange();
  let del = null;
  if (b && ed.contains(b) && b !== ed) {
    r.selectNodeContents(b);
    if (
      b.previousElementSibling &&
      b.previousElementSibling === b.previousSibling &&
      b.previousSibling.nodeName === b.nodeName &&
      !$('ul,ol', b.previousSibling)
    )
      del = b.previousSibling;
  } else {
    while (n.parentNode !== ed) n = n.parentNode;
    let a = n,
      z = n;
    const stop = x => !x || x.nodeName === 'BR' || BLOCK.test(x.nodeName);
    while (!stop(a.previousSibling)) a = a.previousSibling;
    while (!stop(z.nextSibling)) z = z.nextSibling;
    r.setStartBefore(a);
    r.setEndAfter(z.nextSibling?.nodeName === 'BR' ? z.nextSibling : z);
  }
  let h = rangeHTML(r);
  const t = plain(h);
  if (!t) return true;
  if (b?.nodeName === 'LI')
    h = `<${b.parentNode.nodeName.toLowerCase()}><li>${h}</li></${b.parentNode.nodeName.toLowerCase()}>`;
  toClip(h, t);
  if (del) {
    const x = document.createRange();
    x.selectNodeContents(del);
    r.setStart(x.endContainer, x.endOffset);
  }
  dropRange(ed, r);
  return true;
}
document.addEventListener(
  'cut', // Cut in the Edit menu
  e => {
    if (!getSelection().isCollapsed) cutKey(e);
  },
  true,
);

/* ---------- blank lines left hanging at the end of a note ---------- */
function tidy(el) {
  const blank = x =>
    x.nodeType === 3
      ? !x.data.trim()
      : x.nodeName === 'BR' || (BLOCK.test(x.nodeName) && !x.textContent.trim() && !$('a', x));
  let n,
    cut = false;
  while ((n = el.lastChild) && blank(n)) {
    const p = n.previousSibling;
    if (n.nodeType === 3 && p && p.nodeName !== 'BR' && !BLOCK.test(p.nodeName)) break; // the space after a link
    n.remove();
    cut = true;
  }
  if (n?.nodeType === 1 && /^(DIV|P|UL|OL|LI)$/.test(n.nodeName)) cut = tidy(n) || cut;
  return cut;
}
function tidyEd(ed) {
  const was = ed.innerHTML;
  if (!tidy(ed)) return;
  for (const x of qSteps)
    if (x.key === edKey(ed)) for (const k of ['a', 'b']) if (x[k] === was) x[k] = ed.innerHTML; // Undo still recognizes the note
  keep(ed);
}
document.addEventListener('focusout', e => {
  const ed = e.target;
  if (ed.matches?.('.note,.ans,.sayt,.rvt'))
    setTimeout(() => {
      if (ed.isConnected && document.activeElement !== ed) tidyEd(ed);
    });
});
function pasteHTML(t) {
  if (clipMem && clipMem.t && clipMem.t === bare(t)) return clipMem.h;
  const u = bibFromURL(t);
  if (u) return bibChip(u) + '&nbsp;';
  const v = t.trim().match(/^["“]([\s\S]+?)["”]\s*\(([^()]+\d:\d[^()]*)\)$/),
    r = v && refsIn(v[2])[0]; // a verse copied from a Bible app
  if (r) {
    const k = findVerse(r);
    return `“${esc(v[1].replace(/\s+/g, ' ').trim()).replace(/"([^"]*)"/g, '“$1”')}” (${k ? chipFor(k[0][0], r.r) : bibChip(r.r)})`;
  }
  return t.split(/\r?\n/).map(esc).join('<br>');
}

/* ---------- a typed reference becomes the full verse, when the outline prints it ---------- */
let VMAP;
function buildV() {
  if (!VMAP) {
    VMAP = new Map();
    for (const id of ORDER)
      P.get(id).v.forEach(([ref, t], i) => {
        const key = id + '~' + i,
          m = ref.replace(/^cf\. /, '').match(/^(.*?) (\d+):(\d+)/);
        if (!m) return;
        let c = +m[2],
          v = +m[3];
        const sp = supsOf(key),
          at = [[0, 0, c, v]];
        for (const [a, b, n] of sp) {
          if (n <= v) c++;
          v = n;
          at.push([a, b, c, v]);
        }
        if (!sp.length && /[-–]\d/.test(ref)) return;
        at.forEach(([, b, c, v], j) => {
          const u = `${m[1]} ${c}:${v}`;
          let e = at[j + 1] ? at[j + 1][0] : t.length;
          while (e > b && /\s/.test(t[e - 1])) e--;
          if (!VMAP.has(u)) VMAP.set(u, []);
          VMAP.get(u).push([key, b, e]);
        });
      });
  }
}
function findVerse(r) {
  // [[key, start, end], …] for a reference such as Eph. 2:10 or Rom. 12:1-2
  buildV();
  const last = +(r.r.match(/-(\d+)$/) || [])[1] || r.v;
  if (last < r.v || last - r.v > 40) return null;
  const runs = [];
  for (let v = r.v; v <= last; v++) {
    const l = VMAP.get(`${r.book} ${r.c}:${v}`);
    if (!l) return null;
    const p = runs.at(-1),
      k = p && l.find(x => x[0] === p[0]);
    if (k) p[2] = k[2];
    else {
      const more = l.find(x => last > v && VMAP.get(`${r.book} ${r.c}:${v + 1}`)?.some(y => y[0] === x[0]));
      runs.push([...(more || l[0])]);
    }
  }
  return runs;
}
function insertDate() {
  const ed = editing();
  if (!ed) return toast('Click in a note first.');
  const d = new Date();
  document.execCommand('insertText', false, `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`);
}

/* ---------- dividers you can drag ---------- */
const SPL = { nav: [170, 460, 264], q: [0.28, 0.74, 0.53], o: [0.28, 0.75, 0.53] };
const splitter = (k, name) =>
  `<div class="split s-${k}" data-split="${k}" role="separator" aria-orientation="vertical" aria-label="${name}" tabindex="0" title="Drag to resize. Double-click to reset."></div>`;
function applyCols() {
  const s = document.documentElement.style,
    c = G.cols || {};
  for (const k in SPL) s.setProperty('--c-' + k, (c[k] ?? SPL[k][2]) + (k === 'nav' ? 'px' : ''));
}
function setCol(k, v, done) {
  const [a, b] = SPL[k];
  G.cols = {
    ...G.cols,
    [k]: Math.min(b, Math.max(a, k === 'nav' ? Math.round(v) : Math.round(v * 1000) / 1000)),
  };
  applyCols();
  if (done) saveLib();
}
document.addEventListener(
  'pointerdown',
  e => {
    const h = e.target.closest?.('.split');
    if (!h || e.button) return;
    e.preventDefault();
    const k = h.dataset.split,
      box = h.parentElement.getBoundingClientRect();
    hideFloat();
    hidePeek();
    h.classList.add('on');
    document.body.classList.add('sizing');
    const pad = k === 'o' ? 36 : 0,
      at = x => (k === 'nav' ? x : (x - box.left - pad) / (box.width - 2 * pad)),
      off = e.clientX - (h.getBoundingClientRect().left + h.offsetWidth / 2);
    const mv = e => setCol(k, at(e.clientX - off)),
      up = () => {
        removeEventListener('pointermove', mv);
        removeEventListener('pointerup', up);
        removeEventListener('pointercancel', up);
        h.classList.remove('on');
        document.body.classList.remove('sizing');
        saveLib();
      };
    addEventListener('pointermove', mv);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  },
  true,
);
document.addEventListener(
  'mousedown',
  e => {
    if (e.target.closest?.('.split')) {
      e.preventDefault();
      e.stopPropagation();
    }
  },
  true,
);
document.addEventListener('dblclick', e => {
  const h = e.target.closest?.('.split');
  if (h) setCol(h.dataset.split, SPL[h.dataset.split][2], true);
});
document.addEventListener(
  'keydown',
  e => {
    const h = e.target.closest?.('.split');
    if (h && /^Arrow(Left|Right)$/.test(e.key) && !e.metaKey && !e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      const k = h.dataset.split,
        d = e.key === 'ArrowRight' ? 1 : -1;
      setCol(k, (G.cols?.[k] ?? SPL[k][2]) + d * (k === 'nav' ? 12 : 0.02), true);
    }
  },
  true,
);

/* the top bar doubles as the Mac window's title bar */
if (native && !PHONE) {
  document.documentElement.classList.add('mac');
  document.addEventListener('mousedown', e => {
    if (e.button || !e.target.closest?.('header') || e.target.closest('button,input')) return;
    e.preventDefault();
    native.postMessage({ op: e.detail === 2 ? 'zoomwin' : 'drag' });
  });
}

/* a copy with no training yet */
const welcome = () =>
  PHONE
    ? '<div class="welcome"><h1>Message Notes</h1><p>No training has arrived from your Mac yet.</p></div>'
    : `<div class="welcome"><h1>Welcome to Message Notes</h1><p>Take notes beside each point of a training outline, then use them to answer the study questions.</p><p>Start with your training’s outline PDF. The app finds each message, outline point and verse, and makes a place for notes on every point.</p><p><button class="primary" data-a="import">Import outline PDF</button></p><p class="quiet">${native ? 'Everything stays on this Mac. Links to verses open in your browser.' : 'Importing a PDF needs the Mac app.'}</p></div>`;

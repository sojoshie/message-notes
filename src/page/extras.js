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
function cutKey(e) {
  // Command-X with nothing selected takes the whole line; on the outline it copies a quote
  const s = getSelection(),
    ed = editing();
  if (document.activeElement.matches('input,textarea')) return false;
  if (ed?.matches('.note,.ans') && s.isCollapsed) {
    let n =
      s.anchorNode.nodeType === 1 && s.anchorNode === ed
        ? ed.childNodes[Math.min(s.anchorOffset, ed.childNodes.length - 1)]
        : s.anchorNode;
    if (!n || !ed.textContent.trim()) return false;
    e.preventDefault();
    const el = n.nodeType === 1 ? n : n.parentElement,
      b = el.closest('li,blockquote,div:not(.note):not(.ans),p'),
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
      const stop = x => !x || /^(BR|DIV|UL|OL|BLOCKQUOTE|P)$/.test(x.nodeName);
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
      const e = document.createRange();
      e.selectNodeContents(del);
      r.setStart(e.endContainer, e.endOffset);
    }
    s.removeAllRanges();
    s.addRange(r);
    document.execCommand('delete');
    keep(ed);
    return true;
  }
  if (!ed || tray.length) {
    const p = pickedSource();
    if (p) {
      e.preventDefault();
      toClip(p.plain, md(p.plain));
      doneQuoting();
      toast('Copied as a quote. The outline itself stays as it is.');
      return true;
    }
  }
  return false;
}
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
function expandVerse() {
  const ed = editing(),
    s = getSelection();
  if (!ed?.matches('.note,.ans') || s.anchorNode.nodeType !== 3)
    return toast('Type a reference such as Eph 2:10 in a note, then use this shortcut.');
  const n = s.focusNode,
    o = s.focusOffset,
    t = n.data.slice(0, o),
    m = t.match(
      /\(?((?:[1-3]\s?)?(?:Song of Songs|S\. ?S\.|[A-Za-z]+)\.?\s?\d{1,3}(?:[:.\s]\s?\d{1,3}(?:\s?[-–]\s?\d{1,3})?)?)\)?\s?$/,
    ),
    r = m && looseRefs(m[1].replace(/\u00a0/g, ' '))[0];
  if (!r) return toast('Type a reference such as Eph 2:10, then use this shortcut.');
  const k = verseHTML(r) || bibChip(r.r);
  s.setBaseAndExtent(n, m.index, n, o);
  document.execCommand('insertHTML', false, k + '&nbsp;');
  keep(ed);
}
function insertDate() {
  const ed = editing();
  if (!ed) return toast('Click in a note first.');
  const d = new Date();
  document.execCommand('insertText', false, `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`);
}

/* ---------- prayers: lines in your notes that speak to the Lord ---------- */
const PRAY =
  /^(?:Thank [Yy]ou,? |(?:O|Oh|Dear|Yes|Amen),? )?(?:Lord(?: Jesus)?|Father|Jesus)\b,?.*\b(?:You|Your|me|us|I|we|my|our|thank|make|may)\b/;
const vRefSafe = k => (k.startsWith('x:') || k.includes('~') ? vRef(k) : label(k));
function prayers() {
  const out = [],
    put = (h, w) => {
      const seen = new Set();
      for (const l of linesFromHTML(h))
        if (PRAY.test(l.t) && !seen.has(l.t)) {
          seen.add(l.t);
          out.push({ ...w, h: l.h, t: l.t });
        }
    };
  for (const id of ORDER) if (S.notes[id]) put(S.notes[id], { m: P.get(id).m.n, go: id, k: label(id) });
  for (const q of S.questions)
    if (q.answer)
      put(q.answer.replace(/<blockquote>.*?<\/blockquote>/gs, ''), { m: q.msg, q: q.id, k: qName(q) });
  for (const p of S.prayers)
    out.push({
      m: p.m,
      pid: p.id,
      go: p.key && !p.key.startsWith('x:') ? p.key.split('~')[0] : '',
      k: p.key ? vRefSafe(p.key) : 'Prayer',
      h: esc(p.text).replace(/\n/g, '<br>'),
      t: p.text,
    });
  return out.sort((a, b) => a.m - b.m);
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

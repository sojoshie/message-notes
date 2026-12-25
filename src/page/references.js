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
const WHY = new Map(); // point → the question’s words it shares
function suggest(q, mine = false) {
  // points on what the question asks: its rarer words count most, words side by side count more, and so does this message
  buildCorpus();
  WHY.clear();
  const seq = words(q.text),
    ws = [...new Set(seq)],
    N = corpus.length,
    idf = w => Math.log(1 + N / (df.get(w) || N)),
    all = ws.reduce((a, w) => a + idf(w), 0) || 1,
    pairs = seq.slice(1).map((w, i) => [seq[i], w]),
    said = new Map((q.text.match(/[\p{L}\d’']+/gu) || []).map(w => [words(w)[0], w])),
    raw = new Map();
  for (const c of corpus) {
    const p = P.get(c.id),
      pt = words(trimRefs(p.t)),
      nt = words(c.note),
      ps = new Set(pt),
      ns = new Set(nt),
      vs = new Set(p.v.flatMap(v => words(v[1]))),
      hit = [];
    let s = 0;
    for (const w of ws) {
      const k = ps.has(w) ? 1 : ns.has(w) ? 0.85 : vs.has(w) ? 0.3 : 0;
      s += idf(w) * k;
      if (k > 0.5) hit.push(w);
    }
    const next = l => pairs.filter(([a, b]) => l.some((x, i) => x === a && l[i + 1] === b));
    for (const [a, b] of new Set([...next(pt), ...next(nt)])) s += (idf(a) + idf(b)) * 0.4;
    raw.set(c.id, { s: (s / all) * Math.min(1, 0.6 + hit.length * 0.2), hit });
  }
  const scored = corpus
      .filter(c => path(c.id) && (!mine || touched(c.id)))
      .map(c => {
        const { s, hit } = raw.get(c.id),
          up = raw.get(c.id.split('.').slice(0, -1).join('.')),
          here = P.get(c.id).m.n === q.msg;
        return {
          id: c.id,
          here,
          hit,
          s: (s + (hit.length && path(c.id).includes('.') ? (up?.s || 0) * 0.25 : 0)) * (here ? 1.5 : 1),
        };
      })
      .filter(x => x.hit.length > (ws.length > 4 ? 1 : 0))
      .sort((a, b) => b.s - a.s),
    top = scored[0]?.s || 0,
    good = scored.filter(x => x.s >= Math.max(0.2, top * 0.45)),
    out = [...good.filter(x => x.here).slice(0, 10), ...good.filter(x => !x.here).slice(0, 5)];
  for (const x of out)
    WHY.set(
      x.id,
      x.hit
        .filter(w => w.length > 2 && !/^\d/.test(w) && idf(w) > 1.6)
        .sort((a, b) => idf(b) - idf(a))
        .slice(0, 3)
        .map(w => said.get(w) || w),
    );
  return out;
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

/* ---------- reading a training outline PDF ---------- */
function parseOutline(pages) {
  // pages of [x0, x1, y, height, italic, text] from the Mac app
  const LIG = { ﬁ: 'fi', ﬂ: 'fl', ﬀ: 'ff', ﬃ: 'ffi', ﬄ: 'ffl', '\u00a0': ' ', '\u00ad': '-' };
  const BOOK = '(?:[1-3] ?)?(?:S\\. ?S\\.|Song of Songs|[A-Z][a-z]+\\.?)';
  const VERSE = new RegExp(
    `^((?:cf\\. )?${BOOK} \\d+(?::\\d+[a-z]?)?(?:[-–—]\\d+(?::\\d+)?[a-z]?)?(?:, ?\\d+(?:-\\d+)?)*(?:, footnote \\d+)?)\\s?—\\s?(.*)$`,
  );
  const MARK = /^(?:([IVX]+|[A-Z]|\d{1,2}|[a-z])\.|\(?(\d{1,2}|[a-z])\))$/;
  const ONES =
    'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(
      ' ',
    );
  const numOf = w =>
    +w ||
    ONES.indexOf(w.toLowerCase()) + 1 ||
    (/^twenty-/i.test(w) ? 20 + ONES.indexOf(w.slice(7).toLowerCase()) + 1 : 0);
  const RV = { I: 1, V: 5, X: 10 },
    rom = s => [...s].reduce((t, c, i) => t + (RV[c] < (RV[s[i + 1]] || 0) ? -RV[c] : RV[c]), 0);
  const lines = [],
    warn = [];
  pages.forEach((ws, pi) => {
    const rows = [];
    for (const w of ws
      .map(w => [...w.slice(0, 5), w[5].replace(/[ﬁﬂﬀﬃﬄ\u00a0\u00ad]/g, c => LIG[c])])
      .sort((a, b) => a[2] - b[2] || a[0] - b[0])) {
      const r = rows.slice(-3).find(r => Math.abs(r.y - w[2]) < 6.2);
      if (r) {
        r.w.push(w);
        if (w[1] - w[0] > r.big) {
          r.big = w[1] - w[0];
          r.y = w[2];
        }
      } else rows.push({ y: w[2], big: w[1] - w[0], w: [w] });
    }
    for (const r of rows) {
      r.w.sort((a, b) => a[0] - b[0]);
      let t = '',
        it = [],
        prev;
      for (const w of r.w) {
        if (prev && w[0] - prev[1] >= 1.1) t += ' ';
        const s = t.length;
        t += w[5];
        if (w[4]) it.push([s, t.length]);
        prev = w;
      }
      lines.push({ p: pi + 1, y: r.y, x: r.w[0][0], t, it, w: r.w, last: r === rows.at(-1) });
    }
  });
  const body = lines.filter(
    l =>
      !(/^\d{1,3}$/.test(l.t.trim()) && l.last) &&
      !/^©/.test(l.t.trim()) &&
      !(/^\d{1,3}$/.test(l.t.trim()) && l.y > 720),
  );
  const count = new Map();
  for (const l of body)
    for (const w of l.t.match(/[A-Za-z]+(?:-[A-Za-z]+)*/g) || []) count.set(w, (count.get(w) || 0) + 1);
  const text = () => ({ t: '', i: [] });
  const join = (o, t, it) => {
    // add a line, undoing end-of-line hyphens
    const m = o.t.match(/([A-Za-z]+)-$/),
      n = t.match(/^[A-Za-z]+/);
    let sep = ' ';
    if (!o.t) sep = '';
    else if (m && n) {
      const dash = count.get(m[1] + '-' + n[0]) || 0,
        solid = count.get(m[1] + n[0]) || 0;
      if (!(dash >= solid && dash)) {
        o.t = o.t.slice(0, -1);
        o.i = o.i.map(([a, b]) => [a, Math.min(b, o.t.length)]);
      }
      sep = '';
    } else if (/[—-]$/.test(o.t)) sep = '';
    const at = o.t.length + sep.length;
    o.t += sep + t;
    for (const [a, b] of it) {
      const l = o.i.at(-1);
      if (l && /^\s*$/.test(o.t.slice(l[1], a + at))) l[1] = b + at;
      else o.i.push([a + at, b + at]);
    }
  };
  const cutIt = (it, n) => it.map(([a, b]) => [Math.max(0, a - n), b - n]).filter(([a, b]) => b > a);
  const msgs = [];
  let cur, state, cont, stack, xs;
  const order = (lab, lv) =>
    lv === 0 ? rom(lab) : /\d/.test(lab) ? +lab : lab.toUpperCase().charCodeAt(0) - 64;
  function level(tok, x) {
    // which level a label belongs to, checked against the running sequence
    const paren = tok.endsWith(')'),
      lab = tok.replace(/[().]/g, ''),
      opts = [];
    if (paren) opts.push(...(/\d/.test(lab) ? [4] : [5]));
    else {
      if (/^[IVX]+$/.test(lab)) opts.push(0);
      if (/^[A-Z]$/.test(lab)) opts.push(1);
      if (/^\d+$/.test(lab)) opts.push(2);
      if (/^[a-z]$/.test(lab)) opts.push(3);
    }
    const next = lv => {
        const n = order(lab, lv);
        return stack.length > lv && stack[lv] ? n === stack[lv] + 1 : n === 1;
      },
      near = lv => xs[lv] != null && Math.abs(xs[lv] - x) < 5;
    const good = opts.filter(next).sort((a, b) => near(b) - near(a));
    if (good.length) return [good[0], lab];
    const pos = opts.filter(near);
    return pos.length ? [pos[0], lab, true] : null;
  }
  for (const l of body) {
    const t = l.t.trim(),
      lead = l.t.length - l.t.trimStart().length,
      it = cutIt(l.it, lead),
      h = t.match(/^Message\s+([A-Za-z-]+|\d{1,2})$/i),
      n = h && numOf(h[1]);
    if (n) {
      cur = { n, title: text(), reading: text(), page: l.p, points: [], verses: [] };
      msgs.push(cur);
      state = 'title';
      stack = [];
      xs = [];
      cont = null;
      continue;
    }
    if (!cur) continue;
    if (/^Excerpts? from the Ministry/i.test(t)) {
      state = 'skip';
      continue;
    }
    if (state === 'skip') continue;
    const v = t.match(VERSE),
      first = l.w[0],
      mk =
        !v && l.w.length > 1 && MARK.test(first[5]) && l.w[1][0] - first[1] > 3
          ? level(first[5], l.w[1][0])
          : null;
    if (state === 'title' && !mk) {
      if (/^Scripture Reading/i.test(t)) state = 'reading';
      else {
        join(cur.title, t, []);
        continue;
      }
    }
    if (mk) {
      const [lv, lab, gap] = mk,
        off = first[5].length + t.slice(first[5].length).match(/^\s*/)[0].length;
      stack = stack.slice(0, lv + 1);
      stack[lv] = order(lab, lv);
      xs[lv] = l.w[1][0];
      const o = text();
      join(o, t.slice(off), cutIt(it, off));
      const p = { l: first[5].replace(/\.$/, ''), lab, lv, o, v: [] };
      cur.points.push(p);
      cont = o;
      state = 'body';
      if (gap) warn.push(`Message ${cur.n}: check the numbering near “${t.slice(0, 40)}”`);
      continue;
    }
    if (v) {
      const o = text(),
        off = t.length - v[2].length;
      join(o, v[2], cutIt(it, off));
      (cur.points.at(-1)?.v || cur.verses).push([v[1], o]);
      cont = o;
      state = 'body';
      continue;
    }
    if (state === 'reading') {
      join(cur.reading, t, []);
      continue;
    }
    if (cont) join(cont, t, it);
  }
  const tidy = o => ({ t: o.t, ...(o.i.length ? { i: o.i } : {}) }),
    verse = ([r, o]) => (o.i.length ? [r, o.t, o.i] : [r, o.t]);
  const out = msgs.map(m => {
    const pathA = [],
      ids = new Set();
    return {
      n: m.n,
      title: m.title.t.replace(/\s*—\s*/g, ' — '),
      reading: m.reading.t.replace(/^Scripture Reading:?\s*/i, ''),
      page: m.page,
      verses: m.verses.map(verse),
      points: m.points.map(p => {
        pathA.length = p.lv;
        pathA[p.lv] = p.lab;
        let id = [m.n, ...pathA.filter(x => x != null)].join('.');
        while (ids.has(id)) id += "'";
        ids.add(id);
        return { l: p.l, lv: p.lv, ...tidy(p.o), v: p.v.map(verse), id };
      }),
    };
  });
  const seen = new Set(),
    uniq = out.filter(m => !seen.has(m.n) && seen.add(m.n));
  if (uniq.length < out.length)
    warn.push('A message number appears twice in this PDF. Only the first one was kept.');
  for (const m of uniq) if (!m.points.length) warn.push(`Message ${m.n} has no outline points.`);
  return { msgs: uniq.filter(m => m.points.length || m.verses.length), warn };
}

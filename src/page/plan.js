/* ---------- Group study: a plan made from your questions, the outline and your notes ---------- */
const shareOut = (total, k) =>
  // whole minutes that add up
  Array.from({ length: k }, (_, i) => Math.floor((total * (i + 1)) / k) - Math.floor((total * i) / k));
function alike(a, b) {
  // how much two questions share, from 0 to 1, so a small change of wording still counts as the same one
  if (sq(a) === sq(b)) return 1;
  const x = new Set(words(a)),
    y = new Set(words(b)),
    both = [...x].filter(w => y.has(w)).length;
  return both && Math.min(0.99, both / (x.size + y.size - both));
}
function pairUp(a, b, least) {
  // the closest pairs first, each used once: [place in a, place in b]
  const all = [];
  a.forEach((x, i) => b.forEach((y, j) => all.push([alike(x, y), i, j])));
  const out = [];
  for (const [s, i, j] of all.sort((p, q) => q[0] - p[0] || p[1] - q[1]))
    if (s >= least && !out.some(o => o[0] === i || o[1] === j)) out.push([i, j]);
  return out;
}
const askType = t =>
  /\b(?:give|prepare|speak)\b.*\b(?:message|word|testimony)\b/i.test(t)
    ? 'speak'
    : /\b(?:fellowship|share|testify)\b/i.test(t)
      ? 'share'
      : /\bwhy\b/i.test(t)
        ? 'why'
        : /\bhow\b/i.test(t)
          ? 'how'
          : /\b(?:explain|describe|define|mean(?:s|ing)?|significance)\b/i.test(t)
            ? 'explain'
            : 'what';
const TALK = {
    why: [
      ['Before the “why”: what in these points touched you?', 'What would we lose if this were not true?'],
      ['When has this made a difference to you?', 'Which reason here is new to you?'],
    ],
    how: [
      ['Where have you seen this work, even a little?', 'What is the Lord’s part here, and what is ours?'],
      ['What did this look like for you this week?', 'Which part do you find hardest, and what helps?'],
    ],
    explain: [
      [
        'Which word here would be hard for a new one? Say it more simply.',
        'When did this become real to you?',
      ],
      ['Who could give an example from daily life?', 'What did you understand differently before?'],
    ],
    speak: [
      ['What one thing should people leave with?', 'Which part could you speak from experience?'],
      ['Who needs to hear this, and what would help them most?', 'Which verse would you open with?'],
    ],
    share: [
      ['Which word here touches you most?', 'What changes when you put your own name in it?'],
      ['What would you like to thank Him for?', 'Where do you need this today?'],
    ],
    what: [
      ['Which word or phrase here did you enjoy?', 'How does this change today?'],
      ['What did you see here for the first time?', 'Where have you experienced this, even a little?'],
    ],
  },
  LAST = {
    why: 'Begin the answer with “Because”, then give one reason at a time.',
    how: 'Say it in order: first, then, so.',
    explain: 'Say it in one sentence. Then give one example.',
    speak:
      'Give each part a sentence, a verse and an experience. Then let one person speak it in three minutes.',
    share: 'Let everyone say one sentence first. Write the answer after that.',
    what: 'Say it without looking, then check it with the outline.',
  };
function gist(id) {
  // a point in a few words
  const t = trimRefs(P.get(id).t)
      .replace(/\s*\([^()]*\d[^()]*\)/g, '')
      .replace(/[\s:;,—]+$/, ''),
    first = t.split(/[;:](?=\s)/)[0],
    s = first.length > 24 ? first : t;
  if (s.length <= 120) return s;
  const cut = s.slice(0, 116),
    at = Math.max(cut.lastIndexOf(', '), cut.lastIndexOf('—'));
  return (at > 50 ? cut.slice(0, at) : cut.slice(0, cut.lastIndexOf(' '))) + ' …';
}
function sharedWords(t, like) {
  // the longest run of words in t that is also in the other text, exactly as t has it
  const tok = s =>
      [...s.matchAll(/[\p{L}’']+/gu)].map(m => ({
        w: m[0].toLowerCase(),
        s: m.index,
        e: m.index + m[0].length,
      })),
    a = tok(t),
    b = tok(like).map(x => x.w);
  let best = '',
    most = 1.9;
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < b.length; j++) {
      let k = 0;
      while (a[i + k] && a[i + k].w === b[j + k]) k++;
      const run = t.slice(a[i].s, k ? a[i + k - 1].e : a[i].s),
        worth = words(run).length;
      if (k > 2 && worth > most) {
        best = run;
        most = worth;
      }
    }
  return best;
}
function quotedPoint(text, m) {
  // the point a question names (II.A.8) or quotes
  const label = m.points.filter(
      p =>
        path(p.id) && new RegExp(`(^|[^\\w.])${path(p.id).replace(/\./g, '\\.')}(?![\\w]|\\.\\w)`).test(text),
    ),
    byName = label.filter(p => path(p.id).includes('.'));
  if (byName.length) return byName[0].id;
  for (const [, q] of text.matchAll(/[“"]([^”"]{12,})[”"]/g)) {
    const l = m.points.filter(p => sq(p.t).includes(sq(q)));
    if (l.length) return l.sort((a, b) => a.t.length - b.t.length)[0].id;
  }
  return '';
}
const under = (id, m) =>
  m.points.filter(p => p.id.startsWith(id + '.') && !p.id.slice(id.length + 1).includes('.')).map(p => p.id);
function ownWords(ids, q) {
  // a line of yours on these points, closest to the question
  const w = new Set(words(q));
  let best = null;
  for (const id of ids)
    for (const l of S.notes[id] ? linesFromHTML(S.notes[id]) : []) {
      const n = l.t.split(/\s+/).length;
      if (n < 5 || n > 28 || /[“”"]|\d:\d|\?$/.test(l.t)) continue;
      const s = words(l.t).filter(x => w.has(x)).length + (isPrayer(l.t) ? 0.5 : 0);
      if (s && (!best || s > best.s)) best = { s, id, t: l.t };
    }
  return best && { id: best.id, t: best.t };
}
function readList(ids) {
  // “I.A, I.A.1 to I.A.3” instead of every point by name
  const kin = id => id.split('.').slice(0, -1).join('.'),
    runs = [];
  for (const id of ids) {
    const r = runs.at(-1);
    if (
      r &&
      path(id).includes('.') &&
      kin(r[0]) === kin(id) &&
      under(kin(id), P.get(id).m)[under(kin(id), P.get(id).m).indexOf(r.at(-1)) + 1] === id
    )
      r.push(id);
    else runs.push([id]);
  }
  return runs
    .map(r => (r.length > 2 ? `${path(r[0])} to ${path(r.at(-1))}` : r.map(path).join(', ')))
    .join(', ');
}
function versesFor(text, ids, n) {
  // the verses the question names, then those on its points
  const out = new Map(),
    add = (key, extra, w) => {
      const [id, k] = key.split('~'),
        r = bareRef(P.get(id).v[k][0]),
        t = blockText(key);
      if (out.has(r)) return;
      out.set(r, {
        r,
        key,
        t,
        w,
        p: sharedWords(t, `${text} \n ${P.get(id).t}`),
        s: extra + (S.keep[key] || S.marks[key]?.length ? 3 : 0) - (t.length > 420 ? 1 : 0) - out.size / 20,
      });
    },
    named = (t, extra, w) => {
      for (const { r } of findRefs(t)) {
        const key = verseKey(r.replace(/[a-c]$/, ''), n);
        if (key) add(key, extra, w);
      }
    };
  named(
    text.replace(/((?:[1-3] )?[A-Z][a-z]+\.?) (\d+:[\d,-]+)(?:;| and) (?=\d+:)/g, '$1 $2; $1 '),
    9,
    'The question names this one.',
  );
  for (const id of ids) {
    P.get(id).v.forEach((_, k) => add(id + '~' + k, 0, 'With ' + path(id)));
    if (!P.get(id).v.length) named(P.get(id).t, 1, 'With ' + path(id));
  }
  return [...out.values()]
    .map(v => ({ ...v, s: v.s + (v.p ? 2 : 0) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 3)
    .sort((a, b) => keyRank(a.key) - keyRank(b.key));
}
function stopFor(text, ids, start, anchor, m, turn) {
  const type = askType(text),
    parts = text
      .replace(/[“"][^”"]*[”"]/g, 'x')
      .split(/(?<=[?.!])\s+/)
      .filter(s => /\?$/.test(s)).length,
    kids = anchor ? ids.filter(i => i.startsWith(anchor + '.')) : [],
    verses = versesFor(text, ids, m.n),
    points = (kids.length > 1 ? kids : ids).slice(0, 5).map(gist),
    bits = points.length === 1 ? points[0].split(/,\s+(?:and then |and )?/) : [],
    split = bits.length > 2;
  return {
    q: text,
    ids,
    read: readList(ids),
    verses,
    ask: TALK[type][turn % 2],
    hard: start
      ? [
          parts > 1 ? `There are ${parts} questions here. Answer them one at a time.` : '',
          anchor
            ? `Read ${path(anchor)} aloud. This question comes from there.`
            : `Start with ${path(start)}. It’s the closest point.`,
          kids.length > 1 ? `Then take its parts in order: ${readList(kids)}.` : '',
          split ? `It has ${bits.length} parts. Give each person one.` : '',
          verses.length
            ? `Put a verse beside each thought, such as ${[...verses].sort((a, b) => b.s - a.s)[0].r}.`
            : '',
          LAST[type],
        ].filter(Boolean)
      : [],
    cover: split ? bits.map(b => b[0].toUpperCase() + b.slice(1)) : points,
    gap: '',
    note: ownWords(ids, text),
  };
}
function planFor(n) {
  // no guide for this message: your questions, or else its main points
  const m = D.find(x => x.n === n),
    turns = {},
    turn = t => (turns[askType(t)] = (turns[askType(t)] ?? -1) + 1),
    raw = qsOf(n).map(q => {
      const at = quotedPoint(q.text, m),
        near = [...q.links, ...suggest(q).map(x => x.id)].filter(i => path(i) && P.get(i).m === m),
        first = at || near[0],
        ids = first
          ? [...new Set([first, ...under(first, m).slice(0, 5), ...near.slice(0, at ? 2 : 4)])].slice(0, 6)
          : [];
      return stopFor(
        q.text,
        ids.sort((a, b) => keyRank(a) - keyRank(b)),
        first,
        at,
        m,
        turn(q.text),
      );
    }),
    stops = raw.length
      ? raw
      : m.points
          .filter(p => !p.lv)
          .slice(0, 5)
          .map((p, i) => ({
            ...stopFor(p.t, [p.id, ...under(p.id, m).slice(0, 5)], p.id, p.id, m, i),
            q: gist(p.id),
            ask: TALK.what[i % 2],
            hard: [],
            main: 1,
          })),
    mins = shareOut(40, stops.length || 1),
    take = plain(rv(n).take);
  return {
    auto: 1,
    aim: take.length < 200 ? take : '',
    pray: keyVerses(n)
      .slice(0, 2)
      .map(o => ({
        r: vRef(o.key),
        key: o.key.startsWith('x:') ? null : o.key,
        t: vText(o.key),
        p: sharedWords(vText(o.key), [m.title, ...m.points.map(p => p.t)].join(' \n ')),
        w: '',
      })),
    stops: stops.map((s, i) => ({ ...s, min: mins[i] })),
    open: asks()
      .filter(
        l =>
          l.m === n &&
          askKind(l.t) === 'find' &&
          !/study question/i.test(l.t) &&
          !qsOf(n).some(q => alike(q.text, l.t) > 0.35),
      )
      .slice(0, 3)
      .map(l => ({ t: l.t, id: P.has(l.go) ? l.go : '', h: '' })),
    close: '',
    cut: '',
  };
}
function borrow(stops, extra) {
  // your questions with the help a guide already has for something close; and what is left of the guide
  const pairs = pairUp(
      stops.map(s => s.q),
      extra.map(s => s.q),
      0.3,
    ),
    from = new Map(pairs);
  return [
    stops.map((s, i) => {
      const g = extra[from.get(i)];
      return g ? { ...g, q: s.q, min: s.min, gap: '', say: null, note: g.note || s.note, mine: s.mine } : s;
    }),
    extra.filter((_, j) => !pairs.some(p => p[1] === j)),
  ];
}

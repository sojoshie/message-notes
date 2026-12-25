/* ---------- Group study: about an hour on one message, together ----------
   Pray over a verse or two, take the study questions one by one, then finish the answers.
   A training can bring its own guide (guide.json, next to its outline). Without one, a plan is made from
   your questions, key verses and the outline. */
const HOUR = [45, 60, 90];
const gStr = x => (typeof x === 'string' ? x : ''),
  gList = x => (Array.isArray(x) ? x.filter(i => typeof i === 'string' && i) : []),
  bareRef = r => String(r).replace(/^cf\. /, '');
function readGuide(o) {
  // only what the page can use: unknown points and empty parts are left out
  const by = new Map();
  for (const g of Array.isArray(o?.messages) ? o.messages : []) {
    if (!D.some(m => m.n === g?.n)) continue;
    const vs = l =>
      (Array.isArray(l) ? l : [])
        .map(v => ({ r: gStr(v?.r), p: gStr(v?.p), w: gStr(v?.w) }))
        .filter(v => /\d/.test(v.r));
    const stops = (Array.isArray(g.stops) ? g.stops : [])
      .filter(s => gStr(s?.q))
      .map(s => ({
        q: s.q,
        min: Math.min(60, Math.max(1, Math.round(+s.min) || 10)),
        read: gStr(s.read),
        ids: gList(s.ids).filter(i => P.has(i)),
        verses: vs(s.verses),
        ask: gList(s.ask),
        hard: gList(s.hard),
        cover: gList(s.cover),
        gap: gStr(s.gap),
        lead: (Array.isArray(s.lead) ? s.lead : [])
          .filter(x => gStr(x?.t))
          .map(x => ({ t: x.t, id: P.has(x.id) ? x.id : '' })),
        say: readSay(s.say),
        also: (Array.isArray(s.also) ? s.also : []).map(x => ({
          any: gList(x?.any),
          r: gStr(x?.r),
          id: gStr(x?.id),
        })),
        note: P.has(s.note?.id) && gStr(s.note.t) ? { id: s.note.id, t: s.note.t } : null,
      }));
    if (!stops.length) continue;
    by.set(g.n, {
      aim: gStr(g.aim),
      pray: vs(g.pray),
      stops,
      open: (Array.isArray(g.open) ? g.open : [])
        .filter(x => gStr(x?.t))
        .map(x => ({ t: x.t, id: P.has(x.id) ? x.id : '', h: gStr(x.h) })),
      close: gStr(g.close),
      cut: gStr(g.cut),
    });
  }
  return by;
}
let GUIDE = null; // read the first time it's needed, once the outline is ready

function verseKey(r, n) {
  // where the outline prints this verse, in this message if it can
  const want = bareRef(r);
  let other = null;
  for (const id of ORDER) {
    const i = P.get(id).v.findIndex(v => bareRef(v[0]) === want);
    if (i < 0) continue;
    if (id.split('.')[0] === String(n)) return id + '~' + i;
    other ||= id + '~' + i;
  }
  return other;
}
const guideOf = n => (GUIDE ||= readGuide(native ? window.__GUIDE__ : null)).get(n) || planFor(n);
function studyOf(n) {
  // each stop with your own question and answer for it, and the questions no stop covers
  const own = qsOf(n),
    all = (a, b, least) =>
      pairUp(
        a.map(s => s.q),
        b.map(q => q.text),
        least,
      ),
    g = guideOf(n);
  if (g.auto)
    return { g, stops: g.stops.map((s, i) => ({ ...s, mine: own[i] || null })), rest: [], more: [] };
  const pairs = all(g.stops, own, 0.6),
    of = new Map(pairs),
    stops = g.stops.map((s, i) =>
      of.has(i) ? { ...s, q: own[of.get(i)].text, mine: own[of.get(i)] } : { ...s, mine: null },
    ),
    left = own.filter((_, j) => !pairs.some(p => p[1] === j));
  if (!left.length) return { g, stops, rest: [], more: [] };
  const plan = planFor(n).stops.map((s, i) => ({ ...s, mine: own[i] }));
  if (left.length <= pairs.length + 1)
    return { g, stops, rest: plan.filter(s => left.includes(s.mine)), more: [] };
  // the guide was written before most of these questions were added, so they lead and use what fits from it
  const [mine, more] = borrow(plan, g.stops);
  return { g: { ...g, cut: '', yours: 1 }, stops: mine, rest: [], more };
}

/* the clock keeps going while you look at the outline or another message */
const clk = { m: 0, spent: 0, since: 0, t: 0 };
const clkUsed = () => clk.spent + (clk.since ? (Date.now() - clk.since) / 1000 : 0),
  clkTotal = () => S.ui.hour * 60,
  roundUp = (mins, hour) => {
    // each part in whole minutes, adding up to the length you chose
    let at = 0;
    return mins.map(m => -Math.round((at / 60) * hour) + Math.round(((at += m) / 60) * hour));
  };
function clkText() {
  const left = clkTotal() - clkUsed(),
    t = Math.abs(Math.round(left));
  return (left < -0.5 ? '+' : '') + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
}
function clkGo() {
  const n = S.ui.msg;
  if (clk.m !== n) Object.assign(clk, { m: n, spent: 0, since: 0 });
  if (clk.since) {
    clk.spent = clkUsed();
    clk.since = 0;
  } else clk.since = Date.now();
  clearInterval(clk.t);
  if (clk.since) clk.t = setInterval(clkDraw, 500);
  clkDraw();
}
function clkStop() {
  clearInterval(clk.t);
  Object.assign(clk, { m: 0, spent: 0, since: 0 });
  clkDraw();
}
function clkDraw() {
  const chip = $('#hour'),
    on = clk.m > 0,
    here = on && clk.m === S.ui.msg,
    group = S.ui.view === 'index' && ixTab === 'group';
  chip.hidden = !on || (group && here);
  chip.textContent = on ? (PHONE ? '' : `Message ${clk.m}  `) + clkText() : '';
  chip.classList.toggle('off', !clk.since);
  if (!group || !$('#gsnow')) return;
  const u = here ? clkUsed() : 0;
  $('#gsnow').textContent = here ? clkText() : S.ui.hour + ':00';
  $('#gsgo').textContent = here && clk.since ? 'Pause' : here ? 'Continue' : 'Start';
  $('#gsreset').hidden = !here;
  let end = 0;
  for (const x of $$('.gsbar [data-min]')) {
    const start = end;
    end += (x.dataset.min / 60) * clkTotal();
    x.classList.toggle('past', here && u >= end);
    x.classList.toggle('on', here && u >= start && u < end);
  }
}

/* the page */
const gsShut = new Map(); // parts you opened or closed
const fold = (k, title, body, open) => {
  const on = gsShut.has(k) ? gsShut.get(k) : open;
  return `<button class="gst" data-a="gsfold" data-k="${k}" aria-expanded="${!!on}"><i aria-hidden="true"></i>${title}</button><div class="gsf">${body}</div>`;
};
function gsVerse(v, n, q, add) {
  const key = v.key || verseKey(v.r, n),
    t = key ? blockText(key) : v.t || '',
    i = v.p ? t.indexOf(v.p) : -1,
    j = i + v.p.length,
    piece = (a, b) => (key ? pieceHTML(key, a, b).replace(/^\.\.\.|\.\.\.$/g, '') : esc(t.slice(a, b))),
    h =
      i < 0
        ? v.p && !t
          ? `<mark class="gm">${esc(v.p)}</mark>`
          : piece(0, t.length)
        : `${piece(0, i)}<mark class="gm">${piece(i, j)}</mark>${piece(j, t.length)}`;
  return `<div class="gsv"><h4>${esc(v.r)}${bibBtn(v.r)}${add && key ? gqBtn(key, 'verse', 'Add to our answer', q) : ''}</h4>${h ? `<blockquote>${key ? `<span data-key="${key}">${h}</span>` : h}</blockquote>` : ''}${v.w ? `<p>${esc(v.w)}</p>` : ''}</div>`;
}
const gsPoint = (id, q, add) =>
  `<div class="gsp" data-id="${id}"><button class="loc" data-go="${id}" title="Open in the outline">${esc(path(id) || 'General')}</button><div><span data-key="${id}">${paint(id)}</span>${S.notes[id] ? `<div class="mine" data-note="${id}">${S.notes[id]}</div>` : ''}${add ? `<p class="gqs">Add to our answer: ${gqBtn(id, 'point', 'Point', q)}${S.notes[id] ? gqBtn(id, 'note', 'My note', q) : ''}</p>` : ''}</div></div>`;
function gsAnswer(q, k) {
  return `<div class="qa gsa" data-qid="${q.id}">${sayBlock(q)}${fold(
    k,
    'Our answer',
    `<div class="ed ans" contenteditable="true" spellcheck="true" data-ed="answer" data-ph="Write the answer here as you talk. It’s saved in Questions too." role="textbox" aria-multiline="true" aria-label="Answer: ${esc(q.text)}">${q.answer}</div><div class="ops"><button data-a="done" aria-pressed="${q.done}">${q.done ? '✓ Finished' : 'Mark finished'}</button><button data-a="talkq" title="Answer it out loud in 60 seconds">Practice aloud</button><button data-a="gspoints">Add a point or note</button><button data-oq="${q.id}">Open in Questions</button></div>`,
    !q.done,
  )}</div>`;
}
const gsOl = (l, tag = 'ul', c = '') =>
  `<${tag}${c && ` class="${c}"`}>${l.map(x => `<li>${esc(x)}</li>`).join('')}</${tag}>`;
function gsBody(s, k, n) {
  gsLive.set(k, { s, n });
  const hide = `${n}|gap|${sq(s.q).slice(0, 40)}`,
    side = [
      s.hard.length
        ? `<div class="gsh">${fold(k + 'h', 'If you get stuck', gsOl(s.hard, 'ol'), true)}</div>`
        : '',
      s.cover.length ? `<div class="gscw">${gsCheck(s, n)}</div>` : '',
      s.gap && s.mine && !S.hide[hide]
        ? `<h4>To add to our answer ${outBtn(hide, 'Hide this')}</h4><p>${esc(s.gap)}</p>`
        : '',
      s.note
        ? `<p class="quiet">“${esc(s.note.t)}” <button class="loc" data-go="${s.note.id}">${path(s.note.id) ? 'My note, ' + esc(path(s.note.id)) : 'My general note'}</button></p>`
        : '',
    ].join('');
  const add = !!s.mine || !s.main,
    lead = leadsFor(s, n);
  return `<div class="${side ? 'gsg' : ''}" data-stop="${k}"><div>${s.ids.length ? fold(k + 'r', 'Read ' + esc(s.read || s.ids.map(path).join(', ')), s.ids.map(id => gsPoint(id, s.mine, add)).join(''), !!s.main) : s.read ? `<p class="quiet">Read ${esc(s.read)}</p>` : ''}
${s.ask.length ? `<h4>Talk about it</h4>${gsOl(s.ask, 'ul', 'gsq')}` : ''}${lead.length ? fold(k + 'l', 'More questions to ask', `<ul class="gsq">${lead.map(x => `<li>${esc(x.t)} ${x.id && path(x.id) ? `<button class="loc" data-go="${x.id}">${esc(path(x.id))}</button>` : ''}</li>`).join('')}</ul>`, true) : ''}
${s.verses.length ? `<h4>Verses to open</h4>${s.verses.map(v => gsVerse(v, n, s.mine, add)).join('')}` : ''}
${s.mine ? gsAnswer(s.mine, k + 'a') : s.main ? '' : `<p class="gsadd"><button data-a="gsadd" data-t="${esc(s.q)}">Write our answer</button></p>`}</div>${side ? `<aside>${side}</aside>` : ''}</div>`;
}
const gsStop = (s, i, n, min) =>
  `<section class="gsb gss" id="gs${i + 1}"><h3><span class="gsk">${i + 1}</span><span>${esc(s.q)} <small>${min} min${s.mine || s.main ? '' : ' · suggested question'}</small></span></h3>${gsBody(s, n + '.' + i, n)}</section>`;
const TIPS = [
  [
    'Before you meet',
    'Everyone reads the outline once and marks one line they enjoyed and one they don’t understand.',
  ],
  [
    'Let the questions lead',
    'An outline holds far more than an hour. Read only the points listed for each question.',
  ],
  [
    'Enjoyment first, answer second',
    'Start with what someone enjoyed or experienced. Then ask, “So how would we answer it?”',
  ],
  [
    'Share three small jobs',
    'One person reads verses, one watches the time, one writes the answer. Rotate each message.',
  ],
  [
    'When it goes quiet',
    'Pray-read a phrase again, or ask, “Which word stands out to you?” Ten quiet seconds are fine.',
  ],
  [
    'When you’re stuck',
    'After five minutes, write the question down, move on, and ask someone further along.',
  ],
  ['Say the answer aloud', 'Before moving on, one person answers in 60 seconds without looking.'],
  ['If the Lord is speaking, stay', 'The minutes are only a guide.'],
];
function groupView() {
  gsLive.clear();
  const n = S.ui.msg,
    m = D.find(x => x.n === n),
    { g, stops, rest, more } = studyOf(n),
    parts = [['Pray', 10], ...stops.map((s, i) => [String(i + 1), s.min]), ['Close', 10]],
    mins = roundUp(
      parts.map(p => p[1]),
      S.ui.hour,
    );
  return `<div class="gsb gstop"><p>Message ${n}</p><h1>${esc(m.title)}</h1>${g.aim ? `<p class="gsaim">${esc(g.aim)}</p>` : ''}
<div class="gsbar" role="group" aria-label="The hour">${parts.map(([t, min], i) => `<button data-a="gsto" data-i="${i}" data-min="${min}" style="flex:${min}"><b>${t}</b><span>${mins[i]} min</span></button>`).join('')}</div>
<div class="gsclk"><output id="gsnow"></output><button id="gsgo" data-a="gsgo"></button><button id="gsreset" data-a="gsreset">Reset</button><label>Length <select id="gslen">${HOUR.map(x => `<option value="${x}" ${x === S.ui.hour ? 'selected' : ''}>${x} min</option>`).join('')}</select></label></div></div>
<section class="gsb gspale" id="gs0"><h3>Pray and pray-read <small>${mins[0]} min</small></h3><div class="gstwo">${g.pray.map(v => gsVerse(v, n)).join('')}</div>${g.pray.length ? '<button data-a="gspray">Pray these phrase by phrase</button>' : ''}</section>
${g.auto || g.yours ? `<p class="gsb gstold">${stops.some(s => s.mine) ? 'The app made this plan from your study questions, the outline and your notes.' : 'The app made this plan from the main points. Add the study questions and it will follow them instead.'}</p>` : ''}
${stops.map((s, i) => gsStop(s, i, n, mins[i + 1])).join('')}
${rest.length ? `<section class="gsb gss gsmore"><h3>Other study questions</h3>${rest.map((s, i) => `<div class="gsrest">${fold(n + '.x' + i, esc(s.q), gsBody(s, n + '.x' + i, n), false)}</div>`).join('')}</section>` : ''}
${more.length ? `<section class="gsb gss gsmore"><h3>More to talk about</h3>${more.map((s, i) => `<div>${fold(n + '.m' + i, esc(s.q), gsBody(s, n + '.m' + i, n), false)}</div>`).join('')}</section>` : ''}
<section class="gsb" id="gs${stops.length + 1}"><h3>Finish and close <small>${mins.at(-1)} min</small></h3><p>Write down what’s missing in the answers while it’s fresh.</p>${g.close ? `<p>${esc(g.close)}</p>` : '<p>Each person shares one thing they enjoyed, then thanks Him for it.</p>'}${g.cut ? `<p><b>Short on time?</b> Leave out ${esc(g.cut)}</p>` : ''}<form class="bar prf"><input placeholder="Lord, …" aria-label="Write a prayer"><button>Add prayer</button></form></section>
${g.open.length ? `<section class="gsb gspale"><h3>From my notes, still open</h3>${g.open.map(o => `<div class="gso"><h4>${esc(o.t)} ${o.id ? `<button class="loc" data-go="${o.id}">${esc(path(o.id) || 'General')}</button>` : ''}</h4>${o.h ? `<p>${esc(o.h)}</p>` : ''}</div>`).join('')}</section>` : ''}
<section class="gsb gstips">${fold('tips', 'How to run the hour', `<div>${TIPS.map(([a, b]) => `<p><b>${a}</b>${b}</p>`).join('')}</div>`, false)}</section>`;
}
function groupClick(b) {
  const d = b.dataset,
    n = S.ui.msg;
  switch (d.a) {
    case 'gsfold': {
      const on = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', on);
      gsShut.set(d.k, on);
      return true;
    }
    case 'gsto':
      $('#gs' + d.i).scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
      return true;
    case 'gsgo':
      return (clkGo(), true);
    case 'gsreset':
      return (clkStop(), true);
    case 'gspray': {
      const cards = studyOf(n)
        .g.pray.map(v => v.key || verseKey(v.r, n))
        .filter(Boolean)
        .map(key => ({ m: n, part: 'word', key }));
      return (pray(cards, 'Group study, Message ' + n), true);
    }
    case 'gsadd': {
      const q = newQ(d.t, n),
        y = main.scrollTop;
      S.questions.push(q);
      save();
      drawNav();
      drawIx();
      main.scrollTop = y;
      caretEnd($('.ans', qaOf(q.id)));
      return true;
    }
  }
  return false;
}
document.addEventListener('change', e => {
  if (e.target.id !== 'gslen') return;
  const y = main.scrollTop;
  S.ui.hour = +e.target.value;
  save();
  drawIx();
  main.scrollTop = y;
});

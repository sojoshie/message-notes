/* ---------- speaking practice: say it out loud against the clock, then see what would make it better ----------
   On the Mac the voice is recorded and written down by macOS itself, without the internet. Anywhere else there is only
   the clock, and you can type or dictate what you said. */
const HEARS = !!native && !PHONE;
const TALKS = {
  message: ['Speak on this message', 'A verse, what you saw in it, and how it touches your living.', 180],
  question: ['Answer a study question', 'One minute, as if you were being tested.', 60],
  verse: ['One verse, one minute', 'Read a key verse aloud, then say what it means to you.', 60],
  friend: ['Tell a friend', 'Say one point in everyday words, for someone who has never heard them.', 60],
  surprise: ['Surprise question', 'Any question from this training, with ten seconds to think.', 60],
};
const GOALS = [30, 60, 120, 180, 300, 600];
const clock = s =>
    `${s < 0 ? '+' : ''}${Math.floor(Math.abs(s) / 60)}:${String(Math.abs(s) % 60).padStart(2, '0')}`,
  spanOf = s => (s < 60 ? `${s} seconds` : many(s / 60, 'minute'));
function talkFrom(t) {
  // a saved practice, checked
  if (!t || typeof t !== 'object' || !/^\w+$/.test(t.id || '')) return null;
  const n = (x, d = 0) => (Number.isFinite(+x) ? Math.max(0, +x) : d);
  return {
    id: t.id,
    m: D.some(m => m.n === t.m) ? t.m : 1,
    q: String(t.q || '').replace(/\W/g, ''),
    kind: TALKS[t.kind] ? t.kind : 'message',
    title: String(t.title || '').slice(0, 400),
    d: String(t.d || ''),
    secs: n(t.secs),
    goal: n(t.goal, 60),
    text: String(t.text || '').slice(0, 30000),
    quiet: n(t.quiet),
    rec: !!t.rec,
  };
}

/* ---------- what was said ---------- */
const ONES =
    'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
      ' ',
    ),
  TENS = '_ _ twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
function numbered(t) {
  // “chapter twenty-three” → “chapter 23”
  const one = ONES.join('|'),
    ten = TENS.slice(2).join('|');
  return t
    .replace(
      new RegExp(
        `\\b(?:(?:one|a) hundred(?: and)? )?(?:(${ten})[- ](${ONES.slice(1, 10).join('|')})|(${ten})|(${one}))\\b`,
        'gi',
      ),
      (m, a, b, c, d) => {
        const i = (l, w) => (w ? l.indexOf(w.toLowerCase()) : 0);
        return (/hundred/i.test(m) ? 100 : 0) + (i(TENS, a) + i(TENS, c)) * 10 + i(ONES, b) + i(ONES, d);
      },
    )
    .replace(/\b(?:one|a) hundred\b/gi, '100');
}
function spokenRefs(t) {
  // “First Corinthians chapter six verse seventeen”, “Romans 8 verses 2 through 4”
  const NUMBERED = '(?=(?:Samuel|Kings|Chronicles|Corinthians|Thessalonians|Timothy|Peter|John)\\b)';
  t = t
    .replace(new RegExp(`\\b(?:first|1st|one)\\s+${NUMBERED}`, 'gi'), '1 ')
    .replace(new RegExp(`\\b(?:second|2nd|two)\\s+${NUMBERED}`, 'gi'), '2 ')
    .replace(new RegExp(`\\b(?:third|3rd|three)\\s+${NUMBERED}`, 'gi'), '3 ');
  t = numbered(t)
    .replace(/,?\s*\bchapter\s+(\d+)/gi, ' $1')
    .replace(/(\d+),?\s*(?:and\s+)?verses?\s+(\d+)/gi, '$1:$2')
    .replace(/(\d+:\d+)\s+(?:through|thru|to|and)\s+(\d+)\b(?!:)/gi, (m, a, b) =>
      +b > +a.split(':')[1] ? `${a}-${b}` : m,
    );
  return [...new Set(findRefs(t).map(x => x.r))];
}
const bareWords = t =>
  t
    .toLowerCase()
    .replace(/[’']/g, '')
    .match(/[\p{L}\d]+/gu) || [];
function quotedIn(t, verses, run = 6) {
  // verses whose own words were said: [[ref, text]] → the refs
  const w = bareWords(t),
    has = new Set();
  for (let i = 0; i + run <= w.length; i++) has.add(w.slice(i, i + run).join(' '));
  return verses
    .filter(([, v]) => {
      const x = bareWords(v.replace(/\b\d+\b/g, ''));
      if (x.length < run) return x.length > 3 && w.join(' ').includes(x.join(' '));
      for (let i = 0; i + run <= x.length; i++) if (has.has(x.slice(i, i + run).join(' '))) return true;
      return false;
    })
    .map(v => v[0]);
}
const FILL =
  /\b(?:um+|uh+|er+m?|hmm+|you know|i mean|kind of|sort of|basically|literally)\b|, like,|\blike, /gi;
function fillersIn(t) {
  const by = new Map();
  for (const m of t.matchAll(FILL)) {
    const w = m[0]
      .toLowerCase()
      .replace(/[^a-z ]/g, '')
      .trim()
      .replace(/^(u)m+$/, 'um')
      .replace(/^(u)h+$/, 'uh');
    by.set(w, (by.get(w) || 0) + 1);
  }
  for (const m of t.matchAll(/\b(\w+) \1\b/gi))
    if (!/^(?:holy|amen|that|had|lord|\d+)$/i.test(m[1]))
      by.set('repeated words', (by.get('repeated words') || 0) + 1);
  return [...by].sort((a, b) => b[1] - a[1]);
}
const INSIDE = {
  dispens: ['dispensing', 'giving Himself to us'],
  econom: ['God’s economy', 'God’s plan'],
  mingl: ['mingling', 'becoming one with'],
  sonship: ['sonship', 'becoming God’s children'],
  regenerat: ['regeneration', 'being born again'],
  sanctif: ['sanctification', 'being made holy'],
  justif: ['justification', 'being made right with God'],
  redempti: ['redemption', 'being bought back'],
  propitiat: ['propitiation', 'the sacrifice that settles our case'],
  reconcil: ['reconciliation', 'being brought back to God'],
  consummat: ['consummated', 'completed'],
  triune: ['Triune God', 'the Father, the Son and the Spirit'],
  incorporat: ['incorporation', 'living in one another'],
  organic: ['organic', 'living, by life'],
  saints: ['saints', 'believers'],
  predestinat: ['predestination', 'God choosing us beforehand'],
  glorif: ['glorification', 'being filled with His glory'],
};
const insideWords = t =>
  Object.entries(INSIDE)
    .filter(([k]) => new RegExp('\\b' + k, 'i').test(t))
    .map(x => x[1]);
const pace = (t, secs) => (secs ? Math.round(bareWords(t).length / (secs / 60)) : 0);

/* ---------- pointers ---------- */
const versesOf = n => idsOf(n).flatMap(id => P.get(id).v.map(([r, t]) => [r.replace(/^cf\. /, ''), t])),
  allSaid = t => {
    // every verse named or quoted
    const named = spokenRefs(t).filter(r => r.includes(':')),
      seen = new Map(ORDER.flatMap(id => P.get(id).v.map(([r, v]) => [r.replace(/^cf\. /, ''), v])));
    for (const v of myVerses().values()) seen.set(v.r, v.t);
    // Col. 1:20 and Col. 1:20-22 are the same place
    const span = r => {
        const m = r.match(/^(.+?):(\d+)(?:-(\d+))?/);
        return m ? [m[1], +m[2], +(m[3] || m[2])] : [r, 0, 0];
      },
      quoted = [];
    for (const r of quotedIn(t, [...seen])) {
      const [b, s, e] = span(r);
      if (![...named, ...quoted].some(x => ((x = span(x)), x[0] === b && s <= x[2] && e >= x[1])))
        quoted.push(r);
    }
    return { named, quoted: quoted.slice(0, 6) };
  };
function supportFor(t, n) {
  // sentences that could use a verse, with one from this message that shares their rarer words
  buildCorpus();
  const N = corpus.length,
    all = [...new Map(versesOf(n))],
    pool = all.map(([r, v]) => [r, new Set(words(v))]),
    out = [];
  for (const s of t.match(/[^.!?]+[.!?]*/g) || []) {
    const w = [...new Set(words(s))];
    if (w.length < 4 || spokenRefs(s).length || quotedIn(s, all, 5).length) continue; // it already has its verse
    let best = null;
    for (const [r, v] of pool) {
      const hit = w.filter(x => v.has(x)),
        k = hit.reduce((a, x) => a + Math.log(1 + N / (df.get(x) || 1)), 0) / Math.sqrt(8 + v.size);
      if (hit.length > 2 && (!best || k > best.k)) best = { r, k, s: s.trim() };
    }
    if (best && !out.some(o => o.r === best.r)) out.push(best);
  }
  return out.sort((a, b) => b.k - a.k).slice(0, 3);
}
function ideasFor(t) {
  // the main things there were to say
  const q = t.q && S.questions.find(x => x.id === t.q);
  if (q && sayOf(q))
    return [
      'the short version',
      linesFromHTML(sayOf(q))
        .map(l => l.t)
        .slice(0, 12),
    ];
  if (q && plain(q.answer))
    return [
      'your answer',
      linesFromHTML(q.answer.replace(/ \(<a class="ref"[^>]*>my note.*?<\/a>\)/g, ''))
        .map(l => l.t)
        .filter(x => words(x).length > 3)
        .slice(0, 12),
    ];
  if (q)
    return [
      'the outline',
      suggest(q)
        .slice(0, 5)
        .map(x => trimRefs(P.get(x.id).t)),
    ];
  if (t.kind === 'message')
    return [
      'the main points',
      P.get(String(t.m))
        .m.points.filter(p => !p.lv)
        .map(p => trimRefs(p.t)),
    ];
  return ['', []];
}
function covered(line, said) {
  const w = [...new Set(words(line))];
  return w.filter(x => said.has(x)).length / (w.length || 1) >= 0.4;
}
function pointers(t) {
  // [{ ok, h: heading, t: what to do }], most useful first
  const out = [],
    n = bareWords(t.text).length,
    over = t.secs - t.goal,
    put = (ok, h, x = '') => out.push({ ok, h, t: x });
  if (t.secs < t.goal * 0.6)
    put(
      0,
      `You used ${clock(t.secs)} of ${clock(t.goal)}`,
      'Add one more sentence on what this means in your own living.',
    );
  else if (over > Math.max(8, t.goal * 0.12))
    put(
      0,
      `You went ${clock(over)} over`,
      'Choose the one thing you want them to remember, and stop once you’ve said it.',
    );
  else put(1, `Good timing: ${clock(t.secs)} of ${clock(t.goal)}`);
  if (n < 12) return out;
  const { named, quoted } = allSaid(t.text);
  if (named.length)
    put(
      1,
      `You named ${named.slice(0, 4).join(', ')}`,
      quoted.length ? `You also quoted ${quoted.slice(0, 3).join(', ')}.` : '',
    );
  else if (quoted.length)
    put(
      0,
      `You quoted ${quoted.slice(0, 3).join(', ')} without saying where it is`,
      'Name the reference, so others can turn to it.',
    );
  else put(0, 'No verse was named or quoted', 'Read one verse aloud first, then speak from it.');
  const p = pace(t.text, t.secs);
  if (p > 170)
    put(
      0,
      `Fast: ${p} words a minute`,
      'Pause after each verse and each main thought. About 110 to 160 is easy to follow.',
    );
  else if (p < 95)
    put(
      0,
      `Slow: ${p} words a minute`,
      'Know your first sentence before you start, so you begin with energy.',
    );
  else put(1, `Easy to follow: ${p} words a minute`);
  const f = fillersIn(t.text),
    c = f.reduce((a, x) => a + x[1], 0);
  if (c > Math.max(2, n / 60))
    put(
      0,
      `Filler words: ${f
        .slice(0, 3)
        .map(([w, k]) => `“${w}” ${k}×`)
        .join(', ')
        .replace('“repeated words”', 'repeated words')}`,
      'When you need a moment, stay quiet. A short silence sounds calm.',
    );
  if (t.quiet > 2)
    put(0, many(t.quiet, 'long pause'), 'Write down three words to move between your thoughts.');
  if (!/\b(?:I|my|me)\b/.test(t.text))
    put(0, 'Nothing personal yet', 'Say one sentence about how you have experienced this.');
  if (t.kind === 'friend') {
    const w = insideWords(t.text);
    w.length
      ? put(
          0,
          'Words a friend may not know',
          w
            .slice(0, 5)
            .map(([a, b]) => `${a}: “${b}”`)
            .join('; ') + '.',
        )
      : put(1, 'Everyday words throughout');
  }
  return out.sort((a, b) => a.ok - b.ok);
}

/* ---------- the screen you speak from ---------- */
let talk = null;
const pickOne = l => l[Math.floor(Math.random() * l.length)];
function talkOn({ kind, m, q, goal }) {
  const p = P.get(String(m)).m;
  let t = { kind, m, q: q || '', goal: goal || TALKS[kind][2], cue: [], ask: '', title: '' };
  if (kind === 'surprise') {
    const x = pickOne(S.questions);
    if (!x) return toast('Add study questions first, in the Questions tab.');
    t = { ...t, m: x.msg, q: x.id };
  }
  if (kind === 'question' && !q) {
    const l = qsOf(m);
    if (!l.length) return toast(`Message ${m} has no study questions yet.`);
    t.q = (pickOne(l.filter(x => !S.talks.some(y => y.q === x.id))) || pickOne(l)).id;
  }
  if (t.q) {
    const x = S.questions.find(y => y.id === t.q);
    t.title = x.text;
    t.cue = ideasFor(t)[1].slice(0, 6);
  } else if (kind === 'verse') {
    const v = pickOne(keyVerses(m).slice(0, 10));
    if (!v) return toast('This message has no verses to choose from.');
    t.title = vText(v.key).replace(/(^|\s)\d{1,3} (?=[A-Z“])/g, '$1');
    t.ask = vRef(v.key);
    t.cue = ['What does it say?', 'What did the Lord touch in you?', 'How will you live it this week?'];
  } else if (kind === 'friend') {
    const x = pickOne(p.points.filter(y => !y.lv));
    t.title = trimRefs(x.t);
    t.ask = label(x.id);
    t.cue = [
      'Start with something they already know',
      'Say the point in everyday words',
      'Say why it matters to you',
    ];
  } else {
    const kv = keyVerses(m)[0],
      tk = takeaways(m).flatMap(g => g.items),
      lv = walks().find(l => l.m === m);
    t.title = p.title;
    t.ask = 'Message ' + m;
    t.cue = [
      kv ? `Read ${vRef(kv.key)}` : 'Read a verse',
      ...tk.slice(0, 2).map(i => plain(i.h)),
      lv ? lv.t : 'Say how you’ll live this today',
    ].map(x => (x.length > 170 ? x.slice(0, 165) + '…' : x));
  }
  talk = {
    ...t,
    phase: 'ready',
    show: kind !== 'surprise',
    secs: 0,
    text: '',
    loud: [],
    id: 't' + Date.now().toString(36),
    rec: false,
  };
  drawTalk();
  if (!$('#talk').open) $('#talk').showModal();
  $('#talk .primary')?.focus();
}
const ring = `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54"/><circle class="go" cx="60" cy="60" r="54" pathLength="100"/></svg>`;
function drawTalk() {
  const t = talk,
    d = $('#talk'),
    top = `<div class="ptop"><span class="quiet">${TALKS[t.kind][0]}</span><button data-t="x">Close <kbd>Esc</kbd></button></div>`,
    ask = `<div class="tka">${t.ask ? `<p class="pref">${esc(t.ask)}</p>` : ''}<p class="tkt ${t.title.length > 220 ? 'long' : ''}">${esc(t.title)}</p></div>`,
    cue = t.cue.length
      ? `<div class="cue" ${t.show ? '' : 'hidden'}><b>To cover</b><ol>${t.cue.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>`
      : '';
  if (t.phase === 'ready')
    d.innerHTML = `${top}<div class="tk">${ask}${cue}<div class="tko"><label>Time <select id="tkg">${GOALS.map(g => `<option value="${g}" ${g === t.goal ? 'selected' : ''}>${spanOf(g)}</option>`).join('')}</select></label>${t.cue.length ? `<label><input type="checkbox" id="tks" ${t.show ? 'checked' : ''}> Show my points while I speak</label>` : ''}</div><p class="quiet tkn">${HEARS ? 'Your voice is recorded and written down on this Mac. Nothing is sent anywhere.' : 'This screen keeps time. Afterward you can type or dictate what you said.'}</p></div><div class="pbot"><button data-t="again">${t.kind === 'question' || t.kind === 'message' ? '' : 'Another one'}</button><button class="primary big" data-t="go">Start speaking</button><span></span></div>`;
  else if (t.phase === 'done') d.innerHTML = top + results(t);
  else
    d.innerHTML = `${top}<div class="tk live">${ask}${cue}<div class="dial ${t.phase}">${ring}<div><b id="tkc"></b><span id="tkw"></span></div></div><p class="said" id="tkx" aria-live="off"></p></div><div class="pbot"><span></span><button class="primary big" data-t="stop">${t.phase === 'prep' ? 'Start now' : t.phase === 'wait' ? 'One moment…' : 'Finish'}</button><span></span></div>`;
  if (['prep', 'go', 'wait'].includes(t.phase)) tickTalk();
}
function tickTalk() {
  const t = talk;
  if (!t || !$('#tkc')) return;
  const left =
    t.phase === 'prep' ? Math.max(0, 10 - Math.floor((Date.now() - t.at) / 1000)) : t.goal - t.secs;
  $('#tkc').textContent = clock(left);
  $('#tkw').textContent =
    t.phase === 'prep' ? 'to think' : t.phase === 'wait' ? '' : left < 0 ? 'over' : 'left';
  $('#talk .dial').classList.toggle('over', t.phase === 'go' && left < 0);
  $('#talk .go').style.strokeDashoffset = t.phase === 'go' ? Math.min(100, (t.secs / t.goal) * 100) : 0;
  const x = $('#tkx'),
    say = t.text || (t.hears === false ? t.why : t.phase === 'go' && HEARS ? 'Listening…' : '');
  if (x && x.textContent !== say) {
    x.textContent = say;
    x.classList.toggle('quiet', !t.text);
    x.scrollTop = x.scrollHeight;
  }
}
async function startTalk() {
  const t = talk;
  clearInterval(t.timer);
  t.phase = 'go';
  if (HEARS) {
    t.phase = 'wait';
    drawTalk();
    try {
      const o = await native.postMessage({
        op: 'talk',
        do: 'start',
        id: t.id,
        training: T,
        words: hintsFor(t.m),
      });
      t.hears = o.words;
      t.rec = o.rec;
      t.why = o.why || '';
    } catch (e) {
      t.hears = false;
      t.rec = false;
      t.why = String(e?.message || e);
    }
    if (talk !== t) return native.postMessage({ op: 'talk', do: 'cancel', id: t.id, training: T });
    t.phase = 'go';
  }
  t.at = Date.now();
  drawTalk();
  t.timer = setInterval(() => {
    t.secs = Math.floor((Date.now() - t.at) / 1000);
    tickTalk();
  }, 200);
}
const hintsFor = n => {
  // names and terms the Mac should expect to hear
  const w = new Set();
  for (const p of [P.get(String(n)).m, ...P.get(String(n)).m.points])
    for (const x of (p.title || p.t).match(/\b[A-Z][a-z]{4,}\b|\b\w{11,}\b/g) || []) w.add(x);
  return ['Triune God', 'New Jerusalem', 'pray-read', ...FULL.map(f => f.replace(/^\d /, '')), ...w].slice(
    0,
    100,
  );
};
window.talkEvent = o => {
  // from the Mac while you speak: the words so far, and how loud it is
  const t = talk;
  if (!t || t.phase === 'done') return;
  if (o.text != null) t.text = o.text;
  if (o.why) {
    t.hears = false;
    t.why = o.why;
  }
  if (o.level != null) {
    t.loud.push([Date.now() - t.at, o.level]);
    $('#talk .dial')?.style.setProperty('--loud', o.level);
  }
  if (o.text != null || o.why) tickTalk();
};
function longPauses(loud) {
  // silences of two seconds or more between words
  if (loud.length < 10) return 0;
  const l = loud.map(x => x[1]).sort((a, b) => a - b),
    floor = l[Math.floor(l.length * 0.1)],
    top = l[Math.floor(l.length * 0.9)],
    line = floor + (top - floor) * 0.3;
  if (top - floor < 0.08) return 0;
  let n = 0,
    last = null;
  for (const [t, v] of loud)
    if (v > line) {
      if (last != null && t - last >= 2000) n++;
      last = t;
    }
  return n;
}
async function stopTalk() {
  const t = talk;
  clearInterval(t.timer);
  t.phase = 'wait';
  drawTalk();
  if (HEARS && (t.rec || t.hears))
    try {
      const o = await native.postMessage({ op: 'talk', do: 'stop', id: t.id, training: T });
      if (o?.text) t.text = o.text;
    } catch {
      /* what was already heard is kept */
    }
  if (talk !== t) return;
  t.quiet = longPauses(t.loud);
  t.phase = 'done';
  if (t.text.trim() || !HEARS || t.secs > 9) saveTalk();
  drawTalk();
  fadeIn([$('#talk .tk')], 8);
}
function saveTalk() {
  const { id, m, q, kind, title, secs, goal, text, quiet, rec } = talk,
    i = S.talks.findIndex(x => x.id === id),
    t = talkFrom({ id, m, q, kind, title, d: stamp(), secs, goal, text, quiet, rec });
  i < 0 ? S.talks.push(t) : (S.talks[i] = t);
  save();
}
function results(t) {
  const l = pointers(t),
    first = l.find(x => !x.ok && x.t),
    [from, ideas] = ideasFor(t),
    said = new Set(words(t.text)),
    miss = ideas.filter(x => !covered(x, said)),
    sup = bareWords(t.text).length > 20 ? supportFor(t.text, t.m) : [],
    spoke = !!t.text.trim(),
    old = S.talks
      .filter(x => x.id !== t.id && (t.q ? x.q === t.q : x.kind === t.kind && x.m === t.m) && x.text)
      .at(-1);
  return `<div class="tk res2"><div><p class="quiet">${esc(t.title.length > 160 ? t.title.slice(0, 155) + '…' : t.title)}</p>
<h1>${first && spoke ? 'Next time: ' + esc(first.t.charAt(0).toLowerCase() + first.t.slice(1)) : spoke ? 'Well spoken. Try it again without your points.' : `You spoke for ${clock(t.secs)}`}</h1>
${spoke ? '' : `<p class="quiet">${esc(t.why || '')}</p><textarea id="tkm" rows="5" placeholder="Type or dictate what you said, to get pointers"></textarea><p><button data-t="typed" class="primary">Show pointers</button></p>`}
<ul class="ptr">${l.map(x => `<li class="${x.ok ? 'ok' : ''}"><b>${esc(x.h)}</b>${x.t && x !== first ? `<span>${esc(x.t)}</span>` : ''}</li>`).join('')}</ul>
${
  old && spoke
    ? `<p class="quiet">Last time: ${clock(old.secs)}, ${pace(old.text, old.secs)} words a minute, ${many(
        fillersIn(old.text).reduce((a, x) => a + x[1], 0),
        'filler word',
      )}.</p>`
    : ''
}</div>
<div>${
    sup.length
      ? `<h2>Verses that could support it</h2>${sup.map(x => `<div class="sup2"><span>“${esc(x.s.length > 110 ? x.s.slice(0, 106) + '…' : x.s)}”</span><b>${esc(x.r)}</b>${bibBtn(x.r)}</div>`).join('')}<p class="quiet">Found by matching words in this message’s verses. Read each one to be sure it fits.</p>`
      : ''
  }${
    spoke && ideas.length
      ? `<h2>${ideas.length - miss.length} of ${ideas.length} ideas from ${from}</h2>${
          miss.length
            ? `<ul class="miss">${miss
                .slice(0, 5)
                .map(x => `<li>${esc(x.length > 150 ? x.slice(0, 145) + '…' : x)}</li>`)
                .join('')}</ul>`
            : '<p class="quiet">You covered them all.</p>'
        }`
      : ''
  }${spoke ? `<h2>What you said</h2><p class="said">${esc(t.text)}</p>` : ''}</div></div>
<div class="pbot"><span>${t.rec && HEARS ? `<button data-t="play" data-k="${t.id}">Listen</button>` : ''}${t.q && spoke ? '<button data-t="keep">Add to my answer</button>' : ''}</span><button class="primary big" data-t="retry">Try again</button><button data-t="x">Done</button></div>`;
}
let playing = '';
async function playTalk(id, b) {
  const on = playing === id;
  playing = '';
  $$('[data-t=play],[data-a=tkplay]').forEach(x => (x.textContent = 'Listen'));
  try {
    const secs = await native.postMessage({ op: 'talk', do: on ? 'hush' : 'play', id, training: T });
    if (on) return;
    playing = id;
    b.textContent = 'Stop';
    setTimeout(
      () => {
        if (playing === id) {
          playing = '';
          if (b.isConnected) b.textContent = 'Listen';
        }
      },
      secs * 1000 + 200,
    );
  } catch {
    toast('That recording isn’t on this Mac any more.');
  }
}
function closeTalk() {
  const t = talk;
  if (t && HEARS && t.phase !== 'done' && t.phase !== 'ready') {
    clearInterval(t.timer);
    native.postMessage({ op: 'talk', do: 'cancel', id: t.id, training: T });
  }
  if (playing) native.postMessage({ op: 'talk', do: 'hush', id: playing, training: T });
  playing = '';
  clearInterval(t?.timer);
  talk = null;
  $('#talk').close();
  if (S.ui.view === 'index') {
    drawNav();
    drawIx();
  }
}
$('#talk').addEventListener('click', e => {
  const b = e.target.closest('[data-t]');
  if (!b || !talk) return;
  const t = talk;
  switch (b.dataset.t) {
    case 'x':
      return closeTalk();
    case 'go':
      if (t.kind !== 'surprise') return startTalk();
      t.phase = 'prep';
      t.at = Date.now();
      t.timer = setInterval(() => (Date.now() - t.at >= 10000 ? startTalk() : tickTalk()), 200);
      return drawTalk();
    case 'stop':
      return t.phase === 'prep' ? startTalk() : t.phase === 'go' ? stopTalk() : null;
    case 'again':
      return talkOn({ kind: t.kind, m: t.m, goal: t.goal });
    case 'retry': {
      talk = {
        ...t,
        phase: 'ready',
        secs: 0,
        text: '',
        loud: [],
        why: '',
        id: 't' + Date.now().toString(36),
        rec: false,
      };
      return drawTalk();
    }
    case 'typed':
      t.text = $('#tkm').value.trim();
      if (!t.text) return $('#tkm').focus();
      saveTalk();
      return drawTalk();
    case 'keep': {
      const q = S.questions.find(x => x.id === t.q);
      q.answer += `<div>${esc(t.text)}</div>`;
      save();
      b.disabled = true;
      b.textContent = 'Added';
      if (qV() && qaOf(q.id)) $('.ans', qaOf(q.id)).innerHTML = q.answer;
      return;
    }
    case 'play':
      return playTalk(b.dataset.k, b);
  }
});
$('#talk').addEventListener('change', e => {
  if (e.target.id === 'tkg') talk.goal = +e.target.value;
  if (e.target.id === 'tks') {
    talk.show = e.target.checked;
    $('#talk .cue').hidden = !talk.show;
  }
});
$('#talk').addEventListener('keydown', e => {
  if (e.key !== ' ' || e.target.matches('textarea,select,input,button')) return;
  e.preventDefault();
  $('#talk .pbot .primary')?.click();
});
$('#talk').addEventListener('cancel', e => {
  e.preventDefault();
  talk?.phase === 'go' ? stopTalk() : closeTalk();
});

/* ---------- the Speaking part of Review ---------- */
function speakView() {
  const n = ixMsg || S.ui.msg,
    l = S.talks.filter(t => !ixMsg || t.m === ixMsg).reverse(),
    row = t => {
      const f = fillersIn(t.text).reduce((a, x) => a + x[1], 0),
        r = spokenRefs(t.text).filter(x => x.includes(':'));
      return `<div class="tkr"><div><span class="quiet">${esc(t.d)}, Message ${t.m}</span><p>${esc(t.title.length > 130 ? t.title.slice(0, 126) + '…' : t.title)}</p><span class="quiet">${clock(t.secs)} of ${clock(t.goal)}${t.text ? `, ${pace(t.text, t.secs)} words a minute, ${many(f, 'filler word')}` : ''}${r.length ? `, ${esc(r.slice(0, 3).join(', '))}` : ''}</span></div><div>${t.rec && HEARS ? `<button data-a="tkplay" data-k="${t.id}">Listen</button>` : ''}<button data-a="tksee" data-k="${t.id}">Pointers</button><button class="hid" data-a="tkdel" data-k="${t.id}" aria-label="Delete this practice" title="Delete">×</button></div></div>`;
    };
  return `<p class="lede">Say it out loud, then see your timing, your pace, and whether a verse stands behind it.</p>
<div class="tkl">${Object.entries(TALKS)
    .map(
      ([k, [a, b, g]]) =>
        `<button data-a="tkgo" data-k="${k}"><b>${a}</b><span>${b}</span><i>${k === 'surprise' ? 'Any message' : 'Message ' + n}, ${spanOf(g)}</i></button>`,
    )
    .join('')}</div>
<h2 class="big">Past practice</h2>${l.map(row).join('') || '<p class="empty">Each time you speak, it’s kept here with its pointers, so you can hear yourself improve.</p>'}
<details class="tips"><summary>More ways to practice</summary><ul><li>Take the verse from today’s portion and speak on it for one minute before breakfast.</li><li>Speak the same point three times: in three minutes, in two, then in one.</li><li>Practice with someone. One speaks for a minute, and the other says back the one thing they heard.</li><li>Leave your points hidden the second time.</li><li>Before a meeting, say your first and last sentences aloud until you know them.</li></ul></details>`;
}
function speakClick(b) {
  const t = S.talks.find(x => x.id === b.dataset.k);
  switch (b.dataset.a) {
    case 'tkgo':
      talkOn({ kind: b.dataset.k, m: ixMsg || S.ui.msg });
      return true;
    case 'tkplay':
      playTalk(b.dataset.k, b);
      return true;
    case 'tksee':
      talk = { ...t, cue: [], ask: '', loud: [], phase: 'done', show: false };
      drawTalk();
      $('#talk').showModal();
      return true;
    case 'tkdel': {
      const i = S.talks.indexOf(t);
      S.talks.splice(i, 1);
      save();
      drawNav();
      drawIx();
      const gone = setTimeout(() => {
        if (t.rec && HEARS && !S.talks.includes(t))
          native.postMessage({ op: 'talk', do: 'remove', id: t.id, training: T });
      }, 6500);
      toast(t.rec ? 'Deleted. Its recording goes to the Trash.' : 'Deleted.', 'Undo', () => {
        clearTimeout(gone);
        S.talks.splice(i, 0, t);
        save();
        drawNav();
        drawIx();
      });
      return true;
    }
  }
  return false;
}

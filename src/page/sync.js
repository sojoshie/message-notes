/* ---------- keeping two devices the same through iCloud Drive ----------
   Each device writes only its own file, so iCloud never has to choose between two copies. A file holds every note, mark and
   answer as [value, clock]; a clock counts the changes each device has made to that one item. Comparing clocks shows which
   copy is newer, and shows when both were changed without seeing each other. Then both are kept. A deleted item stays as null. */
const sy = {
  dev: '',
  mine: null,
  wait: {},
  others: {},
  busy: false,
  unsent: false,
  timer: 0,
  typed: 0,
  problem: '',
};
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
function syFlat(s) {
  // everything worth sharing, one entry per item
  const f = {},
    put = (k, v) => {
      if (v !== '' && v != null) f[k] = v;
    };
  for (const [k, h] of Object.entries(s.notes)) put('notes/' + k, h);
  for (const [k, l] of Object.entries(s.marks)) if (l.length) put('marks/' + k, l);
  for (const g of ['stars', 'keep', 'hide', 'seen'])
    for (const [k, v] of Object.entries(s[g])) put(g + '/' + k, v);
  for (const [k, r] of Object.entries(s.review)) put('review/' + k, r?.take);
  for (const q of s.questions) {
    put('q/' + q.id, { msg: q.msg, text: q.text, links: q.links, done: q.done, ...ticksOf(q.ticks) });
    put('a/' + q.id, q.answer);
    put('s/' + q.id, q.say);
  }
  for (const p of s.prayers) put('prayers/' + p.id, p);
  for (const [k, w] of Object.entries(s.walk)) put('walk/' + k, w);
  for (const t of s.talks) put('talks/' + t.id, t);
  return f;
}
function syUnflat(e) {
  const s = {
    notes: {},
    marks: {},
    stars: {},
    keep: {},
    hide: {},
    seen: {},
    review: {},
    questions: [],
    prayers: [],
    walk: {},
    talks: [],
  };
  for (const [key, [v]] of Object.entries(e)) {
    if (v == null) continue;
    const i = key.indexOf('/'),
      g = key.slice(0, i),
      k = key.slice(i + 1);
    if (g === 'q')
      s.questions.push({ ...v, id: k, answer: e['a/' + k]?.[0] || '', say: e['s/' + k]?.[0] || '' });
    else if (g === 'prayers' || g === 'talks') s[g].push(v);
    else if (g === 'review') s.review[k] = { take: v };
    else if (s[g] && !Array.isArray(s[g])) s[g][k] = v;
  }
  return s;
}
const covers = (a, b) => Object.keys(b).every(d => (a[d] || 0) >= b[d]); // a has seen every change in b
const syLines = h => {
  const d = document.createElement('div');
  d.innerHTML = h;
  const out = [];
  let run = '';
  for (const n of [...d.childNodes])
    if (n.nodeType === 1 && /^(DIV|P|UL|OL|BLOCKQUOTE)$/.test(n.nodeName)) {
      if (run) out.push(`<div>${run}</div>`);
      run = '';
      if (/^(UL|OL)$/.test(n.nodeName))
        for (const li of n.children)
          out.push(`<${n.nodeName.toLowerCase()}>${li.outerHTML}</${n.nodeName.toLowerCase()}>`);
      else out.push(n.outerHTML);
    } else if (n.nodeName === 'BR') {
      out.push(`<div>${run || '<br>'}</div>`);
      run = '';
    } else run += n.nodeType === 1 ? n.outerHTML : esc(n.data || '');
  if (run) out.push(`<div>${run}</div>`);
  return out;
};
function syText(a, b) {
  // two versions of the same writing: the longer one, then the lines only the other has
  if (b.length > a.length || (b.length === a.length && b > a)) [a, b] = [b, a];
  const words = h => plain(h).replace(/\s+/g, ' ').trim(),
    has = new Set(syLines(a).map(words)),
    all = words(a),
    more = syLines(b).filter(l => words(l) && !has.has(words(l)) && !all.includes(words(l)));
  return more.length
    ? `${a}<div><i>Changed on both devices, so this was kept too:</i></div>${more.join('')}`
    : a;
}
function syBoth(key, a, b) {
  // changed on both devices. The answer must not depend on which device works it out
  if (a == null || b == null) return a ?? b;
  if (same(a, b)) return a;
  const g = key.slice(0, key.indexOf('/')),
    later = JSON.stringify(a) > JSON.stringify(b) ? a : b;
  if (g === 'notes' || g === 'a' || g === 's' || g === 'review') return syText(a, b);
  if (g === 'marks')
    return [...new Map([...a, ...b].map(x => [JSON.stringify(x), x])).values()].sort(
      (x, y) => x[0] - y[0] || x[1] - y[1] || (x[2] < y[2] ? -1 : 1),
    );
  if (g === 'walk') return { ...later, days: [...new Set([...a.days, ...b.days])].sort() };
  if (g === 'q')
    return { ...later, links: [...new Set([...a.links, ...b.links])].sort(), done: a.done || b.done };
  return later;
}
function syMerge(mine, theirs) {
  // takes in another device's items; true if anything here changed
  let changed = false;
  for (const [k, x] of Object.entries(theirs)) {
    if (!Array.isArray(x) || !x[1] || typeof x[1] !== 'object') continue;
    const [v, c] = x,
      e = mine[k];
    if (!e) {
      mine[k] = [v, { ...c }];
      changed = true;
      continue;
    }
    if (covers(e[1], c)) continue;
    const both = !covers(c, e[1]),
      nv = both ? syBoth(k, e[0], v) : v,
      nc = { ...e[1] };
    for (const d in c) nc[d] = Math.max(nc[d] || 0, c[d]);
    mine[k] = [nv, nc];
    changed = true;
  }
  return changed;
}
function syDiff(start) {
  // notice what was changed here since the last look
  const f = syFlat(S),
    gone = Object.keys(sy.mine).filter(k => sy.mine[k][0] != null && !(k in f));
  let n = 0;
  const bump = (k, v) => {
    const c = { ...sy.mine[k]?.[1] };
    c[sy.dev] = (c[sy.dev] || 0) + 1;
    sy.mine[k] = [v, c];
    n++;
  };
  if (start && (gone.length > 10 || (gone.length && !Object.keys(f).length)))
    sy.refill = true; // a lot missing at opening means a file was lost, not that you deleted it all: bring it back
  else for (const k of gone) bump(k, null);
  for (const k in f) if (!same(f[k], sy.mine[k]?.[0])) bump(k, f[k]);
  return n;
}
const syItems = o => {
  // versions before 1.8 don't know short versions to speak and would report them as deleted, so those entries are left out
  const e = o?.e || {};
  return o?.say ? e : Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith('s/')));
};
const syPack = () => JSON.stringify({ v: 1, say: 1, dev: sy.dev, at: new Date().toISOString(), e: sy.mine });
async function syPut() {
  // hand over this device's file
  clearTimeout(sy.timer);
  if (!sy.mine) return;
  if (syDiff()) sy.unsent = true;
  if (!sy.unsent) return;
  sy.unsent = false;
  try {
    await native.postMessage({ op: 'syncPut', id: T, json: syPack() });
    sy.problem = '';
  } catch (e) {
    sy.unsent = true;
    sy.problem = String(e?.message || e);
  }
}
const syLater = () => {
  if (sy.mine) {
    clearTimeout(sy.timer);
    sy.timer = setTimeout(syPut, 1500);
  }
};
const syBusy = () =>
  (PHONE ? !!editing() : Date.now() - sy.typed < 4000) ||
  !!at ||
  tray.length > 0 ||
  $$('dialog').some(d => d.open) ||
  !getSelection().isCollapsed ||
  $('.sizing');
function syAdopt() {
  // show what arrived, without disturbing where you are
  const n = normalize({ ...syUnflat(sy.mine), today: S.today, ui: S.ui });
  for (const k of [
    'notes',
    'marks',
    'stars',
    'keep',
    'hide',
    'seen',
    'review',
    'questions',
    'prayers',
    'walk',
    'talks',
  ])
    S[k] = n[k];
  const ed = editing(),
    where =
      ed &&
      (ed.closest('.qa')
        ? [
            '.qa[data-qid="' +
              ed.closest('.qa').dataset.qid +
              '"] .' +
              (ed.matches('.qt') ? 'qt' : ed.matches('.sayt') ? 'sayt' : 'ans'),
          ]
        : ed.closest('.row')
          ? ['.row[data-id="' + ed.closest('.row').dataset.id + '"] .note']
          : null);
  let pos = 0;
  if (where) {
    const s = getSelection(),
      r = document.createRange();
    r.selectNodeContents(ed);
    r.setEnd(s.focusNode, s.focusOffset);
    pos = r.toString().length;
  }
  const keepY = ['.ws', '.src'].map(q => [q, $(q)?.scrollTop]),
    y = main.scrollTop;
  draw();
  main.scrollTop = y;
  for (const [q, v] of keepY) if (v != null && $(q)) $(q).scrollTop = v;
  const el = where && $(where[0]);
  if (el) {
    el.focus({ preventScroll: true });
    const w = document.createTreeWalker(el, 4),
      s = getSelection();
    let t,
      left = pos,
      last = null;
    while ((t = w.nextNode())) {
      last = t;
      if (left <= t.length) break;
      left -= t.length;
    }
    last ? s.collapse(last, Math.min(left, last.length)) : s.collapse(el, 0);
  }
  save();
}
function syTry() {
  if (!sy.mine || !Object.keys(sy.wait).length || syBusy()) return;
  if (syDiff()) sy.unsent = true;
  let ch = false;
  for (const [name, json] of Object.entries(sy.wait)) {
    delete sy.wait[name];
    try {
      const o = JSON.parse(json);
      if (o.v !== 1 || !o.e || o.dev === sy.dev) continue;
      sy.others[o.dev] = o.at;
      ch = syMerge(sy.mine, syItems(o)) || ch;
    } catch {
      /* half-written; it will come again */
    }
  }
  if (ch) {
    sy.unsent = true;
    syAdopt();
  }
  if (sy.unsent) syPut();
}
async function syTick() {
  if (!sy.mine || sy.busy) return;
  sy.busy = true;
  try {
    for (const x of (await native.postMessage({ op: 'syncGet', id: T })) || []) sy.wait[x.name] = x.json;
    sy.problem = '';
  } catch (e) {
    sy.problem = String(e?.message || e);
  } finally {
    sy.busy = false;
  }
  syTry();
  if (sy.unsent) syPut();
}
async function syStart() {
  if (!native || !T) return;
  let o;
  try {
    o = await native.postMessage({ op: 'syncOpen', id: T });
  } catch {
    return;
  }
  if (!o) {
    sy.mine = null;
    return;
  }
  sy.dev = o.dev;
  let m = {};
  try {
    m = syItems(JSON.parse(o.mine || 'null'));
  } catch {
    /* start again; nothing is lost */
  }
  sy.mine = m;
  sy.refill = false;
  syDiff(true);
  sy.unsent = true;
  if (sy.refill) syAdopt();
  await syPut();
  await syTick();
}
document.addEventListener(
  'input',
  () => {
    sy.typed = Date.now();
  },
  true,
);
document.addEventListener('visibilitychange', () => (document.hidden ? syPut() : syTick()));
document.addEventListener('focusout', () => setTimeout(syTry, 300));
if (native)
  setInterval(() => {
    if (!document.hidden || !PHONE) syTick();
  }, 8000);

/* Settings > iPhone, on the Mac */
const ago = t => {
  const m = Math.round((Date.now() - new Date(t)) / 60000);
  return m < 2
    ? 'just now'
    : m < 60
      ? m + ' minutes ago'
      : new Date(t).toLocaleString([], {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        });
};
async function phonePane(box) {
  let s;
  try {
    s = await native.postMessage({ op: 'phone', do: 'status' });
  } catch {
    s = {};
  }
  if (!box.isConnected) return;
  const seen = Object.entries(sy.others)
    .filter(([d]) => d.startsWith('phone'))
    .map(([, t]) => t)
    .sort()
    .at(-1);
  box.innerHTML = s.on
    ? `<p style="margin:0 0 8px"><b>Syncing is on.</b> ${seen ? `Last change from your iPhone: ${ago(seen)}.` : 'Nothing has arrived from your iPhone yet.'}</p>${sy.problem ? `<p>Your notes are safe on this Mac, but iCloud Drive could not be reached: ${esc(sy.problem)}</p>` : ''}
<ol><li>On your iPhone, open Scriptable and tap <b>Message Notes</b>. If it isn’t there yet, give iCloud a few minutes.</li><li>Write as usual on either device. Changes usually arrive within a minute.</li></ol><p class="quiet">If you change the same note on both before they sync, both versions are kept in that note.</p><div class="bar"><button data-ph="off">Turn off syncing</button></div>`
    : `<p style="margin:0 0 8px">Read and write your notes on your iPhone, kept up to date through your own iCloud Drive. It’s free, and uses the free app Scriptable.</p>
<ol><li>On your iPhone, install <b>Scriptable</b> from the App Store and open it once. Use the same Apple Account as this Mac, with iCloud Drive turned on.</li><li>${s.found ? '<b>✓ This Mac can see Scriptable’s folder.</b>' : 'Wait for Scriptable’s folder to reach this Mac. <b>Not here yet.</b> It can take a few minutes. <button data-ph="again" class="link">Check again</button> <button data-ph="pick" class="link">Choose the folder…</button>'}</li><li>Turn on syncing here. If your Mac asks about files in iCloud Drive, choose Allow.</li></ol><p class="quiet">This puts a copy of your notes and outlines in your iCloud Drive.</p><div class="bar"><button class="primary" data-ph="on" ${s.found ? '' : 'disabled'}>Turn on syncing</button></div>`;
  box.querySelectorAll('[data-ph]').forEach(
    b =>
      (b.onclick = async () => {
        const a = b.dataset.ph;
        if (a !== 'again') {
          b.disabled = true;
          await flush();
          try {
            await native.postMessage({ op: 'phone', do: a });
          } catch (e) {
            toast('That didn’t work: ' + (e?.message || e));
          }
          if (a === 'on') await syStart();
          if (a === 'off') {
            sy.mine = null;
            sy.wait = {};
          }
        }
        phonePane(box);
      }),
  );
}

/* ---------- books, and links to the Recovery Version online. Only addresses are kept here: no Bible text is stored or downloaded ---------- */
const BOOKS =
  'Gen. Exo. Lev. Num. Deut. Josh. Judg. Ruth 1_Sam. 2_Sam. 1_Kings 2_Kings 1_Chron. 2_Chron. Ezra Neh. Esth. Job Psa. Prov. Eccl. S._S. Isa. Jer. Lam. Ezek. Dan. Hosea Joel Amos Obad. Jonah Micah Nahum Hab. Zeph. Hag. Zech. Mal. Matt. Mark Luke John Acts Rom. 1_Cor. 2_Cor. Gal. Eph. Phil. Col. 1_Thes. 2_Thes. 1_Tim. 2_Tim. Titus Philem. Heb. James 1_Pet. 2_Pet. 1_John 2_John 3_John Jude Rev.'
    .split(' ')
    .map(s => s.replace('_', ' '));
const FULL =
  'Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|1 Samuel|2 Samuel|1 Kings|2 Kings|1 Chronicles|2 Chronicles|Ezra|Nehemiah|Esther|Job|Psalms|Proverbs|Ecclesiastes|Song of Songs|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|1 Corinthians|2 Corinthians|Galatians|Ephesians|Philippians|Colossians|1 Thessalonians|2 Thessalonians|1 Timothy|2 Timothy|Titus|Philemon|Hebrews|James|1 Peter|2 Peter|1 John|2 John|3 John|Jude|Revelation'.split(
    '|',
  );
const CHAPS = [
  50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31, 12, 8, 66, 52, 5, 48, 12,
  14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4, 28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6, 4, 3, 1, 13, 5,
  5, 3, 5, 1, 1, 1, 22,
];
const CODE =
  'Gen Exo Lev Num Deu Jos Jud Rut FSa SSa FKi SKi FCh SCh Ezr Neh Est Job Psa Pro Ecc Son Isa Jer Lam Eze Dan Hos Joe Amo Oba Jon Mic Nah Hab Zep Hag Zec Mal Mat Mar Luk Joh Act Rom FCo SCo Gal Eph Phi Col FTh STh FTi STi Tit Phm Heb Jam FPe SPe FJo SJo TJo Jde Rev'.split(
    ' ',
  ); // the site's own verse anchors
const RCV = 'https://text.recoveryversion.bible/';
function bibPath(r) {
  // “Luke 14:26” → 42_Luke_14.htm#Luk14-26
  r = String(r).replace(/^(Obad\.|Philem\.|2 John|3 John|Jude) (\d{1,2}(?:-\d{1,2})?)$/, '$1 1:$2'); // books of one chapter
  const m = String(r).match(/^(.+?) (\d{1,3})(?::(\d{1,3})(?:-\d{1,3})?)?$/),
    i = m ? BOOKS.indexOf(m[1]) : -1;
  if (i < 0 || +m[2] < 1 || +m[2] > CHAPS[i] || +m[3] > 176) return null;
  return `${String(i + 1).padStart(2, '0')}_${FULL[i].replace(/ /g, '')}_${+m[2]}.htm${m[3] ? `#${CODE[i]}${+m[2]}-${+m[3]}` : ''}`;
}
const bibChip = r =>
  bibPath(r)
    ? `<a class="ref bib" data-bib="${esc(r)}" href="${RCV + bibPath(r)}" contenteditable="false">${esc(r)}</a>`
    : esc(r);
const bibBtn = r => {
  r = String(r).replace(/^cf\. /, '');
  return bibPath(r)
    ? `<button class="rv" data-a="bible" data-r="${esc(r)}" title="Read ${esc(r)} in the Recovery Version online" aria-label="Read ${esc(r)} online">↗</button>`
    : '';
};
function openBible(r) {
  const p = r ? bibPath(r) : 'RcV.htm';
  if (!p) return;
  if (native) return native.postMessage({ op: 'bible', path: p });
  window.open(RCV + p, '_blank', 'noopener');
}
function bibFromURL(t) {
  // a pasted address becomes a link that reads “Luke 14:26”
  const m = t
      .trim()
      .match(/^https?:\/\/text\.recoveryversion\.bible\/(\d\d)_\w+?_(\d{1,3})\.htm(?:#[A-Za-z]+\d+-(\d+))?$/),
    b = m && BOOKS[+m[1] - 1];
  return b ? `${b} ${+m[2]}${m[3] ? ':' + m[3] : ''}` : null;
}

/* loose typing: eph 2:10, eph 2 10, eph210, ephesians 2.10-12, 1cor6 17, first john 4 19, rom 8 */
const NICK = {
  gn: 'genesis',
  ex: 'exodus',
  lv: 'leviticus',
  nm: 'numbers',
  nb: 'numbers',
  dt: 'deuteronomy',
  jsh: 'joshua',
  jdg: 'judges',
  rt: 'ruth',
  sm: 'samuel',
  kgs: 'kings',
  kg: 'kings',
  chr: 'chronicles',
  jb: 'job',
  ps: 'psalms',
  pss: 'psalms',
  psalm: 'psalms',
  pr: 'proverbs',
  prv: 'proverbs',
  ec: 'ecclesiastes',
  ss: 'songofsongs',
  sos: 'songofsongs',
  songofsolomon: 'songofsongs',
  jr: 'jeremiah',
  lm: 'lamentations',
  ezk: 'ezekiel',
  dn: 'daniel',
  ob: 'obadiah',
  jnh: 'jonah',
  hbk: 'habakkuk',
  hb: 'hebrews',
  zp: 'zephaniah',
  hg: 'haggai',
  zc: 'zechariah',
  ml: 'malachi',
  mt: 'matthew',
  mk: 'mark',
  mrk: 'mark',
  lk: 'luke',
  jn: 'john',
  jhn: 'john',
  rm: 'romans',
  cr: 'corinthians',
  gl: 'galatians',
  php: 'philippians',
  phil: 'philippians',
  phm: 'philemon',
  phlm: 'philemon',
  tm: 'timothy',
  ts: 'thessalonians',
  tt: 'titus',
  jas: 'james',
  jm: 'james',
  pt: 'peter',
  rv: 'revelation',
  jo: 'john',
  ph: 'philippians',
  ma: 'matthew',
};
function bookHits(num, w) {
  w = w.replace(/[.\s]/g, '');
  const nm = i => FULL[i].replace(/^\d /, '').toLowerCase().replace(/ /g, ''),
    no = i => FULL[i].match(/^\d(?= )/)?.[0] || '',
    all = FULL.map((_, i) => i),
    want = NICK[w] || w;
  let l = all.filter(i => nm(i) === want);
  if (!l.length) l = all.filter(i => nm(i).startsWith(want));
  if (num) return l.filter(i => no(i) === num);
  const plainOnes = l.filter(i => !no(i));
  return (plainOnes.length ? plainOnes : l).slice(0, 4);
}
function looseRefs(q) {
  // every sensible reading, likeliest first; a chapter alone has v = 0
  q = q
    .toLowerCase()
    .trim()
    .replace(/^(?:first|1st|i)\s+(?=[a-z])/, '1 ')
    .replace(/^(?:second|2nd|ii)\s+(?=[a-z])/, '2 ')
    .replace(/^(?:third|3rd|iii)\s+(?=[a-z])/, '3 ')
    .replace(/\b(?:chapter|chap|ch|verses?|vv?)\b\.?/g, ' ')
    .replace(/\s+/g, ' ');
  const m = q.match(/^([1-3])?\s?(song of (?:songs|solomon)|s\. ?s\.?|[a-z]{2,})\.?\s?(\d[\d\s:.,;–—-]*)$/);
  if (!m) return [];
  const n = m[3].match(/\d+/g).map(Number),
    run = m[3].trim().match(/^(\d{2,6})(?:\s?[-–—]\s?(\d{1,3})?)?$/),
    out = [];
  if (n.length > 3) return [];
  for (const i of bookHits(m[1], m[2])) {
    const put = (c, v, z) => {
      if (c < 1 || c > CHAPS[i] || v > 176 || (v > 89 && i !== 18)) return;
      const r = `${BOOKS[i]} ${c}${v ? ':' + v + (z > v ? '-' + z : '') : ''}`;
      if (!out.some(o => o.r === r)) out.push({ r, book: BOOKS[i], c, v });
    };
    if (CHAPS[i] === 1 && (n.length === 1 || /^\d+\s?[-–—]/.test(m[3]))) {
      put(1, n[0], n[1]);
      continue;
    }
    if (n.length > 1 && !/^\d+\s?[-–—]/.test(m[3])) put(n[0], n[1], n[2]);
    else if (n.length === 1) put(n[0], 0);
    if (run) {
      const s = run[1];
      for (let k = Math.min(3, s.length - 1); k > 0; k--)
        if (s[k] !== '0') put(+s.slice(0, k), +s.slice(k), +run[2]);
    }
  }
  return out;
}

/* turn references already typed in a note into links */
function linkIn(el) {
  // returns how many were linked
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT),
    l = [];
  let k = 0;
  for (let n; (n = w.nextNode()); ) if (!n.parentElement.closest('a')) l.push(n);
  for (const n of l) {
    let h = '',
      at = 0;
    for (const m of n.data.matchAll(REFRE)) {
      const r = refsIn(m[0])[0];
      if (!r || !bibPath(r.r)) continue;
      h += esc(n.data.slice(at, m.index)) + verseRef(r);
      at = m.index + m[0].length;
      k++;
    }
    if (at) {
      const t = document.createElement('template');
      t.innerHTML = h + esc(n.data.slice(at));
      n.replaceWith(t.content);
    }
  }
  return k;
}
function linkRefs() {
  const ed =
    editing() ||
    (outV() && $('.note', rowOf(S.ui.cur) || document)) ||
    (qV() && curQ() && $('.ans', qaOf(curQ().id)));
  if (!ed?.matches('.note,.ans,.rvt')) return toast('Click in a note or answer first.');
  const was = ed.innerHTML,
    k = linkIn(ed);
  if (!k) return toast('No references to link here. The app looks for ones such as Rom. 7:25.');
  keep(ed);
  qSteps.push({ key: edKey(ed), b: was, a: ed.innerHTML });
  ed.focus({ preventScroll: true });
  toast(`${k} reference${k > 1 ? 's' : ''} linked.`, 'Undo', () => {
    if (ed.isConnected) undoQuote(ed, false);
  });
}

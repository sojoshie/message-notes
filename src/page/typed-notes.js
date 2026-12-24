/* ---------- bringing in notes typed somewhere else, by outline point ---------- */
const nrm = s =>
    (
      s
        .toLowerCase()
        .replace(/[’']/g, '')
        .match(/[\p{L}\d]+/gu) || []
    ).join(' '),
  sq = s => nrm(s).replace(/ /g, '');
const roman = n => {
  let s = '';
  for (const [v, r] of [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ])
    while (n >= v) {
      s += r;
      n -= v;
    }
  return s;
};
function linesFromHTML(html) {
  // one entry per line: h (formatted), t (text), d (list depth), m (its number or bullet)
  const doc = new DOMParser().parseFromString(html, 'text/html'),
    out = [];
  let cur = null;
  const flush = () => {
    if (cur && cur.h.replace(/<[^>]+>|&nbsp;|\s/g, '')) out.push({ ...cur, h: cur.h.trim() });
    cur = null;
  };
  const css = (e, k) => e.style?.[k] || '';
  const walk = (n, d, f, m) => {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) {
        if (!c.data.trim() && !cur) continue;
        cur ||= { h: '', d, m: m.v };
        m.v = '';
        if (f.q && !cur.h) cur.q = 1;
        let t = esc(c.data.replace(/\s+/g, ' '));
        if (t.trim()) for (const k of 'biu') if (f[k]) t = `<${k}>${t}</${k}>`;
        cur.h += t;
        continue;
      }
      if (c.nodeType !== 1 || /^(STYLE|SCRIPT|HEAD|TITLE|META)$/.test(c.tagName)) continue;
      const T = c.tagName;
      if (T === 'BR') {
        flush();
        continue;
      }
      const w = css(c, 'fontWeight'),
        g = {
          b: w ? w === 'bold' || +w >= 600 : f.b || /^(B|STRONG)$/.test(T),
          i: css(c, 'fontStyle') ? css(c, 'fontStyle') === 'italic' : f.i || /^(I|EM)$/.test(T),
          u:
            f.u ||
            (T !== 'A' &&
              !f.q &&
              (T === 'U' || /underline/.test(css(c, 'textDecoration') + css(c, 'textDecorationLine')))),
          q: f.q || (T === 'A' && /recoveryversion/.test(c.getAttribute('href') || '')),
        };
      if (g.q) g.u = f.u;
      if (T === 'UL' || T === 'OL') {
        flush();
        walk(c, d + 1, f, { v: '' });
        flush();
        continue;
      }
      if (T === 'LI') {
        flush();
        const L = c.parentElement,
          i = [...L.children].filter(x => x.tagName === 'LI').indexOf(c) + (+L.getAttribute('start') || 1),
          ty =
            css(c, 'listStyleType') ||
            css(L, 'listStyleType') ||
            { I: 'upper-roman', A: 'upper-alpha', a: 'lower-alpha', i: 'lower-roman' }[
              L.getAttribute('type')
            ] ||
            '';
        const k =
          L.tagName !== 'OL'
            ? '•'
            : (/upper-roman/.test(ty)
                ? roman(i)
                : /upper-(alpha|latin)/.test(ty)
                  ? String.fromCharCode(64 + i)
                  : /lower-(alpha|latin)/.test(ty)
                    ? String.fromCharCode(96 + i)
                    : i) + '.';
        walk(c, d, g, { v: k });
        flush();
        continue;
      }
      const block = /^(P|DIV|H\d|BLOCKQUOTE|TR|TABLE|SECTION|ARTICLE|BODY|PRE)$/.test(T);
      if (block && cur?.h.trim()) flush();
      walk(c, d, g, m);
      if (block) flush();
    }
  };
  walk(doc.body, 0, {}, { v: '' });
  flush();
  return out.map(l => ({ ...l, t: plain(l.h) }));
}
function linesFromText(text) {
  return text
    .replace(/\r/g, '')
    .split('\n')
    .filter(l => l.trim())
    .map(l => {
      const sp = l.match(/^[ \t\u00a0]*/)[0],
        ind = [...sp].reduce((n, c) => n + (c === '\t' ? 1 : 0.3), 0),
        b = l.trim().match(/^([-*•◦▪‣–])\s+(.*)$/),
        t0 = (b ? b[2] : l.trim()).replace(/^#+\s*/, ''),
        t = t0.replace(/\[([^\[\]]+)\]\((?:https?|mailto):[^()\s]*\)/g, '$1'); // a copied link keeps only its words
      return {
        q: /^\[[^\[\]]+\]\([^()\s]*recoveryversion/.test(t0) ? 1 : 0,
        h: esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'),
        t: t.replace(/\*\*/g, ''),
        d: b ? 1 + Math.floor(ind) : 0,
        m: b ? '•' : '',
      };
    });
}
function cutHead(html, n) {
  // drop the first n characters of text, keeping the formatting of the rest
  const d = document.createElement('div');
  d.innerHTML = html;
  const w = document.createTreeWalker(d, 4);
  let x;
  const all = [];
  while ((x = w.nextNode())) all.push(x);
  for (const t of all) {
    const k = Math.min(n, t.length);
    t.data = t.data.slice(k);
    n -= k;
    if (!n) break;
  }
  return d.innerHTML.replace(/<(b|i|u)><\/\1>/g, '').trim();
}
function placeNotes(lines, start) {
  const out = new Map(),
    left = [];
  let msg = start,
    cur = String(start),
    rest = '',
    named = false,
    asked = false;
  const SHORT = { g: 'god', c: 'christ', rom: 'romans', roman: 'romans', 31: 'triune', s: 'spirit' },
    full = t =>
      nrm(t)
        .split(' ')
        .map(w => SHORT[w] || w);
  const echo = (t, id) => {
    const a = full(t),
      b = full(P.get(id).t);
    let k = 0;
    for (const w of b) if (w === a[k]) k++;
    return a.length > 2 && k === a.length && k >= b.length * 0.75;
  }; // the outline’s own heading, typed again in short
  const S1 = new Map(),
    body = id => S1.get(id) || (S1.set(id, sq(P.get(id).t)), S1.get(id)),
    pos = id => ORDER.indexOf(id),
    ofMsg = n => ORDER.filter(i => i.split('.')[0] === String(n) && i !== String(n));
  const skip = l => left.push(l.t),
    up = id => {
      const a = [id];
      while (id.includes('.')) a.push((id = id.slice(0, id.lastIndexOf('.'))));
      return a;
    };
  const add = (l, h, d = l.d) => {
    if (!plain(h)) return;
    if (!out.has(cur)) out.set(cur, []);
    out.get(cur).push({ h, d: l.m === '•' ? d : 0, n: l.m && l.m !== '•' && !l.used ? l.m : '', q: l.q });
    rest = '';
  };
  const after = (t, len) => {
    let i = 0,
      k = 0;
    for (; i < t.length && k < len; i++) k += sq(t[i]).length;
    while (i < t.length && /[\s.,;:!?—–\-”")\]]/.test(t[i])) i++;
    return i;
  }; // where the outline’s own text ends in this line
  const same = (a, b) =>
    a.length > 11 &&
    (b.startsWith(a) || a.startsWith(b) || (a.length > 30 && b.slice(0, 30) === a.slice(0, 30)));
  const take = (l, id, off) => {
    // this line is (or starts with) the outline point itself
    const a = sq(l.t.slice(off)),
      b = body(id);
    cur = id;
    msg = +id.split('.')[0];
    named = true;
    l.used = 1;
    if (a.length > b.length + 1 && a.startsWith(b)) {
      const h = cutHead(l.h, off + after(l.t.slice(off), b.length));
      skip({ t: l.t.slice(0, off) + P.get(id).t });
      add(l, h, 0);
    } else {
      skip(l);
      rest = b.startsWith(a) ? b.slice(a.length) : '';
    }
  };
  for (const l0 of lines) {
    const l = { ...l0 };
    if (l.m && l.m !== '•') {
      l.t = l.m + ' ' + l.t;
      l.h = l.m + ' ' + l.h;
    }
    const x = l.t,
      a = sq(x);
    if (!a) continue;
    if (/^\d{1,3}$/.test(x)) {
      skip(l);
      continue;
    }
    let m = x.match(
      /^(?:messages?|msgs?\.?|lessons?)\s+(\d{1,2})\s*(?:&|and|,|[-–—])\s*(?:(?:message|msg\.?|lesson)\s+)?(\d{1,2})\b(?!\s*:)[\s,]*(.{0,40})$/i,
    ); // “Msg 3 & 4, Friday” heads both messages
    if (m && +m[2] > +m[1] && D.some(d => d.n === +m[1]) && D.some(d => d.n === +m[2])) {
      skip(l);
      for (let k = +m[2]; k >= +m[1]; k--)
        if (D.some(d => d.n === k)) {
          msg = k;
          cur = String(k);
          add({ m: '', d: 0 }, esc(m[3]), 0);
        }
      named = true;
      asked = false;
      continue;
    }
    if (/^(?:(?:\d{1,2}|[A-H])[.)]\s*){2,}$/.test(x)) {
      skip(l);
      rest = '';
      continue;
    } // “1.2.3.” on one line names no single point
    if (/^Q\s?[:.)]/.test(x)) asked = true;
    else if (asked && /^A\s?:/.test(x)) {
      asked = false;
      add(l, l0.h);
      continue;
    } // the answer to a question, not point A
    m = x.match(/^(?:message|msg\.?|lesson)\s+(\d{1,2}|[a-z]+)\b\s*([:.–—-]*)\s*(.*)$/i);
    const n = m && (+m[1] || NUMW.indexOf(m[1].toLowerCase()) + 1),
      dm = n && D.find(d => d.n === n);
    if (dm && (!m[3] || m[2] || sq(dm.title).startsWith(sq(m[3]).slice(0, 12)))) {
      msg = n;
      cur = String(n);
      named = true;
      const t = sq(m[3]);
      if (!t || sq(dm.title).startsWith(t)) {
        skip(l);
        rest = sq(dm.title).slice(t.length);
      } else add(l, cutHead(l.h, x.length - m[3].length));
      continue;
    }
    if (rest && (rest.startsWith(a) || (a.startsWith(rest) && rest.length > 5))) {
      if (rest.startsWith(a)) {
        rest = rest.slice(a.length);
        skip(l);
      } else {
        const k = after(x, rest.length);
        skip({ t: x.slice(0, k) });
        rest = '';
        add(l, cutHead(l.h, k), 0);
      }
      continue;
    } // a point that wrapped onto more lines
    const tm = D.find(d => sq(d.title) === a);
    if (tm) {
      msg = tm.n;
      cur = String(msg);
      named = true;
      skip(l);
      continue;
    }
    if (/^scripture reading/i.test(x)) {
      skip(l);
      rest = '';
      continue;
    }
    m = x.match(/^((?:cf\. )?(?:[1-3] ?)?[A-Z][A-Za-z. ]{1,16}\d+:\d+[\d:,\s–-]*)\s*[—–-]\s*(.+)$/);
    if (m) {
      const r = normRef(m[1]).replace(/–/g, '-'),
        k = [cur, ...ofMsg(msg), String(msg)]
          .flatMap(id => P.get(id).v.map((v, i) => [normRef(v[0]), id + '~' + i]))
          .find(v => v[0] === r);
      if (k) {
        const b = sq(blockText(k[1])),
          t = sq(m[2]);
        if (b.startsWith(t.slice(0, 20))) {
          skip(l);
          rest = b.slice(t.length);
          continue;
        }
      }
    }
    // “II.B.3”, “IIA:”, or a single “B.” read in place
    const ids = ofMsg(msg);
    let hit = null;
    m = x.match(
      /^\(?([IVX]+)(?:[.\s]?([A-Z])(?![a-z]))?(?:[.\s]?(\d{1,2}))?(?:[.\s]?([a-z])(?![a-z]))?(?:[.\s]?(\d{1,2}))?(\s*[.):–—-]+\s*|\s+|$)(.*)$/,
    );
    if (
      m &&
      (/[.):–—-]/.test(m[6]) ||
        (m[2] && (/^\S+\.\S/.test(x) || !m[6] || /^[IVX]+[A-Z](\d+[a-z]?\d*)?\s/.test(x))))
    ) {
      let id = [msg, ...m.slice(1, 6).filter(Boolean)].join('.'),
        off = x.length - m[7].length;
      // a number the outline doesn’t have: keep the line whole on the nearest point
      if (m[2] && !P.has(id)) {
        off = 0;
        while (id.split('.').length > 2 && !P.has(id)) id = id.slice(0, id.lastIndexOf('.'));
      }
      if (
        P.has(id) &&
        (m[2] ||
          !/^[IVX]$/.test(m[1]) ||
          same(sq(m[7]), body(id)) ||
          !up(cur).some(u => P.has(u + '.' + m[1]) && u !== String(msg)))
      )
        hit = [id, off];
    }
    if (!hit && (m = x.match(/^\(?([A-Z]|\d{1,2}|[a-z])[.):]\s*(.*)$/))) {
      const off = x.length - m[2].length,
        c = up(cur)
          .map(u => u + '.' + m[1])
          .filter(i => P.has(i)),
        t = sq(m[2]);
      const id =
        c.find(i => t && same(t, body(i))) || c.find(i => pos(i) > pos(cur)) || (named ? null : c[0]);
      if (id && id.split('.').length > 2) hit = [id, off];
    }
    if (hit) {
      const b = x.slice(hit[1]).match(/^[-•*]\s+/);
      if (b) hit[1] += b[0].length;
    }
    if (hit) {
      const [id, off] = hit,
        t = sq(x.slice(off));
      if (!t) {
        cur = id;
        named = true;
        skip(l);
        rest = body(id);
        continue;
      }
      const far =
        !named && t.length > 30 && !same(t, body(id)) && ORDER.find(i => i.includes('.') && same(t, body(i)));
      if (far || same(t, body(id))) {
        take(l, far || id, off);
        continue;
      }
      cur = id;
      named = true;
      l.used = 1;
      rest = '';
      if (echo(x.slice(off), id)) skip(l);
      else add(l, cutHead(l.h, off), 0);
      continue;
    }
    if (a.length > 24) {
      const id =
        ids.filter(i => pos(i) >= pos(cur)).find(i => same(a, body(i))) ||
        (a.length > 34 && !named && ORDER.find(i => i.includes('.') && same(a, body(i))));
      if (id && l.m !== '•') {
        take(l, id, 0);
        continue;
      }
    }
    add(l, l0.h);
  }
  for (const ls of out.values())
    for (const l of ls) {
      // verses copied with their link become quotes; other references become links
      const v =
          l.q &&
          plain(l.h).match(/^((?:[1-3] ?)?[A-Z][A-Za-z. ]*\d{1,3}:\d{1,3}(?:[-–]\d{1,3})?)\s+(.{12,})$/),
        r = v && refsIn(v[1])[0];
      if (r && bibPath(r.r)) l.h = `“${esc(v[2].trim())}” (${verseRef(r)})`;
      else {
        const d = document.createElement('div');
        d.innerHTML = l.h;
        if (linkIn(d)) l.h = d.innerHTML;
      }
    }
  return { out, left };
}
function noteHTML(ls) {
  // rebuild nested bullets
  let h = '',
    d = 0;
  const base = Math.min(...ls.filter(l => l.d).map(l => l.d));
  for (const l of ls) {
    const w = l.d ? Math.min(l.d - base + 1, d + 1) : 0;
    while (d < w) {
      h += '<ul>';
      d++;
    }
    while (d > w) {
      h += '</ul>';
      d--;
    }
    h += w ? `<li>${l.h}</li>` : `<div>${l.h}</div>`;
  }
  return h + '</ul>'.repeat(d);
}
function notesDialog() {
  const d = $('#dlg');
  let lines = null;
  const first = () => {
    d.innerHTML = `<h2>Import typed notes</h2><p class="quiet" style="margin:0 0 10px">For notes typed under the outline’s points, or labeled with point numbers such as “II.B.3” or “A.” Paste them here${native ? ', or choose a Word, RTF, PDF or text file' : ''}.</p><div class="ed" id="nin" contenteditable="true" data-ph="Paste notes here" aria-label="Notes to import" style="overflow:auto;height:26vh"></div><label class="fld">If no message is named<select id="nm">${D.map(m => `<option value="${m.n}" ${m.n === S.ui.msg ? 'selected' : ''}>Message ${m.n}</option>`).join('')}</select></label><div class="bar end">${native ? '<button data-f1 style="margin-right:auto">Choose a file</button>' : ''}<button data-c>Cancel</button><button class="primary" data-ok disabled>Preview</button></div>`;
    const box = $('#nin'),
      ok = $('[data-ok]', d);
    box.addEventListener('paste', e => {
      e.preventDefault();
      e.stopPropagation();
      const h = e.clipboardData.getData('text/html'),
        t = e.clipboardData.getData('text/plain');
      lines = h ? linesFromHTML(h) : linesFromText(t);
      box.innerHTML = lines
        .map(l => `<div style="margin-left:${l.d * 1.2}em">${l.m ? esc(l.m) + ' ' : ''}${l.h}</div>`)
        .join('');
      ok.disabled = !lines.length;
    });
    box.oninput = () => {
      lines = linesFromText(box.innerText);
      ok.disabled = !lines.length;
    };
    ok.onclick = () => second(+$('#nm').value);
    $('[data-c]', d).onclick = () => d.close();
    if (native)
      $('[data-f1]', d).onclick = async () => {
        const n = +$('#nm').value;
        let r;
        try {
          r = await native.postMessage({ op: 'pickNotes' });
        } catch {
          return toast('That file could not be read. Try copying the notes and pasting them here.');
        }
        if (!r) return;
        lines = r.html ? linesFromHTML(r.html) : linesFromText(r.text || '');
        lines.length ? second(n) : toast('No text was found in that file.');
      };
    if (!d.open) d.showModal();
    box.focus();
  };
  const second = start => {
    const { out, left } = placeNotes(lines, start),
      ids = ORDER.filter(i => out.has(i)),
      had = ids.filter(i => S.notes[i]).length;
    d.innerHTML = `<h2>${ids.length ? `Add notes to ${ids.length} point${ids.length > 1 ? 's' : ''}?` : 'No notes found'}</h2><p class="quiet" style="margin:0 0 8px">${ids.length ? `Check where each note will go.${had ? ` ${had} of these points already ${had > 1 ? 'have notes' : 'has a note'}; the new text goes below what is there.` : ''}` : 'Everything in that text matched the outline itself.'}</p><div class="pv" style="max-height:46vh">${ids.map(i => `<div class="nprev"><b class="sl">${esc(label(i))}</b><span class="quiet clamp1">${esc(P.get(i).t)}</span><div class="mine">${noteHTML(out.get(i))}</div></div>`).join('')}${left.length ? `<details><summary class="quiet">${left.length} line${left.length > 1 ? 's' : ''} recognized as the outline and left out</summary>${left.map(t => `<div class="quiet">${esc(t)}</div>`).join('')}</details>` : ''}</div><div class="bar end"><button data-b>Back</button>${ids.length ? '<button class="primary" data-ok>Add notes</button>' : ''}</div>`;
    $('[data-b]', d).onclick = first;
    if (!ids.length) return;
    $('[data-ok]', d).onclick = () => {
      const old = JSON.stringify(S.notes);
      for (const i of ids)
        S.notes[i] = (S.notes[i] ? S.notes[i] + '<div><br></div>' : '') + clean(noteHTML(out.get(i)));
      d.close();
      S.ui.view = 'outline';
      S.ui.msg = +ids[0].split('.')[0];
      S.ui.cur = ids[0];
      draw();
      save();
      toast(`Notes added to ${ids.length} point${ids.length > 1 ? 's' : ''}.`, 'Undo', () => {
        S.notes = JSON.parse(old);
        draw();
        save();
      });
    };
  };
  first();
}

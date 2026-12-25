'use strict';
/* ---------- on the iPhone the page runs inside Scriptable. The script asks for messages, handles them and brings back the answers ---------- */
const PHONE = !!window.__PHONE__,
  pageErrors = [];
if (PHONE) addEventListener('error', e => pageErrors.push(`${e.message} (${e.lineno}:${e.colno})`));
const phoneLink = !PHONE
  ? null
  : (() => {
      let n = 0,
        queue = [],
        done = null;
      const open = new Map(),
        ignored = new Set(['menu', 'drag', 'zoomwin', 'print']);
      const go = () => {
        if (done && queue.length) {
          const d = done,
            l = queue;
          done = null;
          queue = [];
          d(JSON.stringify(l));
        }
      };
      window.phoneNext = (replies, d) => {
        for (const r of JSON.parse(replies)) {
          const w = open.get(r.i);
          if (!w) continue;
          open.delete(r.i);
          r.bad ? w.no(Error(r.bad)) : w.ok(r.v ?? null);
        }
        const old = done;
        done = d;
        old?.('[]');
        go();
      };
      window.phoneLast = () => {
        flush();
        syPut();
        done?.('[]');
        done = null;
        return JSON.stringify([...open.values()].map(w => w.m));
      }; // asked for once, as the page closes: whatever hasn't been answered yet
      return {
        postMessage(m) {
          if (ignored.has(m.op)) return Promise.resolve(true);
          return new Promise((ok, no) => {
            const i = ++n;
            m = { ...m, i };
            open.set(i, { ok, no, m });
            queue.push(m);
            go();
          });
        },
      };
    })();
if (PHONE)
  document.querySelector('meta[name=viewport]').content =
    'width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover';

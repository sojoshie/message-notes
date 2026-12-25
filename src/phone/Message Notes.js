// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-blue; icon-glyph: book-open;

// Message Notes on the iPhone. The Mac app puts this file here and keeps it up to date.
// Notes are saved on this phone first, then copied to iCloud Drive for the Mac.

const NAME = 'Message Notes',
  SITE = 'https://text.recoveryversion.bible/';
const local = FileManager.local(),
  L = local.joinPath(local.documentsDirectory(), NAME);
let cloud = null,
  C = '';
try {
  cloud = FileManager.iCloud();
  C = cloud.joinPath(cloud.documentsDirectory(), NAME);
} catch (e) {
  cloud = null;
}

const okID = s => typeof s === 'string' && /^[a-z0-9]{1,40}$/.test(s);
const wait = ms => new Promise(r => Timer.schedule(ms, false, r));
// The answer if it comes in time, else undefined. The timer is stopped, because a script with timers left keeps running.
const within = (ms, promise) => {
  let timer;
  const late = new Promise(r => (timer = Timer.schedule(ms, false, () => r())));
  return Promise.race([promise, late]).finally(() => timer.invalidate());
};
const folder = (fm, p) => {
  if (!fm.fileExists(p)) fm.createDirectory(p, true);
  return p;
};
const at = (id, f) => local.joinPath(folder(local, local.joinPath(L, id)), f);
const read = (fm, p) => {
  try {
    return fm.fileExists(p) ? fm.readString(p) : null;
  } catch (e) {
    return null;
  }
};
const parsed = t => {
  try {
    return JSON.parse(t);
  } catch (e) {
    return null;
  }
};
const inPage = t => (t || 'null').replace(/<\//g, '<\\/');

// Newest copy from iCloud if it arrives in time, else the copy kept on this phone. Works offline after the first time.
async function shared(id, name, ms) {
  const kept = id ? at(id, name) : local.joinPath(folder(local, L), name);
  if (cloud) {
    const p = cloud.joinPath(id ? cloud.joinPath(C, id) : C, name);
    try {
      await within(read(local, kept) ? 1500 : ms, cloud.downloadFileFromiCloud(p));
    } catch (e) {
      /* offline, or not there yet */
    }
    const t = read(cloud, p);
    if (t) {
      if (t !== read(local, kept)) local.writeString(kept, t);
      return t;
    }
  }
  return read(local, kept);
}

async function tell(title, message) {
  const a = new Alert();
  a.title = title;
  a.message = message;
  a.addAction('OK');
  await a.presentAlert();
}

const libFile = () => local.joinPath(folder(local, L), 'library.json');
let page = '',
  list = null,
  dev = '';

async function prepare(want) {
  // the whole page, with this training's outline and notes in it
  const lib = parsed(read(local, libFile())) || {
    ui: { theme: list.theme === 'dark' ? 'dark' : 'light', layout: 'below', fs: 17 },
    fonts: list.fonts,
  };
  lib.trainings = list.trainings.filter(t => okID(t.id));
  const order = [want, lib.active, list.active, ...lib.trainings.map(t => t.id)].filter(i =>
    lib.trainings.some(t => t.id === i),
  );
  let id = '',
    outline = null;
  for (const i of order) {
    outline = await shared(i, 'outline.json', 20000);
    if (parsed(outline)) {
      id = i;
      break;
    }
  }
  if (!id) return '';
  const guide = list.guides?.includes(id) ? await shared(id, 'guide.json', 4000) : null; // for Group study
  lib.active = id;
  let saved = read(local, at(id, 'notes.json')),
    problem = null;
  if (saved && !parsed(saved)) {
    saved = read(local, at(id, 'notes-previous.json'));
    problem = 'The last save on this phone could not be read, so the one before it was opened.';
    if (!parsed(saved)) saved = null;
  } else if (saved) local.writeString(at(id, 'notes-previous.json'), saved);
  const start = `<script>window.__PHONE__=true;window.__LIB__=${inPage(JSON.stringify(lib))};window.__IDS__=${inPage(JSON.stringify(lib.trainings.map(t => t.id)))};window.__T__=${JSON.stringify(id)};window.__OUTLINE__=${inPage(outline)};window.__GUIDE__=${inPage(parsed(guide) ? guide : null)};window.__SAVED__=${inPage(saved)};window.__PROBLEM__=${inPage(JSON.stringify(problem))};</script>`;
  const mark = '<script type="application/json" id="data">',
    cut = page.indexOf(mark);
  return page.slice(0, cut) + start + page.slice(cut);
}

// What the page can ask for
async function answer(m, wv) {
  const id = m.id;
  if (m.id !== undefined && !okID(m.id)) throw new Error('bad training');
  switch (m.op) {
    case 'save':
      local.writeString(at(id, 'notes.json'), m.json);
      return true;
    case 'lib':
      local.writeString(libFile(), m.json);
      return true;
    case 'syncOpen':
      return {
        dev,
        mine:
          [
            read(local, at(id, 'sync.json')),
            cloud && read(cloud, cloud.joinPath(cloud.joinPath(C, id), dev + '.json')),
          ].find(t => parsed(t)) || null,
      };
    case 'syncPut': {
      local.writeString(at(id, 'sync.json'), m.json);
      if (!cloud) throw new Error('iCloud Drive is off for Scriptable');
      cloud.writeString(cloud.joinPath(folder(cloud, cloud.joinPath(C, id)), dev + '.json'), m.json);
      return true;
    }
    case 'syncGet': {
      if (!cloud) throw new Error('iCloud Drive is off for Scriptable');
      const d = cloud.joinPath(C, id),
        out = [];
      if (!cloud.fileExists(d)) return out;
      const names = [...new Set(cloud.listContents(d).map(n => n.replace(/^\.(.+)\.icloud$/, '$1')))].filter(
        n => /^(mac|phone)[a-z0-9]+\.json$/.test(n) && n !== dev + '.json',
      );
      for (const n of names) {
        const p = cloud.joinPath(d, n);
        try {
          await within(1500, cloud.downloadFileFromiCloud(p));
        } catch (e) {
          continue;
        }
        const t = read(cloud, p);
        if (t && got[id + n] !== t) {
          got[id + n] = t;
          out.push({ name: n, json: t });
        }
      }
      return out;
    }
    case 'bible':
      if (!/^([0-9]{2}_[A-Za-z0-9]+_[0-9]{1,3}|RcV)\.htm(#[A-Za-z]+[0-9]+-[0-9]+)?$/.test(m.path))
        throw new Error('bad address');
      Safari.open(SITE + m.path);
      return true;
    case 'copy':
      Pasteboard.copyString(m.text);
      return true;
    case 'export': {
      if (!cloud) throw new Error('iCloud Drive is off for Scriptable');
      const d = folder(cloud, cloud.joinPath(C, 'Exports'));
      cloud.writeString(cloud.joinPath(d, String(m.name).replace(/[^\w. -]/g, '')), m.text);
      return true;
    }
    case 'open': {
      got = {};
      const html = await prepare(id);
      if (html) await within(15000, wv.loadHTML(html));
      return true;
    }
    case 'check':
      if (cloud)
        cloud.writeString(
          cloud.joinPath(folder(cloud, C), 'phone-check.json'),
          JSON.stringify({ at: new Date().toISOString(), steps, page: m.page }),
        );
      return true; // sizes and errors only, never notes
  }
  throw new Error('not on the phone');
}
let got = {};

async function handle(messages, wv) {
  // saving always comes first
  const out = [];
  for (const m of messages.sort((a, b) => (b.op === 'save') - (a.op === 'save')))
    try {
      out.push({ i: m.i, v: await answer(m, wv) });
    } catch (e) {
      out.push({ i: m.i, bad: String((e && e.message) || e) });
    }
  return out;
}

// A Home Screen widget can't hold the notes, so it is a button that opens them
function widget() {
  const w = new ListWidget(),
    a = w.addText(NAME),
    b = w.addText('Tap to open your notes');
  a.font = Font.boldSystemFont(16);
  b.font = Font.systemFont(12);
  w.url = URLScheme.forRunningScript();
  Script.setWidget(w);
}

const steps = [],
  step = s => steps.push(s);
async function main() {
  folder(local, L);
  const idFile = local.joinPath(L, 'device.txt');
  dev = (read(local, idFile) || '').trim();
  if (!/^phone[a-z0-9]+$/.test(dev)) {
    dev =
      'phone' +
      UUID.string()
        .slice(0, 8)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
    local.writeString(idFile, dev);
  }
  page = (await shared('', 'app.html', 20000)) || '';
  list = parsed(await shared('', 'trainings.json', 20000));
  if (!page.includes('id="data"') || !list || !Array.isArray(list.trainings))
    return tell(
      NAME,
      'The notes haven’t arrived from your Mac yet. On the Mac, open Message Notes, go to Settings > iPhone and turn on syncing. Then wait a few minutes and try again.',
    );
  const html = await prepare('');
  if (!html)
    return tell(
      NAME,
      'The outline hasn’t arrived from your Mac yet. Check that both devices are online, wait a few minutes and try again.',
    );
  // Show an empty page first and load the notes once it is on the screen: a page loaded out of sight can be given no size
  const wv = new WebView(),
    dark = list.theme === 'dark';
  await wv.loadHTML(
    `<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:${dark ? '#191919' : '#fff'};color:#888;font:17px -apple-system;display:grid;place-items:center;height:100vh">Opening your notes…`,
  );
  step('ready');
  let open = true,
    replies = [];
  const closed = wv.present(true).then(() => {
    open = false;
    return null;
  });
  await wait(600);
  if (!open) return;
  step('shown');
  await within(15000, Promise.race([wv.loadHTML(html), closed]));
  step('loaded');
  let asked,
    failed = 0;
  while (open) {
    let next;
    try {
      asked = wv.evaluateJavaScript(
        `phoneNext(${JSON.stringify(JSON.stringify(replies))}, completion)`,
        true,
      );
      next = await Promise.race([asked, closed]);
      failed = 0;
    } catch (e) {
      // iOS may drop a page that was in the background for long. Load it again, from what was saved.
      if (++failed % 10 === 0 && failed <= 30) {
        replies = []; // they were for the page that is gone
        await within(15000, Promise.race([wv.loadHTML(await prepare('')), closed]));
      }
      await wait(400);
      continue;
    }
    if (!open || !next) break;
    replies = await handle(JSON.parse(next), wv);
  }
  await finish(wv, asked);
}

// Scriptable runs one script at a time, so this must always end or the notes can't be opened again.
// iOS can stop the page the moment it is closed, so nothing here waits for long.
async function finish(wv, asked) {
  const none = () => null;
  const last =
    (await within(1500, wv.evaluateJavaScript('phoneLast()').catch(none))) ||
    (await within(200, Promise.resolve(asked).catch(none)));
  const messages = parsed(last);
  if (messages) await within(5000, handle(messages, wv));
  await within(500, wv.loadHTML('').catch(none)); // lets go of the page
}
if (config.runsInWidget) widget();
else
  try {
    await main();
  } catch (e) {
    await tell(NAME, 'Something went wrong: ' + ((e && e.message) || e));
  }
Script.complete();

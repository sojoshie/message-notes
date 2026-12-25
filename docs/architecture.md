# How it fits together

Message Notes is one web page in a small native window. There is no framework, server or build tool beyond two short scripts.

```
src/
  page/     the app itself: one HTML page, one stylesheet, plain JavaScript
  mac/      the window, menus, files, PDF reading and iCloud folder (Swift)
  phone/    the script that shows the page on an iPhone, inside Scriptable
scripts/    build.sh makes the app; assemble.py joins the page into one file
examples/   a made-up training and notes, safe to share
tests/      unit (Node), app (drives the real app), phone (stand-in for Scriptable)
```

## The page

`scripts/assemble.py` joins the scripts in a fixed order into one shared scope. `app.js` comes last and starts everything.

| File | What is in it |
| --- | --- |
| `app.js` | State (`S`), saving, the outline and question views, editing, search |
| `library.js` | Trainings, settings and shortcuts |
| `outline-pdf.js` | Turns the words of a PDF into messages, points and verses |
| `typed-notes.js` | Places notes typed elsewhere onto the right points |
| `bible.js` | Book names, loose references, links to the Recovery Version |
| `links.js` | References written in notes and the outline: linking them, and filling in the verse |
| `finds.js` | Recognizing a prayer, a question, something to practice or a ministry book, from the words alone |
| `quotes.js`, `references.js` | Selecting and quoting; suggested points for a question |
| `extras.js` | Cutting, tidying notes, and dividers you can drag |
| `review.js`, `pray.js`, `speak.js` | The Review tab, praying, and speaking practice |
| `typing.js` | Capitals, spelling and suggested words while typing, and the Writing page in Settings |
| `answers.js` | The short version to speak, gray quotes, the outline that follows a question, and adding to or checking an answer in Group study |
| `plan.js`, `group.js` | Group study: the plan made from questions, outline and notes; the page, its clock, and a training's `guide.json` |
| `mentions.js` | The list that opens for `@`, `#` and `/` |
| `menu.js` | What goes in the Mac menu bar |
| `sync.js` | Merging notes from two devices |
| `phone-link.js`, `phone-layout.js` | What is different on an iPhone |

Every outline point has an id made from its numbering, such as `6.I.B.2`. Notes, highlights and links all use it. Verses add
their position: `6.I.B.2~0`.

## Talking to the Mac

The page sends messages such as `{ op: 'save', json }` and gets a promise back. `main.swift` answers a fixed list of them.
`talk.swift` records speaking practice into the training's `Recordings` folder and writes down the words with the speech
recognition in macOS. It only uses recognition that runs on the Mac; without it, there is only the recording.

Before replacing a file, the app checks that the new one is readable, and it keeps regular backups.

## Syncing

Each device writes only its own file, `Message Notes/<training>/<device>.json`, so iCloud never has to pick a winner. The file
lists every item with a counter per device (a version vector):

```json
{ "v": 1, "dev": "mac1a2b3c4d", "e": { "notes/6.I.A": ["<div>…</div>", { "mac1a2b3c4d": 3, "phone5e6f7a8b": 1 }] } }
```

- If one side's counters include the other's, it is newer and wins.
- If neither does, both devices changed the item. Notes keep both texts, highlights are combined, and the result doesn't
  depend on which device works it out.
- Deleted items stay as `null`, so they aren't brought back.
- If many items are missing when the app opens, a file was probably lost. They are restored from the sync file, not deleted.

## The iPhone

Scriptable can show a web page but can't receive messages from it. So the script asks the page for its next messages, waits,
handles them, and asks again. `tests/phone/host.swift` imitates enough of Scriptable to run the real script on a Mac.

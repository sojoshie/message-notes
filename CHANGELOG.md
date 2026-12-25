# Changelog

Versions follow [semantic versioning](https://semver.org).

## 1.9.0 (2026-12-25)

### Added
- Help while typing on the Mac: capital letters, spelling fixes, and gray words from the outline and your notes. Tab adds the
  gray words. Undo puts your spelling back, and the app remembers the word. It all works offline.
- Settings has a Writing page to turn each one on or off.

### Changed
- Suggested answers are off until you turn them on in Settings.
- In an answer, outline points are gray, verses are brown and your own words are dark. The bars beside quotes are gone.

### Fixed
- A wide numeral, such as VII, no longer drops below its point when the point has a note.

## 1.8.1 (2026-12-25)

### Changed
- The version to speak is now about a minute long. Each point keeps a short line to glance at, with a sentence or two to say after
  it. The time updates as you edit.

## 1.8.0 (2026-12-25)

### Added
- A short version to speak for each answer: one sentence, a few points with a verse each, and a line of your own. The app can
  draft it from your answer. The full answer stays as it is.
- In Questions, choosing a question or a quote in its answer goes to that point in the outline.
- In Group study, points, notes and verses can be added to the answer, with a button or by selecting words.
- Check our answer, in Group study: what the answer already touches, whether a verse supports it, and what to add.
- More questions to ask the group, from the points, verses and notes.

### Changed
- Quoted words in an answer are gray, so your own words stand out.
- Practice aloud and Copy answers use the short version too.

## 1.7.1 (2026-12-25)

### Changed
- Group study plans the app makes itself are much fuller. They start from the point a question quotes or names, mark the shared
  words in each verse, and add steps for when you are stuck, what a full answer touches, and a line from your own notes.
- Study questions added after a guide was written use the closest help in it.

### Fixed
- Changing a few words of a study question no longer separates it from its part of the guide.

## 1.7.0 (2026-12-25)

### Added
- Group study, in Review: about an hour on one message. Pray over a verse or two, take the study questions one by one, write the
  answers as you talk, and close together. Shortcut: ⌥⌘5.
- A clock for 45, 60 or 90 minutes that shows which part you are in. It keeps going while you look something up.
- Every message gets a plan from your questions, key verses and outline. A training can also have
  [its own guide](docs/group-study.md).
- Group study prints what is open on the page.

## 1.6.0 (2026-12-24)

### Added
- Review has its own list on the left, with shortcuts: Prayers, Daily walk, My questions, Speaking, Scripture, Ministry books
  and more. It uses the width of the window.
- Prayers are found whether you speak to the Lord, the Father or the Spirit, and sorted into thanks, asking and confessing.
- Daily walk gathers what your notes tell you to do. Choose something to practice and check it off each day.
- Speaking practice: speak against the clock, then see your timing, pace, filler words and supporting verses.
- One button links every verse you typed in a message. References in the outline show their verse when clicked.
- Questions and ministry books in your notes stand out in Review.
- Formatting buttons appear when you select words in your own notes.
- The message list slides out from the left edge when it is hidden.

### Changed
- Praying over a message is a guided flow, phrase by phrase, with your own prayers and something to live out.
- Suggested points are fewer and closer to the question, and say why they are there.
- A typed reference can become the full verse from anywhere, not only right after typing it.
- A clearer menu, smoother motion, and bold text that no longer switches to a font's Black style.
- The arrow keys move through the points, their verses and your notes.

### Fixed
- Command-X always cuts, also when a linked verse is selected.
- Quotes go where your cursor was, not to the end of the note.
- Empty lines at the end of a note are removed when you leave it.
- Bold works the first time on a linked verse, and hiding verses hides their buttons too.
- Labels no longer overlap in Review.

## 1.5.1 (2026-12-24)

### Fixed
- iPhone: after closing your notes, they couldn't be opened again until Scriptable was closed too. The script now always ends.
- iPhone: if iOS drops the page while you are in another app, it is loaded again.

## 1.5.0 (2026-12-24)

First public release.

### Fixed
- iPhone: the page could open blank. It now loads once it is on the screen, and no longer relies on the height the phone
  first reports.
- iPhone: a Home Screen widget showed nothing. It is now a button that opens your notes.
- Typed notes: “Msg 1 & 2, Friday” no longer leaves a stray comma.

### Added
- iPhone: a short self-check (`phone-check.json`, sizes and errors only) in the shared folder, to help find problems.
- A sample training, automated tests and documentation.

## 1.4.1
- Typed notes: question-and-answer lines, headings retyped in short and “Msg 3 & 4” headers are understood, and verses
  copied with their links become quotes.

## 1.4.0
- Notes on an iPhone through Scriptable and iCloud Drive.

## 1.3.0
- Links to the Recovery Version online, looser typing after `@`, whole-verse selection and a full menu bar.

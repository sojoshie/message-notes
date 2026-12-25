# Changelog

Versions follow [semantic versioning](https://semver.org).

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

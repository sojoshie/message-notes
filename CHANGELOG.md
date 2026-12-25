# Changelog

Versions follow [semantic versioning](https://semver.org).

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

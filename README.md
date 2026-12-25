<p align="center"><img src="docs/images/icon.png" width="96" alt=""></p>
<h1 align="center">Message Notes</h1>
<p align="center">Take notes beside a training outline, point by point. Free, offline, for the Mac.</p>
<p align="center">
  <a href="https://github.com/sojoshie/message-notes/actions/workflows/ci.yml"><img src="https://github.com/sojoshie/message-notes/actions/workflows/ci.yml/badge.svg" alt="Checks"></a>
  <a href="https://github.com/sojoshie/message-notes/releases/latest"><img src="https://img.shields.io/github/v/release/sojoshie/message-notes" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/outline-dark.png">
  <img src="docs/images/outline.png" alt="An outline on the left with highlighted words, and a note beside each point on the right">
</picture>

Conference and training messages come with a printed outline. Message Notes reads that PDF and gives every point its own
place for notes, so nothing you write loses its context. Later you can answer study questions by pulling in the points,
verses and notes you need.

## What it does

- **Notes beside every point.** Import the outline PDF and start typing. Highlight, underline, star and tag as you go.
- **Verses by typing `@`.** `@eph 2 10` adds the verse when it is printed in your outline, or a link to the
  [Recovery Version online](https://text.recoveryversion.bible/) when it isn't.
- **Study questions.** Paste a list of questions, then build answers from points, verses and your own notes. Every quote
  links back to where it came from.
- **Review.** See each message at a glance: what you marked, starred, tagged and prayed over.
- **Brings in notes you already typed.** Paste notes from any app; they are sorted onto the right points.
- **Yours.** No account, no tracking, no network access. Notes are ordinary files on your Mac.

<img src="docs/images/questions.png" alt="Study questions on the left, with the outline and notes to quote from on the right">

## Install

Needs a Mac with macOS 13 or later.

1. Download **Message Notes.dmg** from the [latest release](https://github.com/sojoshie/message-notes/releases/latest).
2. Open it and drag **Message Notes** onto **Applications**.
3. Open the app. macOS will say it can't check it, because it isn't registered with Apple (that costs $99 a year). Click
   **Done**, then go to **System Settings > Privacy & Security** and click **Open Anyway**. You do this once.

Prefer not to trust a download? [Build it yourself](#build-it-yourself) in about a minute.

Then click **Import outline PDF** and choose your outline. No outline yet? Build the demo page and open `build/demo.html`.

## On an iPhone (experimental)

The same notes can open on an iPhone inside the free app [Scriptable](https://apps.apple.com/us/app/scriptable/id1405459188),
kept up to date through your own iCloud Drive. If the same note changes on both devices, both versions are kept.
See [docs/iphone.md](docs/iphone.md) for the setup and what is known to be rough.

## Your data

| What | Where |
| --- | --- |
| Notes, highlights, answers | `~/Library/Application Support/Message Notes/` |
| Automatic backups | the `Backups` folder in there |
| iPhone copy, only if you turn it on | your own iCloud Drive |

The app opens a web page only when you click a verse link, and then in your browser.

## Build it yourself

```bash
xcode-select --install      # Apple's command line tools, if you don't have them
git clone https://github.com/sojoshie/message-notes.git
cd message-notes
scripts/build.sh            # makes build/Message Notes.app and build/demo.html
```

There are no packages to install. [CONTRIBUTING.md](CONTRIBUTING.md) covers tests and style, and
[docs/architecture.md](docs/architecture.md) explains how the pieces fit.

## Outlines and copyright

This project contains **no outlines, ministry text or Recovery Version text**. You bring your own outline, and it stays on
your devices. Training outlines and Bible translations belong to their publishers, so please don't post them, or notes that
reproduce them, in issues, pull requests or forks. Check what your publisher allows before you
import something; Living Stream Ministry's policy is [here](https://www.lsm.org/copyright-policy.html).

Message Notes is an independent project. It is not affiliated with or endorsed by Living Stream Ministry.

## License

[MIT](LICENSE). The app is made for the Recovery Version: verses come from your own outline, and links open the
[Recovery Version online](https://text.recoveryversion.bible/). Only the made-up sample outline quotes the King James
Version, because the Recovery Version is under copyright and can't be given away under an open source license.

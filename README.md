<p align="center"><img src="docs/images/icon.png" width="88" alt=""></p>
<h1 align="center">Message Notes</h1>
<p align="center">Take notes beside a training outline, then pray over them, practice them and speak them.<br>Free, private and offline, for the Mac.</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/outline-dark.png">
  <img src="docs/images/outline.png" alt="The outline on the left with highlighted words, and a note beside each point on the right">
</picture>

Import the outline PDF. Every point gets its own place for notes.

## What you can do

| | |
| --- | --- |
| **Write**<br>Type `@john 15 4` to add a verse, `#` to tag, `/` for everything else. One button links every verse you mentioned in a message. | **Answer study questions**<br>Paste the questions, then pull in points, verses and your own notes. Each quote links back to its place. |
| <img src="docs/images/mention.png" alt="Typing @john 15 opens a list of matching verses"> | <img src="docs/images/questions.png" alt="Study questions on the left, the outline and notes to quote from on the right"> |
| **Review**<br>Your prayers, questions, ministry books and things to practice are gathered from your notes for you. | **Pray**<br>Thank, pray the Word phrase by phrase, ask, and take one thing to live out today. |
| <img src="docs/images/review.png" alt="One message at a glance: major points, key verses, prayers and things to practice"> | <img src="docs/images/pray.png" alt="A verse with one phrase emphasized, and a place to write a prayer"> |
| **Practice daily**<br>Choose a point to live out, say when and where, and check it off each day. | **Speak it aloud**<br>Talk against the clock. See your pace, filler words, and whether a verse supports what you said. |
| <img src="docs/images/walk.png" alt="Two things being practiced, with the last seven days marked"> | <img src="docs/images/speak.png" alt="Pointers after speaking: timing, verses named, pace and filler words"> |

**Study together.** Plan about an hour on one message: pray, take the questions one by one, and write the answers as you talk.
The clock shows which part you are in. You can also [write your own guide](docs/group-study.md).

<img src="docs/images/group.png" alt="Group study: the hour laid out in parts with a clock, a verse to pray, and the first question with help beside it">

It can also [bring in notes you already typed](docs/typed-notes.md) and [open on an iPhone](docs/iphone.md) (experimental).

## Install

Needs macOS 13 or later.

1. Download **Message Notes.dmg** from the [latest release](https://github.com/sojoshie/message-notes/releases/latest) and
   drag the app onto **Applications**.
2. Open it. macOS will say it can't check the app, because it isn't registered with Apple. Click **Done**.
3. In **System Settings > Privacy & Security**, click **Open Anyway**. You do this once.

Or build it yourself, with nothing to install but Apple's command line tools (`xcode-select --install`):

```bash
git clone https://github.com/sojoshie/message-notes.git
cd message-notes && scripts/build.sh
```

This makes `build/Message Notes.app`, and `build/demo.html`, a sample you can open in a browser.

## Private by design

There is no account and no tracking. Notes are files on your Mac, in `~/Library/Application Support/Message Notes/`, with
automatic backups. Speaking practice is recorded and written down on the Mac itself. Verse links open in your browser.

## Outlines and copyright

This project contains **no outlines, ministry text or Recovery Version text**. You bring your own outline, and it stays with
you. Please don't post outlines, or notes that reproduce them, in issues or pull requests. See Living Stream Ministry's
[copyright policy](https://www.lsm.org/copyright-policy.html). The made-up sample quotes the King James Version; verse links open
the [Recovery Version online](https://text.recoveryversion.bible/).

Message Notes is independent, and is not affiliated with or endorsed by Living Stream Ministry.

---

[How it works](docs/architecture.md) · [Contributing](CONTRIBUTING.md) · [What's new](CHANGELOG.md) · [MIT license](LICENSE)

# Contributing

Thank you for helping. Bug reports, ideas and pull requests are all welcome.

## Before you post anything

Please don't include training outlines, ministry text, Recovery Version text or anyone's personal notes in issues, tests or
screenshots. Use [`examples/sample-training.json`](examples/sample-training.json), or make up a line that shows the same
problem.

## Working on the code

You need a Mac with Apple's command line tools. The tests also need [Node](https://nodejs.org) 20 or later. Nothing else is
installed.

| Command | What it does |
| --- | --- |
| `scripts/build.sh` | Builds the app and `build/demo.html`, which opens in any browser |
| `npm test` | Quick tests: references, reading outlines, merging (under a second) |
| `npm run test:app` | Drives the real app and a stand-in for the iPhone (about a minute, Mac only) |
| `npm run format` | Formats the code with Prettier and `swift format` |

For most page changes, edit `src/page`, run `scripts/build.sh` and reload `build/demo.html`.

The tests never touch your own notes. To run the app itself on a throwaway folder:

```bash
MESSAGE_NOTES_DIR=$(mktemp -d) "build/Message Notes.app/Contents/MacOS/MessageNotes"
```

## Pull requests

- Keep each one to a single change, and say what you tried it on.
- Add a test when you fix a bug.
- Changes to saving or syncing need extra care: **no change may lose a note**. Files written by older versions must still open.
- Words shown in the app should be short and plain.
- No new dependencies, and no network requests from the app.

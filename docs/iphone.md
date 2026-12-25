# Message Notes on an iPhone

**Experimental.** It works on a real iPhone, but few people have tried it so far.

You need iOS 17 or later, the same Apple Account on both devices, and iCloud Drive turned on.

1. On the iPhone, install [Scriptable](https://apps.apple.com/us/app/scriptable/id1405459188) (free) and open it once.
2. On the Mac, open **Message Notes > Settings > iPhone** and click **Turn on syncing**.
3. Wait a few minutes, then open Scriptable on the iPhone and tap the **Message Notes** tile. Tapping its three dots shows
   the code instead.

For a Home Screen button, add a small Scriptable widget, then hold it, choose **Edit Widget** and set the script to
**Message Notes**.

Only trainings you have opened on the Mac are synced. Importing outlines and typed notes stays on the Mac.

## If something is wrong

| What you see | What to try |
| --- | --- |
| “The notes haven't arrived” | Give iCloud a few minutes with both devices online, then open it again |
| A blank page | Close it and open it again, then see below |
| The tile keeps spinning | Swipe Scriptable away in the app switcher and open it again |
| Changes don't appear | Check that iCloud Drive is on for Scriptable in the iPhone's Settings |

A few seconds after opening, the phone writes `Scriptable/Message Notes/phone-check.json` in iCloud Drive. It holds screen
sizes and errors, never notes, so it is safe to attach to an issue.

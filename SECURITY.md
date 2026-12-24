# Security

Please report security problems privately with **Report a vulnerability** on the repository's **Security** tab, not in a
public issue. Only the latest release is supported.

Useful to know when looking for problems:

- The page runs under a content policy that blocks every network request.
- Imported and synced notes are cleaned to a short list of allowed tags before they are shown (`clean` in `src/page/app.js`).
- The Mac app accepts a fixed list of requests from the page and opens only Recovery Version addresses in the browser.
- Releases are signed ad hoc, not with an Apple developer account, so macOS cannot confirm who made them.

# Development

Eff Spez is deliberately boring tech: plain JavaScript, no build step, no
dependencies, no framework. If you can read a web page's source, you can
read this entire extension.

## Layout

```
manifest.json     MV3 manifest: permissions, host access, icons
lib.js            Pure shared helpers (filters, CSV, schedule math)
background.js     Service worker: deletion engine, scheduling, state
page.html/.css/.js  UI tab: settings, archive parsing, progress view
icons/            Toolbar icons (16/32/48/128)
tests/            Node unit tests for lib.js
docs/             User and developer documentation
```

## Run it locally

1. `chrome://extensions` → Developer mode → **Load unpacked** → this folder.
2. Edit code, then click the reload icon on the Eff Spez card. Service
   worker changes only take effect after that reload.
3. To inspect the worker: on the extension card, click **service worker**
   to open its DevTools console. UI page: right-click the Eff Spez tab →
   Inspect.

## Tests

```sh
node --test tests/*.test.js
node --check lib.js background.js page.js
```

All pure logic lives in `lib.js` specifically so it's testable without a
browser. New filters, CSV handling, or date math need test cases there.

## Testing deletion safely

**Never test against an account you care about.** Deletion is final and
there is no dry-run at the API level — Preview mode is the dry run.

Safe test setup:

1. Create a throwaway Reddit account.
2. Post a handful of comments and text/link posts in a test subreddit
   (or your own profile subreddit).
3. Run Eff Spez against it: preview, backup, filtered delete, full
   delete, archive mode with a hand-made CSV if you don't want to wait
   for a real data request.
4. For scheduling, temporarily hack `nextRunMs` in `lib.js` to minutes
   instead of weeks — locally only, don't commit it.

## Architecture rules

The invariants are in [AGENTS.md](../AGENTS.md) — local-only, session
auth, conjunctive filters with keep-rules winning, pacing/backoff,
resumable runs, minimal permissions. Read it before changing behavior;
it's short and every rule exists because breaking it hurts a user.

## Releasing

1. Bump `version` in `manifest.json`.
2. Add a `CHANGELOG.md` entry.
3. Update docs if behavior changed.
4. Tag the release on GitHub. Users update by downloading the new ZIP and
   reloading the extension (see [install.md](install.md#updating-eff-spez)).

There is no Web Store listing and no auto-update channel; that's a
deliberate trade for zero infrastructure and zero accounts.

# AGENTS.md

Operating manual for agents (and humans) working on Eff Spez. Read this
before changing code. User-facing docs live in `README.md` and `docs/`;
this file is about how to work on the repo safely.

## What this is

Eff Spez is a Manifest V3 Chrome/Edge extension that bulk-deletes the
logged-in user's Reddit comments and posts, with filters, data-archive
(CSV) support, and scheduled cleanups. It is a free, local alternative to
paid cloud deletion services. The whole point is that nothing leaves the
user's machine except requests to `old.reddit.com`.

## Architecture

Three layers, no build step, no dependencies:

- `lib.js` — pure helpers shared by everything: filter matching, CSV
  parsing, archive-row mapping, cutoff/schedule math, Reddit error
  parsing. No DOM, no `chrome.*`. Loaded by the service worker via
  `importScripts`, by the UI page via a script tag, and by Node tests via
  `require`. Everything testable belongs here.
- `background.js` — the deletion engine, running in the MV3 service
  worker. Owns all Reddit API calls for runs and previews, scheduling
  (`chrome.alarms`), notifications, and run state. State is mirrored to
  `chrome.storage.local` under `effState` / `effSchedule` / `effQueue` /
  `effRecord`.
- `page.html` / `page.css` / `page.js` — the UI tab. A view/controller:
  collects settings, parses archive CSVs locally, sends jobs to the
  service worker via `chrome.runtime.sendMessage`, renders state from
  storage. The only direct Reddit calls from the page are the backup
  listing fetches.

Message protocol (page → worker): `account`, `getState`, `preview`,
`start` (with `job` and optional archive `queue`), `stop`, `setSchedule`,
`clearRecord`. Progress flows back through storage, not message replies,
so the UI can close and reopen mid-run.

## Invariants — do not break these

1. **Local only.** The only network destination is `old.reddit.com`. No
   analytics, no telemetry, no remote code, no third-party requests, no
   uploading archive files or deleted content anywhere. Ever. This is the
   product.
2. **Session auth only.** Use the logged-in cookie session and modhash
   from `/api/me.json`. Never ask for, store, or transmit a password, API
   key, or OAuth token.
3. **Deletion is irreversible; treat every run as loaded.** The UI requires
   typing `DELETE` to arm the button. Keep that gate. Never auto-start a
   manual run. Scheduled runs only ever execute settings the user
   explicitly saved.
4. **Filters are conjunctive and keep-rules win.** An item is deleted only
   if it passes every filter; keep-words, excluded subreddits, score
   preservation, and moderator preservation override delete rules. When in
   doubt, skip the item.
5. **Pacing and rate-limit backoff stay.** Default 1.2s between items,
   honor `Retry-After`, exponential backoff on 429. Do not add a
   "turbo" mode that hammers Reddit.
6. **Runs must survive the service worker dying.** MV3 workers get killed.
   Any new run state must be persisted to storage and resumable:
   profile jobs are idempotent (deleted items vanish from the listing),
   archive jobs resume from the persisted `effQueue`. The watchdog alarm
   and heartbeat exist for this; don't remove them.
7. **Minimal permissions.** Current set: `storage`, `unlimitedStorage`,
   `alarms`, `notifications`, host `old.reddit.com`. Adding a permission
   needs a concrete feature justification in the PR/commit and a docs
   update (`docs/privacy.md`).

## Reddit API notes (learned the hard way)

- Profile listings (`/user/<name>/comments.json`, `.../posts.json`) cap at
  ~1,000 items. Profile mode therefore runs in passes: paginate to the
  end, restart from the top; deletions let older items surface. A pass
  that deletes nothing ends the kind. Don't "simplify" this into a single
  pass.
- `after` cursors are fullnames (`t1_…` / `t3_…`) and keep working even
  when the cursor item itself was deleted.
- POSTs need the modhash as `uh` plus `api_type=json`; errors come back
  as `{ json: { errors: [[code, message, field], …] } }` with HTTP 200.
  Always check `EffSpez.redditErrors()` — HTTP status alone lies.
- Overwrite (`/api/editusertext`) works for comments and self posts only.
  Link posts can't be edited; archived/locked items reject edits. Edit
  failure must never block the delete attempt.
- Data-archive CSVs: `comments.csv` is
  `id,permalink,date,subreddit,gilded,body`; `posts.csv` adds
  `title,url`. IDs are bare base36 (no `t1_`/`t3_` prefix), dates look
  like `2020-01-02 03:04:05 UTC`. No score, no distinguished flag — those
  filters cannot apply to archive runs, and the UI/docs must keep saying
  so.
- Moderator subreddits come from `/subreddits/mine/moderator.json`
  (paginated, 100/page).

## Development workflow

- No build step. Load unpacked from the repo folder
  (`chrome://extensions` → Developer mode → Load unpacked). After editing,
  hit reload on the extension card; service-worker changes need the reload
  to take effect.
- Tests: `node --test tests/*.test.js`. Pure logic goes in `lib.js` with
  tests. If you add a filter, a CSV quirk, or schedule math, it needs a
  test case.
- Syntax-check before committing: `node --check lib.js background.js page.js`.
- **Never test deletion against a real account you care about.** Use a
  throwaway Reddit account with a handful of comments/posts in a test
  subreddit. Preview mode and the backup download are safe to run
  anywhere; a real run is not.
- Version bumps: update `manifest.json` `version` and add a `CHANGELOG.md`
  entry in the same commit. Semver-ish: features = minor, fixes = patch.
- Docs are part of the change. Behavior changes update `README.md` and the
  relevant `docs/*.md` in the same commit. If you change permissions,
  filters, or scheduling semantics, the docs change is not optional.

## Style

- Plain JavaScript, `"use strict"`, no frameworks, no TypeScript, no
  bundler. Keep it that way unless there's a compelling reason.
- UI: dark, flat panels, sharp corners, Roboto, purple accent
  (`page.css` variables). No rounded outline boxes.
- Comments explain *why* (especially Reddit quirks and MV3 lifecycle
  traps), not what the next line does.
- Commit messages: imperative, scoped, e.g.
  `Add keep-words filter`, `Fix archive resume after worker restart`.
  No AI/tool attribution in commits or docs.

## Known limitations (documented for users; don't paper over them)

- Archived/locked items may fail to edit or delete; they're logged and
  skipped.
- Moderator-removed content may not appear in profile listings; archive
  mode is the complete path.
- Scheduled runs require the browser to be running (or fire on next
  start). There is no cloud component and there won't be one.
- Deletion removes public visibility, not Reddit's internal retention or
  third-party archives. Docs must never promise otherwise.

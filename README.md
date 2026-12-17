# Eff Spez, because... FUCK SPEZ!

**Bulk-delete your Reddit comments and posts. Free, local, and yours.**

Eff Spez is a Chrome/Edge extension that wipes some or all of your Reddit
history: comments, posts, or both — everything visible on your profile, or
your entire history via Reddit's data archive. It runs entirely in your
browser using the Reddit session you're already logged into. No account, no
server, no tracking, no per-account license, no task limits.

The name is the review of the alternative: paying a subscription-adjacent
service, handing it your Reddit account, and uploading your data archive to
someone else's cloud so they can delete your own posts. Eff that. This does
the same job on your machine, where your archive never leaves your disk.

## Features

- **Comments and posts**, separately or together.
- **Two sources:**
  - *Profile listing* — everything visible on your profile. Reddit caps
    profile listings at ~1,000 items; Eff Spez re-scans as items are
    deleted, so older items surface and get deleted too.
  - *Data archive* — upload `comments.csv` / `posts.csv` from your
    [Reddit data request](https://www.reddit.com/settings/data-request/)
    to reach your **entire** history, including items too old to appear on
    your profile. Files are parsed locally and never uploaded anywhere.
- **Filters** (all combine; an item is deleted only if it passes every one):
  - Older than: right now / 1 week / 1 month / 3 months / 6 months / 1 year /
    2 years / custom date.
  - Only these subreddits, or never delete in these subreddits.
  - Delete only if it contains a word/phrase; never delete if it contains a
    word/phrase (keep-words win).
  - Preserve items at or above a score.
  - Preserve moderator content: mod-distinguished items and anything in
    subreddits you moderate.
- **Overwrite before deleting** (default on): edits each comment and text
  post to `.` first, so the original text is scrubbed before removal.
- **Preview (dry run):** see how many items match your filters, with
  examples, before anything is deleted.
- **Backup:** download your recent comments/posts as JSON before you start.
  Every run also keeps a downloadable **deletion record**.
- **Scheduled cleanups:** re-run a profile cleanup weekly, monthly, or
  yearly — e.g. "delete comments older than 1 month, monthly" — so your
  history stays clean going forward. Runs in the background; no tab needs
  to stay open. You get a notification when a scheduled run finishes.
- **Background runs:** manual runs also execute in the extension's service
  worker. Close the tab, keep browsing, reopen the extension to check
  progress or stop the run. If the browser kills the worker mid-run, the
  run resumes automatically.
- **Well-behaved pacing:** configurable delay between items (0.6s / 1.2s /
  2s) with automatic backoff when Reddit rate-limits.
- **Any account, unlimited runs.** Log in as whoever; there's no license
  check because there's no server to check with.

## Install

Eff Spez isn't in the Chrome Web Store; load it unpacked. **New to this?**
Follow the beginner walkthrough with every click spelled out:
[docs/install.md](docs/install.md). The short version:

1. Download this repo (Code → Download ZIP) and unzip it somewhere
   permanent — the browser loads the extension from that folder, so don't
   delete or move it afterwards. Or `git clone` it.
2. Open `chrome://extensions` (or `edge://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select the folder.
5. Pin the Eff Spez icon if you want it on the toolbar.

To update: pull/download the new version into the same folder, then click
the reload icon on the extension card.

## Use

1. Log in to Reddit in the same browser — as the account whose history you
   want to delete. Double-check which account that is, especially if you
   have more than one.
2. Click the Eff Spez icon. A tab opens and confirms the logged-in account.
3. Pick comments and/or posts, and a source (profile or data archive).
4. Set filters, or leave them blank to delete everything selected.
5. **Preview** to sanity-check the match count, and **Download backup** if
   you want a copy first.
6. Type `DELETE`, click **Delete matching content**. Keep an eye on the
   progress panel, or close the tab and come back later.
7. Optionally save a **scheduled cleanup** with the same settings so it
   keeps happening on its own.

Full walkthroughs: [docs/usage.md](docs/usage.md) ·
[docs/filters.md](docs/filters.md) ·
[docs/data-archive.md](docs/data-archive.md) ·
[docs/scheduling.md](docs/scheduling.md)

## How it works

Eff Spez uses your existing logged-in session on `old.reddit.com` — the
same endpoints the old site itself uses. No password, no API keys, no OAuth
app registration.

- `GET /api/me.json` identifies the account and session token.
- `GET /user/<you>/comments.json` and `/user/<you>/posts.json` list your
  content, newest first, 100 at a time.
- Per item: optionally `POST /api/editusertext` (overwrite), then
  `POST /api/del` (delete).
- Archive mode skips the listing and deletes the IDs from your CSVs
  directly.
- The engine lives in the MV3 service worker (`background.js`); state is
  mirrored to `chrome.storage.local`, which is what lets runs survive tab
  closes, worker restarts, and browser restarts (scheduled runs).

Details and design notes: [docs/how-it-works.md](docs/how-it-works.md).

## Privacy

- The only network destination is `old.reddit.com`. There is no analytics,
  no telemetry, no remote code, and no third-party anything.
- Your data-archive CSVs are parsed in the extension page and never leave
  your machine. The deletion queue (IDs and short snippets) is stored in
  the extension's local storage so a run can resume after a restart.
- Permissions requested: `storage` + `unlimitedStorage` (run state, queue,
  deletion record), `alarms` (scheduled cleanups, resume watchdog),
  `notifications` (scheduled-run completion), and host access to
  `old.reddit.com` only.

See [docs/privacy.md](docs/privacy.md).

## Limitations — read before running

- **Irreversible.** Deleted content cannot be restored by you or by this
  extension. The backup JSON and your data archive are your only copies.
- Some items may fail: archived threads, locked posts, or content in
  subreddits that restrict editing. Failures are logged and skipped; the
  run continues past them.
- Deletion removes content from Reddit's public view. Reddit may retain
  data per its own policies, and third-party archives may already have
  copies. Overwriting before deleting reduces, but does not eliminate,
  that exposure.
- Profile mode only sees what's in your profile listing. Content already
  removed by moderators or spam filters may not appear there; archive mode
  is the way to reach everything.
- Score and moderator filters don't apply to archive runs — that data
  isn't in the CSVs.
- Scheduled runs need the browser running. If it's closed when a run is
  due, the run fires next time the browser starts.
- Big histories take a while: at Normal pace with overwrite on, expect
  roughly 2–3 seconds per item (1,000 items ≈ 40 minutes). That's the
  price of not getting rate-limited into next week.
- Automating your own account is your responsibility under Reddit's terms.
  The built-in pacing and rate-limit backoff keep it well-behaved; don't
  run Fast pace against a huge history.

Trouble? [docs/troubleshooting.md](docs/troubleshooting.md).

## Development

No build step. Plain MV3: `manifest.json`, `background.js` (engine),
`lib.js` (shared pure helpers), `page.html` / `page.css` / `page.js` (UI).

```sh
node --test tests/*.test.js   # unit tests for lib.js
```

See [docs/development.md](docs/development.md) and [AGENTS.md](AGENTS.md).

## License

MIT. See [LICENSE](LICENSE).

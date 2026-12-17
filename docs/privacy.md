# Privacy

Eff Spez is a privacy tool, so it should be boring to audit. Here's the
whole story.

## What leaves your machine

Requests to **`old.reddit.com`** and nowhere else:

- Reading your account name, your comment/post listings, and the list of
  subreddits you moderate.
- Editing (overwriting) and deleting your comments and posts.

That's it. No analytics. No telemetry. No crash reporting. No update
checks phoning home. No remote code. The extension contains no third-party
libraries and makes no third-party requests.

## What never leaves your machine

- **Your password** — Eff Spez never asks for it, sees it, or stores it.
  It uses the Reddit login session already in your browser.
- **Your data-archive CSVs** — parsed locally in the extension page. The
  files themselves are never uploaded anywhere; there's no server to
  upload them to. (Compare: cloud deletion services require you to upload
  your entire Reddit history to them so they can delete it. Sit with that
  for a second.)
- **Your deleted content** — the deletion record, backup JSON, and run
  logs live in your browser's local extension storage and in files you
  explicitly download. Nobody else gets a copy.

## Permissions, and why each exists

| Permission | Why |
|---|---|
| Host access: `https://old.reddit.com/*` | Talk to Reddit as your logged-in session. Scoped to that one host. |
| `storage` | Run state, schedule, archive queue, deletion record. |
| `unlimitedStorage` | A big archive queue or deletion record can exceed the default 10 MB storage quota. |
| `alarms` | Scheduled cleanups, plus the watchdog that resumes interrupted runs. |
| `notifications` | Tell you when a scheduled cleanup finishes. |

No `tabs` permission beyond opening its own page, no browsing-history
access, no access to any other site. If a future version needs a new
permission, it will be justified in the changelog and here.

## Local data and how to erase it

Stored in your browser profile's extension storage: run state/log,
schedule, archive queue, deletion record (see
[how-it-works.md](how-it-works.md)). To erase all of it, remove the
extension from `chrome://extensions` / `edge://extensions`. Downloaded
backup/record JSON files are ordinary files — delete them like any other.

## Honest limits of deletion itself

Deleting a comment or post removes it from Reddit's public view. It does
not guarantee erasure from:

- Reddit's own internal systems and backups (governed by Reddit's privacy
  policy and your data rights, not by this extension),
- Third-party archives, search-engine caches, screenshots, or quotes in
  other people's replies.

Overwriting text before deleting (on by default) means the last public
version of the item is `.` rather than your words, which helps against
anything that re-crawls before removal. It can't help against copies made
before you ran Eff Spez. Anyone who promises more than that is selling
something.

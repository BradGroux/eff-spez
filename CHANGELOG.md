# Changelog

## 2.0.0 — 2026-12-17

Renamed to **Eff Spez** and expanded to full feature parity with paid
cloud deletion services — minus the cloud, the license, and the uploading
your history to strangers part.

- Delete **posts** as well as comments, separately or together.
- **Data-archive mode:** load `comments.csv` / `posts.csv` from your
  Reddit data request to delete your entire history, including items too
  old for your profile listing. Parsed locally, never uploaded.
- **Filters:** older-than presets and custom date, only/never subreddits,
  delete-words, keep-words, preserve-by-score, preserve moderator content.
- **Preview (dry run)** with match counts and examples, for both sources.
- **Scheduled cleanups:** weekly/monthly/yearly recurring profile runs
  with saved settings, background execution, and completion notifications.
- Engine moved to the service worker: runs survive tab closes, resume
  after worker/browser restarts, and progress is viewable any time.
- Backup now covers posts too; deletion record persists across runs.
- Full documentation in `docs/`, plus `AGENTS.md`.

## 1.0.0 — 2026-12-17

- Initial release as "Reddit Comment Deleter": delete all comments from
  the logged-in account via profile listing, with overwrite-before-delete,
  pacing/rate-limit backoff, backup download, and a deletion record.

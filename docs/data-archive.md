# Deleting your full history with the Reddit data archive

## Why the archive exists

Reddit's profile pages and API only ever expose about your newest 1,000
comments and 1,000 posts. Eff Spez's profile mode works around that by
re-scanning as deletions surface older items — but items that were removed
by moderators, caught by spam filters, or otherwise don't appear in your
profile listing can still exist on Reddit and still be tied to your
account.

Your **data archive** is Reddit's complete record of your account. It
lists every comment and post you've ever made, by ID. Feed those IDs to
Eff Spez and it deletes them directly, listing or no listing. This is the
only way to be certain you got everything.

## Step 1: Request your archive from Reddit

1. Go to https://www.reddit.com/settings/data-request/ while logged in as
   the account you're cleaning.
2. Choose the option to request **all of your data** (the GDPR-style full
   request), covering your account's entire history — not a recent date
   range.
3. Submit. Reddit prepares the archive and messages/emails you a download
   link. This can take a while — hours to a few days, depending on Reddit.
4. Download the ZIP when it arrives.

Notes:

- Reddit limits how often you can request an archive (historically once
  every 30 days), so request the full history the first time.
- The download link expires. Download it when it arrives and keep the ZIP
  somewhere safe — it's also your most complete backup.

## Step 2: Unzip and find the CSVs

Unzip the archive. Inside are ~35 CSV files. You need two:

- `comments.csv` — every comment: `id, permalink, date, subreddit, gilded, body`
- `posts.csv` — every post: `id, permalink, date, subreddit, gilded, title, url, body`

Keep the rest of the archive too; it's your record of the account.

## Step 3: Load them into Eff Spez

1. Open Eff Spez, confirm the account.
2. In section 2, choose **Reddit data archive** as the source.
3. Pick `comments.csv` and/or `posts.csv` with the file pickers. Eff Spez
   tells you how many items it loaded.
4. Set any filters (age, subreddits, words all work on archive data).
   Score and moderator filters don't — that data isn't in the CSVs.
5. **Preview** to see the exact queue size, then type `DELETE` and run.

The files are parsed **locally in your browser**. They are never uploaded
to any server — there is no server. The deletion queue (item IDs, dates,
subreddits, and short text snippets for the record) is stored in the
extension's local storage so the run can resume if the browser restarts.

## What archive mode does differently

- Deletes oldest-first, straight from the ID list. No listing, no
  1,000-item cap, no re-scan passes.
- Items already deleted (by you, or in an earlier Eff Spez run) simply
  fail or no-op and are logged; the run continues. Re-running an archive
  is safe.
- Overwrite-before-delete still applies to comments and text posts.
- The queue persists across browser restarts. If you stop a run, the
  remaining queue is kept; starting a new archive run replaces it with
  the newly filtered list.

## Recommended full-wipe sequence

1. Request the archive; while waiting, do a profile-mode run to clear the
   visible history.
2. When the archive arrives, keep a copy of the ZIP as your backup.
3. Archive-mode run with no filters, both CSVs, overwrite on.
4. Preview first, check the counts against the CSV row counts, then run.
5. Afterwards, download the deletion record and keep it with the archive.

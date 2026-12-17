# Troubleshooting

## Install problems

See the end of [install.md](install.md) — wrong-folder and
Developer-mode issues cover most of it.

## "Not logged in" even though I'm logged in to Reddit

- Eff Spez checks the session on **old.reddit.com**. If you're logged in
  on www.reddit.com, the session normally carries over — but if you've
  never visited old.reddit.com, or your browser blocks its cookies, the
  check can fail. Visit https://old.reddit.com, confirm you're logged in
  there, then click **Check logged-in account** again.
- Make sure you're in the right **browser profile**. Extensions and logins
  are per-profile; if Reddit is logged in in a different profile than the
  one Eff Spez is installed in, it can't see that session.
- Private/incognito windows: extensions don't run there unless you allow
  it on the extension card ("Allow in Incognito"), and the login session
  is separate anyway. Use a normal window.

## The Delete button won't enable

All of these must be true:

- An account is confirmed in section 1.
- At least one of Comments/Posts is checked.
- In archive mode, at least one loaded item matches your filters.
- You've typed `DELETE` (all caps) in the confirmation box.
- No run is already in progress.

## Preview says 0 match, but I know I have comments

- Check your filters — an "only these subreddits" typo or a keep-word that
  appears everywhere will zero everything out. Clear the filters and
  preview again; then add them back one at a time.
- Check the account in section 1. Previewing the wrong account is the
  classic.
- In archive mode, confirm the CSVs actually loaded (section 2 shows the
  counts) and that you picked `comments.csv` for comments, `posts.csv`
  for posts.

## Items are failing to delete

The log names each failure and Reddit's reason. Common ones:

- **Archived threads** — Reddit locks old threads; comments/posts there
  may refuse edits and sometimes deletion. Nothing any tool can do from
  the outside.
- **Locked posts** — same idea.
- **Already deleted** — in archive mode especially, items you deleted
  years ago are still in the CSV. They fail harmlessly and the run moves
  on.
- **Rate limited** — Eff Spez waits and retries automatically. If you see
  a lot of these, switch to Safe pace for the next run.

A run with some failures is normal. A run where *everything* fails usually
means the session expired mid-run — log in to Reddit again and re-run;
already-deleted items stay deleted.

## The run seems stuck

- Check the Progress section: the "current" line shows the item being
  processed, and the log timestamps show activity. At Normal pace with
  overwrite, an item takes 2–3 seconds; a rate-limit wait can pause things
  for up to a minute. That's working, not stuck.
- If the log hasn't moved in several minutes, the browser may have killed
  the background worker. It should resume on its own within a minute or
  so (watchdog). If it doesn't, click **Stop**, then start the run again —
  profile mode picks up where it left off naturally, and archive mode
  resumes from the stored queue.
- Don't run two Eff Spez tabs driving the same run. One tab is the
  controller; the run itself is in the background.

## My scheduled cleanup didn't run

- Was the browser running at the due time? If not, it runs on next
  browser start — check the log after launching.
- Were you logged in to Reddit? A scheduled run with no session fails,
  logs it, and waits for the next occurrence.
- Check section 6: the status line shows whether a schedule exists and
  when it next fires. Re-saving a schedule resets the clock to one full
  period out — if you keep tweaking settings, you keep postponing the run.
- Developer mode turned off = extension disabled = no schedule. Leave it
  on.

## It deleted from the wrong account

Eff Spez deletes from the account logged in at run time, and shows that
username in section 1 and in the run log. There's no undo — deletion is
final. For multi-account setups, use separate browser profiles, one per
Reddit account, so sessions can't cross.

## After the run, I can still see some comments

- **Kept by filters:** check the skipped count and your filter settings.
- **Failed items:** check the log for reasons (archived/locked).
- **Not in the profile listing:** moderator-removed or spam-filtered
  items may not appear in profile mode. Use archive mode to reach them.
- **Cached pages:** your profile page may be stale; hard-refresh. Other
  sites' copies (archives, search caches) are outside Reddit's and Eff
  Spez's control — see [privacy.md](privacy.md).
- **Newer than your cutoff:** if you set an age filter, recent items are
  kept on purpose.

## Getting help

Open an issue on GitHub with: browser + version, Eff Spez version
(manifest or extension card), what you clicked, and the log output from
the Progress section. **Redact your username and comment text** if you
care — the log contains subreddit names and snippets.

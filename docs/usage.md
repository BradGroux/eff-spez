# Using Eff Spez

A walkthrough of the Eff Spez tab, section by section. New here? Install
first: [install.md](install.md).

## 1. Account

Eff Spez checks which Reddit account is logged in in this browser and shows
the username. **Read it.** Everything you do in this tab happens to that
account. If it's the wrong account, log out of Reddit, log in as the right
one, and click **Check logged-in account** again.

Eff Spez never asks for your password. It uses the login session already in
your browser, the same way reddit.com itself does.

## 2. What to delete

- **Comments / Posts checkboxes** — pick one or both. Both are on by
  default.
- **Source:**
  - **Profile listing** deletes everything visible on your profile.
    Reddit only ever shows about your newest 1,000 comments and 1,000
    posts, but Eff Spez re-scans after each batch of deletions, so older
    items keep surfacing until nothing matching your filters is left.
    For most accounts this gets everything that matters.
  - **Reddit data archive** deletes from the complete list in your data
    archive CSVs, including items too old to appear on your profile.
    This is the only way to be certain you got *everything*. See
    [data-archive.md](data-archive.md) for how to request and load the
    files.

## 3. Filters

Filters decide which items get deleted and which are kept. Leave them all
blank to delete everything you selected in section 2. Details and examples:
[filters.md](filters.md).

Quick examples:

- *Delete everything:* leave all filters blank.
- *Keep the last month:* "Delete items older than" → **1 month**.
- *Nuke one subreddit only:* "Only these subreddits" → that subreddit.
- *Keep your good stuff:* "Preserve items with score at least" → `100`,
  and check "Preserve moderator content" if you moderate anywhere.

## 4. Backup & preview

Do these before your first run. Seriously.

- **Download backup (JSON)** saves your most recent comments/posts (up to
  ~1,000 of each — Reddit's listing cap) to a file on your computer. If
  you have a data archive, that's already a complete copy; keep it too.
- **Preview what would be deleted** scans and reports how many items match
  your filters, with a few examples. Nothing is deleted. If the numbers
  surprise you, your filters aren't saying what you think they're saying —
  fix them before proceeding.

## 5. Delete

- **Overwrite text before deleting** (on by default): each comment and
  text post is first edited down to `.`, then deleted. This scrubs the
  original text from Reddit before removal, which matters if anything
  cached the page. It roughly doubles the time per item. Link posts have
  no text to overwrite and are just deleted.
- **Pace:** how long to wait between items. **Normal (1.2s)** suits almost
  everyone. **Safe (2s)** for huge histories or if you see rate-limit
  messages. **Fast (0.6s)** exists but expect Reddit to push back on long
  runs; Eff Spez backs off automatically when that happens.
- Type `DELETE` in the box to enable the button — a deliberate speed bump,
  because this cannot be undone.
- Click **Delete matching content** and watch the Progress section, or
  close the tab. The run continues in the background either way. Reopen
  Eff Spez any time to check progress or hit **Stop**. Stopping is safe:
  already-deleted items stay deleted, and you can run again later to
  continue where you left off.
- **Download deletion record** saves a JSON log of everything Eff Spez has
  deleted (across runs, until you clear it by uninstalling).

Rough timing: Normal pace with overwrite ≈ 2–3 seconds per item.
100 items ≈ 4 minutes. 1,000 items ≈ 40 minutes. 10,000 items is an
overnight job — use Safe pace and let it run.

## 6. Scheduled cleanup

Save the current settings (content types, filters, overwrite, pace) as a
recurring weekly/monthly/yearly cleanup. Classic setup: "older than
1 month" + monthly, so your profile never holds more than a month of
history. Details: [scheduling.md](scheduling.md).

## Progress section

- **deleted** — items successfully deleted this run.
- **failed** — items Reddit refused (archived threads, locked posts…).
  They're named in the log and skipped; the run continues.
- **skipped by filters** — items your filters told Eff Spez to keep.
- **seen this run** — total items examined.
- The log shows run start/finish, per-pass counts, rate-limit waits, and
  every failure with its reason.

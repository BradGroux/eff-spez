# Filters reference

Filters decide which comments/posts Eff Spez deletes and which it keeps.
They **combine**: an item is deleted only if it passes *every* filter you
set. Keep-rules (exclude lists, keep-words, score/moderator preservation)
always win over delete-rules.

Leave everything blank = delete all selected content.

## Delete items older than

Only items created before the cutoff are deleted; newer items are kept.

- **Right now (delete all)** — no age limit.
- **1 week / 1 month / 3 months / 6 months / 1 year / 2 years** — rolling
  windows from today. This is the filter scheduled cleanups are built on:
  "older than 1 month, run monthly" keeps a rolling month of history.
- **Custom date…** — pick an exact cutoff date. Items on or before that
  date are deleted.

## Only these subreddits

Comma-separated list, e.g. `AskReddit, pics`. If set, Eff Spez deletes
*only* in those subreddits and keeps everything elsewhere. The `r/` prefix
is optional; capitalization doesn't matter.

Use it to clean up one community without touching the rest of your
history.

## Never delete in these subreddits

Comma-separated list of subreddits that are completely off-limits, no
matter what the other filters say. Your home subreddit, your mod
subreddits, your support group — put them here.

If a subreddit appears in both lists, the never-delete list wins.

## Delete only if it contains a word/phrase

Comma-separated words or phrases. If set, an item is deleted only if its
title or body contains at least one of them (case-insensitive). Use it to
target a topic, a name, an old employer, a username you used to mention…

Note: commas separate phrases, so a phrase can't itself contain a comma.

## Never delete if it contains a word/phrase

Comma-separated words or phrases that protect an item absolutely. If an
item contains any of them, it's kept — even if it also matches a
delete-word. Mark the keepers: a project name, "save this", a friend's
username.

## Preserve items with score at least

Items with a score greater than or equal to this number are kept. Set
`100` to keep your hits and delete the rest. Leave blank to disable.

Profile runs only — data-archive CSVs don't include scores, so this filter
is ignored for archive runs.

## Preserve moderator content

When checked, Eff Spez keeps:

- Items you posted with the moderator distinction (the green [M] ones), and
- Everything in subreddits you moderate, distinguished or not.

Profile runs only — archive CSVs don't carry moderator status.

## Worked examples

**"Wipe everything, I'm starting over."**
All filters blank, both content types, profile source — then an archive
run to catch the ancient stuff. Preview first.

**"Keep a rolling 30 days."**
Older than **1 month**; save as a **monthly** scheduled cleanup.

**"Delete my r/politics era, keep everything else."**
Only these subreddits: `politics`. Nothing else set.

**"Remove anything mentioning my old job, but keep the posts about my
portfolio."**
Delete-words: `OldCorp, my old boss's name`. Keep-words: `portfolio`.

**"Delete the filler, keep the good answers and my mod posts."**
Preserve score at least `50`, preserve moderator content checked, older
than **6 months**.

## A note on preview

Preview applies exactly these rules and reports match counts with
examples. Profile preview scans up to ~1,000 items per kind; if your
history is bigger, the real run will find more as deletions surface older
items. Archive preview is exact — it counts the actual queue.

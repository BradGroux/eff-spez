# Scheduled cleanups

A scheduled cleanup re-runs a profile deletion automatically — weekly,
monthly, or yearly — with settings you saved. It's how you keep your
history permanently short instead of doing a big wipe every few years.

## Setting one up

1. Configure sections 2–3 and 5 exactly as you would for a manual run:
   content types, filters, overwrite, pace. (Source is always profile
   listing for schedules; archive runs need your CSV files, so they can't
   be scheduled.)
2. In section 6, pick a frequency.
3. Click **Save schedule with current settings**.

The status line shows the cadence and the next run date/time. The first
run happens one full period from when you save (save a monthly schedule
today, first run is a month from today). If you want a cleanup right now
too, just do a manual run — it doesn't disturb the schedule.

## The classic setup

- Delete items older than: **1 month**
- Frequency: **Monthly**
- Both comments and posts, overwrite on, Normal pace.

Your profile then never holds much more than a month of history, forever,
with zero effort. Adjust the age to taste: 1 week + weekly for the
paranoid, 1 year + yearly for the sentimental.

## How scheduled runs behave

- They run in the background via the browser's alarm system. No Eff Spez
  tab needs to be open.
- **The browser must be running.** If it's closed when a run comes due,
  the run fires next time the browser starts. A laptop that's off for a
  month just does its monthly cleanup on next launch; it doesn't stack up
  missed runs.
- They delete from whichever Reddit account is logged in **at run time**.
  If you share a browser profile between accounts, think about that before
  scheduling. (Separate browser profiles per account avoids the issue
  entirely.)
- If you're not logged in to Reddit when a run fires, it fails, logs the
  error, and the schedule continues to the next occurrence.
- If a manual run is already in progress when a scheduled run comes due,
  the scheduled run is skipped and the cadence continues.
- You get a desktop notification when a scheduled run finishes, with the
  deleted/failed/skipped counts. The full log is in the Progress section
  next time you open Eff Spez, and deletions land in the deletion record
  like any other run.

## Changing or cancelling

- **Change settings:** adjust the form and click **Save schedule** again.
  This replaces the saved settings and restarts the clock — the next run
  is one period from the re-save.
- **Turn off:** click **Turn off schedule**. Nothing runs after that.
  Turning it off doesn't affect a run already in progress; use **Stop**
  for that.

## What schedules can't do

- Archive-mode deletions (they need your CSV files present).
- Run while the browser is closed. There's no cloud component — that's
  the point of Eff Spez. If your browser is rarely open, scheduled
  cleanups will be correspondingly irregular.
- Delete on a specific calendar date/time of day. Cadence is relative to
  when you saved: weekly = every 7 days, monthly = same day next month,
  yearly = same day next year, at roughly the time of day you saved it.

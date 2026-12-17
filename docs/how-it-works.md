# How Eff Spez works

Technical overview for the curious and for contributors. The short version:
your browser, your existing Reddit login, old.reddit.com's own endpoints,
and a background worker that doesn't need a tab open.

## Authentication: there isn't any (of ours)

Eff Spez never sees your password and holds no API keys. It makes requests
to `old.reddit.com` with your browser's existing cookies
(`credentials: "include"`), exactly like the old Reddit site does when you
click around it. The session token for write requests (the "modhash") is
read from `GET /api/me.json` at the start of each run.

Consequences:

- It only ever acts as the account logged in in that browser profile.
- Log out of Reddit and Eff Spez can do nothing.
- There's no OAuth app to register, no token to leak, no third party in
  the middle.

## The endpoints

| Purpose | Request |
|---|---|
| Identify account + session token | `GET /api/me.json` |
| List comments / posts | `GET /user/<name>/comments.json`, `/user/<name>/posts.json` (100/page, newest first) |
| Subreddits you moderate | `GET /subreddits/mine/moderator.json` |
| Overwrite text | `POST /api/editusertext` (`thing_id`, `text`) |
| Delete | `POST /api/del` (`id`) |

POSTs carry `uh=<modhash>` and `api_type=json`. Reddit reports many
errors with HTTP 200 and an `errors` array in the JSON body, so Eff Spez
checks both.

## Profile mode and the 1,000-item cap

Profile listings cap at ~1,000 items. A naive deleter stops there; older
history survives. Eff Spez runs in **passes**:

1. Paginate through the listing (100 at a time, `after` cursor).
2. Delete items matching the filters; keep the rest.
3. At the end of the listing, start over from the top. Deletions from the
   previous pass let older items surface into the listing.
4. A pass that deletes nothing means everything reachable either matches
   no filter or can't be deleted. Done.

Failed items are remembered for the run so they aren't retried every pass.
Kept items are re-examined each pass but only counted once in the stats.

## Archive mode

The CSVs from your Reddit data archive are parsed in the UI page
(RFC 4180, so quoted commas/newlines in comment bodies parse correctly).
Filters apply locally; the surviving items become a queue of IDs stored in
extension storage. The engine deletes oldest-first, persisting the
remaining queue every 10 items so a browser restart resumes instead of
restarting.

## Why a service worker

The engine lives in the MV3 service worker (`background.js`), not the UI
tab:

- Manual runs survive closing the tab.
- Scheduled runs fire with no tab open, via `chrome.alarms`.
- Run state is mirrored to `chrome.storage.local`; the UI is just a view
  over that state, so it can open/close freely mid-run.

MV3 service workers get killed when idle. Eff Spez defends with a
heartbeat in storage plus a one-minute watchdog alarm: if a run was in
progress and the heartbeat goes stale, the next worker wake-up resumes it.
Profile runs are naturally idempotent (deleted items are gone from the
listing); archive runs resume from the persisted queue.

## Pacing and rate limits

Between items, Eff Spez sleeps for the configured pace (0.6s / 1.2s / 2s).
On HTTP 429 it honors `Retry-After` if present, otherwise backs off
exponentially (5s → 10s → 20s …, capped at 60s), up to 5 retries per
request. This keeps the request rate in the same neighborhood as a human
clicking delete buttons — which is the point.

## What gets stored locally

In `chrome.storage.local` (this browser profile only):

- `effState` — current/last run: status, settings, stats, log tail.
- `effSchedule` — saved schedule and next run time.
- `effQueue` — remaining archive-mode queue (IDs, dates, subreddits,
  short snippets).
- `effRecord` — deletion record: what was deleted, when, with snippets.

Nothing is synced to any cloud by Eff Spez. (If your browser syncs
extension storage via your browser account, that's your browser's doing —
Eff Spez uses local storage, which Chrome does not sync.)

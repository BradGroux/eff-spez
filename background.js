"use strict";

// Eff Spez service worker: the deletion engine lives here, not in the UI
// tab, so runs survive the tab closing and scheduled runs can fire with
// no tab open at all. State is mirrored to chrome.storage.local; the UI
// page is just a view/controller over that state.

importScripts("lib.js");

const BASE = "https://old.reddit.com";
const SCHEDULE_ALARM = "eff-spez-schedule";
const WATCHDOG_ALARM = "eff-spez-watchdog";

let modhash = null;
let username = null;
let runningInMemory = false;
let stopRequested = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------- Persisted state ----------

const defaultState = () => ({
  status: "idle", // idle | running | done | stopped | error
  job: null, // { source: "profile"|"archive", kinds, filters, overwrite, paceMs, scheduled }
  username: null,
  startedAt: null,
  finishedAt: null,
  heartbeat: null,
  stats: { deleted: 0, failed: 0, skipped: 0, scanned: 0 },
  current: "",
  log: [],
});

async function loadState() {
  const stored = await chrome.storage.local.get(["effState", "effSchedule"]);
  return {
    state: stored.effState || defaultState(),
    schedule: stored.effSchedule || null,
  };
}

async function saveState(state) {
  state.heartbeat = Date.now();
  await chrome.storage.local.set({ effState: state });
}

function logLine(state, message) {
  const time = new Date().toLocaleTimeString();
  state.log.push(`[${time}] ${message}`);
  if (state.log.length > 300) state.log = state.log.slice(-300);
}

async function appendRecord(records) {
  if (!records.length) return;
  const stored = await chrome.storage.local.get("effRecord");
  const existing = stored.effRecord || [];
  await chrome.storage.local.set({ effRecord: existing.concat(records) });
}

// ---------- Reddit API (cookie session on old.reddit.com) ----------

async function apiGet(path) {
  const res = await fetch(BASE + path, {
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`GET ${path} failed: HTTP ${res.status}`);
  return res.json();
}

async function apiPost(state, path, fields) {
  for (let attempt = 0; ; attempt++) {
    const body = new URLSearchParams({ ...fields, uh: modhash, api_type: "json" });
    const res = await fetch(BASE + path, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body,
    });
    if (EffSpez.isRateLimited(res.status) && attempt < 5 && !stopRequested) {
      const wait = EffSpez.retryDelayMs(res.headers.get("Retry-After"), attempt);
      logLine(state, `Rate limited by Reddit. Waiting ${Math.round(wait / 1000)}s, then retrying…`);
      await saveState(state);
      await sleep(wait);
      continue;
    }
    if (!res.ok) throw new Error(`POST ${path} failed: HTTP ${res.status}`);
    const text = await res.text();
    return text ? JSON.parse(text) : {};
  }
}

async function refreshSession() {
  const me = await apiGet("/api/me.json?raw_json=1");
  const data = me && me.data;
  if (!data || !data.name) {
    username = null;
    modhash = null;
    return null;
  }
  username = data.name;
  modhash = data.modhash;
  return username;
}

async function fetchListingPage(kind, after) {
  const params = new URLSearchParams({ limit: "100", sort: "new", raw_json: "1" });
  if (after) params.set("after", after);
  const listing = await apiGet(`/user/${encodeURIComponent(username)}/${kind}.json?${params}`);
  const data = (listing && listing.data) || {};
  const wantKind = kind === "posts" ? "t3" : "t1";
  const items = (data.children || [])
    .filter((c) => c.kind === wantKind && c.data)
    .map((c) => EffSpez.itemFromListing(kind, c.data));
  return { items, after: data.after || null };
}

async function fetchModeratorSubreddits() {
  const subs = [];
  let after = null;
  for (let page = 0; page < 10; page++) {
    const params = new URLSearchParams({ limit: "100", raw_json: "1" });
    if (after) params.set("after", after);
    const listing = await apiGet(`/subreddits/mine/moderator.json?${params}`);
    const data = (listing && listing.data) || {};
    for (const child of data.children || []) {
      if (child.data && child.data.display_name) subs.push(child.data.display_name.toLowerCase());
    }
    if (!data.after) break;
    after = data.after;
  }
  return subs;
}

async function deleteItem(state, item, overwrite) {
  const canEdit = item.kind === "comments" || (item.kind === "posts" && item.isSelfPost);
  if (overwrite && canEdit) {
    try {
      const editResult = await apiPost(state, "/api/editusertext", {
        thing_id: item.name,
        text: ".",
      });
      const editErrors = EffSpez.redditErrors(editResult);
      if (editErrors.length) {
        logLine(state, `Could not overwrite ${item.name} (${editErrors.join("; ")}); deleting anyway.`);
      }
    } catch (err) {
      logLine(state, `Overwrite failed for ${item.name} (${err.message}); deleting anyway.`);
    }
  }
  const result = await apiPost(state, "/api/del", { id: item.name });
  const errors = EffSpez.redditErrors(result);
  if (errors.length) throw new Error(errors.join("; "));
}

// ---------- Job runners ----------

async function runProfileJob(state, job) {
  const moderatorSubs =
    job.filters && job.filters.preserveModerator ? await fetchModeratorSubreddits() : [];
  if (moderatorSubs.length) {
    logLine(state, `Preserving content in ${moderatorSubs.length} subreddit(s) you moderate.`);
  }
  const failedIds = new Set();
  const seenIds = new Set();

  for (const kind of job.kinds) {
    // Passes: profile listings cap at ~1,000 items. Kept/filtered items
    // stay in the listing, so after reaching the end we restart from the
    // top — deletions from the previous pass let older items surface.
    // A pass that deletes nothing means we're done with this kind.
    for (let pass = 1; pass <= 25 && !stopRequested; pass++) {
      let deletedThisPass = 0;
      let after = null;
      while (!stopRequested) {
        const page = await fetchListingPage(kind, after);
        if (!page.items.length) break;
        for (const item of page.items) {
          if (stopRequested) break;
          const firstSeen = !seenIds.has(item.name);
          seenIds.add(item.name);
          if (firstSeen) state.stats.scanned++;
          if (failedIds.has(item.name)) continue;
          const verdict = EffSpez.matchesFilters(item, job.filters, moderatorSubs);
          if (!verdict.match) {
            if (firstSeen) state.stats.skipped++;
            continue;
          }
          const when = item.createdUtc
            ? new Date(item.createdUtc * 1000).toLocaleDateString()
            : "unknown date";
          state.current = `${kind === "posts" ? "Post" : "Comment"} · r/${item.subreddit} · ${when} · ${(item.title || item.body || "").slice(0, 80)}`;
          try {
            await deleteItem(state, item, job.overwrite);
            state.stats.deleted++;
            deletedThisPass++;
            await appendRecord([EffSpez.itemRecord(item)]);
          } catch (err) {
            state.stats.failed++;
            failedIds.add(item.name);
            logLine(state, `Failed to delete ${item.name} in r/${item.subreddit}: ${err.message}`);
          }
          await saveState(state);
          await sleep(job.paceMs);
        }
        if (!page.after) break;
        after = page.after;
        await sleep(400);
      }
      logLine(state, `${kind}: pass ${pass} deleted ${deletedThisPass}.`);
      await saveState(state);
      if (deletedThisPass === 0) break;
    }
  }
}

async function runArchiveJob(state, job, queue) {
  let remaining = queue.slice();
  await chrome.storage.local.set({ effQueue: remaining });
  let sincePersist = 0;
  while (remaining.length && !stopRequested) {
    const item = remaining[0];
    state.stats.scanned++;
    const when = item.createdUtc
      ? new Date(item.createdUtc * 1000).toLocaleDateString()
      : "unknown date";
    state.current = `${item.kind === "posts" ? "Post" : "Comment"} · r/${item.subreddit} · ${when} · ${(item.title || item.body || "").slice(0, 80)}`;
    try {
      await deleteItem(state, item, job.overwrite);
      state.stats.deleted++;
      await appendRecord([EffSpez.itemRecord(item)]);
    } catch (err) {
      state.stats.failed++;
      logLine(state, `Failed to delete ${item.name} in r/${item.subreddit}: ${err.message}`);
    }
    remaining = remaining.slice(1);
    sincePersist++;
    if (sincePersist >= 10) {
      await chrome.storage.local.set({ effQueue: remaining });
      sincePersist = 0;
    }
    await saveState(state);
    await sleep(job.paceMs);
  }
  await chrome.storage.local.set({ effQueue: stopRequested ? remaining : [] });
  if (!stopRequested && remaining.length === 0) {
    logLine(state, "Archive queue exhausted.");
  }
}

async function runJob(job, queue) {
  if (runningInMemory) throw new Error("A deletion run is already in progress.");
  runningInMemory = true;
  stopRequested = false;
  const { state } = await loadState();
  Object.assign(state, defaultState(), { status: "running", job, startedAt: Date.now() });
  try {
    const who = await refreshSession();
    if (!who) throw new Error("Not logged in to Reddit in this browser.");
    state.username = who;
    logLine(
      state,
      `${job.scheduled ? "Scheduled run" : "Run"} started for u/${who}: ${job.source} source, ` +
        `${job.kinds.join(" + ")}, overwrite ${job.overwrite ? "on" : "off"}, pace ${job.paceMs}ms.`
    );
    await saveState(state);
    await chrome.alarms.create(WATCHDOG_ALARM, { periodInMinutes: 1 });

    if (job.source === "archive") {
      await runArchiveJob(state, job, queue || []);
    } else {
      await runProfileJob(state, job);
    }

    state.status = stopRequested ? "stopped" : "done";
    state.current = stopRequested ? "Stopped." : "Finished.";
    logLine(
      state,
      `${stopRequested ? "Stopped" : "Done"}. Deleted ${state.stats.deleted}, ` +
        `failed ${state.stats.failed}, skipped by filters ${state.stats.skipped}, ` +
        `seen ${state.stats.scanned}.`
    );
  } catch (err) {
    state.status = "error";
    state.current = `Aborted: ${err.message}`;
    logLine(state, `Run aborted: ${err.message}`);
  } finally {
    state.finishedAt = Date.now();
    await saveState(state);
    await chrome.alarms.clear(WATCHDOG_ALARM);
    runningInMemory = false;
    if (job.scheduled) {
      chrome.notifications.create({
        type: "basic",
        iconUrl: "icons/icon128.png",
        title: "Eff Spez scheduled cleanup finished",
        message: `Deleted ${state.stats.deleted}, failed ${state.stats.failed}, skipped ${state.stats.skipped}.`,
      });
    }
  }
  return state;
}

// Resume a run whose service worker was killed mid-flight. Profile jobs
// are naturally idempotent (deleted items are gone from the listing);
// archive jobs resume from the persisted queue.
async function maybeResume() {
  if (runningInMemory) return;
  const { state } = await loadState();
  if (state.status !== "running" || !state.job) return;
  if (Date.now() - (state.heartbeat || 0) < 90000) return;
  const stored = await chrome.storage.local.get("effQueue");
  const job = state.job;
  const queue = stored.effQueue || [];
  const priorStats = { ...state.stats };
  const promise = runJob(job, queue);
  setTimeout(async () => {
    const { state: current } = await loadState();
    if (current.status === "running") {
      current.stats.deleted += priorStats.deleted;
      current.stats.failed += priorStats.failed;
      current.stats.skipped += priorStats.skipped;
      current.stats.scanned += priorStats.scanned;
      logLine(current, "Service worker restarted; resumed the interrupted run.");
      await saveState(current);
    }
  }, 1500);
  await promise;
}

// ---------- Preview (dry run) ----------

async function previewProfile(job) {
  if (runningInMemory) throw new Error("A deletion run is in progress; preview is unavailable.");
  const who = await refreshSession();
  if (!who) throw new Error("Not logged in to Reddit in this browser.");
  const moderatorSubs =
    job.filters && job.filters.preserveModerator ? await fetchModeratorSubreddits() : [];
  const result = { username: who, kinds: {}, cappedNote: false };
  for (const kind of job.kinds) {
    let scanned = 0;
    let matched = 0;
    const sample = [];
    let after = null;
    for (let pageNum = 0; pageNum < 10; pageNum++) {
      const page = await fetchListingPage(kind, after);
      if (!page.items.length) break;
      for (const item of page.items) {
        scanned++;
        if (EffSpez.matchesFilters(item, job.filters, moderatorSubs).match) {
          matched++;
          if (sample.length < 5) {
            sample.push({
              subreddit: item.subreddit,
              date: item.createdUtc ? new Date(item.createdUtc * 1000).toLocaleDateString() : "?",
              text: (item.title || item.body || "").slice(0, 90),
            });
          }
        }
      }
      if (!page.after) break;
      after = page.after;
      if (pageNum === 9) result.cappedNote = true;
      await sleep(400);
    }
    result.kinds[kind] = { scanned, matched, sample };
  }
  return result;
}

// ---------- Scheduling ----------

async function setSchedule(schedule) {
  if (!schedule || !schedule.enabled) {
    await chrome.storage.local.set({ effSchedule: null });
    await chrome.alarms.clear(SCHEDULE_ALARM);
    return null;
  }
  const nextRun = EffSpez.nextRunMs(schedule.frequency, Date.now());
  const stored = { ...schedule, nextRun };
  await chrome.storage.local.set({ effSchedule: stored });
  await chrome.alarms.create(SCHEDULE_ALARM, { when: nextRun });
  return stored;
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === WATCHDOG_ALARM) {
    await maybeResume();
    return;
  }
  if (alarm.name !== SCHEDULE_ALARM) return;
  const { schedule } = await loadState();
  if (!schedule || !schedule.enabled) return;
  // Schedule the next occurrence first so a failure below can't kill the cadence.
  const nextRun = EffSpez.nextRunMs(schedule.frequency, Date.now());
  await chrome.storage.local.set({ effSchedule: { ...schedule, nextRun } });
  await chrome.alarms.create(SCHEDULE_ALARM, { when: nextRun });
  if (runningInMemory) return;
  await runJob({ ...schedule.job, source: "profile", scheduled: true });
});

// ---------- UI wiring ----------

chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL("page.html") });
});

chrome.runtime.onStartup.addListener(() => {
  maybeResume();
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      switch (message.type) {
        case "account": {
          const who = await refreshSession();
          sendResponse({ ok: true, username: who });
          break;
        }
        case "getState": {
          const { state, schedule } = await loadState();
          sendResponse({ ok: true, state, schedule, running: runningInMemory });
          break;
        }
        case "preview": {
          const preview = await previewProfile(message.job);
          sendResponse({ ok: true, preview });
          break;
        }
        case "start": {
          runJob(message.job, message.queue || []).catch(() => {});
          sendResponse({ ok: true });
          break;
        }
        case "stop": {
          stopRequested = true;
          if (!runningInMemory) {
            const { state } = await loadState();
            if (state.status === "running") {
              state.status = "stopped";
              state.current = "Stopped.";
              logLine(state, "Stopped.");
              await saveState(state);
              await chrome.storage.local.set({ effQueue: [] });
              await chrome.alarms.clear(WATCHDOG_ALARM);
            }
          }
          sendResponse({ ok: true });
          break;
        }
        case "setSchedule": {
          const schedule = await setSchedule(message.schedule);
          sendResponse({ ok: true, schedule });
          break;
        }
        case "clearRecord": {
          await chrome.storage.local.set({ effRecord: [] });
          sendResponse({ ok: true });
          break;
        }
        default:
          sendResponse({ ok: false, error: `Unknown message: ${message.type}` });
      }
    } catch (err) {
      sendResponse({ ok: false, error: err.message });
    }
  })();
  return true; // async response
});

maybeResume();

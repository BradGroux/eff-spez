"use strict";

// Eff Spez UI page: a view/controller. The deletion engine runs in the
// service worker (background.js); this page sends it jobs and renders the
// state it mirrors into chrome.storage.local.

const $ = (id) => document.getElementById(id);
const els = {
  accountStatus: $("account-status"),
  checkBtn: $("check-btn"),
  kindComments: $("kind-comments"),
  kindPosts: $("kind-posts"),
  sourceProfile: $("source-profile"),
  sourceArchive: $("source-archive"),
  archiveInputs: $("archive-inputs"),
  archiveComments: $("archive-comments"),
  archivePosts: $("archive-posts"),
  archiveStatus: $("archive-status"),
  filterAge: $("filter-age"),
  customDateWrap: $("custom-date-wrap"),
  filterCustomDate: $("filter-custom-date"),
  filterOnlySubs: $("filter-only-subs"),
  filterExcludeSubs: $("filter-exclude-subs"),
  filterDeleteWords: $("filter-delete-words"),
  filterKeepWords: $("filter-keep-words"),
  filterPreserveScore: $("filter-preserve-score"),
  filterPreserveMod: $("filter-preserve-mod"),
  backupBtn: $("backup-btn"),
  backupStatus: $("backup-status"),
  previewBtn: $("preview-btn"),
  previewOutput: $("preview-output"),
  overwrite: $("overwrite"),
  pace: $("pace"),
  confirm: $("confirm"),
  startBtn: $("start-btn"),
  stopBtn: $("stop-btn"),
  recordBtn: $("record-btn"),
  scheduleFrequency: $("schedule-frequency"),
  scheduleSaveBtn: $("schedule-save-btn"),
  scheduleClearBtn: $("schedule-clear-btn"),
  scheduleStatus: $("schedule-status"),
  statDeleted: $("stat-deleted"),
  statFailed: $("stat-failed"),
  statSkipped: $("stat-skipped"),
  statScanned: $("stat-scanned"),
  current: $("current"),
  log: $("log"),
};

const ui = {
  username: null,
  running: false,
  archiveItems: { comments: [], posts: [] },
};

const inExtension = typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id;

function send(message) {
  return chrome.runtime.sendMessage(message);
}

function selectedKinds() {
  const kinds = [];
  if (els.kindComments.checked) kinds.push("comments");
  if (els.kindPosts.checked) kinds.push("posts");
  return kinds;
}

function collectFilters() {
  const scoreRaw = els.filterPreserveScore.value.trim();
  return {
    cutoffUtc: EffSpez.cutoffForPreset(els.filterAge.value, els.filterCustomDate.value),
    onlySubreddits: EffSpez.parseListInput(els.filterOnlySubs.value),
    excludeSubreddits: EffSpez.parseListInput(els.filterExcludeSubs.value),
    deleteWords: EffSpez.parseListInput(els.filterDeleteWords.value),
    keepWords: EffSpez.parseListInput(els.filterKeepWords.value),
    preserveScoreAtLeast: scoreRaw === "" ? null : Number(scoreRaw),
    preserveModerator: els.filterPreserveMod.checked,
  };
}

function collectJob() {
  return {
    source: els.sourceArchive.checked ? "archive" : "profile",
    kinds: selectedKinds(),
    filters: collectFilters(),
    overwrite: els.overwrite.checked,
    paceMs: Number(els.pace.value),
  };
}

// Archive items that pass the current filters. Score/moderator filters
// can't apply (not present in the CSVs) and are ignored here.
function archiveQueue() {
  const filters = { ...collectFilters(), preserveScoreAtLeast: null, preserveModerator: false };
  const queue = [];
  for (const kind of selectedKinds()) {
    for (const item of ui.archiveItems[kind]) {
      if (EffSpez.matchesFilters(item, filters, []).match) {
        queue.push({ ...item, body: (item.body || "").slice(0, 500) });
      }
    }
  }
  // Oldest first feels right for a history wipe, and keeps the log readable.
  queue.sort((a, b) => (a.createdUtc || 0) - (b.createdUtc || 0));
  return queue;
}

function refreshButtons() {
  const archiveReady = !els.sourceArchive.checked || archiveQueue().length > 0;
  els.startBtn.disabled = !(
    inExtension &&
    ui.username &&
    !ui.running &&
    selectedKinds().length > 0 &&
    archiveReady &&
    els.confirm.value.trim() === "DELETE"
  );
  els.stopBtn.disabled = !ui.running;
  els.backupBtn.disabled = !(ui.username && !ui.running);
  els.previewBtn.disabled = !(ui.username && !ui.running && selectedKinds().length > 0);
}

function downloadJson(filename, value) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------- Account ----------

async function checkAccount() {
  if (!inExtension) {
    els.accountStatus.textContent = "Open this page from the extension icon — it doesn't work as a plain file.";
    return;
  }
  els.accountStatus.textContent = "Checking…";
  try {
    const res = await send({ type: "account" });
    if (res.ok && res.username) {
      ui.username = res.username;
      els.accountStatus.textContent = `Logged in as u/${res.username}. This is the account whose content will be deleted.`;
    } else {
      ui.username = null;
      els.accountStatus.textContent = "Not logged in. Log in to Reddit in this browser, then check again.";
    }
  } catch (err) {
    ui.username = null;
    els.accountStatus.textContent = `Could not reach the extension engine: ${err.message}`;
  }
  refreshButtons();
}

// ---------- Archive files ----------

async function loadArchiveFile(kind, file) {
  if (!file) {
    ui.archiveItems[kind] = [];
  } else {
    const text = await file.text();
    ui.archiveItems[kind] = EffSpez.itemsFromArchiveCsv(text, kind);
  }
  const c = ui.archiveItems.comments.length;
  const p = ui.archiveItems.posts.length;
  els.archiveStatus.textContent =
    c + p === 0
      ? "No archive files loaded."
      : `Loaded ${c} comments and ${p} posts from your archive. Filters apply when you preview or delete.`;
  refreshButtons();
}

// ---------- Backup ----------

async function downloadBackup() {
  els.backupBtn.disabled = true;
  els.backupStatus.textContent = "Scanning…";
  try {
    const backup = { username: ui.username, exported_at: new Date().toISOString(), comments: [], posts: [] };
    for (const kind of selectedKinds()) {
      let after = null;
      for (let page = 0; page < 10; page++) {
        const params = new URLSearchParams({ limit: "100", sort: "new", raw_json: "1" });
        if (after) params.set("after", after);
        const res = await fetch(
          `https://old.reddit.com/user/${encodeURIComponent(ui.username)}/${kind}.json?${params}`,
          { credentials: "include", headers: { Accept: "application/json" } }
        );
        if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${kind}`);
        const listing = await res.json();
        const data = listing.data || {};
        const wantKind = kind === "posts" ? "t3" : "t1";
        for (const child of data.children || []) {
          if (child.kind === wantKind && child.data) {
            backup[kind].push(EffSpez.itemRecord(EffSpez.itemFromListing(kind, child.data)));
          }
        }
        els.backupStatus.textContent = `Scanned ${backup.comments.length} comments, ${backup.posts.length} posts…`;
        if (!data.after) break;
        after = data.after;
        await new Promise((r) => setTimeout(r, 600));
      }
    }
    backup.note = "Most recent items only; Reddit caps profile listings at ~1,000 per kind. Your data archive is the complete copy.";
    downloadJson(`eff-spez-backup-${ui.username}.json`, backup);
    els.backupStatus.textContent = `Backup downloaded: ${backup.comments.length} comments, ${backup.posts.length} posts.`;
  } catch (err) {
    els.backupStatus.textContent = `Backup failed: ${err.message}`;
  } finally {
    refreshButtons();
  }
}

// ---------- Preview ----------

function renderPreview(lines) {
  els.previewOutput.textContent = "";
  for (const line of lines) {
    if (line.sample) {
      const ul = document.createElement("ul");
      for (const s of line.sample) {
        const li = document.createElement("li");
        li.textContent = `r/${s.subreddit} · ${s.date} · ${s.text}`;
        ul.appendChild(li);
      }
      els.previewOutput.appendChild(ul);
    } else {
      const p = document.createElement("p");
      p.textContent = line.text;
      els.previewOutput.appendChild(p);
    }
  }
}

async function preview() {
  els.previewBtn.disabled = true;
  renderPreview([{ text: "Scanning…" }]);
  try {
    if (els.sourceArchive.checked) {
      const queue = archiveQueue();
      const byKind = { comments: 0, posts: 0 };
      for (const item of queue) byKind[item.kind]++;
      renderPreview([
        { text: `Archive: ${byKind.comments} comments and ${byKind.posts} posts match your filters and would be deleted.` },
        {
          sample: queue.slice(0, 5).map((item) => ({
            subreddit: item.subreddit,
            date: item.createdUtc ? new Date(item.createdUtc * 1000).toLocaleDateString() : "?",
            text: (item.title || item.body || "").slice(0, 90),
          })),
        },
        { text: "Score and moderator filters don't apply to archive runs (that data isn't in the CSVs)." },
      ]);
    } else {
      const res = await send({ type: "preview", job: collectJob() });
      if (!res.ok) throw new Error(res.error);
      const lines = [];
      for (const kind of selectedKinds()) {
        const k = res.preview.kinds[kind];
        lines.push({ text: `${kind}: ${k.matched} of ${k.scanned} visible would be deleted.` });
        if (k.sample.length) lines.push({ sample: k.sample });
      }
      if (res.preview.cappedNote) {
        lines.push({
          text: "Note: your profile listing hit Reddit's ~1,000-item cap. A real run keeps re-scanning as items are deleted, so the true total may be higher.",
        });
      }
      renderPreview(lines);
    }
  } catch (err) {
    renderPreview([{ text: `Preview failed: ${err.message}` }]);
  } finally {
    refreshButtons();
  }
}

// ---------- State rendering ----------

function renderState(state, schedule) {
  ui.running = state.status === "running";
  els.statDeleted.textContent = String(state.stats.deleted);
  els.statFailed.textContent = String(state.stats.failed);
  els.statSkipped.textContent = String(state.stats.skipped);
  els.statScanned.textContent = String(state.stats.scanned);
  els.current.textContent = state.current || "Idle.";
  const logText = (state.log || []).join("\n");
  if (els.log.textContent !== logText) {
    els.log.textContent = logText;
    els.log.scrollTop = els.log.scrollHeight;
  }
  if (schedule && schedule.enabled) {
    els.scheduleStatus.textContent =
      `Schedule on: ${schedule.frequency}, next run ${new Date(schedule.nextRun).toLocaleString()} ` +
      `(${schedule.job.kinds.join(" + ")}, profile source).`;
  } else {
    els.scheduleStatus.textContent = "No schedule set.";
  }
  refreshButtons();
}

async function pollState() {
  if (!inExtension) return;
  try {
    const res = await send({ type: "getState" });
    if (res.ok) renderState(res.state, res.schedule);
  } catch {
    // Service worker asleep between polls; next poll wakes it.
  }
}

// ---------- Wiring ----------

els.checkBtn.addEventListener("click", checkAccount);
els.backupBtn.addEventListener("click", downloadBackup);
els.previewBtn.addEventListener("click", preview);
els.confirm.addEventListener("input", refreshButtons);
for (const el of [els.kindComments, els.kindPosts]) el.addEventListener("change", refreshButtons);

function onSourceChange() {
  els.archiveInputs.hidden = !els.sourceArchive.checked;
  refreshButtons();
}
els.sourceProfile.addEventListener("change", onSourceChange);
els.sourceArchive.addEventListener("change", onSourceChange);
els.archiveComments.addEventListener("change", () =>
  loadArchiveFile("comments", els.archiveComments.files[0])
);
els.archivePosts.addEventListener("change", () =>
  loadArchiveFile("posts", els.archivePosts.files[0])
);
els.filterAge.addEventListener("change", () => {
  els.customDateWrap.hidden = els.filterAge.value !== "custom";
});

els.startBtn.addEventListener("click", async () => {
  const job = collectJob();
  const queue = job.source === "archive" ? archiveQueue() : [];
  els.confirm.value = "";
  refreshButtons();
  const res = await send({ type: "start", job, queue });
  if (!res.ok) {
    els.current.textContent = `Could not start: ${res.error}`;
  }
  pollState();
});

els.stopBtn.addEventListener("click", async () => {
  await send({ type: "stop" });
  pollState();
});

els.recordBtn.addEventListener("click", async () => {
  const stored = await chrome.storage.local.get("effRecord");
  const record = stored.effRecord || [];
  downloadJson(`eff-spez-deletion-record-${ui.username || "account"}.json`, {
    username: ui.username,
    exported_at: new Date().toISOString(),
    count: record.length,
    items: record,
  });
});

els.scheduleSaveBtn.addEventListener("click", async () => {
  const job = { ...collectJob(), source: "profile" };
  const res = await send({
    type: "setSchedule",
    schedule: { enabled: true, frequency: els.scheduleFrequency.value, job },
  });
  if (!res.ok) els.scheduleStatus.textContent = `Could not save schedule: ${res.error}`;
  pollState();
});

els.scheduleClearBtn.addEventListener("click", async () => {
  await send({ type: "setSchedule", schedule: null });
  pollState();
});

if (inExtension) {
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.effState || changes.effSchedule) pollState();
  });
  setInterval(pollState, 2000);
}

checkAccount();
pollState();
refreshButtons();

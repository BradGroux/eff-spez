"use strict";

// Eff Spez shared library: pure helpers used by the service worker
// (background.js via importScripts), the UI page (page.js), and the
// Node unit tests (tests/). No DOM, no chrome.* APIs in here.

const EffSpez = (() => {
  // Reddit's api_type=json responses look like
  // { json: { errors: [[code, message, field], ...] } }
  function redditErrors(payload) {
    const errors = payload && payload.json && payload.json.errors;
    if (!Array.isArray(errors)) return [];
    return errors.map((e) => (Array.isArray(e) ? e.filter(Boolean).join(": ") : String(e)));
  }

  function isRateLimited(status) {
    return status === 429;
  }

  // Delay before retrying a rate-limited request: honor Retry-After, else back off.
  function retryDelayMs(retryAfterHeader, attempt) {
    const seconds = Number(retryAfterHeader);
    if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds, 120) * 1000;
    return Math.min(5000 * 2 ** attempt, 60000);
  }

  // Normalize a comment (t1) or post (t3) from a profile listing into the
  // common item shape the filters and engine work with.
  function itemFromListing(kind, data) {
    const isPost = kind === "posts";
    return {
      name: data.name, // fullname, e.g. t1_abc123 / t3_xyz789
      kind,
      subreddit: (data.subreddit || "").toLowerCase(),
      createdUtc: data.created_utc || null,
      score: typeof data.score === "number" ? data.score : null,
      distinguished: data.distinguished || null, // "moderator" | "admin" | null
      title: isPost ? data.title || "" : data.link_title || "",
      body: isPost ? data.selftext || "" : data.body || "",
      isSelfPost: isPost ? Boolean(data.is_self) : false,
      permalink: data.permalink ? "https://www.reddit.com" + data.permalink : null,
    };
  }

  function itemRecord(item) {
    return {
      id: item.name,
      kind: item.kind,
      subreddit: item.subreddit,
      created_utc: item.createdUtc,
      created_iso: item.createdUtc ? new Date(item.createdUtc * 1000).toISOString() : null,
      score: item.score,
      title: item.title || null,
      permalink: item.permalink,
      body: item.body,
    };
  }

  // ---------- Filters ----------
  // filters = {
  //   cutoffUtc: number|null   delete only items created at/before this (unix seconds)
  //   onlySubreddits: string[] if non-empty, delete only in these
  //   excludeSubreddits: string[]
  //   deleteWords: string[]    if non-empty, delete only items containing one
  //   keepWords: string[]      never delete items containing one
  //   preserveScoreAtLeast: number|null
  //   preserveModerator: boolean
  // }
  // Returns { match: boolean, reason: string } — reason explains a skip.
  function matchesFilters(item, filters, moderatorSubreddits) {
    const f = filters || {};
    if (f.cutoffUtc && item.createdUtc && item.createdUtc > f.cutoffUtc) {
      return { match: false, reason: "newer than cutoff" };
    }
    const only = (f.onlySubreddits || []).map((s) => s.toLowerCase());
    if (only.length && !only.includes(item.subreddit)) {
      return { match: false, reason: "subreddit not in only-list" };
    }
    const exclude = (f.excludeSubreddits || []).map((s) => s.toLowerCase());
    if (exclude.includes(item.subreddit)) {
      return { match: false, reason: "subreddit excluded" };
    }
    const haystack = `${item.title || ""}\n${item.body || ""}`.toLowerCase();
    const keepWords = (f.keepWords || []).filter(Boolean);
    if (keepWords.some((w) => haystack.includes(w.toLowerCase()))) {
      return { match: false, reason: "contains a keep-word" };
    }
    const deleteWords = (f.deleteWords || []).filter(Boolean);
    if (deleteWords.length && !deleteWords.some((w) => haystack.includes(w.toLowerCase()))) {
      return { match: false, reason: "contains no delete-word" };
    }
    if (
      f.preserveScoreAtLeast !== null &&
      f.preserveScoreAtLeast !== undefined &&
      item.score !== null &&
      item.score >= f.preserveScoreAtLeast
    ) {
      return { match: false, reason: `score ${item.score} preserved` };
    }
    if (f.preserveModerator) {
      if (item.distinguished === "moderator") {
        return { match: false, reason: "moderator-distinguished" };
      }
      const modSubs = moderatorSubreddits || [];
      if (modSubs.map((s) => s.toLowerCase()).includes(item.subreddit)) {
        return { match: false, reason: "in a subreddit you moderate" };
      }
    }
    return { match: true, reason: "matches filters" };
  }

  // "Older than" presets -> cutoff unix seconds. `nowMs` injectable for tests.
  function cutoffForPreset(preset, customDate, nowMs) {
    const now = nowMs || Date.now();
    const day = 24 * 60 * 60 * 1000;
    const presets = {
      now: 0,
      "1-week": 7 * day,
      "1-month": 30 * day,
      "3-months": 90 * day,
      "6-months": 180 * day,
      "1-year": 365 * day,
      "2-years": 730 * day,
    };
    if (preset === "custom") {
      if (!customDate) return null;
      const parsed = Date.parse(customDate);
      return Number.isNaN(parsed) ? null : Math.floor(parsed / 1000);
    }
    if (!(preset in presets)) return null;
    return Math.floor((now - presets[preset]) / 1000);
  }

  function parseListInput(text) {
    return String(text || "")
      .split(/[,\n]/)
      .map((s) => s.trim().replace(/^r\//i, ""))
      .filter(Boolean);
  }

  // ---------- Reddit data-archive CSV ----------
  // Minimal RFC 4180 parser: quoted fields, embedded commas/newlines, "" escapes.
  function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;
    const src = String(text || "").replace(/^\uFEFF/, "");
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (inQuotes) {
        if (ch === '"') {
          if (src[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && src[i + 1] === "\n") i++;
        row.push(field);
        field = "";
        if (row.length > 1 || row[0] !== "") rows.push(row);
        row = [];
      } else {
        field += ch;
      }
    }
    if (field !== "" || row.length) {
      row.push(field);
      if (row.length > 1 || row[0] !== "") rows.push(row);
    }
    if (!rows.length) return [];
    const headers = rows[0].map((h) => h.trim().toLowerCase());
    return rows.slice(1).map((cells) => {
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = cells[idx] !== undefined ? cells[idx] : "";
      });
      return obj;
    });
  }

  // Reddit archive files:
  //   comments.csv: id, permalink, date, subreddit, gilded, body
  //   posts.csv:    id, permalink, date, subreddit, gilded, title, url, body
  // `id` is the bare base36 id (no t1_/t3_ prefix). Score and moderator
  // status are not in the archive, so those filters cannot apply here.
  function itemsFromArchiveCsv(text, kind) {
    const prefix = kind === "posts" ? "t3_" : "t1_";
    return parseCsv(text)
      .filter((row) => row.id)
      .map((row) => {
        const bareId = String(row.id).trim().replace(/^t[13]_/, "");
        const parsedDate = row.date ? Date.parse(String(row.date).replace(" UTC", "Z")) : NaN;
        return {
          name: prefix + bareId,
          kind,
          subreddit: (row.subreddit || "").toLowerCase(),
          createdUtc: Number.isNaN(parsedDate) ? null : Math.floor(parsedDate / 1000),
          score: null,
          distinguished: null,
          title: row.title || "",
          body: row.body || "",
          isSelfPost: kind === "posts" && Boolean(row.body),
          permalink: row.permalink || null,
        };
      });
  }

  // ---------- Scheduling ----------
  // Next run timestamp (ms) for a recurring schedule, from `fromMs`.
  function nextRunMs(frequency, fromMs) {
    const from = new Date(fromMs || Date.now());
    const next = new Date(from);
    if (frequency === "weekly") next.setDate(next.getDate() + 7);
    else if (frequency === "monthly") next.setMonth(next.getMonth() + 1);
    else if (frequency === "yearly") next.setFullYear(next.getFullYear() + 1);
    else return null;
    return next.getTime();
  }

  return {
    redditErrors,
    isRateLimited,
    retryDelayMs,
    itemFromListing,
    itemRecord,
    matchesFilters,
    cutoffForPreset,
    parseListInput,
    parseCsv,
    itemsFromArchiveCsv,
    nextRunMs,
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = EffSpez;
}

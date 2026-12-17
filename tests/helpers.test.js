"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const EffSpez = require("../lib.js");

test("redditErrors extracts messages from api_type=json payloads", () => {
  assert.deepEqual(EffSpez.redditErrors({ json: { errors: [] } }), []);
  assert.deepEqual(
    EffSpez.redditErrors({ json: { errors: [["BAD_CAPTCHA", "care to try again?", "captcha"]] } }),
    ["BAD_CAPTCHA: care to try again?: captcha"]
  );
  assert.deepEqual(EffSpez.redditErrors({}), []);
  assert.deepEqual(EffSpez.redditErrors(null), []);
});

test("retryDelayMs honors Retry-After and caps backoff", () => {
  assert.equal(EffSpez.retryDelayMs("30", 0), 30000);
  assert.equal(EffSpez.retryDelayMs("9999", 0), 120000);
  assert.equal(EffSpez.retryDelayMs(null, 0), 5000);
  assert.equal(EffSpez.retryDelayMs(null, 1), 10000);
  assert.equal(EffSpez.retryDelayMs("garbage", 10), 60000);
});

test("itemFromListing normalizes comments and posts", () => {
  const comment = EffSpez.itemFromListing("comments", {
    name: "t1_abc",
    subreddit: "Test",
    created_utc: 1700000000,
    score: 42,
    body: "hello",
    link_title: "A post",
    permalink: "/r/test/comments/x/a/abc/",
  });
  assert.equal(comment.subreddit, "test");
  assert.equal(comment.title, "A post");
  assert.equal(comment.permalink, "https://www.reddit.com/r/test/comments/x/a/abc/");

  const post = EffSpez.itemFromListing("posts", {
    name: "t3_xyz",
    subreddit: "test",
    title: "Title",
    selftext: "body text",
    is_self: true,
  });
  assert.equal(post.isSelfPost, true);
  assert.equal(post.body, "body text");
});

const baseItem = {
  name: "t1_abc",
  kind: "comments",
  subreddit: "askreddit",
  createdUtc: 1700000000, // 2023-11-14
  score: 10,
  distinguished: null,
  title: "Some title",
  body: "I love pizza and delete-me-not",
};

test("matchesFilters: no filters matches everything", () => {
  assert.equal(EffSpez.matchesFilters(baseItem, {}, []).match, true);
});

test("matchesFilters: cutoff keeps newer items", () => {
  assert.equal(EffSpez.matchesFilters(baseItem, { cutoffUtc: 1800000000 }, []).match, true);
  assert.equal(EffSpez.matchesFilters(baseItem, { cutoffUtc: 1600000000 }, []).match, false);
});

test("matchesFilters: subreddit only/exclude lists", () => {
  assert.equal(EffSpez.matchesFilters(baseItem, { onlySubreddits: ["AskReddit"] }, []).match, true);
  assert.equal(EffSpez.matchesFilters(baseItem, { onlySubreddits: ["pics"] }, []).match, false);
  assert.equal(EffSpez.matchesFilters(baseItem, { excludeSubreddits: ["askreddit"] }, []).match, false);
});

test("matchesFilters: delete-words and keep-words (keep wins)", () => {
  assert.equal(EffSpez.matchesFilters(baseItem, { deleteWords: ["pizza"] }, []).match, true);
  assert.equal(EffSpez.matchesFilters(baseItem, { deleteWords: ["sushi"] }, []).match, false);
  assert.equal(
    EffSpez.matchesFilters(baseItem, { deleteWords: ["pizza"], keepWords: ["delete-me-not"] }, []).match,
    false
  );
});

test("matchesFilters: preserve score and moderator content", () => {
  assert.equal(EffSpez.matchesFilters(baseItem, { preserveScoreAtLeast: 10 }, []).match, false);
  assert.equal(EffSpez.matchesFilters(baseItem, { preserveScoreAtLeast: 11 }, []).match, true);
  assert.equal(
    EffSpez.matchesFilters({ ...baseItem, score: null }, { preserveScoreAtLeast: 1 }, []).match,
    true,
    "archive items have no score; filter must not block them"
  );
  assert.equal(
    EffSpez.matchesFilters({ ...baseItem, distinguished: "moderator" }, { preserveModerator: true }, []).match,
    false
  );
  assert.equal(
    EffSpez.matchesFilters(baseItem, { preserveModerator: true }, ["askreddit"]).match,
    false
  );
  assert.equal(
    EffSpez.matchesFilters(baseItem, { preserveModerator: true }, ["pics"]).match,
    true
  );
});

test("cutoffForPreset computes cutoffs", () => {
  const now = Date.parse("2026-12-17T00:00:00Z");
  assert.equal(EffSpez.cutoffForPreset("now", null, now), Math.floor(now / 1000));
  assert.equal(
    EffSpez.cutoffForPreset("1-month", null, now),
    Math.floor((now - 30 * 24 * 3600 * 1000) / 1000)
  );
  assert.equal(EffSpez.cutoffForPreset("custom", "2020-01-01", now), Math.floor(Date.parse("2020-01-01") / 1000));
  assert.equal(EffSpez.cutoffForPreset("custom", "", now), null);
});

test("parseListInput splits and strips r/ prefixes", () => {
  assert.deepEqual(EffSpez.parseListInput("r/AskReddit, pics\nfunny"), ["AskReddit", "pics", "funny"]);
  assert.deepEqual(EffSpez.parseListInput(""), []);
});

test("parseCsv handles quoted commas, newlines, and escapes", () => {
  const csv = 'id,body\nabc,"hello, world"\ndef,"line one\nline ""two"""\n';
  const rows = EffSpez.parseCsv(csv);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].body, "hello, world");
  assert.equal(rows[1].body, 'line one\nline "two"');
});

test("itemsFromArchiveCsv maps comments.csv and posts.csv rows", () => {
  const comments = EffSpez.itemsFromArchiveCsv(
    "id,permalink,date,subreddit,gilded,body\nabc123,https://www.reddit.com/r/test/comments/x/y/abc123/,2020-01-02 03:04:05 UTC,test,0,hi there\n",
    "comments"
  );
  assert.equal(comments.length, 1);
  assert.equal(comments[0].name, "t1_abc123");
  assert.equal(comments[0].createdUtc, Math.floor(Date.parse("2020-01-02T03:04:05Z") / 1000));
  assert.equal(comments[0].score, null);

  const posts = EffSpez.itemsFromArchiveCsv(
    "id,permalink,date,subreddit,gilded,title,url,body\nxyz789,https://www.reddit.com/r/test/comments/xyz789/t/,2021-06-01 00:00:00 UTC,test,0,My Title,https://www.reddit.com/r/test/comments/xyz789/t/,post body\n",
    "posts"
  );
  assert.equal(posts[0].name, "t3_xyz789");
  assert.equal(posts[0].title, "My Title");
  assert.equal(posts[0].isSelfPost, true);
});

test("nextRunMs advances by frequency", () => {
  const from = Date.parse("2026-12-17T12:00:00Z");
  assert.equal(new Date(EffSpez.nextRunMs("weekly", from)).toISOString(), "2026-12-24T12:00:00.000Z");
  const monthly = new Date(EffSpez.nextRunMs("monthly", from));
  assert.equal(monthly.getMonth(), 0); // January (local time may shift the day, not the month here)
  assert.equal(EffSpez.nextRunMs("daily", from), null);
});

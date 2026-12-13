import assert from "node:assert/strict";
import test from "node:test";
import {
  isNearDuplicate,
  newsNeedsRefresh,
  parseFeed,
  parseOgImage,
  rankHomeNews,
  themeOf,
} from "../supabase/functions/wave-data/home-news.ts";

const NOW = new Date("2026-11-27T14:45:00Z");
const MOVES = {
  SPY: {pct: 0.67, points: 4.8},
  QQQ: {pct: 0.70, points: 4.4},
  GOLD: {pct: 3.45, points: 122},
  WTI: {pct: 0.35, points: 0.3},
  TNX: {pct: 0.99, points: 0.05},
  VIX: {pct: -2.35, points: -0.63},
  NVDA: {pct: -1.98, points: -2.96},
};

function story(title, source, pub, link) {
  return {title, source, pub, link, desc: ""};
}

const STORIES = [
  story("10 Best Strong Buy Stocks to Buy and Hold For the Next 5 Years", "Yahoo Finance", "Fri, 27 Nov 2026 14:23:59 +0000", "https://finance.yahoo.com/a"),
  story("Stock Market Today: Dow Futures Jump 650 Points As Nvidia Rebounds", "Yahoo Finance", "Fri, 27 Nov 2026 14:00:02 +0000", "https://finance.yahoo.com/b"),
  story("Nasdaq Futures Rally as Traders Pile Into Battered AI Stocks", "Bloomberg", "Fri, 27 Nov 2026 07:56:20 GMT", "https://www.bloomberg.com/c"),
  story("The S&P 500 is in a correction. Bear markets and recessions don't always follow", "CNBC", "Fri, 27 Nov 2026 13:21:56 GMT", "https://www.cnbc.com/d"),
  story("Gold and Silver Prices Rally. Is the Bottom In?", "Yahoo Finance", "Fri, 27 Nov 2026 12:55:44 +0000", "https://finance.yahoo.com/e"),
  story("Nvidia's stock has tumbled 27% over one chaotic month", "MarketWatch", "Fri, 27 Nov 2026 14:40:00 GMT", "https://www.marketwatch.com/f"),
  story("Jobless claims fall to lowest level since mid-May", "MarketWatch", "Thu, 03 Jul 2025 12:36:00 GMT", "https://www.marketwatch.com/old"),
  story("US tech stocks set to jump at open as volatile trading takes hold", "Financial Times", "Fri, 27 Nov 2026 13:15:41 GMT", "https://www.ft.com/g"),
  story("Federal Reserve holds interest rates steady", "Bloomberg", "Fri, 27 Nov 2026 14:10:00 GMT", "https://www.bloomberg.com/fed"),
  story("Fed holds rates steady", "CNBC", "Fri, 27 Nov 2026 14:05:00 GMT", "https://www.cnbc.com/fed"),
];

test("lead is the session tape, not a listicle or a stale wire", () => {
  const payload = rankHomeNews(STORIES, NOW, [], MOVES);
  const titles = payload.stories.map((item) => item.title);
  assert.match(titles[0], /Futures/);
  assert.match(titles[0], /Nvidia/);
  assert.equal(payload.lead_catalyst_key, "ai");
  assert.equal(payload.stories[0].banner, "generated");
  assert.ok(titles.length >= 4 && titles.length <= 5);
  const blob = titles.join(" ").toLowerCase();
  assert.equal(blob.includes("buy and hold"), false);
  assert.equal(blob.includes("jobless claims"), false);
  assert.ok(titles.some((title) => /gold/i.test(title)));
  assert.equal(payload.session_date, "2026-11-27");
});

test("near-duplicate Fed headlines collapse", () => {
  assert.equal(isNearDuplicate(STORIES.at(-1), STORIES.at(-2)), true);
  const payload = rankHomeNews(STORIES, NOW, [], MOVES);
  const fed = payload.stories.filter((item) => /rate/i.test(item.title));
  assert.ok(fed.length <= 1);
});

test("a high-impact CPI print outranks a quiet tape", () => {
  const stories = [
    story("S&P 500 inches higher in quiet trade", "CNBC", "Fri, 27 Nov 2026 14:00:00 GMT", "https://www.cnbc.com/quiet"),
    story("CPI rises more than expected and lifts Treasury yields", "Bloomberg", "Fri, 27 Nov 2026 13:35:00 GMT", "https://www.bloomberg.com/cpi"),
  ];
  const events = [{title: "Core CPI m/m", country: "USD", date: "2026-11-27T08:30:00-05:00", impact: "High", actual: "0.4%"}];
  const payload = rankHomeNews(stories, NOW, events, {SPY: {pct: 0.1, points: 0.2}, QQQ: {pct: 0.1, points: 0.2}, TNX: {pct: 1.2, points: 0.07}});
  assert.match(payload.stories[0].title, /CPI/);
  assert.equal(payload.stories[0].catalyst_key, "macro");
});

test("today's gold move outranks a roadmap", () => {
  const stories = [
    story("Bernstein outlines bullish roadmap for gold heading into 2027", "Yahoo Finance", "Fri, 27 Nov 2026 14:26:16 +0000", "https://finance.yahoo.com/road"),
    story("Gold Price Today: Gold Rises 2.18% on November 27, 2026", "Yahoo Finance", "Fri, 27 Nov 2026 11:09:26 +0000", "https://finance.yahoo.com/gold"),
    story("Dow futures jump as Nvidia rebounds", "Bloomberg", "Fri, 27 Nov 2026 14:00:00 GMT", "https://www.bloomberg.com/tape"),
  ];
  const payload = rankHomeNews(stories, NOW, [], {GOLD: {pct: 3.5, points: 120}, SPY: {pct: 0.7, points: 5}, QQQ: {pct: 0.8, points: 5}, NVDA: {pct: -1.9, points: -2}});
  const titles = payload.stories.map((item) => item.title);
  const gold = titles.indexOf("Gold Price Today: Gold Rises 2.18% on November 27, 2026");
  const road = titles.indexOf("Bernstein outlines bullish roadmap for gold heading into 2027");
  assert.ok(gold >= 0);
  assert.ok(road === -1 || gold < road);
});

test("theme classification ignores foreign indexes and oil metaphors", () => {
  assert.equal(themeOf("Nvidia rebounds as AI stocks rally"), "equity");
  assert.equal(themeOf("Gold surges 3% despite Fed rate hike expectations"), "gold");
  assert.equal(themeOf("OPEC keeps oil output steady"), "oil");
  assert.equal(themeOf("FTSE 100 today: stocks rise as miners lead"), "other");
  assert.equal(themeOf("Semiconductor chips are the new oil. Here's why"), "equity");
});

test("rss items and og:image previews", () => {
  const xml = `<?xml version="1.0"?><rss><channel><item><title>Dow futures jump</title><link>https://www.cnbc.com/story</link><pubDate>Fri, 27 Nov 2026 14:00:00 GMT</pubDate><description><![CDATA[<p>Futures rose.</p>]]></description></item><item><title>No link</title><link></link></item></channel></rss>`;
  const rows = parseFeed(xml, "CNBC");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].desc, "Futures rose.");
  assert.equal(parseOgImage('<meta property="og:image" content="https://image.cnbcfm.com/api/v1/image/hero.jpg">'), "https://image.cnbcfm.com/api/v1/image/hero.jpg");
  assert.equal(parseOgImage('<meta content="https://cdn.example.com/a.jpg" property="og:image">'), "https://cdn.example.com/a.jpg");
  assert.equal(parseOgImage('<meta property="og:image" content="https://cdn.example.com/logo.png">'), null);
  assert.equal(parseOgImage('<meta property="og:image" content="http://cdn.example.com/a.jpg">'), null);
});

test("a Sunday G20 headline beats a stale megacap move", () => {
  const sunday = new Date("2026-12-13T08:26:00Z");
  const stories = [
    story("Dan Ives says Jensen Huang's time at Nvidia may be running out", "Yahoo Finance", "Sun, 13 Dec 2026 07:40:00 GMT", "https://finance.yahoo.com/ives"),
    story("Trump Says Putin Will Zoom Into G20, Sidelining Zelenskyy", "Bloomberg", "Sun, 13 Dec 2026 02:54:44 GMT", "https://www.bloomberg.com/g20"),
    story("Trump expected to sign Vietnam trade deal and meet China's Xi at G20 summit", "CNBC", "Sat, 12 Dec 2026 20:28:14 GMT", "https://www.cnbc.com/g20"),
  ];
  const payload = rankHomeNews(stories, sunday, [], {NVDA: {pct: -8, points: -12}, SPY: {pct: -1.2, points: -8}, QQQ: {pct: -1.4, points: -9}});
  assert.match(payload.stories[0].title, /G20/);
  assert.equal(payload.stories[0].catalyst_key, "geo");
});

test("weekend news still refreshes after an hour", () => {
  const sunday = new Date("2026-12-13T16:00:00Z");
  assert.equal(newsNeedsRefresh("2026-12-13T15:20:00Z", sunday), false);
  assert.equal(newsNeedsRefresh("2026-12-13T14:50:00Z", sunday), true);
  assert.equal(newsNeedsRefresh(null, sunday), true);
});

test("cash session refreshes after 30 minutes", () => {
  const open = new Date("2026-11-27T15:00:00Z");
  assert.equal(newsNeedsRefresh("2026-11-27T14:40:00Z", open), false);
  assert.equal(newsNeedsRefresh("2026-11-27T14:20:00Z", open), true);
});

/** Homepage catalyst headlines.
 * Public RSS plus the Fair Economy calendar and Yahoo regular-session moves.
 * Headlines are copied from the feeds. Nothing in the story text is written here.
 * The banner URL is the article og:image when the page publishes an https preview.
 */

import { inSession, nyParts } from "./sector-pulse.ts";

export const NEWS_DATASET = "content:home-news";
export const NEWS_LOCK = "content:home-news:lock";
export const NEWS_LOCK_MS = 45_000;
export const HOUR_MS = 60 * 60 * 1000;
export const SESSION_MS = 30 * 60 * 1000;
export const LOGIC_VERSION = "home_catalyst_news_v1";
export const SOURCE = "Public financial RSS, Fair Economy calendar, Yahoo Finance regular session";
const MAX_AGE_MS = 36 * 60 * 60 * 1000;
const UA = "Mozilla/5.0 (compatible; WaveCapital/1.0; +https://wavecapitalil.github.io/wave-platform/)";

export const FEEDS: [string, string][] = [
  ["https://www.cnbc.com/id/100003114/device/rss/rss.html", "CNBC"],
  ["https://www.cnbc.com/id/20910258/device/rss/rss.html", "CNBC"],
  ["https://www.cnbc.com/id/10000664/device/rss/rss.html", "CNBC"],
  ["https://feeds.finance.yahoo.com/rss/2.0/headline?s=%5EGSPC&region=US&lang=en-US", "Yahoo Finance"],
  ["https://feeds.finance.yahoo.com/rss/2.0/headline?s=NVDA&region=US&lang=en-US", "Yahoo Finance"],
  ["https://feeds.finance.yahoo.com/rss/2.0/headline?s=GC%3DF&region=US&lang=en-US", "Yahoo Finance"],
  ["https://feeds.marketwatch.com/marketwatch/topstories/", "MarketWatch"],
  ["https://feeds.bloomberg.com/markets/news.rss", "Bloomberg"],
  ["https://www.ft.com/?format=rss", "Financial Times"],
  ["https://www.federalreserve.gov/feeds/press_all.xml", "Federal Reserve"],
  ["https://feeds.bbci.co.uk/news/business/rss.xml", "BBC"],
];

export const CALENDAR_URL = "https://nfs.faireconomy.media/ff_calendar_thisweek.json";
const CHART = "https://query1.finance.yahoo.com/v8/finance/chart/";
const MOVES: [string, string][] = [
  ["SPY", "SPY"], ["QQQ", "QQQ"], ["GOLD", "GC=F"], ["WTI", "CL=F"],
  ["VIX", "^VIX"], ["TNX", "^TNX"], ["NVDA", "NVDA"],
];

export const SOURCE_LINKS = [
  {title: "CNBC", url: "https://www.cnbc.com/"},
  {title: "Yahoo Finance", url: "https://finance.yahoo.com/"},
  {title: "MarketWatch", url: "https://www.marketwatch.com/"},
  {title: "Bloomberg", url: "https://www.bloomberg.com/markets"},
  {title: "Financial Times", url: "https://www.ft.com/"},
  {title: "Federal Reserve", url: "https://www.federalreserve.gov/feeds/press_all.xml"},
  {title: "BBC business", url: "https://www.bbc.com/news/business"},
  {title: "Fair Economy calendar", url: CALENDAR_URL},
  {title: "Yahoo Finance chart", url: "https://finance.yahoo.com/quote/SPY/"},
];

const SOURCE_BONUS: Record<string, number> = {
  Bloomberg: 8, "Financial Times": 8, CNBC: 8, "Federal Reserve": 8,
  MarketWatch: 4, "Yahoo Finance": 4, BBC: 2,
};
const BASE: Record<string, number> = {
  macro: 36, fed: 40, earnings: 38, oil: 30, geo: 28, gold: 20, equity: 24, other: 6,
};
const CATEGORY: Record<string, string> = {
  macro: "MACRO", fed: "MACRO", earnings: "EARNINGS", oil: "ENERGY",
  geo: "GEO", gold: "MARKETS", equity: "MARKETS", other: "MARKETS",
};
const LABEL: Record<string, string> = {
  ai: "AI tape", index: "Index", gold: "Gold", fed: "Fed", macro: "Macro",
  oil: "Oil", geo: "Geopolitics", earnings: "Earnings", markets: "Markets",
};
const STOP = new Set("a an the of to for and or in on at by with from as is are was were be been being after amid its their his her than into over under about more most next new says said say will would could this that these those just when what who how why".split(" "));
const MEGA: Record<string, string> = {
  nvidia: "NVDA", apple: "AAPL", microsoft: "MSFT", amazon: "AMZN",
  alphabet: "GOOGL", google: "GOOGL", meta: "META", tesla: "TSLA", broadcom: "AVGO",
};
const MACRO_KEYS = ["cpi", "inflation", "nfp", "payroll", "nonfarm", "non-farm", "jobs report", "unemployment", "gdp", "pce", "ppi", "retail sales", "jobless", "consumer price"];
const FED_KEYS = ["federal reserve", "fomc", "powell", "warsh", "rate cut", "rate hike", "interest rate", "fed funds", " the fed", "fed's"];
const EARNINGS_KEYS = ["earnings", " eps", "guidance", "revenue", "profit"];
const OIL_KEYS = ["crude", "oil price", "oil prices", "opec", "brent", "wti", "oil market", "oil production", "oil invent"];
const GEO_KEYS = ["sanction", "tariff", "war ", "invasion", "geopolit", "ukraine", "gaza", "iran", "missile", "ceasefire", "g20", "putin", "zelensky", " xi", "trade deal", "trade war"];
const GOLD_KEYS = ["gold", "silver", "bullion"];
const EQUITY_KEYS = ["s&p", "nasdaq", "dow ", "dow futures", "stock futures", "stocks ", "wall street", "tech stock", "ai stock", "ai trade", "ai rally", "chip", "semiconductor", "correction", "bear market", "selloff", "sell-off", "rally"];
const FOREIGN = ["ftse", "dax", "nikkei", "hang seng", "stoxx", "cac 40", "asx", "sensex"];
const US_TAPE = ["s&p", "nasdaq", "dow", "wall street", "nvidia", "russell"];
const STRONG_CAL = new Set(["cpi", "nfp", "fomc", "gdp", "pce", "ppi", "oil"]);
const ACTION = /\b(surge|surges|rally|rallies|rise|rises|rising|jump|jumps|fall|falls|drop|drops|rebound|rebounds|higher|lower|gains|slides)\b/;
const PERCENT = /\d+(?:\.\d+)?\s*%/;

export type Story = {
  title: string;
  link: string;
  source: string;
  pub: string;
  desc: string;
  image_url?: string | null;
  category?: string;
  catalyst?: string;
  catalyst_key?: string;
  banner?: "og" | "generated";
  theme?: string;
  score?: number;
  reasons?: string[];
  published_at?: string;
  listicle?: number;
};

export type Move = {pct: number; points: number};
export type CalEvent = {title?: string; country?: string; date?: string; impact?: string; actual?: string | null};

export function newsNeedsRefresh(calculatedAt: string | null | undefined, now: Date): boolean {
  const calculated = calculatedAt ? Date.parse(calculatedAt) : NaN;
  if (!Number.isFinite(calculated)) return true;
  const limit = inSession(now) ? SESSION_MS : HOUR_MS;
  return now.getTime() - calculated >= limit;
}

function has(text: string, keys: string[]): boolean {
  return keys.some((key) => text.includes(key));
}

function word(text: string, token: string): boolean {
  return new RegExp(`\\b${token}\\b`).test(text);
}

function decode(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, " ")
    .trim();
}

function tag(block: string, name: string): string {
  const cdata = block.match(new RegExp(`<${name}[^>]*>\\s*<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>`, "i"));
  if (cdata) return cdata[1].trim();
  const plain = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i"));
  return plain ? plain[1].trim() : "";
}

export function httpsImage(url: string | null | undefined): string | null {
  if (!url) return null;
  const clean = decode(url);
  if (!clean.startsWith("https://")) return null;
  const low = clean.toLowerCase();
  if (["logo", "favicon", "sprite", "1x1", "pixel", "spacer", "blank.gif", ".svg"].some((bad) => low.includes(bad))) return null;
  return clean;
}

export function parseFeed(xml: string, source: string): Story[] {
  const text = (xml || "").replace(/^\uFEFF/, "");
  const stories: Story[] = [];
  for (const block of text.match(/<item\b[\s\S]*?<\/item>/gi) || []) {
    const title = decode(tag(block, "title")).slice(0, 240);
    const link = decode(tag(block, "link"));
    if (!title || !/^https?:\/\//.test(link)) continue;
    const media = block.match(/<(?:media:content|media:thumbnail|enclosure)\b[^>]*\burl=["']([^"']+)["']/i);
    stories.push({
      title,
      link,
      source,
      pub: decode(tag(block, "pubDate")),
      desc: decode(tag(block, "description")).slice(0, 360),
      image_url: httpsImage(media?.[1] || ""),
    });
  }
  return stories;
}

export function parseOgImage(page: string): string | null {
  const patterns = [
    /<meta[^>]+(?:property|name)=["']og:image(?::secure_url)?["'][^>]*content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']og:image(?::secure_url)?["']/i,
    /<meta[^>]+(?:property|name)=["']twitter:image(?::src)?["'][^>]*content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']twitter:image(?::src)?["']/i,
  ];
  for (const pattern of patterns) {
    const match = page.match(pattern);
    const image = match ? httpsImage(match[1]) : null;
    if (image) return image;
  }
  return null;
}

function signature(title: string): Set<string> {
  let text = title.toLowerCase().replace(/[’‘]/g, "'");
  text = text.replace(/federal reserve/g, " fed ").replace(/interest rates/g, " rates ");
  text = text.replace(/s&p 500/g, " spx ").replace(/s&p/g, " spx ");
  text = text.replace(/non-farm/g, " nfp ").replace(/nonfarm/g, " nfp ");
  text = text.replace(/[^a-z0-9\s]/g, " ");
  return new Set(text.split(/\s+/).filter((tok) => tok && !STOP.has(tok) && tok.length > 2));
}

export function isNearDuplicate(a: Story, b: Story): boolean {
  if (a.link && a.link === b.link) return true;
  const left = signature(a.title);
  const right = signature(b.title);
  if (!left.size || !right.size) return false;
  let overlap = 0;
  for (const tok of left) if (right.has(tok)) overlap++;
  const union = left.size + right.size - overlap;
  return overlap / union >= 0.6 || (overlap >= 4 && overlap / Math.min(left.size, right.size) >= 0.75);
}

export function themeOf(title: string): string {
  const text = ` ${title.toLowerCase().replace(/[’‘]/g, "'")} `;
  const foreign = has(text, FOREIGN);
  const domestic = has(text, US_TAPE) || Object.keys(MEGA).some((name) => word(text, name));
  if (foreign && !domestic) return "other";
  if (/\b(gold|silver)\b.{0,48}\b(surge|surges|rally|rallies|rise|rises|jump|jumps|fall|falls|drop|drops|rebound|rebounds)\b/.test(text)) return "gold";
  if (/\b(oil|crude|brent|wti)\b.{0,48}\b(surge|surges|rally|rallies|rise|rises|jump|jumps|fall|falls|drop|drops)\b/.test(text)) return "oil";
  if (has(text, MACRO_KEYS)) return "macro";
  if (has(text, FED_KEYS) || text.trim().startsWith("fed ")) return "fed";
  if (has(text, EARNINGS_KEYS) && Object.keys(MEGA).some((name) => word(text, name))) return "earnings";
  if (has(text, OIL_KEYS)) return "oil";
  if (has(text, GEO_KEYS)) return "geo";
  if (has(text, GOLD_KEYS)) return "gold";
  if (has(text, EQUITY_KEYS) || Object.keys(MEGA).some((name) => word(text, name))) return "equity";
  return "other";
}

function catalystKey(theme: string, title: string): string {
  const text = title.toLowerCase();
  if (theme === "equity") {
    if (/\b(nvidia|chip|semiconductor)\b/.test(text) || text.includes("ai ") || text.includes("artificial intelligence")) return "ai";
    return "index";
  }
  return theme === "other" ? "markets" : theme;
}

function listiclePenalty(title: string): number {
  const text = title.toLowerCase();
  let penalty = 0;
  if (/\b(best|buy and hold|how to|should you)\b/.test(text)) penalty += 40;
  if (/\b(these|top)\s+\d+\b/.test(text)) penalty += 40;
  if (/^\d+\s+(best|strong|stocks|ways|things)\b/.test(text)) penalty += 40;
  if (/\b(acquire|acquires|acquired|acquisition|drill|drilling|appoints)\b/.test(text)) penalty += 28;
  if (/\b(outlook|by the end of 20\d\d|heading into 20\d\d|checklist|who.s right|opinion:)\b/.test(text)) penalty += 30;
  return penalty;
}

function parseTime(value: string): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function nyDate(ms: number): string {
  return new Intl.DateTimeFormat("en-CA", {timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit"}).format(new Date(ms));
}

function eventKeys(title: string): Set<string> {
  const text = title.toLowerCase();
  const keys = new Set<string>();
  const rules: [RegExp, string[]][] = [
    [/cpi|consumer price/, ["cpi", "inflation"]],
    [/non-farm|nonfarm|payroll|employment change/, ["nfp", "payroll", "jobs"]],
    [/fomc|fed funds|interest rate/, ["fomc", "fed", "rate"]],
    [/\bgdp\b|gross domestic/, ["gdp"]],
    [/\bpce\b|personal consumption/, ["pce", "inflation"]],
    [/crude|oil invent/, ["oil", "crude"]],
    [/retail sales/, ["retail"]],
    [/\bppi\b|producer price/, ["ppi", "inflation"]],
    [/\bism\b/, ["ism"]],
  ];
  for (const [pattern, names] of rules) if (pattern.test(text)) names.forEach((name) => keys.add(name));
  return keys;
}

function calendarToday(events: CalEvent[], session: string): CalEvent[] {
  return (events || []).filter((event) => {
    const country = String(event.country || "").toUpperCase();
    if (country !== "USD" && country !== "ALL") return false;
    if (event.impact !== "High" && event.impact !== "Medium") return false;
    const when = event.date ? Date.parse(event.date) : NaN;
    if (!Number.isFinite(when) || nyDate(when) !== session) return false;
    return eventKeys(event.title || "").size > 0;
  });
}

function calendarBoost(title: string, events: CalEvent[]): [number, string | null] {
  const text = title.toLowerCase();
  let best = 0;
  let why: string | null = null;
  for (const event of events) {
    const keys = [...eventKeys(event.title || "")];
    const hits = keys.filter((key) => text.includes(key));
    const strong = hits.filter((key) => STRONG_CAL.has(key));
    if (!strong.length && hits.length < 2) continue;
    let points = event.impact === "High" ? 42 : 22;
    if (event.actual) points += 6;
    if (points > best) {
      best = points;
      why = event.title || null;
    }
  }
  return [best, why];
}

function pct(moves: Record<string, Move>, symbol: string): number {
  const value = moves?.[symbol]?.pct;
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function moveBoost(theme: string, title: string, moves: Record<string, Move>, now: Date): [number, string[]] {
  const day = nyParts(now).weekday;
  if (day === "Sat" || day === "Sun") return [0, []];
  const text = title.toLowerCase();
  let points = 0;
  const reasons: string[] = [];
  const idx = Math.max(Math.abs(pct(moves, "SPY")), Math.abs(pct(moves, "QQQ")));
  if (theme === "equity" && idx >= 0.6) {
    points += idx >= 1 ? 24 : 14;
    reasons.push(`index session move ${idx.toFixed(1)}%`);
  }
  const gold = Math.abs(pct(moves, "GOLD"));
  if (theme === "gold" && gold >= 1) {
    if (ACTION.test(text)) {
      let add = gold >= 2 ? 30 : 16;
      if (PERCENT.test(text)) add += 8;
      points += add;
      reasons.push(`gold session move ${gold.toFixed(1)}%`);
    } else {
      points += 6;
      reasons.push("gold mention");
    }
  }
  const oil = Math.abs(pct(moves, "WTI"));
  if (theme === "oil" && oil >= 1.5) {
    points += oil >= 2.5 ? 28 : 16;
    reasons.push(`oil session move ${oil.toFixed(1)}%`);
  }
  const tnx = Math.abs(moves?.TNX?.points || 0);
  if ((theme === "fed" || theme === "macro") && tnx >= 0.06) {
    points += 14;
    reasons.push(`10-year move ${tnx.toFixed(2)}pt`);
  }
  if (theme === "equity" && Math.abs(pct(moves, "VIX")) >= 6) {
    points += 8;
    reasons.push("VIX session move");
  }
  if (theme === "equity" && /\b(futures|today|rebound|rebounds|rally|jump|bounce|set to)\b/.test(text)) {
    points += 8;
    reasons.push("session tape");
  }
  for (const [name, symbol] of Object.entries(MEGA)) {
    const move = Math.abs(pct(moves, symbol));
    if (word(text, name) && move >= 1.5) {
      points += 18;
      reasons.push(`${symbol} session move ${move.toFixed(1)}%`);
      break;
    }
  }
  return [points, reasons];
}

export function rankHomeNews(stories: Story[], now: Date, events: CalEvent[] = [], moves: Record<string, Move> = {}) {
  const session = nyDate(now.getTime());
  const calendar = calendarToday(events, session);
  const prepared: Story[] = [];
  for (const raw of stories) {
    const published = parseTime(raw.pub || "");
    if (published === null) continue;
    const age = now.getTime() - published;
    if (age > MAX_AGE_MS || age < -5 * 60 * 1000) continue;
    const hours = age / 3600000;
    const recency = hours <= 8 ? 26 : hours <= 16 ? 18 : hours <= 28 ? 10 : 4;
    const theme = themeOf(raw.title);
    const penalty = listiclePenalty(raw.title);
    prepared.push({
      ...raw,
      theme,
      catalyst_key: catalystKey(theme, raw.title),
      listicle: penalty,
      published_at: new Date(published).toISOString(),
      reasons: [theme],
      score: BASE[theme] + recency + (SOURCE_BONUS[raw.source] || 0),
    });
  }
  const sources = new Map<string, Set<string>>();
  for (const story of prepared) {
    if (story.listicle || story.theme === "other") continue;
    const set = sources.get(story.theme!) || new Set<string>();
    set.add(story.source);
    sources.set(story.theme!, set);
  }
  const bonus = new Map<string, number>();
  for (const [theme, names] of sources) if (names.size >= 2) bonus.set(theme, Math.min(28, (names.size - 1) * 7));
  for (const story of prepared) {
    const reasons = story.reasons || [];
    if (!story.listicle && ["macro", "fed", "earnings", "equity", "oil", "gold"].includes(story.theme!)) story.score! += 6;
    if (!story.listicle) {
      const [cal, name] = calendarBoost(story.title, calendar);
      if (cal) {
        story.score! += cal;
        reasons.push(`calendar ${name}`);
      }
      const [move, moveReasons] = moveBoost(story.theme!, story.title, moves, now);
      story.score! += move;
      reasons.push(...moveReasons);
      const consensus = bonus.get(story.theme!) || 0;
      if (consensus) {
        story.score! += consensus;
        reasons.push(`wire consensus +${consensus}`);
      }
    }
    story.score! -= story.listicle || 0;
    if (story.listicle) reasons.push("listicle");
    story.reasons = reasons;
  }
  const ranked = [...prepared].sort((a, b) => (b.score || 0) - (a.score || 0));
  const unique: Story[] = [];
  for (const story of ranked) if (!unique.some((kept) => isNearDuplicate(story, kept))) unique.push(story);
  const picked: Story[] = [];
  const counts: Record<string, number> = {};
  const pool = unique;
  while (pool.length && picked.length < 5) {
    const adjusted = (story: Story) => (story.score || 0) - (story.theme !== "other" ? 16 * (counts[story.theme!] || 0) : 0);
    pool.sort((a, b) => adjusted(b) - adjusted(a));
    if (picked.length && adjusted(pool[0]) < 20) break;
    const choice = pool.shift()!;
    picked.push(choice);
    counts[choice.theme!] = (counts[choice.theme!] || 0) + 1;
  }
  if (!picked.length) throw new Error("no fresh market headlines");
  const publicStories = picked.map((story) => {
    const image = httpsImage(story.image_url || "");
    return {
      title: story.title,
      link: story.link,
      source: story.source,
      pub: story.pub,
      published_at: story.published_at,
      desc: story.desc || "",
      category: CATEGORY[story.theme!] || "MARKETS",
      catalyst: LABEL[story.catalyst_key!] || "Markets",
      catalyst_key: story.catalyst_key,
      image_url: image,
      banner: image ? "og" as const : "generated" as const,
    };
  });
  const lead = picked[0];
  const calendarText = calendar.map((event) => event.title).filter(Boolean).join(", ") || "no USD high-impact release on the session date";
  const moveText = ["SPY", "QQQ", "GOLD", "WTI", "VIX", "NVDA"].filter((symbol) => moves[symbol]).map((symbol) => `${symbol} ${pct(moves, symbol) >= 0 ? "+" : ""}${pct(moves, symbol).toFixed(1)}%`).join(", ") || "session moves unavailable";
  return {
    stories: publicStories,
    updated_at: now.toISOString(),
    session_date: session,
    lead_catalyst: publicStories[0].catalyst,
    lead_catalyst_key: publicStories[0].catalyst_key,
    source: SOURCE,
    sources: SOURCE_LINKS,
    ranking: `Lead: ${lead.title} (${lead.source}). ${ (lead.reasons || []).join("; ")}. Session ${session}. Scores use recency, catalyst type, today's calendar (${calendarText}), and regular-session moves (${moveText}). Near-duplicate headlines are removed. Later stories in the same theme are discounted. Headline, summary, source and link are copied from the feed. The banner is the source og:image when the page publishes an https preview; otherwise the terminal draws a navy category card. Images are linked, not rehosted.`,
  };
}

async function getText(url: string, timeout = 12000): Promise<string> {
  const response = await fetch(url, {headers: {"user-agent": UA, "accept": "application/rss+xml, application/xml, text/xml, text/html, */*"}, signal: AbortSignal.timeout(timeout)});
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return await response.text();
}

async function fetchMoves(): Promise<Record<string, Move>> {
  const moves: Record<string, Move> = {};
  await Promise.all(MOVES.map(async ([label, symbol]) => {
    try {
      const body = JSON.parse(await getText(`${CHART}${encodeURIComponent(symbol)}?range=10d&interval=1d&includePrePost=false`, 10000));
      const closes = (body?.chart?.result?.[0]?.indicators?.quote?.[0]?.close || []).filter((value: unknown) => typeof value === "number");
      if (closes.length < 2 || !closes[closes.length - 2]) return;
      const last = closes[closes.length - 1] as number;
      const prev = closes[closes.length - 2] as number;
      moves[label] = {pct: (last - prev) / prev * 100, points: last - prev};
    } catch { /* A missing quote does not block the wires. */ }
  }));
  return moves;
}

async function attachImages(stories: {link: string; image_url: string | null; banner: "og" | "generated"}[]) {
  await Promise.all(stories.map(async (story) => {
    if (!story.link.startsWith("http")) return;
    try {
      const image = parseOgImage(await getText(story.link, 8000));
      if (image) {
        story.image_url = image;
        story.banner = "og";
      }
    } catch { /* Keep a generated card when the page has no preview. */ }
  }));
}

export async function collectHomeNews(now = new Date()) {
  const batches = await Promise.all(FEEDS.map(async ([url, source]) => {
    try { return parseFeed(await getText(url), source); } catch { return []; }
  }));
  let events: CalEvent[] = [];
  try {
    const body = JSON.parse(await getText(CALENDAR_URL));
    if (Array.isArray(body)) events = body;
  } catch { /* Calendar boost is optional. */ }
  const moves = await fetchMoves();
  const payload = rankHomeNews(batches.flat(), now, events, moves);
  await attachImages(payload.stories);
  return payload;
}

export function newsSnapshotRecord(payload: Awaited<ReturnType<typeof collectHomeNews>>, now: Date) {
  const iso = now.toISOString();
  const fresh = inSession(now) ? SESSION_MS : HOUR_MS;
  return {
    dataset_key: NEWS_DATASET,
    dataset_group: "content",
    data: payload,
    source: SOURCE,
    source_timestamp: payload.updated_at,
    fetched_at: iso,
    calculated_at: iso,
    expires_at: new Date(now.getTime() + fresh + 20 * 60 * 1000).toISOString(),
    logic_version: LOGIC_VERSION,
    freshness: inSession(now) ? "30m_ondemand" : "60m_ondemand",
    stale: false,
    fallback: false,
    status: "ok",
    error: null,
    updated_at: iso,
  };
}

export function newsLockRecord(now: Date) {
  const iso = now.toISOString();
  return {
    dataset_key: NEWS_LOCK,
    dataset_group: "content",
    data: {},
    source: "home news refresh lock",
    source_timestamp: iso,
    fetched_at: iso,
    calculated_at: iso,
    expires_at: new Date(now.getTime() + NEWS_LOCK_MS).toISOString(),
    logic_version: LOGIC_VERSION,
    freshness: "lock",
    stale: false,
    fallback: false,
    status: "ok",
    error: null,
    updated_at: iso,
  };
}

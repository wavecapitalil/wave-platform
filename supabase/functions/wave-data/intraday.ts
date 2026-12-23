// Bounded universe for the dashboard. No client supplied URL, provider or interval.
const listed = new Set(["SPY", "QQQ", "NVDA", "MSFT", "META", "AMD", "NFLX", "TLT", "FXE"]);
const cryptoUsd = new Set(["BTC-USD", "ETH-USD", "SOL-USD", "XRP-USD"]);
const supported = new Set([...listed, ...cryptoUsd, "^VIX", "^TNX", "CL=F", "GC=F", "DX-Y.NYB"]);
const positive = (x: any): x is number => Number.isFinite(x) && x > 0;
type Bar = { time: number; close: number; open: number | null; high: number | null; low: number | null };
type Series = {
  symbol: string;
  points: Bar[];
  previous: number | null;
  source: string;
  session: string;
  date: string;
  interval: number;
  as_of: number;
};
const dateAt = (time: number, zone: string) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(time * 1000);
function bar(time: number, open: any, high: any, low: any, close: number): Bar {
  const ok =
    positive(open) &&
    positive(high) &&
    positive(low) &&
    low <= Math.min(open, close) &&
    high >= Math.max(open, close);
  return { time, open: ok ? open : null, high: ok ? high : null, low: ok ? low : null, close };
}
export function parseSession(symbol: string, d: any, now = Date.now()): Series {
  const result = d?.chart?.result?.[0],
    meta = result?.meta,
    q = result?.indicators?.quote?.[0];
  const ts = result?.timestamp;
  if (
    !supported.has(symbol) ||
    meta?.symbol !== symbol ||
    meta?.dataGranularity !== "1m" ||
    !Array.isArray(ts) ||
    !q ||
    (meta.currency !== "USD" && !["^VIX", "^TNX", "DX-Y.NYB"].includes(symbol))
  )
    throw Error("Unexpected chart");
  const points: Bar[] = [];
  for (let j = 0; j < ts.length; j++) {
    const t = ts[j],
      c = q.close?.[j];
    if (!Number.isSafeInteger(t) || t <= 0 || t * 1000 > now + 5000 || !positive(c)) continue;
    const last = points.at(-1);
    if (last && t < last.time) throw Error("Out of order");
    if (last && Math.floor(last.time / 60) === Math.floor(t / 60)) {
      if (last.open != null) {
        points[points.length - 1] = bar(
          t,
          last.open,
          Math.max(last.high!, q.high?.[j] || c, c),
          Math.min(last.low!, q.low?.[j] || c, c),
          c,
        );
        continue;
      }
      points.pop();
    }
    points.push(bar(t, q.open?.[j], q.high?.[j], q.low?.[j], c));
  }
  const end = points.at(-1);
  if (!end || now - end.time * 1000 > 7 * 86400000) throw Error("No recent observations");
  const zone = meta.exchangeTimezoneName || "America/New_York",
    date = dateAt(end.time, zone);
  const regular = meta.currentTradingPeriod?.regular;
  const equity = listed.has(symbol);
  const pre = equity && end.time < regular?.start && end.time >= meta.currentTradingPeriod?.pre?.start;
  const post = equity && end.time >= regular?.end;
  const prior =
    pre && meta.regularMarketTime < regular.start
      ? meta.regularMarketPrice
      : (meta.previousClose ?? meta.chartPreviousClose);
  const session = pre ? "pre" : post ? "post" : equity ? "regular" : "continuous";
  return {
    symbol,
    points,
    previous: positive(prior) ? prior : null,
    source: "Yahoo Finance",
    date,
    session,
    interval: 60,
    as_of: end.time,
  };
}
async function read(url: string) {
  const response = await fetch(url, {
    headers: { "user-agent": "Mozilla/5.0 Wave Capital", accept: "application/json" },
    signal: AbortSignal.timeout(6500),
  });
  if (!response.ok) throw Error("Price provider unavailable");
  return response.json();
}
const coinHistory = new Map<string, { until: number; points: Bar[] }>();
async function coin(symbol: string): Promise<Series> {
  const url = "https://api.exchange.coinbase.com/products/" + symbol;
  const now = Date.now(),
    midnight = new Date(now).setUTCHours(0, 0, 0, 0);
  const cached = coinHistory.get(symbol);
  const candles = async () => {
    if (cached && now < cached.until) return cached.points;
    const params = new URLSearchParams({
      granularity: "300",
      start: new Date(midnight).toISOString(),
      end: new Date(now).toISOString(),
    });
    const rows = await read(url + "/candles?" + params);
    const points: Bar[] = rows
      .filter(
        (x: any) =>
          Number.isSafeInteger(x[0]) && x[0] * 1000 >= midnight && x[0] * 1000 <= now && positive(x[4]),
      )
      .map((x: any) => bar(x[0], x[3], x[2], x[1], x[4]))
      .sort((a: Bar, b: Bar) => a.time - b.time);
    if (!points.length) throw Error("No candles");
    coinHistory.set(symbol, {
      points,
      until: Math.min(midnight + 86400000, (Math.floor(now / 300000) + 1) * 300000),
    });
    return points;
  };
  const [history, tick] = await Promise.all([candles(), read(url + "/ticker")]);
  const price = Number(tick.price),
    time = Math.floor(Date.parse(tick.time) / 1000);
  if (
    !positive(price) ||
    !positive(time) ||
    time * 1000 < midnight ||
    time * 1000 > Date.now() + 5000 ||
    time < history.at(-1)!.time
  )
    throw Error("Invalid trade");
  const points = history.slice(),
    latest = points.at(-1)!;
  if (Math.floor(latest.time / 300) === Math.floor(time / 300)) {
    points[points.length - 1] = bar(
      latest.time,
      latest.open,
      Math.max(latest.high!, price),
      Math.min(latest.low!, price),
      price,
    );
  } else points.push(bar(Math.floor(time / 300) * 300, null, null, null, price));
  return {
    symbol,
    points,
    previous: points[0].time * 1000 === midnight ? points[0].open : null,
    source: "Coinbase Exchange",
    date: dateAt(time, "UTC"),
    session: "crypto",
    interval: 300,
    as_of: time,
  };
}
async function fetchSession(symbol: string) {
  if (cryptoUsd.has(symbol))
    try {
      return await coin(symbol);
    } catch {
      /* Keep one provider per series. */
    }
  const url =
    "https://query1.finance.yahoo.com/v8/finance/chart/" +
    encodeURIComponent(symbol) +
    "?interval=1m&range=1d&includePrePost=" +
    listed.has(symbol);
  const response = await read(url);
  // Thinly traded ETFs may have no prints before the opening bell. Keep the
  // last actual session with its original date, never a synthetic live bar.
  const chart = response?.chart?.result?.[0];
  if (listed.has(symbol) && !chart?.indicators?.quote?.[0]?.close?.some(positive)) {
    return parseSession(symbol, await read(url.replace("includePrePost=true", "includePrePost=false")));
  }
  return parseSession(symbol, response);
}
// Cache and coalesce per instrument, never per permutation of a browser watchlist.
const cache = new Map<string, { until: number; value: Series | null }>();
const inflight = new Map<string, Promise<Series | null>>();
async function series(symbol: string) {
  const old = cache.get(symbol);
  if (old && Date.now() < old.until) return old.value;
  if (inflight.has(symbol)) return inflight.get(symbol)!;
  const request = fetchSession(symbol)
    .then((value) => {
      cache.set(symbol, { until: Date.now() + 15000, value });
      return value;
    })
    .catch(() => {
      cache.set(symbol, { until: Date.now() + 30000, value: null });
      return null;
    })
    .finally(() => inflight.delete(symbol));
  inflight.set(symbol, request);
  return request;
}
export async function intradayResponse(url: URL, reply: any) {
  const symbols = [...new Set((url.searchParams.get("symbols") || "").toUpperCase().split(","))];
  if (symbols.length > supported.size || symbols.some((s) => !supported.has(s)))
    return reply({ error: "Unsupported dashboard symbol" }, 400);
  const full = symbols[0],
    items: any[] = [];
  let next = 0;
  const worker = async () => {
    while (next < symbols.length) {
      const symbol = symbols[next++],
        s = await series(symbol);
      if (!s) {
        items.push({ symbol, unavailable: true });
        continue;
      }
      if (symbol === full) {
        items.push(s);
        continue;
      }
      const stride = Math.max(1, Math.ceil(s.points.length / 64));
      const samples = s.points
        .filter((_, i) => i % stride === 0 || i === s.points.length - 1)
        .map((p) => p.close);
      items.push({ ...s, points: undefined, samples });
    }
  };
  await Promise.all(Array.from({ length: Math.min(5, symbols.length) }, worker));
  return reply({ items, as_of: Date.now() }, 200, { "cache-control": "no-store" });
}

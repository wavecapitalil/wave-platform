import { SECTORS, SECTOR_DATASET, previousTradingDay } from "./sector-pulse.ts";

type Snapshot = (key: string) => Promise<any>;
type Json = (value: unknown, status?: number, headers?: Record<string, string>) => Response;
type Direction = "up" | "down" | "flat";
type Quote = { symbol: string; meta: { regularMarketPrice?: number; regularMarketTime?: number };
  timestamp: number[]; indicators: { quote: {close: (number | null)[]}[] } };
const ny = new Intl.DateTimeFormat("en-CA", {timeZone:"America/New_York", year:"numeric", month:"2-digit", day:"2-digit"});
const day = (seconds: number) => ny.format(new Date(seconds * 1000));
const canonical = new Map([["GOOG","GOOGL"], ["FOX","FOXA"], ["NWS","NWSA"]]);

export function tally(members: string[], session: string, quotes: Quote[]) {
  const previous = previousTradingDay(session);
  const companies = new Map<string, string[]>();
  for (const symbol of new Set(members)) {
    const key = canonical.get(symbol) ?? symbol;
    const group = companies.get(key) ?? [];
    if (symbol === key) group.unshift(symbol);
    else group.push(symbol);
    companies.set(key, group);
  }
  const moves = new Map<string, Direction>();
  for (const row of quotes) {
    const price = row?.meta?.regularMarketPrice;
    const ts = row?.meta?.regularMarketTime;
    if (!ts || !price || price <= 0 || !Number.isFinite(price) || day(ts) !== session) continue;
    const i = row.timestamp?.findIndex(t => day(t) === previous);
    const prior = row.indicators?.quote?.[0]?.close?.[i];
    if (!prior || prior <= 0 || !Number.isFinite(prior)) continue;
    // US equities are compared at cent precision to avoid float artefacts at an unchanged close.
    const delta = Math.round(price * 100) - Math.round(prior * 100);
    moves.set(row.symbol, delta > 0 ? "up" : delta < 0 ? "down" : "flat");
  }
  const counts = {up:0, down:0, flat:0, missing:0, total:companies.size};
  for (const group of companies.values()) {
    const direction = group.map(s => moves.get(s)).find(Boolean);
    counts[direction ?? "missing"]++;
  }
  return {session, previous_session:previous, ...counts};
}

async function batch(symbols: string[]): Promise<Quote[]> {
  const url = new URL("https://query1.finance.yahoo.com/v7/finance/spark");
  url.search = new URLSearchParams({symbols:symbols.join(","), range:"5d", interval:"1d"}).toString();
  const res = await fetch(url, {signal:AbortSignal.timeout(8500),headers:{"user-agent":"Wave Capital Terminal",accept:"application/json"}});
  if (!res.ok) throw new Error("price provider unavailable");
  const data = await res.json();
  return (data.spark?.result ?? []).flatMap((item: any) => {
    const q = item?.response?.[0];
    return q && q.meta?.symbol === item.symbol ? [{...q, symbol:item.symbol}] : [];
  });
}

async function collect(fund: string, snapshot: Snapshot) {
  const [pulse, row] = await Promise.all([snapshot(SECTOR_DATASET),snapshot("api:/api/sector-universe?sector="+fund)]);
  const session = pulse?.data?.session;
  const u = row?.data?.payload ?? row?.data;
  const valid = /^\d{4}-\d\d-\d\d$/;
  if (!valid.test(session) || !valid.test(u?.as_of) || u.fund !== fund ||
      Math.abs(Date.parse(session)-Date.parse(u.as_of)) > 7*86400000 ||
      !Array.isArray(u.members) || !u.members.length || u.members.length > 160 ||
      !u.members.every((s: unknown) => typeof s==="string" && /^[A-Z0-9.-]{1,12}$/.test(s))) {
    throw new Error("unavailable sector");
  }
  const jobs: Promise<Quote[]>[] = [];
  for (let i=0;i<u.members.length;i+=20) jobs.push(batch(u.members.slice(i,i+20)).catch(()=>[]));
  const result = tally(u.members,session,(await Promise.all(jobs)).flat());
  if (result.missing === result.total) throw new Error("no comparable quotes");
  return {fund, as_of:u.as_of, ...result, fetched_at:new Date().toISOString()};
}

// Coalesce concurrent reads, one bounded entry per supported sector.
const cache = new Map<string, {until:number; pending:ReturnType<typeof collect>}>();
export async function sectorBreadth(url: URL, snapshot: Snapshot, json: Json) {
  const fund = (url.searchParams.get("sector") || "").toUpperCase();
  if (!SECTORS.some(([s])=>s===fund)) return json({error:"unknown sector"},400);
  const session = url.searchParams.get("session");
  let entry = cache.get(fund);
  if (!entry || entry.until < Date.now()) {
    entry = {until:Date.now()+300000, pending:collect(fund,snapshot)};
    cache.set(fund,entry);
  }
  try {
    const result = await entry.pending;
    if (session && result.session !== session) {
      if (session > result.session && session === day(Date.now()/1000)) cache.delete(fund);
      return json({error:"session changed"},409);
    }
    if (result.missing) entry.until = Math.min(entry.until,Date.now()+60000);
    return json(result,200,{"cache-control":"public, max-age=45"});
  } catch {
    entry.until = Math.min(entry.until,Date.now()+15000);
    return json({error:"sector prices unavailable"},503,{"cache-control":"no-store"});
  }
}

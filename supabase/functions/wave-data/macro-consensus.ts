// Frozen biquote.io forecasts. The scheduled Python job writes macro-consensus.json.
// This module attaches those rows and, when the file is stale, refetches the same feed.
import map from "./biquote-map.json" with { type: "json" };
import fileSnapshot from "./macro-consensus.json" with { type: "json" };

const SCALES: Record<string, number> = {none: 1, thousands: 1000, millions: 1_000_000, billions: 1_000_000_000};
const LIVE = "biquote pre-release capture";
const BACKFILL = "biquote history backfill";
const STALE_MS = 35 * 60 * 1000;
type Row = Record<string, any>;
let memory: {at: number; snapshot: Row} | null = null;

export function iso(ms: number) {
  return new Date(ms).toISOString().replace(/\.\d{3}Z$/, (m) => m).replace(/(\.\d{3})\d+Z$/, "$1Z");
}
function parseMs(stamp: unknown) {
  const ms = typeof stamp === "string" ? Date.parse(stamp) : NaN;
  return Number.isFinite(ms) ? ms : null;
}
function periodOf(raw: unknown) {
  const day = String(raw || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const [year, month, date] = day.split("-").map(Number);
  const found = new Date(Date.UTC(year, month - 1, date));
  return found.getUTCFullYear() === year && found.getUTCMonth() === month - 1 && found.getUTCDate() === date ? day : null;
}
function periodOk(period: string, frequency: string) {
  const month = Number(period.slice(5, 7)), day = Number(period.slice(8, 10));
  if (frequency === "weekly") return true;
  if (day !== 1) return false;
  if (frequency === "quarterly") return [1, 4, 7, 10].includes(month);
  return frequency === "monthly";
}
function scaled(forecast: unknown, spec: Row) {
  if (typeof forecast !== "number" || !Number.isFinite(forecast)) return null;
  const multiplier = spec.multiplier || "none";
  const scale = SCALES[multiplier];
  if (!scale || !spec.target_scale) return null;
  const value = forecast * scale / spec.target_scale;
  if (!Number.isFinite(value)) return null;
  const rounded = Math.round(value * 1e6) / 1e6;
  return Math.abs(rounded - Math.round(rounded)) < 1e-6 ? Math.round(rounded) : rounded;
}
export function acceptRow(raw: Row, spec: Row) {
  const multiplier = raw?.multiplier || "none";
  if (raw?.countryCode !== "US" || raw?.importance !== "high") return null;
  if (raw?.eventId !== spec.event_id || raw?.name !== spec.name) return null;
  if (raw?.unit !== spec.unit || multiplier !== spec.multiplier) return null;
  const period = periodOf(raw?.period);
  const release = parseMs(raw?.time);
  if (!period || !periodOk(period, spec.frequency) || release == null) return null;
  const value = scaled(raw?.forecast, spec);
  if (value == null) return null;
  return {series: spec.series, event_id: spec.event_id, name: spec.name, period, release_time: new Date(release).toISOString().replace(".000Z", "Z"), value, unit: spec.series_unit, sa: spec.sa, forecast_raw: raw.forecast, multiplier};
}
export function prepare(rows: Row[]) {
  const grouped = new Map<string, Row>();
  for (const row of rows) {
    const release = new Date(parseMs(row.release_time) || 0).toISOString().replace(".000Z", "Z");
    const key = `${row.series}|${row.period}|${release}`;
    const previous = grouped.get(key);
    if (previous && previous.value !== row.value) grouped.set(key, {ambiguous: true});
    else if (!previous) grouped.set(key, {...row, release_time: release});
  }
  return [...grouped.values()].filter((row) => !row.ambiguous);
}
export function mergeRecords(existing: Row[], incoming: Row[], now: number) {
  const kept = new Map<string, Row>();
  for (const row of existing || []) {
    if (row?.access_verified !== true || parseMs(row.captured_at) == null) continue;
    const release = parseMs(row.release_time);
    if (release == null) continue;
    kept.set(`${row.series}|${row.period}|${new Date(release).toISOString().replace(".000Z", "Z")}`, row);
  }
  for (const row of prepare(incoming)) {
    const key = `${row.series}|${row.period}|${row.release_time}`;
    const previous = kept.get(key);
    const release = parseMs(row.release_time)!;
    const captured = previous ? parseMs(previous.captured_at) : null;
    if (previous && captured != null && captured < release && now >= release) continue;
    if (now < release) {
      if (previous?.provenance === LIVE && previous.value === row.value) continue;
      kept.set(key, {...row, source: "https://biquote.io/api/calendar", captured_at: new Date(now).toISOString(), access_verified: true, provenance: LIVE});
      continue;
    }
    if (previous?.provenance === BACKFILL && previous.value === row.value) continue;
    kept.set(key, {...row, source: `https://biquote.io/api/calendar/${encodeURIComponent(row.event_id)}/history`, captured_at: new Date(release - 3_600_000).toISOString(), access_verified: true, provenance: BACKFILL});
  }
  return [...kept.values()].sort((a, b) => `${a.series}|${a.release_time}|${a.period}`.localeCompare(`${b.series}|${b.release_time}|${b.period}`));
}
function snapshot() {
  return memory && Date.now() - memory.at < STALE_MS ? memory.snapshot : fileSnapshot as Row;
}
export function currentRecords() {
  return Array.isArray(snapshot().records) ? snapshot().records : [];
}
function consensusOf(record: Row) {
  return {value: record.value, unit: record.unit, sa: record.sa, period: record.period, source: record.source, captured_at: record.captured_at, access_verified: true, provenance: record.provenance, event_id: record.event_id};
}
function matches(record: Row, series: Row, period: string, release: string, now: number) {
  const releaseMs = parseMs(release), captured = parseMs(record.captured_at);
  return record.series === series.id && record.period === period && record.access_verified === true && record.unit === series.unit && record.sa === series.sa && typeof record.value === "number" && Number.isFinite(record.value) && typeof record.source === "string" && record.source.startsWith("https://") && releaseMs != null && captured != null && captured < releaseMs && captured <= now && Math.abs(releaseMs - (parseMs(record.release_time) || 0)) < 1000;
}
export function applyConsensus(catalogue: Row, now = Date.now(), records = currentRecords()) {
  const series = (catalogue.series || []).map((item: Row) => {
    const releases = (item.releases || []).map((release: Row) => ({...release, consensus: release.consensus || records.map((record: Row) => matches(record, item, release.period, release.released_at, now) ? consensusOf(record) : null).find(Boolean) || null}));
    const periods = new Set([
      ...releases.map((release: Row) => release.period),
      ...(item.calendar || []).map((release: Row) => release.period),
    ]);
    const calendar = (item.calendar || []).map((release: Row) => ({...release, consensus: release.consensus || records.map((record: Row) => matches(record, item, release.period, release.scheduled_at, now) ? consensusOf(record) : null).find(Boolean) || null}));
    // Extra prints are listed only for indicators that have no official release or calendar row.
    // Adding another vintage beside an official row crowds the comparison axis.
    if (!releases.length && !(item.calendar || []).length) {
      for (const record of records) {
        if (record.series !== item.id || periods.has(record.period) || !matches(record, item, record.period, record.release_time, now)) continue;
        periods.add(record.period);
        calendar.push({id: `${item.id}:biquote:${record.period}:${record.release_time}`, period: record.period, scheduled_at: record.release_time, source: record.source, verified_at: record.captured_at, time_zone: "America/New_York", consensus: consensusOf(record), actual: null});
      }
    }
    calendar.sort((a: Row, b: Row) => String(a.scheduled_at).localeCompare(String(b.scheduled_at)));
    return {...item, releases, calendar};
  });
  return {...catalogue, automation: "consensus_snapshot", release_ingestion: "manual", consensus_generated_at: snapshot().generated_at || null, series};
}
async function readJson(url: string, fetcher: typeof fetch) {
  const response = await fetcher(url, {signal: AbortSignal.timeout(12000)});
  if (!response.ok) throw new Error("biquote HTTP " + response.status);
  const payload = await response.json();
  return Array.isArray(payload) ? payload : [];
}
export async function refreshConsensusIfStale(fetcher = fetch, now = Date.now()) {
  const generated = parseMs((fileSnapshot as Row).generated_at) || 0;
  if (memory && now - memory.at < STALE_MS) return memory.snapshot;
  if (now - generated < STALE_MS) return fileSnapshot;
  try {
    const mapping = map as Row;
    const start = new Date(now - 160 * 86400000).toISOString().slice(0, 10);
    const end = new Date(now + 60 * 86400000).toISOString().slice(0, 10);
    const payload = await readJson(`${mapping.endpoint}?countries=US&importance=high&from=${start}&to=${end}`, fetcher);
    for (const spec of mapping.indicators) {
      payload.push(...await readJson(mapping.history.replace("{eventId}", encodeURIComponent(spec.event_id)), fetcher));
    }
    const specs = new Map(mapping.indicators.map((spec: Row) => [spec.event_id, spec]));
    const incoming = payload.flatMap((raw: Row) => {
      const spec = specs.get(raw?.eventId);
      const accepted = spec ? acceptRow(raw, spec) : null;
      return accepted ? [accepted] : [];
    });
    const next = {...(fileSnapshot as Row), generated_at: new Date(now).toISOString(), records: mergeRecords((fileSnapshot as Row).records || [], incoming, now)};
    memory = {at: now, snapshot: next};
    return next;
  } catch {
    return fileSnapshot;
  }
}

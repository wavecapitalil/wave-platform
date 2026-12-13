"""Freeze US high-importance biquote.io forecasts for the macro dashboard.

The calendar is public JSON. `countries=US` and `importance=high` are the filters
that actually narrow the feed. `from` and `to` are accepted but the provider
still returns only a short window. History is a handful of recent prints, not
a full archive. No API key and no rate-limit headers were published.

A forecast captured before its release time is kept forever. A later change to
that same print is ignored. Prints we only see after release are stored as
history backfill and labeled that way.
"""
from __future__ import annotations

import json
import math
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MAP_PATH = ROOT / "supabase/functions/wave-data/biquote-map.json"
SNAPSHOT_PATH = ROOT / "supabase/functions/wave-data/macro-consensus.json"
PUBLIC_SNAPSHOT = ROOT / "apps/terminal/public/data/macro-consensus.json"
SCALES = {"none": 1, "thousands": 1000, "millions": 1_000_000, "billions": 1_000_000_000}
LIVE = "biquote pre-release capture"
BACKFILL = "biquote history backfill"


def load_map(path=MAP_PATH):
    return json.loads(Path(path).read_text())


def iso(ms):
    return datetime.fromtimestamp(ms / 1000, timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.") + f"{int(ms) % 1000:03d}Z"


def parse_ms(stamp):
    if not isinstance(stamp, str) or not stamp:
        return None
    try:
        return datetime.fromisoformat(stamp.replace("Z", "+00:00")).timestamp() * 1000
    except ValueError:
        return None


def period_of(raw):
    text = str(raw or "")
    day = text[:10]
    if len(day) != 10:
        return None
    try:
        found = datetime.strptime(day, "%Y-%m-%d")
    except ValueError:
        return None
    return found.strftime("%Y-%m-%d")


def period_ok(period, frequency):
    month, day = int(period[5:7]), int(period[8:10])
    if frequency == "weekly":
        return True
    if day != 1:
        return False
    if frequency == "quarterly":
        return month in (1, 4, 7, 10)
    return frequency == "monthly"


def scaled(forecast, spec):
    if isinstance(forecast, bool) or not isinstance(forecast, (int, float)) or not math.isfinite(forecast):
        return None
    multiplier = spec.get("multiplier") or "none"
    if multiplier not in SCALES or not spec.get("target_scale"):
        return None
    value = float(forecast) * SCALES[multiplier] / spec["target_scale"]
    if not math.isfinite(value):
        return None
    rounded = round(value, 6)
    if abs(rounded - round(rounded)) < 1e-6:
        return int(round(rounded))
    return rounded


def accept_row(raw, spec):
    if not isinstance(raw, dict):
        return None
    multiplier = raw.get("multiplier") or "none"
    if raw.get("countryCode") != "US" or raw.get("importance") != "high":
        return None
    if raw.get("eventId") != spec["event_id"] or raw.get("name") != spec["name"]:
        return None
    if raw.get("unit") != spec["unit"] or multiplier != spec["multiplier"]:
        return None
    period = period_of(raw.get("period"))
    release = raw.get("time")
    if not period or not period_ok(period, spec["frequency"]) or parse_ms(release) is None:
        return None
    value = scaled(raw.get("forecast"), spec)
    if value is None:
        return None
    return {
        "series": spec["series"],
        "event_id": spec["event_id"],
        "name": spec["name"],
        "period": period,
        "release_time": datetime.fromtimestamp(parse_ms(release) / 1000, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ") if parse_ms(release) % 1000 == 0 else iso(parse_ms(release)),
        "value": value,
        "unit": spec["series_unit"],
        "sa": spec["sa"],
        "forecast_raw": raw.get("forecast"),
        "multiplier": multiplier,
    }


def normalize_release(stamp):
    ms = parse_ms(stamp)
    if ms is None:
        return stamp
    if ms % 1000 == 0:
        return datetime.fromtimestamp(ms / 1000, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    return iso(ms)


def prepare(rows):
    grouped = {}
    for row in rows:
        key = (row["series"], row["period"], normalize_release(row["release_time"]))
        row = {**row, "release_time": key[2]}
        previous = grouped.get(key)
        if previous and previous.get("value") != row["value"]:
            grouped[key] = {"ambiguous": True}
        elif not previous:
            grouped[key] = row
    return [row for row in grouped.values() if not row.get("ambiguous")]


def merge_records(existing, incoming, now_ms):
    kept = {}
    for row in existing or []:
        key = (row.get("series"), row.get("period"), normalize_release(row.get("release_time")))
        if row.get("access_verified") is True and parse_ms(row.get("captured_at")) is not None:
            kept[key] = row
    for row in prepare(incoming):
        key = (row["series"], row["period"], row["release_time"])
        previous = kept.get(key)
        release_ms = parse_ms(row["release_time"])
        captured_ms = parse_ms(previous.get("captured_at")) if previous else None
        if previous and captured_ms is not None and captured_ms < release_ms and now_ms >= release_ms:
            continue
        if now_ms < release_ms:
            if previous and previous.get("provenance") == LIVE and previous.get("value") == row["value"]:
                continue
            kept[key] = {
                **row,
                "source": "https://biquote.io/api/calendar",
                "captured_at": iso(now_ms),
                "access_verified": True,
                "provenance": LIVE,
            }
            continue
        if previous and previous.get("provenance") == BACKFILL and previous.get("value") == row["value"]:
            continue
        kept[key] = {
            **row,
            "source": "https://biquote.io/api/calendar/" + urllib.parse.quote(row["event_id"], safe="") + "/history",
            "captured_at": iso(release_ms - 3_600_000),
            "access_verified": True,
            "provenance": BACKFILL,
        }
    return sorted(kept.values(), key=lambda row: (row["series"], row["release_time"], row["period"]))


def rows_from(payload, mapping):
    specs = {item["event_id"]: item for item in mapping["indicators"]}
    found = []
    for raw in payload or []:
        spec = specs.get(raw.get("eventId")) if isinstance(raw, dict) else None
        if not spec:
            continue
        accepted = accept_row(raw, spec)
        if accepted:
            found.append(accepted)
    return found


def unmapped_names(payload, mapping):
    known = {item["name"] for item in mapping["indicators"]}
    names = set()
    for raw in payload or []:
        if not isinstance(raw, dict):
            continue
        if raw.get("countryCode") == "US" and raw.get("importance") == "high" and raw.get("name") not in known:
            names.add(raw["name"])
    return sorted(names)


def fetch_json(url, opener=urllib.request.urlopen):
    request = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "wave-platform-biquote"})
    with opener(request, timeout=30) as response:
        return json.loads(response.read().decode())


def collect(mapping, now=None, opener=urllib.request.urlopen, full=False):
    now = now or datetime.now(timezone.utc)
    start = (now - timedelta(days=400 if full else 160)).strftime("%Y-%m-%d")
    end = (now + timedelta(days=60)).strftime("%Y-%m-%d")
    calendar = fetch_json(mapping["endpoint"] + f"?countries=US&importance=high&from={start}&to={end}", opener)
    payload = list(calendar if isinstance(calendar, list) else [])
    for spec in mapping["indicators"]:
        time.sleep(0.15)
        history_url = mapping["history"].replace("{eventId}", urllib.parse.quote(spec["event_id"], safe=""))
        history = fetch_json(history_url, opener)
        if isinstance(history, list):
            payload.extend(history)
    return payload


def build_snapshot(existing, payload, mapping, now_ms):
    incoming = rows_from(payload, mapping)
    return {
        "generated_at": iso(now_ms),
        "provider": "biquote.io",
        "source": "https://biquote.io/api/calendar",
        "filter": mapping["filter"],
        "freeze": "The last numeric forecast stored before release_time is kept. Later forecasts for that print are ignored.",
        "gaps": mapping.get("gaps", {}),
        "unmapped_high_events": unmapped_names(payload, mapping),
        "records": merge_records(existing.get("records") if isinstance(existing, dict) else [], incoming, now_ms),
    }


def same_records(left, right):
    def canon(snapshot):
        rows = []
        for row in (snapshot or {}).get("records") or []:
            rows.append((row.get("series"), row.get("period"), row.get("release_time"), row.get("value"), row.get("provenance"), row.get("captured_at")))
        return (tuple(rows), tuple((snapshot or {}).get("unmapped_high_events") or []))
    return canon(left) == canon(right)


def main():
    mapping = load_map()
    existing = json.loads(SNAPSHOT_PATH.read_text()) if SNAPSHOT_PATH.exists() else {"records": []}
    now_ms = datetime.now(timezone.utc).timestamp() * 1000
    snapshot = build_snapshot(existing, collect(mapping, full="--full" in __import__("sys").argv), mapping, now_ms)
    if same_records(existing, snapshot):
        if not PUBLIC_SNAPSHOT.exists() and SNAPSHOT_PATH.exists():
            PUBLIC_SNAPSHOT.parent.mkdir(parents=True, exist_ok=True)
            PUBLIC_SNAPSHOT.write_text(SNAPSHOT_PATH.read_text())
            print(f"copied {len(snapshot['records'])} unchanged consensus rows for the site")
            return
        print(f"unchanged {len(snapshot['records'])} consensus rows")
        return
    text = json.dumps(snapshot, indent=2) + "\n"
    SNAPSHOT_PATH.write_text(text)
    PUBLIC_SNAPSHOT.parent.mkdir(parents=True, exist_ok=True)
    PUBLIC_SNAPSHOT.write_text(text)
    print(f"wrote {len(snapshot['records'])} consensus rows, {len(snapshot['unmapped_high_events'])} unmapped names")


if __name__ == "__main__":
    main()

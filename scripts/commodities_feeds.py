#!/usr/bin/env python3
"""Refresh COMEX gold COT and FINRA margin debt snapshots.

Weekly COT: Disaggregated Futures Only, COMEX Gold, CFTC code 088691.
Monthly margin: FINRA debit balances workbook.

--if-stale skips a feed whose snapshot already covers the latest expected report.
--force fetches both. --self-test checks the release calendar and does not use the network.
"""
from __future__ import annotations

import json
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from datetime import datetime, time as dtime, timedelta
from io import BytesIO
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "apps" / "terminal" / "public" / "data" / "commodities"
COT_PATH = OUT_DIR / "comex-gold-cot.json"
FINRA_PATH = OUT_DIR / "finra-margin.json"
NY = ZoneInfo("America/New_York")
UA = "WaveCapital/commodities-feed"
COT_URL = "https://publicreporting.cftc.gov/resource/72hh-3qpy.json"
FINRA_XLSX = "https://www.finra.org/sites/default/files/2021-03/margin-statistics.xlsx"
FINRA_PAGE = "https://www.finra.org/rules-guidance/key-topics/margin-accounts/margin-statistics"
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}


def expected_cot_tuesday(now: datetime) -> datetime.date:
    """Tuesday report date whose Friday 15:30 ET release is already due."""
    now = now.astimezone(NY)
    tuesday = now.date() - timedelta(days=(now.weekday() - 1) % 7)
    release = datetime.combine(tuesday + timedelta(days=3), dtime(15, 30), NY)
    if now < release:
        tuesday -= timedelta(days=7)
    return tuesday


def _get(url: str, attempts: int = 4) -> bytes:
    delay = 5
    last = None
    for i in range(attempts):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=90) as res:
                return res.read()
        except Exception as exc:  # noqa: BLE001 - retry the public feed
            last = exc
            if i == attempts - 1:
                break
            time.sleep(delay)
            delay *= 2
    raise RuntimeError(f"fetch failed: {url}") from last


def _dump(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def _read(path: Path) -> dict | None:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None


def fetch_cot() -> dict:
    rows = []
    offset = 0
    while True:
        query = urllib.parse.urlencode({
            "$select": "report_date_as_yyyy_mm_dd,open_interest_all,m_money_positions_long_all,m_money_positions_short_all,contract_market_name,cftc_contract_market_code",
            "$where": "cftc_contract_market_code='088691'",
            "$order": "report_date_as_yyyy_mm_dd",
            "$limit": "1000",
            "$offset": str(offset),
        })
        batch = json.loads(_get(COT_URL + "?" + query).decode("utf-8"))
        if not isinstance(batch, list):
            raise RuntimeError("CFTC response was not a list")
        rows.extend(batch)
        if len(batch) < 1000:
            break
        offset += 1000
    parsed = []
    seen = set()
    for row in rows:
        if row.get("cftc_contract_market_code") != "088691":
            continue
        date = str(row["report_date_as_yyyy_mm_dd"])[:10]
        if date in seen:
            raise RuntimeError(f"duplicate COT report date {date}")
        seen.add(date)
        long = int(row["m_money_positions_long_all"])
        short = int(row["m_money_positions_short_all"])
        parsed.append({
            "date": date,
            "openInterest": int(row["open_interest_all"]),
            "mmLong": long,
            "mmShort": short,
            "mmNet": long - short,
        })
    parsed.sort(key=lambda r: r["date"])
    if len(parsed) < 260:
        raise RuntimeError(f"COT series too short: {len(parsed)}")
    return {
        "schemaVersion": 1,
        "source": "CFTC Commitments of Traders",
        "report": "Disaggregated Futures Only",
        "market": "COMEX Gold",
        "code": "088691",
        "sourceUrl": COT_URL + "?cftc_contract_market_code=088691",
        "reportUrl": "https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm",
        "asOf": parsed[-1]["date"],
        "rows": parsed,
    }


def fetch_finra() -> dict:
    book = zipfile.ZipFile(BytesIO(_get(FINRA_XLSX)))
    root = ET.fromstring(book.read("xl/worksheets/sheet1.xml"))
    parsed = []
    for row in root.findall("m:sheetData/m:row", NS):
        cells = {}
        for cell in row.findall("m:c", NS):
            ref = cell.get("r") or ""
            col = "".join(ch for ch in ref if ch.isalpha())
            text = cell.find("m:is/m:t", NS)
            value = cell.find("m:v", NS)
            cells[col] = (text.text if text is not None and text.text else (value.text if value is not None else ""))
        month = cells.get("A") or ""
        debit = cells.get("B") or ""
        if not month or month == "Year-Month" or not debit:
            continue
        if len(month) != 7 or month[4] != "-":
            raise RuntimeError(f"unexpected FINRA month {month}")
        parsed.append({"month": month, "debitMillions": int(float(debit))})
    parsed.sort(key=lambda r: r["month"])
    if len(parsed) < 240:
        raise RuntimeError(f"FINRA series too short: {len(parsed)}")
    months = [r["month"] for r in parsed]
    if len(months) != len(set(months)):
        raise RuntimeError("duplicate FINRA month")
    return {
        "schemaVersion": 1,
        "source": "FINRA margin statistics",
        "series": "Debit balances in customers' securities margin accounts",
        "unit": "USD millions",
        "sourceUrl": FINRA_PAGE,
        "fileUrl": FINRA_XLSX,
        "asOf": parsed[-1]["month"],
        "rows": parsed,
    }


def _cot_stale(now: datetime) -> bool:
    current = _read(COT_PATH)
    if not current or not current.get("asOf"):
        return True
    return current["asOf"] < expected_cot_tuesday(now).isoformat()


def _finra_stale(now: datetime) -> bool:
    """Refresh once the previous month should be published, and again later in the month."""
    current = _read(FINRA_PATH)
    if not current or not current.get("asOf"):
        return True
    local = now.astimezone(NY)
    year, month = local.year, local.month
    if month == 1:
        due = f"{year - 1}-11" if local.day < 12 else f"{year - 1}-12"
    else:
        lag = 2 if local.day < 12 else 1
        m = month - lag
        y = year
        while m <= 0:
            m += 12
            y -= 1
        due = f"{y:04d}-{m:02d}"
    return current["asOf"] < due


def refresh(force: bool = False, if_stale: bool = False) -> list[str]:
    now = datetime.now(NY)
    changed = []
    if force or not if_stale or _cot_stale(now):
        payload = fetch_cot()
        previous = _read(COT_PATH)
        if previous != payload:
            _dump(COT_PATH, payload)
            changed.append(str(COT_PATH.relative_to(ROOT)))
        print(f"COT asOf {payload['asOf']} rows {len(payload['rows'])} latest OI {payload['rows'][-1]['openInterest']} MM {payload['rows'][-1]['mmNet']}")
    else:
        print("COT fresh")
    if force or not if_stale or _finra_stale(now):
        payload = fetch_finra()
        previous = _read(FINRA_PATH)
        if previous != payload:
            _dump(FINRA_PATH, payload)
            changed.append(str(FINRA_PATH.relative_to(ROOT)))
        print(f"FINRA asOf {payload['asOf']} rows {len(payload['rows'])} debit {payload['rows'][-1]['debitMillions']}")
    else:
        print("FINRA fresh")
    return changed


def self_test() -> None:
    cases = [
        (datetime(2026, 12, 13, 12, 0, tzinfo=NY), "2026-12-08"),
        (datetime(2026, 12, 10, 12, 0, tzinfo=NY), "2026-12-01"),
        (datetime(2026, 12, 11, 15, 29, tzinfo=NY), "2026-12-01"),
        (datetime(2026, 12, 11, 15, 30, tzinfo=NY), "2026-12-08"),
        (datetime(2026, 12, 11, 21, 30, tzinfo=ZoneInfo("UTC")), "2026-12-08"),
        (datetime(2026, 7, 10, 19, 30, tzinfo=ZoneInfo("UTC")), "2026-07-07"),
    ]
    for moment, expect in cases:
        got = expected_cot_tuesday(moment).isoformat()
        if got != expect:
            raise SystemExit(f"{moment.isoformat()} expected {expect} got {got}")
    print("self-test ok")


def main(argv: list[str]) -> int:
    if "--self-test" in argv:
        self_test()
        return 0
    refresh(force="--force" in argv, if_stale="--if-stale" in argv)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

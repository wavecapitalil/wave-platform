"""Daily SPY option volumes. Keep OCC session dates and do not mix intraday chains into averages."""
import csv
import io
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from functools import lru_cache
from threading import Lock
from zoneinfo import ZoneInfo

import requests
from pandas.tseries.holiday import (AbstractHolidayCalendar, GoodFriday, Holiday,
    USMartinLutherKingJr, USPresidentsDay, USMemorialDay, USLaborDay,
    USThanksgivingDay, nearest_workday, sunday_to_monday)

URL = "https://marketdata.theocc.com/volume-query"
NY = ZoneInfo("America/New_York")
_lock = Lock()
_cache = {}


class EquityHolidays(AbstractHolidayCalendar):
    rules = [Holiday("New Year", month=1, day=1, observance=sunday_to_monday),
             USMartinLutherKingJr, USPresidentsDay, GoodFriday, USMemorialDay,
             Holiday("Juneteenth", month=6, day=19, observance=nearest_workday),
             Holiday("Independence", month=7, day=4, observance=nearest_workday),
             USLaborDay, USThanksgivingDay,
             Holiday("Christmas", month=12, day=25, observance=nearest_workday)]


@lru_cache(maxsize=16)
def sessions(day):
    closed = set(EquityHolidays().holidays(day-timedelta(days=50), day).date)
    result = []
    for offset in range(50):
        d = day-timedelta(days=offset)
        if d.weekday() < 5 and d not in closed:
            result.append(d.isoformat())
        if len(result) == 21:
            break
    return result


def parse_volume(text, day):
    stamp = datetime.fromisoformat(day).strftime("%m/%d/%Y")
    totals = {"C": 0, "P": 0}
    seen = set()
    for r in csv.DictReader(io.StringIO(text.lstrip("\ufeff"))):
        side = r["porc"]
        key = (r["exchange"], r["actype"], side)
        n = int(r["quantity"])
        if (side not in totals or n < 0 or key in seen or not key[0] or
                r["symbol"] != "SPY" or r["underlying"] != "SPY" or
                r["actdate"] != stamp or r["contractDate"] != stamp):
            raise ValueError("Invalid or duplicate OCC volume row")
        seen.add(key)
        totals[side] += n
    if not all(totals.values()):
        raise ValueError("Missing SPY volume")
    return {"date": day, "put_vol": totals["P"], "call_vol": totals["C"],
            "pcr": round(totals["P"]/totals["C"], 3)}


def download(day):
    stamp = day.replace("-", "")
    try:
        r = requests.get(URL, params={"reportDate":stamp, "format":"csv",
            "volumeQueryType":"O", "symbolType":"O", "symbol":"SPY",
            "reportType":"D", "contractDt":stamp}, timeout=9)
        if r.status_code == 200:
            return parse_volume(r.text, day)
    except (requests.RequestException, ValueError, TypeError, KeyError, csv.Error):
        pass
    return None


def load(previous=None, now=None):
    """Backfill only missing sessions, retaining the last complete report until publication."""
    local = (now or datetime.now(NY)).astimezone(NY)
    last = local.date() if local.hour >= 16 else local.date()-timedelta(days=1)
    days = sessions(last)
    with _lock:
        if previous and previous.get("source") == URL:
            for row in previous.get("history", []):
                if not isinstance(row, dict) or row.get("date") not in days:
                    continue
                puts, calls = row.get("put_vol"), row.get("call_vol")
                if (type(puts) is int and type(calls) is int and min(puts,calls)>0 and
                        round(puts/calls,3) == row.get("pcr")):
                    _cache.setdefault(row["date"],row)
        for stamp in list(_cache):
            if stamp not in days:
                del _cache[stamp]
        # Verify the provider before starting a cold backfill.
        for d in days[:2]:
            if d not in _cache:
                row = download(d)
                if row:
                    _cache[d] = row
            if d in _cache:
                break
        start = 0 if days[0] in _cache else 1
        required = days[start:start+20]
        if required[0] not in _cache:
            return None
        missing = [d for d in required if d not in _cache]
        if missing:
            with ThreadPoolExecutor(max_workers=3) as pool:
                for row in pool.map(download, missing):
                    if row:
                        _cache[row["date"]] = row
        history = []
        for day in required:
            if day not in _cache:
                break
            history.append(_cache[day])
        def ma(n):
            return round(sum(r["pcr"] for r in history[:n])/n,3) if len(history)>=n else None
        return {**history[0], "history":history[::-1], "ma5":ma(5), "ma20":ma(20),
                "source":URL, "as_of":history[0]["date"], "expected_session":days[0],
                "stale":bool(start), "status":"pending" if start else "ok"}

"""CoinGecko public API provider adapter."""

import time, threading, os
import requests

BASE = "https://api.coingecko.com/api/v3"
HEADERS = {"User-Agent": "WaveCapital/1.0"}


_lock = threading.Lock()
_cache = {}
_next_call = 0.0


def _get(path, *, params=None, timeout=15, retry_429=True):
    global _next_call
    key = (path, tuple(sorted((params or {}).items())))
    headers = dict(HEADERS)
    if os.getenv("COINGECKO_DEMO_API_KEY"):
        headers["x-cg-demo-api-key"] = os.environ["COINGECKO_DEMO_API_KEY"]
    with _lock:
        now = time.monotonic()
        cached = _cache.get(key)
        if cached and now-cached[0]<600:
            return cached[1]
        if now<_next_call and _next_call-now>10:
            raise RuntimeError("CoinGecko cooldown")
        time.sleep(max(0, _next_call-now))
        _next_call = time.monotonic() + (6.2 if os.getenv("GITHUB_ACTIONS") else 0.25)
        response = requests.get(BASE + path, params=params, headers=headers, timeout=timeout)
        if response.status_code == 429:
            retry = response.headers.get("Retry-After","")
            _next_call = time.monotonic()+max(60,int(retry) if retry.isdigit() else 60)
        response.raise_for_status()
        payload = response.json()
        if payload and len(_cache)<256:
            _cache[key] = (time.monotonic(),payload)
        return payload


def global_market():
    return _get("/global", timeout=12).get("data", {})


def markets(ids, *, vs_currency="usd", price_change_percentage=None, per_page=250, order="market_cap_desc", timeout=20):
    params = {
        "vs_currency": vs_currency,
        "ids": ",".join(ids) if isinstance(ids, (list, tuple, set)) else ids,
        "per_page": per_page,
        "order": order,
        "sparkline": "false",
    }
    if price_change_percentage:
        params["price_change_percentage"] = price_change_percentage
    return _get("/coins/markets", params=params, timeout=timeout)


def market_chart(coin_id, *, days, vs_currency="usd", interval="daily", timeout=12):
    return _get(
        f"/coins/{coin_id}/market_chart",
        params={"vs_currency": vs_currency, "days": days, "interval": interval},
        timeout=timeout,
    )


def coin_detail(coin_id, *, timeout=12):
    return _get(
        f"/coins/{coin_id}",
        params={
            "localization": "false",
            "tickers": "false",
            "market_data": "true",
            "community_data": "true",
            "developer_data": "true",
            "sparkline": "false",
        },
        timeout=timeout,
    )

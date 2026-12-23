#!/usr/bin/env python3
"""PCR source contract: a SPY chain parses, and a CBOE block is 503 rather than 500."""
import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "services" / "api"))
os.environ["WAVE_DATA_DIR"] = tempfile.mkdtemp(prefix="wave-pcr-")

from flask import Flask  # noqa: E402
import modules.market_risk as market_risk  # noqa: E402


def test_parse():
    pcr, puts, calls = market_risk.parse_spy_chain({
        "data": {"options": [
            {"option": "SPY261218C00700000", "volume": 200},
            {"option": "SPY261218P00700000", "volume": 50},
            {"option": "SPY261218C00705000", "volume": None},
            {"option": "short", "volume": 9},
        ]}
    })
    assert (pcr, puts, calls) == (0.25, 50, 200), (pcr, puts, calls)
    try:
        market_risk.parse_spy_chain({"data": {}})
    except market_risk.PcrUpstreamError as exc:
        assert exc.status == 200
    else:
        raise AssertionError("missing options list should fail closed")


class _Blocked:
    status_code = 403
    headers = {"content-type": "text/html"}
    text = "<html>cloudflare</html>"

    def json(self):
        raise ValueError("not json")


def test_blocked_route():
    market_risk.requests.get = lambda *args, **kwargs: _Blocked()
    app = Flask(__name__)
    app.register_blueprint(market_risk.bp)
    response = app.test_client().get("/api/pcr")
    body = response.get_json()
    assert response.status_code == 503, (response.status_code, body)
    assert body["status"] == "upstream_unavailable"
    assert body["code"] == "cboe_blocked"
    assert body["upstream_status"] == 403
    assert body["source"] == market_risk.PCR_SOURCE_URL
    assert body["pcr"] is None
    assert "Traceback" not in response.get_data(as_text=True)


def test_occ_history():
    from datetime import datetime
    from unittest.mock import patch
    from services import spy_pcr as occ
    header="quantity,underlying,symbol,actype,porc,exchange,actdate,contractDate"
    def row(n, side):
        return f"{n},SPY,SPY,C,{side},CBOE,12/22/2026,12/22/2026"
    csv="\n".join([header,row(20,"C"),row(15,"P")])
    assert occ.parse_volume(csv,"2026-12-22")["pcr"]==0.75
    for bad in [csv.replace("SPY","QQQ"),csv.replace("2026","2025"),csv+"\n"+row(7,"P"),header+"\n"+row(6,"P")]:
        try:
            occ.parse_volume(bad,"2026-12-22")
        except ValueError:
            continue
        raise AssertionError("Accepted invalid OCC data")
    now=datetime(2026,12,23,8,tzinfo=occ.NY)
    def get(day):
        return {"date":day,"put_vol":15,"call_vol":20,"pcr":0.75}
    with patch.object(occ,"_cache",{}), patch.object(occ,"download",side_effect=get) as fetch:
        report=occ.load(now=now)
        assert report["date"]=="2026-12-22" and not report["stale"]
        assert report["ma20"]==report["ma5"]==0.75 and len(report["history"])==20
        assert "2026-11-26" not in [r["date"] for r in report["history"]]
        assert occ.load(now=now)==report and fetch.call_count==20
        fetch.side_effect=lambda d: None if d=="2026-12-23" else get(d)
        late=occ.load(now=now.replace(hour=19))
        assert late["date"]=="2026-12-22" and late["stale"]
    with patch.object(occ,"_cache",{}), patch.object(occ,"download",side_effect=lambda d: None if d=="2026-12-21" else get(d)):
        gap=occ.load(now=now)
        assert gap["ma5"] is None and gap["ma20"] is None


if __name__ == "__main__":
    test_occ_history()
    test_parse()
    test_blocked_route()
    print("pcr source tests passed")

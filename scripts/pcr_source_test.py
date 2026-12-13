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


if __name__ == "__main__":
    test_parse()
    test_blocked_route()
    print("pcr source tests passed")

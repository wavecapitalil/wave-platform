import sys
import unittest
from pathlib import Path
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
API_ROOT = HERE.parent
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from flask import Flask
from modules.equities_core import SECTOR_DETAIL
from modules import hormuz


class DataEngineResilienceTests(unittest.TestCase):
    def test_hourly_due_allows_for_collection_latency_without_changing_daily_jobs(self):
        from run import due
        from datetime import datetime, timezone, timedelta
        now = datetime.now(timezone.utc)
        row = {"status":"ok", "calculated_at":(now-timedelta(minutes=56)).isoformat()}
        self.assertTrue(due("market:core", row, now, 60))
        self.assertFalse(due("market:core", row, now-timedelta(minutes=20), 60))
        self.assertFalse(due("sector", row, now, 1440))
        self.assertTrue(due("sector", dict(row, status="partial"), now, 1440))

    def test_fintech_peer_universe_covers_hood_and_sofi(self):
        fintech = SECTOR_DETAIL["XLF"]["subsectors"]["Fintech & Brokerage"]
        self.assertIn("HOOD", fintech)
        self.assertIn("SOFI", fintech)

    def test_hormuz_events_provider_outage_is_graceful(self):
        app = Flask(__name__)
        app.register_blueprint(hormuz.bp)
        with patch.object(hormuz, "_fetch_news", side_effect=RuntimeError("provider down")):
            with app.test_client() as client:
                response = client.get("/api/hormuz/events")
        self.assertEqual(response.status_code, 200)
        payload = response.get_json()
        self.assertEqual(payload["events"], [])
        self.assertIn("warning", payload)
        self.assertNotIn("error", payload)


class EarningsCalendarTests(unittest.TestCase):
    def test_empty_response_cannot_replace_a_ready_calendar(self):
        from modules import earnings
        import requests
        saved = {"data": [{"ticker": "TEST"}], "ts": "previous"}
        with patch.object(earnings, "_earnings_cache", saved.copy()), \
             patch.object(earnings.requests, "get", side_effect=requests.Timeout), \
             patch.object(earnings, "_calendar_fallback", return_value=[]):
            with self.assertRaisesRegex(RuntimeError, "No upcoming earnings"):
                earnings._fetch_earnings_universe()
            self.assertEqual(earnings._earnings_cache, saved)

    def test_calendar_fallback_handles_missing_values_and_duplicates(self):
        from modules import earnings
        from datetime import date, datetime
        import pandas as pd
        import requests
        event = {"Company": "Example", "Event Start Date": datetime.now(),
                 "EPS Estimate": -0.25, "Reported EPS": float("nan"), "Timing": "BMO",
                 "Marketcap": 2500000000, "Surprise(%)": float("inf")}
        frame = pd.DataFrame([event, event], index=["TEST", "TEST"])
        with patch.object(earnings, "_earnings_cache", {}), \
             patch.object(earnings.requests, "get", side_effect=requests.Timeout), \
             patch("yfinance.Calendars") as calendar:
            calendar.return_value.get_earnings_calendar.return_value = frame
            earnings._fetch_earnings_universe()
            self.assertIn("Yahoo", earnings._earnings_cache["source"])
            row, = earnings._earnings_cache["data"]
            self.assertEqual((row["date"], row["timing"], row["mktcap_B"]),
                             (date.today().isoformat(), "BMO", 2.5))
            self.assertEqual(row["eps_est"], -0.25)
            self.assertIsNone(row["eps_actual"])
            self.assertIsNone(row["surprise"])


if __name__ == "__main__":
    unittest.main()

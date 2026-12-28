import unittest

from flask_snapshots import route_specs


class RouteRegistryTests(unittest.TestCase):
    def test_market_contracts(self):
        from flask_snapshots import positive_history, fred_window
        from datetime import datetime, timezone
        keys = {s.key for s in route_specs()}
        for series in ("BAMLH0A0HYM2","NFCI","T10Y2Y"):
            self.assertIn("api:/api/fred?series="+series, keys)
        self.assertIn("api:/api/etf-holdings?symbol=SOXX",keys)
        self.assertIn("api:/api/history?days=100&symbol=DX-Y.NYB",keys)
        now = datetime(2026,12,28,tzinfo=timezone.utc)
        csv = "date,NFCI\n2026-12-10,-0.2\n2026-12-17,.\n2026-12-24,0"
        self.assertNotIn(",.",fred_window(csv,"NFCI",now)[0])
        with self.assertRaises(ValueError): fred_window(csv,"NFCI",now.replace(year=2027))
        with self.assertRaises(ValueError): fred_window(csv,"T10Y2Y",now)
        d = {"dates":list(range(68)),"closes":[0,None]+[108.0]*66}
        self.assertEqual(positive_history(d)["dates"],list(range(2,68)))
        d["closes"][3]=0
        with self.assertRaises(ValueError): positive_history(d)

    def test_sector_coverage(self):
        from flask_snapshots import sector_coverage
        result = sector_coverage({"subsectors":[{"stocks":[{"symbol":"COP"}]}]},"XLE")
        self.assertIn("MRO",result["missing"])
        self.assertEqual(result["included"],1)
        self.assertEqual(result["expected"],1+len(result["missing"]))
        with self.assertRaises(ValueError):
            sector_coverage({"subsectors":[]},"XLE")

    def test_options_retry(self):
        from flask_snapshots import options_response, _spec
        from unittest.mock import Mock
        spec=_spec("/api/flows/options",{"symbol":"SPY"})
        bad=Mock(status_code=502)
        ok=Mock(status_code=200)
        ok.get_json.return_value={"symbol":"SPY","expiry":"2026-12-31",
            "call_open_interest":14,"put_open_interest":8,"call_volume":2,"put_volume":0}
        client=Mock()
        delays=[]
        client.get.side_effect=[bad,ok]
        self.assertIs(options_response(client,spec,delays.append),ok)
        self.assertEqual(delays,[1])
        client.get.side_effect=[bad]*3
        self.assertIs(options_response(client,spec,delays.append),bad)
        self.assertEqual(delays,[1,1,3])
        ok.get_json.return_value={"symbol":"SPY","error":"no chain"}
        client.get.side_effect=[ok]*3
        with self.assertRaises(ValueError):
            options_response(client,spec,delays.append)
        client.get.side_effect=[Mock(status_code=429)]
        self.assertEqual(options_response(client,spec,delays.append).status_code,429)

    def test_chart_base_and_gap(self):
        from unittest.mock import patch
        from flask import Flask
        from modules import crypto_dashboard as cd
        app=Flask(__name__)
        day=20001
        def prices(coin,d):
            return {x:(x*86400000,2+(x-day+7)) for x in range(day-7,day+1) if x!=day-3}
        with patch.object(cd, "_llama_history", prices), patch.object(cd, "_cohort_prices_cache", {}), patch("time.time",return_value=day*86400):
            with app.test_request_context("/api/cohort-prices?days=7"):
                payload=cd.cohort_prices().get_json()
                self.assertEqual(set(payload),set(cd.COHORT_REP))
                self.assertIsNone(payload["BTC"]["indexed"][4])
                self.assertEqual(payload["BTC"]["indexed"][0],100)

    def test_keys_are_unique(self):
        specs=route_specs()
        keys=[s.key for s in specs]
        self.assertEqual(len(keys),len(set(keys)))

    def test_critical_pages_are_covered(self):
        keys={s.key for s in route_specs()}
        required=[
            "api:/api/earnings",
            "api:/api/hormuz/summary",
            "api:/api/crypto-global",
            "api:/api/crypto-scanner",
            "api:/api/flows/futures?asset=gold",
            "api:/api/institutions-list",
            "api:/api/confluence?symbol=AAPL&window=30",
            "api:/api/sector-detail?period=1d&sector=XLK",
            "api:/api/cohort-performance?period=24h",
            "api:/api/onchain-history?days=30&kpi=tvl",
        ]
        for key in required:
            self.assertIn(key,keys)

    def test_ttls_match_data_cadence(self):
        specs={s.key:s for s in route_specs()}
        self.assertEqual(specs["api:/api/flows/futures?asset=gold"].ttl_minutes,10080)
        self.assertEqual(specs["api:/api/hormuz/summary"].ttl_minutes,15)
        self.assertEqual(specs["api:/api/institutions-list"].ttl_minutes,10080)
        self.assertEqual(specs["api:/api/earnings"].ttl_minutes,360)


if __name__=="__main__":
    unittest.main()

import json
from pathlib import Path
import importlib.util

path = Path(__file__).with_name("biquote_consensus.py")
spec = importlib.util.spec_from_file_location("biquote_consensus", path)
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
mapping = json.loads((Path(__file__).resolve().parents[1] / "supabase/functions/wave-data/biquote-map.json").read_text())
specs = {item["series"]: item for item in mapping["indicators"]}

def row(spec, **patch):
    base = {"countryCode": "US", "importance": "high", "eventId": spec["event_id"], "name": spec["name"], "unit": spec["unit"], "multiplier": spec["multiplier"], "period": "2026-09-01T00:00:00Z", "time": "2026-10-14T12:30:00Z", "forecast": 3.5}
    base.update(patch)
    return base

def test_scales_and_rejections():
    cpi = mod.accept_row(row(specs["cpi"]), specs["cpi"])
    assert cpi["value"] == 3.5 and cpi["unit"] == "% YoY" and cpi["sa"] == "NSA"
    nfp = mod.accept_row(row(specs["nfp"], forecast=52, period="2026-09-01T00:00:00Z", time="2026-10-02T12:30:00Z"), specs["nfp"])
    assert nfp["value"] == 52
    jolts = mod.accept_row(row(specs["jolts"], forecast=7.106, period="2026-08-01T00:00:00Z", time="2026-09-29T14:00:00Z"), specs["jolts"])
    assert jolts["value"] == 7106 and jolts["unit"] == "thousand openings"
    claims = mod.accept_row(row(specs["claims"], forecast=199, period="2026-09-12T00:00:00Z", time="2026-09-17T12:30:00Z"), specs["claims"])
    assert claims["value"] == 199000
    assert mod.accept_row(row(specs["cpi"], name="CPI m/m"), specs["cpi"]) is None
    assert mod.accept_row(row(specs["cpi"], multiplier="thousands"), specs["cpi"]) is None
    assert mod.accept_row(row(specs["cpi"], importance="medium"), specs["cpi"]) is None
    assert mod.accept_row(row(specs["cpi"], forecast=None), specs["cpi"]) is None
    assert mod.accept_row(row(specs["gdp"], period="2026-07-01T00:00:00Z", time="2026-10-29T12:30:00Z", forecast=1.4), specs["gdp"])["period"] == "2026-07-01"
    assert mod.accept_row(row(specs["gdp"], period="2026-08-15T00:00:00Z", time="2026-10-29T12:30:00Z", forecast=1.4), specs["gdp"]) is None

def test_freeze_backfill_and_ambiguity():
    spec = specs["cpi"]
    first = mod.accept_row(row(spec, forecast=3.5), spec)
    second = mod.accept_row(row(spec, forecast=3.6), spec)
    release = mod.parse_ms(first["release_time"])
    live = mod.merge_records([], [first], release - 86_400_000)
    assert live[0]["provenance"] == mod.LIVE
    assert live[0]["source"] == "https://biquote.io/api/calendar"
    same = mod.merge_records(live, [first], release - 3_600_000)
    assert same[0]["captured_at"] == live[0]["captured_at"]
    changed = mod.merge_records(live, [second], release - 3_600_000)
    assert changed[0]["value"] == 3.6 and changed[0]["captured_at"] != live[0]["captured_at"]
    frozen = mod.merge_records(changed, [first], release + 60_000)
    assert frozen[0]["value"] == 3.6 and frozen[0]["provenance"] == mod.LIVE
    backfill = mod.merge_records([], [first], release + 60_000)
    assert backfill[0]["provenance"] == mod.BACKFILL
    assert backfill[0]["source"].endswith("/history")
    assert mod.parse_ms(backfill[0]["captured_at"]) == release - 3_600_000
    clash = mod.prepare([first, second])
    assert clash == []
    advance = mod.accept_row(row(specs["gdp"], period="2026-07-01T00:00:00Z", time="2026-09-30T12:30:00Z", forecast=1.5), specs["gdp"])
    third = mod.accept_row(row(specs["gdp"], period="2026-07-01T00:00:00Z", time="2026-12-23T13:30:00Z", forecast=4.3), specs["gdp"])
    both = mod.prepare([advance, third])
    assert len(both) == 2

if __name__ == "__main__":
    test_scales_and_rejections()
    test_freeze_backfill_and_ambiguity()
    print("biquote consensus tests passed")

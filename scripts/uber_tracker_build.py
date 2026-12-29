#!/usr/bin/env python3
"""Build the Uber tracker bundle from checked-in CSV/JSON. Null stays null."""

from __future__ import annotations

import calendar
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "apps" / "terminal" / "public" / "data" / "uber-tracker"
SEC_URL = "https://www.sec.gov/Archives/edgar/data/1543151/000154315126000039/uberq326earningspressrelea.htm"
FLAT_BAND_PCT = 3.0
CONSENSUS_BAND_PP = 2.0

SEC_LABELS = {
    "Trips_millions": {"he": "נסיעות", "en": "Trips", "unit": "million trips", "headline_note_he": "הכותרת בדוח מעגלת 4,061 מיליון ל-4.1 מיליארד.", "headline_note_en": "The exhibit headline rounds 4,061 million to 4.1 billion."},
    "Gross_Bookings_USD_m": {"he": "הזמנות ברוטו", "en": "Gross Bookings", "unit": "USD million", "headline_note_he": "הכותרת בדוח מעגלת 59,819 מיליון דולר ל-59.8 מיליארד.", "headline_note_en": "The exhibit headline rounds $59,819 million to $59.8 billion."},
    "Mobility_GB_USD_m": {"he": "הזמנות ברוטו Mobility", "en": "Mobility Gross Bookings", "unit": "USD million", "headline_note_he": "", "headline_note_en": ""},
    "Delivery_GB_USD_m": {"he": "הזמנות ברוטו Delivery", "en": "Delivery Gross Bookings", "unit": "USD million", "headline_note_he": "", "headline_note_en": ""},
    "Revenue_USD_m": {"he": "הכנסות", "en": "Revenue", "unit": "USD million", "headline_note_he": "", "headline_note_en": ""},
    "MAPCs_m": {"he": "צרכנים פעילים חודשית", "en": "MAPCs", "unit": "million consumers", "headline_note_he": "", "headline_note_en": ""},
    "NonGAAP_EPS": {"he": "רווח למניה Non-GAAP", "en": "Non-GAAP EPS", "unit": "USD", "headline_note_he": "", "headline_note_en": ""},
}


def read_csv(name: str) -> list[dict]:
    with (DATA / name).open(newline="", encoding="utf-8") as handle:
        return list(csv.DictReader(handle))


def blank(value: str | None):
    if value is None:
        return None
    text = str(value).strip()
    return text if text else None


def num(value: str | None):
    text = blank(value)
    if text is None:
        return None
    return float(text) if "." in text else int(text)


def pct_change(latest, prior):
    if latest is None or prior in (None, 0):
        return None
    return (latest - prior) / prior * 100


def direction(change):
    if change is None:
        return "unobserved"
    if change > FLAT_BAND_PCT:
        return "improving"
    if change < -FLAT_BAND_PCT:
        return "deteriorating"
    return "stable"


def basket_index(components: list):
    """Sum a fixed basket only when every component was observed. Null is not zero."""
    if not components or any(item is None for item in components):
        return None
    return round(sum(components), 2)


def promo_share(on_promo, restaurants):
    if on_promo is None or restaurants in (None, 0):
        return None
    return round(on_promo / restaurants * 100, 1)


def consensus_score(panel_yoy, consensus_yoy):
    if panel_yoy is None or consensus_yoy is None:
        return "unscored"
    gap = panel_yoy - consensus_yoy
    if gap > CONSENSUS_BAND_PP:
        return "hot"
    if gap < -CONSENSUS_BAND_PP:
        return "cold"
    return "in-line"


def empty_chart(chart_id, title_he, title_en, shows_he, shows_en, not_he, not_en, unit):
    return {
        "id": chart_id,
        "title_he": title_he,
        "title_en": title_en,
        "shows_he": shows_he,
        "shows_en": shows_en,
        "does_not_show_he": not_he,
        "does_not_show_en": not_en,
        "unit": unit,
        "kind": "unobserved",
        "points": [],
    }


def load_fetch_log() -> list[dict]:
    path = DATA / "fetch_log.jsonl"
    if not path.exists():
        return []
    rows = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.strip():
            rows.append(json.loads(line))
    return rows


def inference(nyc, lax, chicago, sfo):
    nyc_last = nyc[-1]
    chicago_last = chicago[-1]
    sfo_last = sfo[-1]
    lax_last = next(row for row in lax if row["month"] == "2026-11")
    components = [
        {"id": "nyc_uber_latest_month_yoy", "change_pct": nyc_last["uber_yoy_pct"], "read": direction(nyc_last["uber_yoy_pct"]),
         "detail": nyc_last["month"]},
        {"id": "chicago_tnc_latest_month_yoy", "change_pct": None if chicago_last["yoy_pct"] is None else round(chicago_last["yoy_pct"], 1),
         "read": direction(chicago_last["yoy_pct"]), "detail": chicago_last["month"]},
        {"id": "sfo_tnc_latest_month_yoy", "change_pct": None if sfo_last["yoy_pct"] is None else round(sfo_last["yoy_pct"], 1),
         "read": direction(sfo_last["yoy_pct"]), "detail": sfo_last["month"]},
        {"id": "lax_tnc_latest_month_yoy", "change_pct": lax_last["yoy_pct"], "read": direction(lax_last["yoy_pct"]),
         "detail": lax_last["month"]},
        {"id": "lax_tnc_ytd_yoy", "change_pct": lax_last["ytd_yoy_pct"], "read": direction(lax_last["ytd_yoy_pct"]),
         "detail": f"year to {lax_last['month']}"},
    ]
    reads = {row["read"] for row in components}
    # Disagreement across the public volume proxies is a stable read.
    # An empty quote is not scored as zero. Press-reported Illinois figures stay out of the score.
    label = "stable" if reads != {"improving"} and reads != {"deteriorating"} else next(iter(reads))
    if label == "improving" and "deteriorating" in reads:
        label = "stable"
    nyc_yoy = nyc_last["uber_yoy_pct"]
    share_last = nyc_last["uber_share_pct"]
    chicago_yoy = chicago_last["yoy_pct"]
    sfo_yoy = sfo_last["yoy_pct"]
    line_he = (
        f"יציב — ניו יורק אוקטובר {nyc_yoy:+.1f}% מול שנה, נתח Uber ירד ל-{share_last}%. "
        f"שיקגו אוקטובר {chicago_yoy:+.2f}% מול שנה. "
        f"SFO אוקטובר {sfo_yoy:+.2f}% מול שנה. "
        f"LAX נובמבר {lax_last['yoy_pct']:+.1f}% מול שנה, והמצטבר מתחילת השנה {lax_last['ytd_yoy_pct']:+.1f}%."
    )
    line_en = (
        f"Stable — NYC October {nyc_yoy:+.1f}% year over year, Uber share eased to {share_last}%. "
        f"Chicago October {chicago_yoy:+.2f}% year over year. "
        f"SFO October {sfo_yoy:+.2f}% year over year. "
        f"LAX November {lax_last['yoy_pct']:+.1f}% year over year versus year-to-date {lax_last['ytd_yoy_pct']:+.1f}%. "
        "The fare, wait, and surge basket is unobserved."
    )
    return {
        "label": label,
        "label_he": {"improving": "משתפר", "stable": "יציב", "deteriorating": "נחלש"}[label],
        "label_en": label,
        "kind": "inference",
        "flat_band_pct": FLAT_BAND_PCT,
        "line_he": line_he,
        "line_en": line_en,
        "components": components,
        "excluded": [
            "SEC growth rates are facts about the company print, not inputs to this proxy read.",
            "Driver-guarantee ads are a single date, so they have no direction.",
            "Illinois company-split figures are press-reported and cover a partial month, so they stay out of the score.",
            "Empty fare, ETA, surge, Eats, and consensus series are unobserved, not zero.",
        ],
        "not_a_recommendation": True,
    }


HE_MONTHS = ["", "ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"]
HE_MONTHS_SHORT = ["", "ינו׳", "פבר׳", "מרץ", "אפר׳", "מאי", "יוני", "יולי", "אוג׳", "ספט׳", "אוק׳", "נוב׳", "דצמ׳"]


def month_he(iso: str) -> str:
    year, month = str(iso).split("-")[:2]
    return f"{HE_MONTHS[int(month)]} {year}"


def month_he_short(iso: str) -> str:
    year, month = str(iso).split("-")[:2]
    return f"{HE_MONTHS_SHORT[int(month)]} {year}"


def seg(text, ltr=False, url=None):
    item = {"text": text}
    if ltr or url:
        item["ltr"] = True
    if url:
        item["url"] = url
    return item


def methodology_notes(nyc, lax, chicago, sfo, illinois, bonuses, guide, routes, cadence, proxy):
    """User-facing method notes. Collection stamps and file names stay in the data README."""
    del cadence
    nyc_links = []
    seen = set()
    for row in nyc:
        for url in row["source_urls"]:
            if url not in seen:
                seen.add(url)
                nyc_links.append(seg("NYC TLC · " + month_he(row["month"]), url=url))
                nyc_links.append(seg(" "))
    lax_links = []
    for row in lax:
        lax_links.append(seg("LAWA · " + month_he(row["month"]), url=row["source_url"]))
        lax_links.append(seg(" "))
    ad_links = []
    for row in bonuses:
        ad_links.append(seg(row["city"], url=row["source_url"]))
        ad_links.append(seg(" "))
    chicago_url = chicago[0]["source_url"] if chicago else None
    sfo_url = sfo[0]["source_url"] if sfo else None
    illinois_url = illinois["source_url"] if illinois else None
    return [
        {
            "id": "sec-q3",
            "title_he": "הדפסת Q3 2026",
            "title_en": "Q3 2026 print",
            "calc_he": [
                seg("המספרים הם העמודות שפורסמו בטבלה: "),
                seg("Q3 2026", ltr=True),
                seg(" מול "),
                seg("Q3 2025", ltr=True),
                seg(". צמיחה במטבע קבוע היא העמודה שהחברה הדפיסה."),
            ],
            "calc_en": [
                seg("Figures are the published table columns, Q3 2026 versus Q3 2025. Constant-currency growth is the column the company printed."),
            ],
            "links": [seg("Exhibit 99.1", url=guide["source_url"])],
            "freq_he": [seg("רבעוני, עם פרסום הדוח.")],
            "freq_en": [seg("Quarterly, when the company publishes the report.")],
        },
        {
            "id": "q4-guide",
            "title_he": "תחזית Q4 2026",
            "title_en": "Q4 2026 outlook",
            "calc_he": [
                seg("טווח הזמנות ברוטו שהחברה נתנה לרבעון הבא, "),
                seg(f"${guide['low_usd_b']}–{guide['high_usd_b']}B", ltr=True),
                seg(", וצמיחה במטבע קבוע "),
                seg(f"{guide['cc_yoy_low_pct']}–{guide['cc_yoy_high_pct']}%", ltr=True),
                seg(". זו תחזית החברה, לא תוצאה ולא קונצנזוס."),
            ],
            "calc_en": [
                seg(f"Company Gross Bookings range ${guide['low_usd_b']}–{guide['high_usd_b']}B and constant-currency growth {guide['cc_yoy_low_pct']}–{guide['cc_yoy_high_pct']}%. A company outlook, not a result and not consensus."),
            ],
            "links": [seg("Exhibit 99.1", url=guide["source_url"])],
            "freq_he": [seg("מתפרסם עם הדוח הרבעוני. מתעדכן בדוח הבא.")],
            "freq_en": [seg("Published with the quarterly report. It updates with the next report.")],
        },
        {
            "id": "nyc",
            "title_he": "ניו יורק, נסיעות HVFHV ביום ונתח",
            "title_en": "New York HVFHV trips per day and share",
            "calc_he": [
                seg("נסיעות ליום = סך נסיעות "),
                seg("HV0003", ltr=True),
                seg(" (Uber) או "),
                seg("HV0005", ltr=True),
                seg(" (Lyft) באותו חודש, לחלק למספר הימים בחודש. נתח "),
                seg("Uber", ltr=True),
                seg(" הוא החלק של Uber מתוך Uber ו-Lyft יחד. השינוי השנתי משווה את הממוצע היומי לאותו חודש בשנה הקודמת."),
            ],
            "calc_en": [
                seg("Trips per day = that month's HV0003 (Uber) or HV0005 (Lyft) trips divided by the days in the month. Uber share is Uber divided by Uber plus Lyft. Year-over-year compares the daily average with the same month a year earlier."),
            ],
            "links": nyc_links,
            "freq_he": [seg("חודשי. הדוח מתפרסם בדרך כלל חודשיים עד שלושה אחרי סוף החודש.")],
            "freq_en": [seg("Monthly. The report usually appears two to three months after the month ends.")],
        },
        {
            "id": "lax",
            "title_he": "LAX, נסיעות TNC",
            "title_en": "LAX TNC trips",
            "calc_he": [
                seg("הנסיעות החודשיות, הממוצע היומי, השינוי השנתי והמצטבר הם העמודות בדוח "),
                seg("LAWA", ltr=True),
                seg(". אלה נסיעות הזמנה ב-"),
                seg("LAX", ltr=True),
                seg(", לא "),
                seg("Uber", ltr=True),
                seg(" בלבד ולא כל "),
                seg("Los Angeles", ltr=True),
                seg("."),
            ],
            "calc_en": [
                seg("Monthly trips, the daily average, year-over-year and year-to-date are the columns in the LAWA report. These are ride-hail trips at LAX, not Uber alone and not all of Los Angeles."),
            ],
            "links": lax_links,
            "freq_he": [seg("חודשי, עם פרסום הדוח. חודשים חסרים אינם ממולאים.")],
            "freq_en": [seg("Monthly, when the report is published. Missing months are not filled in.")],
        },
        {
            "id": "chicago",
            "title_he": "שיקגו, נסיעות TNP עירוניות",
            "title_en": "Chicago citywide TNP trips",
            "calc_he": [
                seg("ספירת כל נסיעות ספקי רשת התחבורה בשיקגו לפי חודש. אין פיצול "),
                seg("Uber", ltr=True),
                seg(" מול "),
                seg("Lyft", ltr=True),
                seg(" בקובץ זה. השינוי השנתי משווה לאותו חודש בשנה הקודמת כשיש זוג."),
            ],
            "calc_en": [
                seg("Count of all Chicago transportation-network trips by month. This file has no Uber versus Lyft split. Year-over-year compares with the same month a year earlier when that pair exists."),
            ],
            "links": [seg("Chicago Data Portal · 6dvr-xwnh", url=chicago_url)] if chicago_url else [],
            "freq_he": [seg("חודשי. חודשי 2025 בלי זוג שנתי נשארים בלי שינוי שנתי.")],
            "freq_en": [seg("Monthly. 2025 months without a prior-year pair keep an empty year-over-year cell.")],
        },
        {
            "id": "sfo",
            "title_he": "SFO, נסיעות TNC בשדה",
            "title_en": "SFO airport TNC trips",
            "calc_he": [
                seg("סכום איסופים והורדות של "),
                seg("TNC", ltr=True),
                seg(" ב-"),
                seg("SFO", ltr=True),
                seg(". אלה נסיעות שדה, לא "),
                seg("Uber", ltr=True),
                seg(" בלבד ולא כל סן פרנסיסקו."),
            ],
            "calc_en": [
                seg("Sum of TNC pickups and drop-offs at SFO. These are airport trips, not Uber alone and not all of San Francisco."),
            ],
            "links": [seg("DataSF · e3x5-4br3", url=sfo_url)] if sfo_url else [],
            "freq_he": [seg("חודשי.")],
            "freq_en": [seg("Monthly.")],
        },
        {
            "id": "illinois",
            "title_he": "אילינוי, פיצול Uber מול Lyft",
            "title_en": "Illinois Uber versus Lyft split",
            "calc_he": [
                seg("המספרים ל-5–30 בנובמבר 2026 הם דיווח עיתונאי של "),
                seg("The Times Weekly", ltr=True),
                seg(" שמצטט את מזכיר המדינה של אילינוי. זה חודש חלקי, בלי השוואה לשנה קודמת, ולא אומת מול הורדה רשמית."),
            ],
            "calc_en": [
                seg("The 5–30 November 2026 figures are a press report from The Times Weekly citing the Illinois Secretary of State. Partial month, no year-ago pair, and not independently verified against an official download."),
            ],
            "links": [seg("The Times Weekly", url=illinois_url)] if illinois_url else [],
            "freq_he": [seg("דיווח ראשון לפי חוק איגוד ההסעות.")],
            "freq_en": [seg("First report under the rideshare union law.")],
        },
        {
            "id": "signal-feed",
            "title_he": "פיד אותות בארבע שכבות",
            "title_en": "Four-layer signal feed",
            "calc_he": [
                seg("בכירים, אנליסטים, פוסטים ב-X ושינויי רגולציה, עם קישור למקור. חלון של 7 ימים או 30 ימים לפי תאריך האירוע. תגיות: נפח, תמחור, היצע נהגים, Take Rate, AV ותחרות, ומשלוחים כשהמקור מתייחס לכך."),
            ],
            "calc_en": [
                seg("Executives, analysts, X posts and regulatory changes, each with a source link. The 7-day or 30-day window follows the event date."),
            ],
            "links": [],
            "freq_he": [seg("מתעדכן כשמתפרסם אות מאומת חדש.")],
            "freq_en": [seg("Updates when a new verified signal is published.")],
        },
        {
            "id": "driver-ads",
            "title_he": "מודעות בונוס לנהגים",
            "title_en": "Driver signup bonus ads",
            "calc_he": [
                seg("הסכום, מספר הנסיעות והחלון בימים הם כפי שמופיעים במודעה."),
            ],
            "calc_en": [
                seg("The amount, the required trips and the window in days are the figures printed on the ad."),
            ],
            "links": ad_links,
            "freq_he": [seg("מתעדכן כשמתפרסמת מודעה חדשה.")],
            "freq_en": [seg("Updates when a new ad is published.")],
        },
        {
            "id": "routes",
            "title_he": "סל המסלולים",
            "title_en": "Route basket",
            "calc_he": [
                seg("סל קבוע של "),
                seg(str(len(routes)), ltr=True),
                seg(" מסלולים ב-"),
                seg(str(len({row['city'] for row in routes})), ltr=True),
                seg(" ערים. מחיר, זמן המתנה וסא'רג' יחושבו מאותו מסלול."),
            ],
            "calc_en": [
                seg(f"A fixed basket of {len(routes)} routes in {len({row['city'] for row in routes})} cities. Price, wait and surge are read on that same route."),
            ],
            "links": [],
            "freq_he": [seg("הסל קבוע. ההצעה מתעדכנת כשהיא זמינה.")],
            "freq_en": [seg("The basket is fixed. A quote updates when one is available.")],
        },
        {
            "id": "proxy",
            "title_he": "הקריאה הכוללת",
            "title_en": "Overall read",
            "calc_he": [
                seg("הקריאה משווה שינויים בנפח הציבורי. שינוי גדול מ-"),
                seg(str(proxy["flat_band_pct"]) + "%", ltr=True),
                seg(" נקרא משתפר או נחלש, ושינוי קטן מזה נקרא יציב. כשהמדדים חלוקים, הקריאה "),
                seg(proxy["label_he"]),
                seg("."),
            ],
            "calc_en": [
                seg(f"The read compares changes in the public volume figures. A change larger than {proxy['flat_band_pct']}% is improving or deteriorating, and a smaller change is stable. When the figures disagree, the read is {proxy['label_en']}."),
            ],
            "links": [],
            "freq_he": [seg("מתעדכנת כשמתפרסם נפח חודשי חדש.")],
            "freq_en": [seg("Updates when a new monthly volume figure is published.")],
        },
        {
            "id": "empty",
            "title_he": "מחיר, המתנה ומשלוחים",
            "title_en": "Fares, wait and delivery",
            "calc_he": [
                seg("אין עדיין נתונים למחיר הנסיעה, לזמן ההמתנה, לסא'רג', לכיסוי המסעדות, למבצעים ולעלות ההזמנה."),
            ],
            "calc_en": [
                seg("There are no figures yet for the fare, the wait, surge, restaurant coverage, promos or the order cost."),
            ],
            "links": [],
            "freq_he": [seg("מתעדכן כשיש קריאה.")],
            "freq_en": [seg("Updates when a reading is available.")],
        },
    ]


def build() -> dict:
    routes = read_csv("route_basket.csv")
    nyc_raw = read_csv("nyc_hvfhv_monthly.csv")
    lax_raw = read_csv("lax_tnc_monthly.csv")
    chicago_raw = read_csv("chicago_tnp_monthly.csv")
    sfo_raw = read_csv("sfo_tnc_monthly.csv")
    illinois_raw = read_csv("illinois_tnc.csv")
    feed = json.loads((DATA / "signal_feed.json").read_text(encoding="utf-8"))
    bonuses_raw = read_csv("driver_signup_bonuses.csv")
    sec_raw = read_csv("sec_q3_2026.csv")
    guide = json.loads((DATA / "sec_q4_2026_guide.json").read_text(encoding="utf-8"))
    quotes = read_csv("drive_quotes.csv")
    eats_customer = read_csv("eats_customer.csv")
    eats_basket = read_csv("eats_basket.csv")
    eats_merchant = read_csv("eats_merchant.csv")
    fetches = load_fetch_log()

    nyc = []
    for row in nyc_raw:
        note = blank(row.get("notes")) or ""
        urls = [part.strip() for part in note.split(";") if part.strip().startswith("http")]
        year, month_num = row["month"].split("-")
        days = calendar.monthrange(int(year), int(month_num))[1]
        uber_month = num(row["uber_month_est"])
        lyft_month = num(row["lyft_month_est"])
        nyc.append({
            "month": row["month"],
            "days": days,
            "uber_trips_per_day": None if uber_month is None else uber_month / days,
            "lyft_trips_per_day": None if lyft_month is None else lyft_month / days,
            "uber_share_pct": None if not uber_month or lyft_month is None else round(100 * uber_month / (uber_month + lyft_month), 2),
            "uber_month_est": uber_month,
            "lyft_month_est": lyft_month,
            "hv_total_per_day": None if uber_month is None or lyft_month is None else (uber_month + lyft_month) / days,
            "kind": "fact",
            "proxy_for": None,
            "source": row["source"],
            "source_pulled": row["source_pulled"],
            "source_urls": urls,
            "timezone": "America/New_York",
            "collected_at": None,
        })
    by_month = {row["month"]: row for row in nyc}
    for raw, row in zip(nyc_raw, nyc):
        year, month = row["month"].split("-")
        prior = by_month.get(f"{int(year) - 1}-{month}")
        row["uber_yoy_pct"] = None if prior is None else round(pct_change(row["uber_trips_per_day"], prior["uber_trips_per_day"]), 1)
        note = raw.get("notes") or ""
        marker = "collected_at "
        if marker in note:
            row["collected_at"] = note.split(marker, 1)[1].split(" ", 1)[0].strip()
            row["collected_timezone"] = "Asia/Jerusalem"
        else:
            row["collected_at"] = None
            row["collected_timezone"] = None
    lax = []
    for row in lax_raw:
        lax.append({
            "month": row["month"],
            "tnc_monthly": num(row["tnc_monthly"]),
            "tnc_daily_avg": num(row["tnc_daily_avg"]),
            "yoy_pct": num(row["yoy_pct"]),
            "ytd_tnc": num(row["ytd_tnc"]),
            "ytd_yoy_pct": num(row["ytd_yoy_pct"]),
            "source_url": row["source_url"],
            "collected": row["collected"],
            "kind": "fact",
            "proxy_for": None,
            "timezone": "America/Los_Angeles",
        })
    chicago = []
    for row in chicago_raw:
        chicago.append({
            "month": row["month"],
            "trips_total": num(row["trips_total"]),
            "trips_per_day": num(row["trips_per_day"]),
            "prior_year_trips_total": num(row["prior_year_trips_total"]),
            "yoy_pct": num(row["yoy_pct"]),
            "source": row["source"],
            "source_url": row["source_url"],
            "kind": "fact",
            "company_split": False,
            "timezone": "America/Chicago",
        })
    sfo = []
    for row in sfo_raw:
        sfo.append({
            "month": row["month"],
            "pickups": num(row["pickups"]),
            "dropoffs": num(row["dropoffs"]),
            "trips_total": num(row["trips_total"]),
            "yoy_pct": num(row["yoy_pct"]),
            "pickups_yoy_pct": num(row["pickups_yoy_pct"]),
            "dropoffs_yoy_pct": num(row["dropoffs_yoy_pct"]),
            "source": row["source"],
            "source_url": row["source_url"],
            "kind": "fact",
            "company_split": False,
            "timezone": "America/Los_Angeles",
        })
    illinois_row = illinois_raw[0]
    illinois = {
        "period_start": illinois_row["period_start"],
        "period_end": illinois_row["period_end"],
        "period_he": "5–30 בנובמבר 2026",
        "uber_total": num(illinois_row["uber_total"]),
        "lyft_total": num(illinois_row["lyft_total"]),
        "combined_total": num(illinois_row["combined_total"]),
        "uber_share_pct": num(illinois_row["uber_share_pct"]),
        "source": illinois_row["source"],
        "source_type": illinois_row["source_type"],
        "source_url": illinois_row["source_url"],
        "kind": "press_reported",
        "official_data_verified": False,
        "partial_month": True,
        "yoy_pct": None,
        "timezone": "America/Chicago",
    }
    bonuses = []
    for row in bonuses_raw:
        bonuses.append({
            "city": row["city"],
            "guarantee_usd": num(row["guarantee_usd"]),
            "trips_required": num(row["trips_required"]),
            "window_days": num(row["window_days"]),
            "verified_date": row["verified_date"],
            "source_url": row["source_url"],
            "caveat": row["caveat"],
            "kind": "fact",
            "proxy_for": None,
            "timezone": "Asia/Jerusalem",
        })
    sec = []
    for row in sec_raw:
        labels = SEC_LABELS[row["metric"]]
        sec.append({
            "metric": row["metric"],
            "label_he": labels["he"],
            "label_en": labels["en"],
            "unit": labels["unit"],
            "headline_note_he": labels["headline_note_he"],
            "headline_note_en": labels["headline_note_en"],
            "q3_2025": num(row["q3_2025"]),
            "q3_2026": num(row["q3_2026"]),
            "yoy_pct": num(row["yoy_pct"]),
            "cc_yoy_pct": num(row["cc_yoy_pct"]),
            "kind": "fact",
            "source_url": SEC_URL,
            "source_title": row["source"],
            "printed_at": "2026-11-04",
            "period": "2026-Q3",
        })

    cities = []
    for row in routes:
        if row["city"] not in cities:
            cities.append(row["city"])
    address_plan = []
    for city in cities:
        for role in ("home", "office"):
            address_plan.append({
                "city": city,
                "address_id": f"{city}-{role}",
                "role": role,
                "address_label": None,
                "status": "unobserved",
            })

    last_attempt = fetches[-1] if fetches else None
    generated_at = (last_attempt or {}).get("at")
    proxy = inference(nyc, lax, chicago, sfo)
    cadence = json.loads((DATA / "schema.json").read_text(encoding="utf-8"))["cadence"]
    bundle = {
        "schema": "wave.uber-tracker.bundle.v1",
        "generated_at": generated_at,
        "timezone": "Asia/Jerusalem",
        "utc_offset_standard": "+02:00",
        "baseline_pull": {
            "collected_on": "2026-11-05",
            "timezone": "Asia/Jerusalem",
            "utc_offset": "+02:00",
            "clock_time_logged": False,
            "note_he": "משיכת הבסיס מתוארכת ל-5 בנובמבר 2026, Asia/Jerusalem (UTC+2). בלוג האיסוף אין שעת שעון.",
            "note_en": "Baseline pull is dated 5 November 2026, Asia/Jerusalem (UTC+2). The collection log has no clock time.",
        },
        "last_attempt": last_attempt,
        "cadence": cadence,
        "inference": proxy,
        "methodology": methodology_notes(nyc, lax, chicago, sfo, illinois, bonuses, guide, routes, cadence, proxy),
        "sec_print": sec,
        "q4_guide": guide,
        "consensus": {
            "mobility": None,
            "delivery": None,
            "band_pp": CONSENSUS_BAND_PP,
            "mobility_score": consensus_score(None, None),
            "delivery_score": consensus_score(None, None),
            "note_he": "אין קונצנזוס מכירות שנצפה, ואין מדד פאנל. לא ניתן ציון חם / בקו / קר. הדפסת ה-SEC אינה מחליפה אף אחד מהם.",
            "note_en": "No observed sell-side consensus and no panel index. hot / in-line / cold is not scored. The SEC print stands in for neither.",
        },
        "route_basket": routes,
        "cities": cities,
        "address_plan": address_plan,
        "dish_basket": {
            "target_per_city": "15-20",
            "dishes_named": 0,
            "points": [basket_index([])],
            "note_he": "סל המנות לא ננעל בשמות ובמחירים. אין מדד עלות, והוא אינו AOV.",
            "note_en": "The dish list is not locked to names or prices. There is no cost index, and it is not AOV.",
        },
        "series": {
            "nyc_hvfhv": {"kind": "fact", "observations": nyc},
            "lax_tnc": {"kind": "fact", "observations": lax},
            "chicago_tnp": {"kind": "fact", "observations": chicago, "company_split": False},
            "sfo_tnc": {"kind": "fact", "observations": sfo, "company_split": False},
            "illinois_tnc": {"kind": "press_reported", "observation": illinois},
            "driver_bonuses": {"kind": "fact", "observations": bonuses},
            "drive_quotes": {"kind": "unobserved", "observations": quotes},
            "eats_customer": {"kind": "unobserved", "observations": eats_customer},
            "eats_basket": {"kind": "unobserved", "observations": eats_basket},
            "eats_merchant": {"kind": "unobserved", "observations": eats_merchant},
        },
        "signal_feed": feed,
        "charts": {
            "drive_price_index": empty_chart(
                "drive_price_index", "מדד מחיר לפי עיר", "Price index by city",
                "מחיר מצוטט לאותו מסלול, ובארה\"ב גם מול Lyft, לאורך זמן.",
                "Quoted price on the same route, and versus Lyft in the US, over time.",
                "זה לא מספר נסיעות. מחיר גבוה יכול להיות ביקוש חזק או מעט נהגים.",
                "This is not a trip count. A high price can be strong demand or thin driver supply.",
                "index",
            ),
            "drive_eta": empty_chart(
                "drive_eta", "זמן המתנה לפי עיר", "ETA by city",
                "דקות עד איסוף במסלול הקבוע, באותה שעה מקומית.",
                "Minutes to pickup on the fixed route, at the same local time.",
                "זה לא משך הנסיעה כולה ולא זמן הגעה של Eats.",
                "This is not the full trip duration and not an Eats ETA.",
                "minutes",
            ),
            "drive_surge": empty_chart(
                "drive_surge", "סא'רג' ושיעור אין רכבים", "Surge and no-cars rate",
                "מכפיל או סימון עומס, והאם המסך הראה שאין רכבים.",
                "A multiplier or busy flag, and whether the screen showed no cars.",
                "בלי הקריאה עצמה אי אפשר להסיק מחסור בנהגים.",
                "Without the reading itself this cannot be read as a driver shortage.",
                "share",
            ),
            "drive_tightness": empty_chart(
                "drive_tightness", "דירוג צפיפות מול התקופה הקודמת", "Tightness versus last period",
                "דירוג ערים כשיהיו מחיר, המתנה ואין-רכבים לאותו מסלול ולתקופה קודמת.",
                "A city rank once price, wait, and no-cars exist for the same route and a prior period.",
                "מודעות הבונוס לנהגים אינן הדירוג הזה. אין תקופה קודמת של ציטוטים.",
                "Driver-guarantee ads are not this rank. There is no prior quote period.",
                "rank",
            ),
            "eats_coverage": empty_chart(
                "eats_coverage", "כיסוי מסעדות לפי עיר", "Restaurant coverage by city",
                "מספר מסעדות בכתובת הקבועה לאורך זמן.",
                "Restaurant count at the fixed address over time.",
                "זה לא מספר הזמנות ולא משתמשים פעילים.",
                "This is not an order count and not active users.",
                "restaurants",
            ),
            "eats_eta": empty_chart(
                "eats_eta", "זמן אספקה ממוצע לפי עיר", "Average ETA by city",
                "ETA שמוצג באותה כתובת ובאותו חלון זמן.",
                "The ETA shown at the same address and time window.",
                "זה לא זמן אספקה ממוצע אמיתי של כל ההזמנות בעיר.",
                "This is not the true average delivery time of every order in the city.",
                "minutes",
            ),
            "eats_cost": empty_chart(
                "eats_cost", "מדד עלות הזמנה לפי עיר", "Order-cost index by city",
                "סכום מנות קבועות, משלוח, טיפ מוצע ועמלות. פרוקסי לסל.",
                "Fixed dishes plus delivery, suggested tip, and fees. A basket proxy.",
                "זה לא AOV. רכיב חסר משאיר את המדד ריק ולא אפס.",
                "This is not AOV. A missing component leaves the index empty, not zero.",
                "local currency",
            ),
            "eats_promo": empty_chart(
                "eats_promo", "עוצמת מבצעים", "Promo intensity",
                "חלק המסעדות עם מבצע, ועומק ההנחה שמוצג.",
                "Share of restaurants on promo, and the visible discount depth.",
                "באנר שלא נצפה אינו אפס מבצעים.",
                "An unobserved banner is not zero promotions.",
                "percent",
            ),
            "eats_expansion": empty_chart(
                "eats_expansion", "התרחבות הפאנל", "Panel expansion",
                "כמה ערים פעילות, ומתי עיר חדשה נכנסה.",
                "How many panel cities are active, and when a new city entered.",
                "עיר שמוגדרת בסל אבל בלי קריאה אינה עיר שנכנסה. אין שבועות עד בשלות.",
                "A city listed in the basket without a reading has not entered. Weeks to maturity are unobserved.",
                "cities",
            ),
            "eats_coverage_vs_eta": empty_chart(
                "eats_coverage_vs_eta", "כיסוי מול זמן אספקה", "Coverage versus ETA",
                "שינוי כיסוי מול שינוי ETA באותה כתובת. כיסוי עולה ו-ETA עולה: צמיחה שבירה. כיסוי עולה ו-ETA יציב: אימוץ בריא.",
                "Coverage change versus ETA change at the same address. Coverage up and ETA up: fragile growth. Coverage up and ETA stable: healthy adoption.",
                "אין עיר על הגרף. המיפוי הוא כלל קריאה, לא תוצאה.",
                "No city is plotted. The mapping is a reading rule, not a result.",
                "change",
            ),
        },
    }
    # The basket calculator is exercised so an empty component list cannot become a numeric index.
    if bundle["dish_basket"]["points"] != [None]:
        raise SystemExit("empty basket must stay null")
    bundle["dish_basket"]["points"] = []
    return bundle


def main():
    bundle = build()
    target = DATA / "bundle.json"
    target.write_text(json.dumps(bundle, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {target} cities={len(bundle['cities'])} routes={len(bundle['route_basket'])} inference={bundle['inference']['label']}")


if __name__ == "__main__":
    main()

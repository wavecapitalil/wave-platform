# Wave Terminal V2

[Open the interactive preview](https://wavecapitalil.github.io/wave-platform/preview-v2/)

This is a stand-alone Hebrew homepage experiment. The production homepage remains separate. Open the link in Safari on iPhone. The Drive copy is an offline demo when opened in a browser with JavaScript enabled.

## כללי העיצוב

- קריאת נתונים קודמת לאפקטים. רקע כחול עמוק, טקסט משני לבן, מספרים ברוחב קבוע. צבעי הכיוון מלווים בפלוס ובמינוס.
- יישור לימין בעברית. מחירים, אחוזים וסימולים מוצגים משמאל לימין. גודל טקסט רגיל 14–16 פיקסלים. הכותרת היומית מספרת בקצרה מה השתנה.
- שני המחקרים נשארים באותה שורה גם ברוחב 320 פיקסלים. להשתמש בבאנר המקורי בשלמותו. קישור לכלי ללא באנר נשאר טקסטואלי.
- נתוני הדגמה מסומנים תמיד. מעבר למקור האמיתי מאפס מחירים ואת המדד. אין לערבב מחירי דוגמה עם נתונים חסרים. אין להציג נתון חסר כאפס.
- שינוי אחרון במד הסיכון מחושב מול הקריאה הקודמת בתצוגה הנוכחית. לא לקרוא לו שינוי יומי. ערכי הקצה 0 ו־100 תקינים.
- צבע רקע של מחיר שהשתנה דועך במשך 490 מילישניות. אין להזיז את השורה. מעבר בין נכסים מדגיש את הגרף החדש בלי לייצר נקודות ביניים פיננסיות.
- תנועת מד הסיכון נמשכת עד 720 מילישניות. יש לאפשר עצירה, הפעלה חוזרת והפחתת תנועה לפי הגדרת המכשיר. מחוות סגירה מוגבלת לידית כדי להימנע מהתנגשות בגלילה.
- לא להוסיף טשטוש לשכבות מידע צפופות. טשטוש שמור לחלונות ולסרגל העליון. כפתורים וניווט נבדקים גם במקלדת ובמגע.
- לפני פרסום יש לבדוק עברית ארוכה, גלילה, כשל רשת, היעדר מחיר קודם, תמונות, ניווט, ניגודיות, קריאות הגרף ומצב הפחתת תנועה.

## Selected references

Applied principles only. No external skill was installed or executed.

- [Emil Kowalski](https://github.com/emilkowalski/skills) — mobile-native, interrupt-ui, break-ui, animation-performance and fix-layout-shift.
- [Impeccable](https://github.com/pbakaus/impeccable) — hierarchy, typography and responsive critique.
- [Anthropic webapp-testing](https://github.com/anthropics/skills/tree/main/skills/webapp-testing) — browser checks.
- [Superpowers](https://github.com/obra/superpowers) — reproduce issues and verify behavior before release.

## Local checks

Run from this directory with Python 3 and Playwright. Install with `python -m pip install playwright` and `python -m playwright install chromium`. Run `python check.py`. Optionally set CHROME to a local Chromium executable. The script checks the adjacent index.html and uses simulated API responses. CAPTURE=1 saves local screenshots. The local timing is a regression signal only. Test Safari on hardware before replacing production.

## Scope

The demo quote paths and macro numbers are simulated. Demo market ticks run every 2.6 seconds while the page is visible. The optional feed uses the same public home-intraday and risk-signals routes as the original terminal every 30 seconds while visible. The feed offers intraday quotes only. The macro demo is hidden in feed mode. No credentials or account information are copied. Research links open the existing site. There is no trading, portfolio integration, persistent price storage or background service worker in this preview.

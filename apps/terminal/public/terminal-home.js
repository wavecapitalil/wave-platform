// Keep the whole workspace on screen when a desktop web view extends beyond its monitor.
(() => {
  const html = document.documentElement;
  let override = null;
  try {
    override = sessionStorage.getItem("wave.fit");
  } catch {}
  function fit() {
    const width = window.innerWidth;
    const left = screen.availLeft ?? 0;
    const right = left + screen.availWidth;
    const x = window.screenX;
    const outer = window.outerWidth;
    const viewport = window.visualViewport;
    const horizontalClip =
      viewport && viewport.scale === 1 && viewport.width > 0 ? Math.max(0, width - viewport.width - 20) : 0;
    // Avoid applying physical screen limits to zoomed or multiple monitor sessions.
    const overflow =
      x >= left && x < right && outer >= width - 2 && outer - width < 385 && width > 900 && right > 0
        ? Math.max(0, x + outer - right)
        : 0;
    const measured = overflow < width * 0.4 ? overflow : 0;
    const crop = Math.max(
      horizontalClip,
      override === "off" ? 0 : measured,
      override === "on" && width > 860 ? width * 0.155 : 0,
    );
    const inset = Math.min(Math.max(0, width - 320), Math.ceil(crop));
    html.style.setProperty("--wave-inset", inset + "px");
    html.toggleAttribute("data-wave-fit", inset > 0);
  }
  window.addEventListener("wave-fit", () => {
    override = html.hasAttribute("data-wave-fit") ? "off" : "on";
    try {
      sessionStorage.setItem("wave.fit", override);
    } catch {}
    fit();
  });
  window.addEventListener("resize", fit);
  window.addEventListener("pageshow", fit);
  window.addEventListener("focus", fit);
  window.visualViewport?.addEventListener("resize", fit);
  fit();
})();

// Terminal overview. The original welcome screen remains available if this module cannot mount.
(() => {
  "use strict";
  const page = document.getElementById("page-welcome"),
    pane = document.getElementById("mainContent");
  if (!page || !pane || !window.WaveTime || getLang() !== "he") return;
  const host = document.createElement("div");
  host.id = "waveOverview";
  host.hidden = true;
  const shadow = host.attachShadow({ mode: "open" });
  const sheet = document.createElement("link");
  sheet.rel = "stylesheet";
  sheet.href = "terminal-home.css?v=20261226.3";
  shadow.innerHTML = `<div id="wave-desk" lang="he">
      <div class="wstage" dir="rtl">
        <div class="wnew" aria-label="סביבת העבודה של Wave">
          <div class="wwork"><main class="wmain">
              <div class="wintro">
                <svg class="wfil" preserveAspectRatio="none" viewBox="0 0 680 100" aria-hidden="true"></svg>
                <div class="wgreet"><h2>תמונת השוק</h2><button data-go="tz" class="wtime"><span id="wdate"></span><em></em><span id="wclock"></span><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button></div>
<div class="wactions"><button class="ghost wtheme" data-go="theme" aria-label="מצב תאורה"></button><button class="ghost smalltool" data-go="search" aria-label="חיפוש בשווקים"></button><button class="ghost" data-go="profile" aria-label="בחירת תצוגה"><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></svg><span id="profileName">תצוגה</span><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button>
<button class="ghost" id="edit" data-go="edit" aria-label="התאמה אישית"><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/></svg><span>התאמה אישית</span></button>
<button class="wbrief" data-go="brief"><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>לבריף המלא</button></div></div>
<h3 class="marketLead" hidden></h3>
<div id="editbar" hidden><strong>עריכת דף הבית</strong><span>גרור כרטיס או שנה את הסדר והגודל בכפתורים</span><button class="ghost" data-go="choose">הוספה והסתרה</button><button class="ghost" data-go="cancel">ביטול</button><button class="blue" data-go="edit">שמירה</button></div>
<div id="board"><div id="box-chart" data-box="chart" class="module"><div class="edittools" hidden></div><div class="piece">                <section class="wpane wplot" aria-label="גרף הנכס הנבחר">
                  <div class="wplottop"><div class="wselection" id="wselection" aria-live="polite"></div>
                    <div class="wtools"><div class="wmodes">
                      <button aria-label="גרף קווי" data-type="line" aria-pressed="true"><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16v5"/><path d="M16 14v7"/><path d="M20 10v11"/><path d="m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15"/><path d="M4 18v3"/><path d="M8 14v7"/></svg></button>
                      <button aria-label="גרף נרות" data-type="candle" aria-pressed="false"><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5v4"/><rect width="4" height="6" x="7" y="9" rx="1"/><path d="M9 15v2"/><path d="M17 3v2"/><rect width="4" height="8" x="15" y="5" rx="1"/><path d="M17 13v3"/><path d="M3 3v16a2 2 0 0 0 2 2h16"/></svg></button>
                    </div><button class="wfull" data-go="expand" aria-label="הרחבת גרף"><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="m21 3-7 7"/><path d="m3 21 7-7"/><path d="M9 21H3v-6"/></svg></button></div>
                  </div>
                  <div class="wquote" id="wquote" dir="ltr"></div>
                  <div class="wchart" dir="ltr" aria-label="מחיר לאורך זמן"><svg id="wgraph" role="img"></svg><div class="graphState"></div><output class="wtip" hidden></output></div>
                  <div class="wperiods"><div class="wranges" aria-label="טווח תאריכים"><button data-range="5" aria-pressed="true">יום</button><button data-range="0">יומיים</button><button data-range="1">שבוע</button><button data-range="2">חודש</button><button data-range="3">3 חודשים</button><button data-range="4">שנה</button></div><span class="wdemo"></span></div>
                </section>
</div></div>
<div id="box-watch" data-box="watch" class="module"><div class="edittools" hidden></div><div class="piece">                <section class="wpane wwatch" aria-label="רשימת שווקים">
                  <div class="wtitle"><h3><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5h20"/><path d="M6 12h12"/><path d="M9 19h6"/></svg>שווקים</h3><button data-go="watch" aria-label="עריכת רשימת שווקים"><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M16 5H3"/><path d="M11 12H3"/><path d="M16 19H3"/><path d="M18 9v6"/><path d="M21 12h-6"/></svg></button><button data-go="sort" id="wsort" aria-label="מיון לפי שינוי יומי">שינוי יומי<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="m21 8-4-4-4 4"/><path d="M17 4v16"/></svg></button></div>
                  <div id="wlist"></div>
                </section>
</div></div>
<div id="box-clocks" data-box="clocks" class="module"><div class="edittools" hidden></div><div class="piece"><div class="wpane clockbar" id="times"></div></div></div>
<div id="box-story" data-box="story" class="module"><div class="edittools" hidden></div><div class="piece"><section class="wpane generic"><div class="wtitle"><h3><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>בכותרות</h3><button data-go="news" aria-label="פרטים על בכותרות"><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></button></div><div id="leadStory"></div></section></div></div>
<div id="box-risk" data-box="risk" class="module"><div class="edittools" hidden></div><div class="piece"><section class="wpane generic"><div class="wtitle"><h3><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>מד הסיכון של Wave</h3><button data-go="risk" aria-label="פרטים על מד הסיכון של Wave"><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></button></div><div id="gauge"></div></section></div></div>
<div id="box-cal" data-box="cal" class="module"><div class="edittools" hidden></div><div class="piece"><section class="wpane generic"><div class="wtitle"><h3><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>אירועי היום</h3><button data-go="calendar" aria-label="פרטים על אירועי היום"><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></button></div><div id="eventsToday"></div></section></div></div>
<div id="box-change" data-box="change" class="module"><div class="edittools" hidden></div><div class="piece wi-module">    <section class="wi-change">
      <div class="wi-flex">
        <h2><span class="wi-sign"><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M2 10v3"/><path d="M6 6v11"/><path d="M10 3v18"/><path d="M14 8v7"/><path d="M18 5v13"/><path d="M22 10v3"/></svg></span>מה השתנה?</h2>
        <div class="wi-periods" role="group" aria-label="תקופת הסיכום">
          <button data-window="0" aria-pressed="true">מאז הביקור האחרון</button>
          <button data-window="1" aria-pressed="false">יום מסחר</button>
          <button data-window="2" aria-pressed="false">שבוע</button>
        </div>
      </div>
      <div class="wi-intro">
        <div class="wi-text" aria-live="polite"><strong id="wi-lead"></strong><p id="wi-copy"></p></div>
        <div id="wi-spark" dir="ltr"></div>
      </div>
    </section>
</div></div>
<div id="box-map" data-box="map" class="module"><div class="edittools" hidden></div><div class="piece wi-module">      <section class="wi-box wi-market" aria-label="מפת הסקטורים ורוחב השוק">
        <div class="wi-flex wi-title"><h3><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>מפת הסקטורים</h3><span><button class="linkedit" data-go="go:sectors">לכל הסקטורים</button></span></div>
        <div class="wi-map" id="wi-map" role="group" aria-label="סקטורים ומדד הייחוס"></div>
        <div class="wi-breadth" aria-live="polite">
          <div class="wi-flex"><h4 id="wi-sector"></h4><span id="wi-count"></span></div>
          <div id="wi-band" aria-hidden="true"></div>
          <div id="wi-legend"></div>
        </div>
      </section>
</div></div>
<div id="box-radar" data-box="radar" class="module"><div class="edittools" hidden></div><div class="piece wi-module">      <section class="wi-box wi-personal" aria-label="הרדאר האישי">
        <div class="wi-flex wi-title"><h3><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M19.07 4.93A10 10 0 0 0 6.99 3.34"/><path d="M4 6h.01"/><path d="M2.29 9.62A10 10 0 1 0 21.31 8.35"/><path d="M16.24 7.76A6 6 0 1 0 8.23 16.67"/><path d="M12 18h.01"/><path d="M17.99 11.66A6 6 0 0 1 15.77 16.67"/><circle cx="12" cy="12" r="2"/><path d="m13.41 10.59 5.66-5.66"/></svg>הרדאר שלי</h3><button data-go="follow" class="linkedit">ניהול מעקב</button></div>
        <div id="wi-alerts"></div>
      </section>
</div></div>
<div id="box-movers" data-box="movers" class="module"><div class="edittools" hidden></div><div class="piece"><section class="wpane generic"><div class="wtitle"><h3><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/></svg>תנועות חריגות</h3><div class="minitabs"><button data-option="movers:0">מניות</button><button data-option="movers:1">קריפטו</button></div><button data-go="movers" aria-label="פרטים על תנועות חריגות"><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></button></div><div id="movers"></div></section></div></div>
<div id="box-smart" data-box="smart" class="module"><div class="edittools" hidden></div><div class="piece"><section class="wpane generic"><div class="wtitle"><h3><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M10 18v-7"/><path d="M11.12 2.198a2 2 0 0 1 1.76.006l7.866 3.847c.476.233.31.949-.22.949H3.474c-.53 0-.695-.716-.22-.949z"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M3 22h18"/><path d="M6 18v-7"/></svg>כסף חכם</h3><button data-go="smart" aria-label="פרטים על כסף חכם"><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></button></div><div id="smart"></div></section></div></div>
<div id="box-flows" data-box="flows" class="module"><div class="edittools" hidden></div><div class="piece"><section class="wpane generic"><div class="wtitle"><h3><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/></svg>זרימות ופוזיציות</h3><div class="minitabs"><button data-option="flows:0">BTC</button><button data-option="flows:1">ETH</button></div><button data-go="flows" aria-label="פרטים על זרימות ופוזיציות"><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></button></div><div id="flows"></div></section></div></div>
<div id="box-history" data-box="history" class="module"><div class="edittools" hidden></div><div class="piece"><section class="wpane generic"><div class="wtitle"><h3><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>מה קרה בעבר?</h3><div class="minitabs"><button data-option="history:0">5 ימים</button><button data-option="history:1">10 ימים</button><button data-option="history:2">20 ימים</button></div><button data-go="history" aria-label="פרטים על מה קרה בעבר?"><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></button></div><div id="history"></div></section></div></div>
<div id="box-season" data-box="season" class="module"><div class="edittools" hidden></div><div class="piece"><section class="wpane generic"><div class="wtitle"><h3><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M3 10h18"/><path d="M8 2v4"/><path d="M17 14h-6"/><path d="M13 18H7"/><path d="M7 14h.01"/><path d="M17 18h.01"/></svg>עונתיות</h3><div class="minitabs"><button data-option="season:0">SPY</button><button data-option="season:1">GLD</button><button data-option="season:2">BTC</button></div><button data-go="season" aria-label="פרטים על עונתיות"><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></button></div><div id="season"></div></section></div></div>
<div id="box-research" data-box="research" class="module"><div class="edittools" hidden></div><div class="piece"><section class="wpane generic"><div class="wtitle"><h3><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2"/><path d="M6.453 15h11.094"/><path d="M8.5 2h7"/></svg>מחקרי Wave</h3><button data-go="research" aria-label="פרטים על מחקרי Wave"><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg></button></div><div id="studies"></div></section></div></div>
</div><footer><span dir="ltr">WAVE CAPITAL <b>·</b> TERMINAL</span><button data-go="go:sources">מקורות ומתודולוגיה</button><button data-go="classic">התצוגה הקודמת</button><button data-go="home">לראש הדף</button></footer>            </main>
          </div>
          <div class="wlayer" hidden><div class="wpop" role="dialog" aria-modal="true" aria-labelledby="wpopname"><div class="wtitle"><h3 id="wpopname"></h3><button data-go="close" aria-label="סגירה"><svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button></div><div id="winside"></div></div></div>
        </div>
      </div>
</div><div role="status" id="notice" hidden></div>`;
  page.prepend(host);
  const desk = shadow.querySelector("#wave-desk"),
    one = (s) => desk.querySelector(s),
    all = (s) => Array.from(desk.querySelectorAll(s)),
    ui = one(".wnew");

  const ig = (s) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + s + "</svg>";
  const stamps = [
    '<text x="12" y="16.3" font-size="11.5" font-family="Arial" font-weight="900" text-anchor="middle" fill="white">S&amp;P</text>',
    '<path fill="white" d="M1 19l6-15h4l-6 15zm6 0l4-10 2.5 6.5L18 4h5l-6 15h-5L10 14l-1.5 5z"/>',
    '<path stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M2 13h5l3-8 4 15 3-10 2 3h3" fill="none"/>',
    '<path d="M3 18h18M6 15V9m6 6V9m6 6V9M2 6l10-4 10 4zM2 21h20" stroke="white" stroke-width="1.8" fill="none"/>',
    '<path fill="white" d="M12 1C10 7 4.6 11 4.6 15A7.4 7.4 0 0 0 19.4 15C19.4 11 14 6 12 1z"/><path d="M8 14Q7 18 11 19" fill="none" stroke="#516b89" stroke-width="1.8" stroke-linecap="round"/>',
    '<path fill="#fff4b2" d="M1 16l4-7h13l5 7-5 3H6z"/><path fill="#fced85" d="M1 16h13l4-7H5z"/><path fill="#feac16" d="M14 16h9l-5 3H6L1 16z"/><path fill="#fffacc" d="M4 12l3-6h11l2 6z"/>',
    '<text x="12" y="19" text-anchor="middle" font-size="20" fill="white" font-family="Arial" font-weight="bold" transform="rotate(13 12 12)">₿</text>',
  ];
  const assets = [
    ["SPY", "S&amp;P 500 ETF", null, null, 2, "#d4344c", "דולר", "מניות ארה״ב"],
    ["QQQ", "Nasdaq 100 ETF", null, null, 2, "#129bba", "דולר", "נאסדק"],
    ["VIX", "VIX", null, null, 2, "#805edb", "נקודות", "מדד התנודתיות"],
    ["US10Y", "US 10Y", null, null, 3, "#4267bb", "תשואה באחוזים", "אג״ח ארה״ב"],
    ["WTI", "WTI Crude", null, null, 2, "#48637f", "דולר לחבית", "נפט"],
    ["GOLD", "Gold", null, null, 0, "#b8861b", "דולר לאונקיה", "זהב"],
    ["BTC", "Bitcoin", null, null, 0, "#f69519", "דולר", "ביטקוין"],
    ["ETH", "Ethereum", null, null, 2, "#717cc5", "דולר", "אתריום"],
    ["SOL", "Solana", null, null, 2, "#267e77", "דולר", "סולנה"],
    ["NVDA", "NVIDIA", null, null, 2, "#619610", "דולר", "אנבידיה"],
    ["MSFT", "Microsoft", null, null, 2, "#1770c9", "דולר", "מיקרוסופט"],
    ["META", "Meta", null, null, 2, "#2052dd", "דולר", "מטא"],
    ["AMD", "AMD", null, null, 2, "#c64048", "דולר", "שבבים"],
    ["NFLX", "Netflix", null, null, 2, "#bb2934", "דולר", "נטפליקס"],
    ["TLT", "US Treasury", null, null, 2, "#288090", "דולר", "אג״ח ארוכות"],
    ["DXY", "US Dollar Index", null, null, 2, "#408057", "נקודות", "מדד דולר"],
    ["XRP", "XRP", null, null, 2, "#465a70", "דולר", "ריפל"],
    ["FXE", "Euro ETF", null, null, 2, "#375593", "דולר", "קרן אירו"],
  ];
  const flag = {
    jp: '<rect width="24" height="24" fill="white"/><circle cx="12" cy="12" r="5.5" fill="#d22b47"/>',
    de: '<path fill="#111" d="M0 0h24v8H0z"/><path fill="#db3441" d="M0 8h24v8H0z"/><path fill="#f8c344" d="M0 16h24v8H0z"/>',
    gb: '<rect width="24" height="24" fill="#224895"/><path stroke="white" stroke-width="4" d="M0 4l24 16M0 20L24 4"/><path stroke="#e4474c" stroke-width="1.4" d="M0 4l24 16M0 20L24 4"/><path stroke="white" stroke-width="7" d="M12 0v24M0 12h24"/><path stroke="#d63848" stroke-width="4" d="M12 0v24M0 12h24"/>',
    us: '<rect width="24" height="24" fill="white"/><path d="M0 2h24M0 6h24M0 10h24M0 14h24M0 18h24M0 22h24" stroke="#e94b5f" stroke-width="2"/><rect width="13" height="12" fill="#3455a4"/><path d="M4 4h1m3 0h1M3 7h1m3 0h1m3 0h1M5 10h1m3 0h1" stroke="white" stroke-width="1.5"/>',
  };
  const fmt = (n, k = 2) =>
    !Number.isFinite(n)
      ? "⋯"
      : n.toLocaleString("en-US", { minimumFractionDigits: k, maximumFractionDigits: k });
  const shade = (v) => (v >= 0 ? "wup" : "wdown");
  const change = (v, d = 2) =>
    !Number.isFinite(v)
      ? '<span class="wchg">⋯</span>'
      : '<span dir="ltr" class="wchg ' +
        shade(v) +
        '"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="' +
        (v >= 0 ? "M2 10L10 2M3 2h7v7" : "M2 2l8 8M3 10h7V3") +
        '" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6"/></svg><span class="waccess">' +
        (v < 0 ? "ירידה" : "עלייה") +
        "</span>" +
        fmt(Math.abs(v), d) +
        "%</span>";
  const coin = (i) =>
    '<span class="wticker" style="background:' +
    assets[i][5] +
    '">' +
    (stamps[i] ? ig(stamps[i]) : assets[i][0].slice(0, 2)) +
    "</span>";
  const wave = one(".wfil");
  wave.innerHTML =
    '<defs><linearGradient id="wsilk"><stop stop-color="#2284ff" stop-opacity="0"/><stop offset=".27" stop-color="#347fff" stop-opacity=".72"/><stop offset=".55" stop-color="#52c6ff"/><stop offset=".79" stop-color="#3067f6" stop-opacity=".63"/><stop offset="1" stop-color="#1d4cce" stop-opacity="0"/></linearGradient></defs>' +
    Array.from({ length: 38 }, (_, i) => {
      const f = i / 37;
      return (
        '<path fill="none" stroke="url(#wsilk)" stroke-width=".8" opacity="' +
        (0.14 + 0.34 * Math.pow(Math.cos(f * 3.14), 4)) +
        '" d="M0 ' +
        (53 + 17 * f) +
        " C125 " +
        (4 + 102 * f) +
        " 152 " +
        (110 - 84 * f) +
        " 252 " +
        (70 - 32 * f) +
        " S378 " +
        (-24 + 156 * f) +
        " 456 " +
        (34 + 12 * f) +
        " S588 " +
        (110 - 130 * f) +
        " 680 " +
        (44 + 22 * f) +
        '"/>'
      );
    }).join("");
  let selected = 0,
    range = 0,
    mode = "line",
    sort = 0,
    zone = 0,
    light = false,
    big = false;
  const layer = one(".wlayer"),
    inner = one("#winside");
  let returnFocus = null;
  const opt = (cmd, name, label = "") =>
    '<button class="wopt" data-go="' + cmd + '">' + name + "<b>" + label + "</b></button>";
  const stockopt = (i) =>
    '<button class="wopt" dir="ltr" data-id="' +
    i +
    '">' +
    coin(i) +
    " " +
    assets[i][0] +
    '<b dir="rtl">' +
    assets[i][7] +
    "</b></button>";
  function hide() {
    if (layer.hidden) return;
    pane.classList.remove("blocked");
    layer.hidden = true;
    one(".wwork").inert = false;
    inner.replaceChildren();
    returnFocus?.focus({ preventScroll: true });
    returnFocus = null;
  }
  function popup(name, html) {
    if (layer.hidden) returnFocus = shadow.activeElement;
    one("#wpopname").textContent = name;
    inner.innerHTML = html;
    layer.hidden = false;
    one(".wwork").inert = true;
    pane.classList.add("blocked");
    one(".wpop").scrollTop = 0;
    (inner.querySelector("input") || one('[data-go="close"]')).focus({ preventScroll: true });
  }

  const glyph = {
    "grip-vertical":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/></svg>',
    "chevron-up":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg>',
    "chevron-down":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
    x: '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
    "eye-off":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg>',
    eye: '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>',
    copy: '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>',
    plus: '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>',
    check:
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    "minimize-2":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m14 10 7-7"/><path d="M20 10h-6V4"/><path d="m3 21 7-7"/><path d="M4 14h6v6"/></svg>',
    "maximize-2":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="m21 3-7 7"/><path d="m3 21 7-7"/><path d="M9 21H3v-6"/></svg>',
    "settings-2":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M14 17H5"/><path d="M19 7h-9"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/></svg>',
    "panel-top":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/></svg>',
    shrink:
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m15 15 6 6m-6-6v4.8m0-4.8h4.8"/><path d="M9 19.8V15m0 0H4.2M9 15l-6 6"/><path d="M15 4.2V9m0 0h4.8M15 9l6-6"/><path d="M9 4.2V9m0 0H4.2M9 9 3 3"/></svg>',
    expand:
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m15 15 6 6"/><path d="m15 9 6-6"/><path d="M21 16v5h-5"/><path d="M21 8V3h-5"/><path d="M3 16v5h5"/><path d="m3 21 6-6"/><path d="M3 8V3h5"/><path d="M9 9 3 3"/></svg>',
    "clock-3":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6h4"/></svg>',
    bookmark:
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/></svg>',
    newspaper:
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18h-5"/><path d="M18 14h-8"/><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2"/><rect width="8" height="4" x="10" y="6" rx="1"/></svg>',
    moon: '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/></svg>',
    sun: '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>',
    bell: '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/></svg>',
    info: '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>',
    "pencil-line":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M13 21h8"/><path d="m15 5 4 4"/><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/></svg>',
    "list-filter":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5h20"/><path d="M6 12h12"/><path d="M9 19h6"/></svg>',
    "scan-line":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/></svg>',
    "circle-check":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>',
    "chart-no-axes-combined":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16v5"/><path d="M16 14v7"/><path d="M20 10v11"/><path d="m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15"/><path d="M4 18v3"/><path d="M8 14v7"/></svg>',
    "chart-candlestick":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5v4"/><rect width="4" height="6" x="7" y="9" rx="1"/><path d="M9 15v2"/><path d="M17 3v2"/><rect width="4" height="8" x="15" y="5" rx="1"/><path d="M17 13v3"/><path d="M3 3v16a2 2 0 0 0 2 2h16"/></svg>',
    "trending-up":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/></svg>',
    "chart-bar":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M7 16h8"/><path d="M7 11h12"/><path d="M7 6h3"/></svg>',
    "calendar-days":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/><path d="M16 18h.01"/></svg>',
    route:
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/></svg>',
    globe:
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>',
    "book-open":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/></svg>',
    layers:
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/></svg>',
    landmark:
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M10 18v-7"/><path d="M11.12 2.198a2 2 0 0 1 1.76.006l7.866 3.847c.476.233.31.949-.22.949H3.474c-.53 0-.695-.716-.22-.949z"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M3 22h18"/><path d="M6 18v-7"/></svg>',
    sparkles:
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/></svg>',
    radar:
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M19.07 4.93A10 10 0 0 0 6.99 3.34"/><path d="M4 6h.01"/><path d="M2.29 9.62A10 10 0 1 0 21.31 8.35"/><path d="M16.24 7.76A6 6 0 1 0 8.23 16.67"/><path d="M12 18h.01"/><path d="M17.99 11.66A6 6 0 0 1 15.77 16.67"/><circle cx="12" cy="12" r="2"/><path d="m13.41 10.59 5.66-5.66"/></svg>',
    search:
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/></svg>',
    activity:
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/></svg>',
    "panels-top-left":
      '<svg class="lucide" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></svg>',
  };
  const state = { period: 0, sector: "SPY", detail: -1 };
  const modules = {
    chart: ["גרף ראשי", 7],
    watch: ["רשימת שווקים", 5],
    clocks: ["שעוני מסחר", 12],
    story: ["בכותרות", 4],
    risk: ["מד הסיכון", 4],
    cal: ["אירועי היום", 4],
    change: ["מה השתנה", 12],
    map: ["מפת הסקטורים ורוחב השוק", 7],
    radar: ["הרדאר שלי", 5],
    movers: ["תנועות חריגות", 4],
    smart: ["כסף חכם", 4],
    flows: ["זרימות הון", 4],
    history: ["מה קרה בעבר", 7],
    season: ["עונתיות", 5],
    research: ["מחקרי Wave", 12],
  };
  const ids = Object.keys(modules),
    board = one("#board"),
    boxes = Object.fromEntries(ids.map((k) => [k, one("#box-" + k)]));
  const styles = ["השקעה לטווח ארוך", "מסחר יומי", "השקעה בקריפטו"];
  const templates = [
    [
      "chart watch clocks story risk cal change map radar movers smart flows history season research",
      [0, 1, 2, 3, 4, 5, 6],
      [6, 9, 3, 10],
      0,
      0,
    ],
    [
      "chart watch clocks movers cal risk radar map change flows story smart history season research",
      [1, 0, 9, 12, 11, 2, 6],
      [9, 3, 12, 1],
      1,
      0,
    ],
    [
      "chart watch change radar flows risk clocks movers story cal map smart history season research",
      [6, 7, 8, 16, 15, 5, 1],
      [6, 7, 8, 3],
      6,
      2,
    ],
  ];
  const init = (p) => {
    let [order, watch, follow, asset, season] = templates[p];
    return {
      order: order.split(" "),
      watch: [...watch],
      follow: [...follow],
      asset,
      hidden: [],
      sizes: {},
      range: 5,
      mode: p === 1 ? "candle" : "line",
      opt: { flows: 0, movers: p === 2 ? 1 : 0, season, history: 1 },
      thresholds: {},
      read: [],
    };
  };
  const key = "wave.home.v1";
  let session = { p: 0, profiles: templates.map((_, j) => init(j)), zone: 0, light: false };
  const validId = (j) => Number.isInteger(j) && assets[j];
  try {
    let s = JSON.parse(localStorage.getItem(key));
    if (
      s &&
      s.profiles.length === 3 &&
      s.profiles.every(
        (t) =>
          t.order.length === ids.length &&
          new Set(t.order).size === ids.length &&
          t.order.every((k) => ids.includes(k)) &&
          t.watch.every(validId) &&
          t.follow.every(validId) &&
          validId(t.asset) &&
          Array.isArray(t.hidden) &&
          t.hidden.every((x) => ids.includes(x)) &&
          new Set(t.hidden).size === t.hidden.length &&
          t.hidden.length < ids.length &&
          t.sizes &&
          Object.values(t.sizes).every((x) => Number.isInteger(x) && x >= 4 && x <= 12) &&
          t.thresholds &&
          Object.values(t.thresholds).every(Number.isFinite) &&
          t.opt &&
          [0, 1, 2].includes(t.opt.history) &&
          [0, 1, 2].includes(t.opt.season) &&
          [0, 1].includes(t.opt.movers) &&
          [0, 1].includes(t.opt.flows) &&
          [0, 1, 2, 3, 4, 5].includes(t.range),
      ) &&
      [0, 1, 2].includes(s.p) &&
      s.zone === 0
    )
      session = s;
  } catch {}
  let profile = session.profiles[session.p],
    editing = false,
    backup,
    noticeTimer,
    canStore = true;
  const I = (n) => glyph[n] || "",
    button = (go, txt, cls = "") => '<button class="' + cls + '" data-go="' + go + '">' + txt + "</button>",
    tag = (s) => '<bdi dir="ltr">' + s + "</bdi>";
  const tool = (cmd, label, name) =>
    '<button data-go="' + cmd + '" title="' + label + '" aria-label="' + label + '">' + I(name) + "</button>";
  const info = (s) => '<p class="explain">' + s + "</p>";
  function toast(message) {
    let n = shadow.getElementById("notice");
    clearTimeout(noticeTimer);
    n.textContent = message;
    n.hidden = false;
    noticeTimer = setTimeout(() => (n.hidden = true), 2700);
  }
  function save() {
    Object.assign(profile, { asset: selected, range, mode });
    Object.assign(session, { light, zone });
    if (!editing)
      try {
        localStorage.setItem(key, JSON.stringify(session));
      } catch {
        canStore = false;
      }
  }
  function toolsFor(k) {
    const idx = profile.order.filter((x) => !profile.hidden.includes(x)).indexOf(k);
    return (
      '<span class="draggrip" title="גרירה">' +
      I("grip-vertical") +
      "</span><strong>" +
      modules[k][0] +
      '</strong><div class="wspace"></div>' +
      (idx > 0 ? tool("prev:" + k, "הקדמה בסדר", "chevron-up") : "") +
      (idx < ids.length - profile.hidden.length - 1 ? tool("next:" + k, "העברה קדימה", "chevron-down") : "") +
      tool("size:" + k, "שינוי גודל", "expand") +
      tool("show:" + k, "הסתרה", "eye-off")
    );
  }
  function layout() {
    board.classList.toggle("editing", editing);
    one("#editbar").hidden = !editing;
    one("#edit").setAttribute("aria-pressed", editing);
    one("#edit").setAttribute("aria-label", editing ? "שמירת התצוגה" : "התאמה אישית");
    one("#edit span").textContent = editing ? "שמירה" : "התאמה אישית";
    one("#profileName").textContent = styles[session.p];

    const w = board.clientWidth,
      cols = w < 705 ? 1 : w < 945 ? 2 : 3;
    let row = [],
      weight = 0;
    function flush() {
      if (!row.length) return;
      let used = 0;
      row.forEach(([k, n], ix) => {
        let c = ix === row.length - 1 ? 12 - used : Math.round((n * 12) / weight);
        used += c;
        boxes[k].style.gridColumn = "span " + c;
      });
      row = [];
      weight = 0;
    }
    for (let k of profile.order) {
      const el = boxes[k],
        hidden = profile.hidden.includes(k);
      el.hidden = hidden;
      el.draggable = false;
      el.querySelector(".piece").inert = editing;
      el.querySelector(".edittools").hidden = !editing;
      if (editing) el.querySelector(".edittools").innerHTML = toolsFor(k);
      if (!el.parentNode || el !== board.children[profile.order.indexOf(k)])
        board.insertBefore(el, board.children[profile.order.indexOf(k)] || null);
      if (hidden) continue;
      let n = profile.sizes[k] || modules[k][1];
      if (cols === 1 || (k === "chart" && big)) n = 12;
      if (cols === 2 && n === 4) n = 6;
      if (weight + n > 12 || row.length >= cols) flush();
      row.push([k, n]);
      weight += n;
    }
    flush();
    one(".wfull").innerHTML = I(big ? "minimize-2" : "maximize-2");
    one(".wfull").setAttribute("aria-label", big ? "הקטנת גרף" : "הרחבת גרף");
    boxes.chart.classList.toggle("maxchart", big);
    one(".smalltool").innerHTML = I("search");
    one(".wtheme").innerHTML = I(light ? "moon" : "sun");
    one("#board").classList.toggle("single", cols === 1);
  }
  let lastWidth = -1;
  new ResizeObserver(() => {
    if (board.clientWidth !== lastWidth) {
      lastWidth = board.clientWidth;
      requestAnimationFrame(layout);
    }
  }).observe(board);
  function openWidget(k) {
    hide();
    if (profile.hidden.includes(k)) {
      profile.hidden = profile.hidden.filter((x) => x !== k);
      layout();
      save();
    }
    const el = boxes[k],
      r = el.getBoundingClientRect();
    if (r.top < pane.getBoundingClientRect().top + 12 || r.bottom > innerHeight - 10)
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.classList.remove("flash");
    void el.offsetWidth;
    el.classList.add("flash");
  }
  function library() {
    popup(
      "רכיבי דף הבית",
      '<div class="choices">' +
        profile.order
          .map((k) =>
            button(
              "show:" + k,
              I(profile.hidden.includes(k) ? "eye-off" : "eye") + modules[k][0],
              profile.hidden.includes(k) ? "muted" : "shown",
            ),
          )
          .join("") +
        "</div>" +
        button("reset", "איפוס הסידור של התצוגה הנוכחית", "ghost") +
        button("close", "חזרה לעריכה", "blue"),
    );
  }
  function moveBox(k, dest) {
    const a = profile.order,
      from = a.indexOf(k),
      to = a.indexOf(dest);
    if (from < 0 || to < 0 || to === from) return;
    a.splice(from, 1);
    a.splice(to, 0, k);
    layout();
  }
  let grab = null,
    dest = null,
    pointerX = 0,
    pointerY = 0,
    frame = 0,
    pid = null;
  function hit() {
    const d = shadow.elementFromPoint(pointerX, pointerY)?.closest("[data-box]");
    if (dest !== d) {
      dest?.classList.remove("dropzone");
      dest = d && d !== grab ? d : null;
      dest?.classList.add("dropzone");
    }
  }
  function autopan() {
    if (!grab) return;
    if (pointerY < pane.getBoundingClientRect().top + 66 || pointerY > innerHeight - 58) {
      pane.scrollBy(0, pointerY < pane.getBoundingClientRect().top + 66 ? -10 : 10);
      hit();
    }
    frame = requestAnimationFrame(autopan);
  }
  board.addEventListener("pointerdown", (e) => {
    if (
      grab ||
      !editing ||
      e.button !== 0 ||
      e.target.closest("button") ||
      (e.pointerType !== "mouse" && !e.target.closest(".edittools"))
    )
      return;
    const b = e.target.closest("[data-box]");
    if (!b) return;
    e.preventDefault();
    grab = b;
    pid = e.pointerId;
    pointerX = e.clientX;
    pointerY = e.clientY;
    grab.classList.add("holding");
    board.setPointerCapture(pid);
    frame = requestAnimationFrame(autopan);
  });
  board.addEventListener("pointermove", (e) => {
    if (!grab || pid !== e.pointerId) return;
    pointerX = e.clientX;
    pointerY = e.clientY;
    hit();
  });
  function stopMove(e) {
    if (!grab || e.pointerId !== pid) return;
    if (e.type === "pointerup") {
      pointerX = e.clientX;
      pointerY = e.clientY;
      hit();
    }
    const a = grab,
      b = dest;
    a.classList.remove("holding");
    b?.classList.remove("dropzone");
    grab = dest = pid = null;
    cancelAnimationFrame(frame);
    if (editing && e.type === "pointerup" && b) moveBox(a.dataset.box, b.dataset.box);
  }
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((name) =>
    board.addEventListener(name, stopMove),
  );
  function resizeBox(k, n) {
    const shown = profile.order.filter((t) => !profile.hidden.includes(t));
    const same = shown.filter((t) => t !== k && boxes[t].offsetTop === boxes[k].offsetTop);
    const mate = {
      chart: "watch",
      watch: "chart",
      map: "radar",
      radar: "map",
      history: "season",
      season: "history",
    }[k];
    const other =
      same.length === 1
        ? same[0]
        : !same.length && shown.includes(mate) && Math.abs(shown.indexOf(mate) - shown.indexOf(k)) === 1
          ? mate
          : null;
    if (n < 12 && other && profile.sizes[other] !== 12) profile.sizes[other] = 12 - n;
    profile.sizes[k] = n;
    hide();
    layout();
  }
  const clockList = [
    ["טוקיו", "Asia/Tokyo", "jp", 540, 930],
    ["לונדון", "Europe/London", "gb", 480, 990],
    ["ניו יורק", "America/New_York", "us", 570, 960],
    ["ירושלים", "Asia/Jerusalem", "il", 0, 0],
  ];
  flag.il =
    '<rect width="24" height="24" fill="white"/><path d="M0 5H24M0 19H24" stroke="#2975d5" stroke-width="2.3"/><path d="M12 7l4.3 7.5H7.7zM12 17l4.3-7.5H7.7z" stroke="#2164b9" fill="none"/>';
  let clockFormat = clockList.map(
    (c) =>
      new Intl.DateTimeFormat("en-GB", {
        timeZone: c[1],
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      }),
  );
  one("#times").innerHTML =
    '<button class="clockhead" data-go="times">' +
    I("clock-3") +
    "שעוני עולם</button>" +
    clockList
      .map(([city, t, f], j) =>
        button(
          "times",
          ig(flag[f]) + "<span>" + city + '</span><time dir="ltr"></time><small></small>',
          "clock",
        ),
      )
      .join("");
  function clocks() {
    const now = new Date();
    if (host.hidden || !page.classList.contains("active")) return;
    stamp(now);
    all(".clock").forEach((el, j) => {
      let [city, t, f, start, finish] = clockList[j],
        p = Object.fromEntries(clockFormat[j].formatToParts(now).map((k) => [k.type, k.value])),
        v = +p.hour * 60 + +p.minute;
      const open =
        !["Sun", "Sat"].includes(p.weekday) && v >= start && v < finish && !(j === 0 && v >= 690 && v < 750);
      el.querySelector("time").textContent = p.hour + ":" + p.minute + ":" + p.second;
      el.querySelector("small").className = open ? "wup" : "";
      el.querySelector("small").textContent = j === 3 ? "מקומי" : open ? "פתוח" : "סגור";
    });
  }

  // Only the Terminal data service supplies quotes. Keep observations keyed by symbol,
  // never by the card that happened to be selected when the request started.
  const symbols = [
    "SPY",
    "QQQ",
    "^VIX",
    "^TNX",
    "CL=F",
    "GC=F",
    "BTC-USD",
    "ETH-USD",
    "SOL-USD",
    "NVDA",
    "MSFT",
    "META",
    "AMD",
    "NFLX",
    "TLT",
    "DX-Y.NYB",
    "XRP-USD",
    "FXE",
  ];
  const data = assets.map(() => []),
    values = {},
    failures = new Set(),
    loading = new Map(),
    completed = new Map();
  const num = Number.isFinite,
    esc = (v) =>
      String(v ?? "").replace(
        /[&<>"']/g,
        (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
      );
  const signed = (v) =>
    num(v) ? (v > 0 ? "עלייה של " : v < 0 ? "ירידה של " : "") + fmt(Math.abs(v)) + "%" : "אין שינוי זמין";
  const dateLabel = (d) => (/^\d{4}-\d\d-\d\d$/.test(d) ? d.split("-").reverse().join("/") : "");
  const validDate = (d) => typeof d === "string" && dateLabel(d) && num(Date.parse(d));
  const sources = (k, t, v, links = []) => window.WaveSources?.record("overview:" + k, t, String(v), links);
  const empty = (id, k) =>
    (one("#" + id).innerHTML = failures.has(k)
      ? button("retry", "הנתונים אינם זמינים · ניסיון נוסף", "blank")
      : '<div class="blank">טוען נתונים…</div>');
  const stamp = (now) => {
    const zone = WaveTime.zone(),
      i = Array.from(document.getElementById("homeTimezone").options).find((x) => x.value === zone);
    const opt = { timeZone: zone };
    one("#wdate").textContent = new Intl.DateTimeFormat("he-IL", {
      ...opt,
      month: "long",
      day: "numeric",
      weekday: "short",
    }).format(now);
    one("#wclock").textContent =
      new Intl.DateTimeFormat("en-GB", {
        ...opt,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(now) +
      " " +
      (i?.text || zone.split("/").at(-1).replaceAll("_", " "));
  };
  const movers = [
      [9, 10, 11, 12, 13],
      [6, 7, 8, 16],
    ],
    previousKey = "wave.overview.last";
  let previous = {},
    snapshot = {},
    scenario = 0,
    month = new Date().getMonth(),
    scheduled = 0;
  try {
    previous = JSON.parse(localStorage.getItem(previousKey) || "{}") || {};
  } catch {}
  function remember() {
    if (host.hidden || !page.classList.contains("active")) return;
    try {
      localStorage.setItem(previousKey, JSON.stringify({ ...previous, ...snapshot }));
    } catch {}
  }
  function schedule() {
    if (scheduled) return;
    scheduled = requestAnimationFrame(() => {
      scheduled = 0;
      if (!host.hidden && page.classList.contains("active")) render();
    });
  }
  const queue = [];
  let count = 0;
  function runQueue() {
    while (count < 3 && queue.length) {
      count++;
      queue
        .shift()()
        .finally(() => {
          count--;
          runQueue();
        });
    }
  }
  function read(key, route, accept, urgent = false, age = 300000) {
    if (loading.has(key) || Date.now() - (completed.get(key) || 0) < age) return;
    loading.set(key, true);
    failures.delete(key);
    async function start() {
      const abort = new AbortController(),
        timer = setTimeout(() => abort.abort(), 22000);
      try {
        const r = await fetch(API + "/api/" + route, { signal: abort.signal });
        if (!r.ok) throw Error();
        const d = await r.json();
        if (!d || d.error) throw Error();
        accept(d);
        completed.set(key, Date.now());
        failures.delete(key);
      } catch {
        failures.add(key);
      } finally {
        clearTimeout(timer);
        loading.delete(key);
        schedule();
      }
    }
    if (urgent) queue.unshift(start);
    else queue.push(start);
    runQueue();
  }
  // Keep timestamped quotes separate from completed, adjusted daily bars.
  const tape = new Map(),
    interrupted = new Set();
  let batch,
    channel,
    subscriptions = "",
    lastSocketTry = 0,
    lastRefresh = 0,
    lastPaint = 0;
  const active = () => !host.hidden && !document.hidden && page.classList.contains("active");
  const shortTime = (time) =>
    new Intl.DateTimeFormat("en-GB", {
      timeZone: WaveTime.zone(),
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(time * 1000);
  const dayAt = (time) =>
    new Intl.DateTimeFormat("en-GB", { timeZone: WaveTime.zone(), day: "2-digit", month: "2-digit" }).format(
      time * 1000,
    );
  const positive = (x) => Number.isFinite(x) && x > 0;
  function quoteStatus(i, compact = false) {
    const s = tape.get(i);
    if (!s) return interrupted.has(i) ? "סגירה" : "";
    const age = Math.max(0, Math.floor((Date.now() / 1000 - s.as_of) / 60));
    const time = shortTime(s.as_of);
    const phase =
      { pre: "טרום מסחר", post: "אחרי המסחר", regular: "מסחר", crypto: "קריפטו", continuous: "מסחר" }[
        s.session
      ] || "עדכון";
    if (interrupted.has(i)) return compact ? "לא עודכן" : "עדכון נכשל · " + dayAt(s.as_of) + " " + time;
    if (age >= 60) return (compact ? "" : "אחרון · ") + dayAt(s.as_of) + " " + time;
    if (age >= 3)
      return (compact ? time + " · " : "עיכוב של ") + age + " דק׳" + (compact ? "" : " · " + time);
    return compact
      ? time
      : phase +
          " · " +
          time +
          " · " +
          (s.stream && Date.now() / 1000 - s.as_of < 20 ? "חי" : s.interval === 300 ? "5 דקות" : "דקה");
  }
  function setQuote(i, s) {
    const a = assets[i],
      price = s.points?.at(-1)?.close ?? s.samples?.at(-1);
    if (!positive(price)) return;
    a[2] = price;
    a[3] = positive(s.previous) ? 100 * (price / s.previous - 1) : null;
    snapshot[symbols[i]] = { price, date: s.date };
    tape.set(i, s);
    interrupted.delete(i);
  }
  const tapeItems = new Map([
    [0, "spy"],
    [1, "qqq"],
    [2, "vix"],
    [3, "10y"],
    [4, "wti"],
    [5, "gold"],
    [6, "btc"],
    [15, "dxy"],
  ]);
  function showTape() {
    const quotes = {};
    for (const [i, id] of tapeItems) {
      const [, , price, pct, precision] = assets[i];
      if (!tape.has(i) || !positive(price)) continue;
      quotes[id] = {
        price: fmt(price, precision) + (i === 3 ? "%" : ""),
        status: quoteStatus(i),
        change: num(pct) ? (pct < 0 ? "↘" : pct > 0 ? "↗" : "") + fmt(Math.abs(pct)) + "%" : "⋯",
        tone: num(pct) ? (pct < 0 ? "dn" : "up") : "",
      };
    }
    window.WaveTape?.showHomeQuotes?.(quotes);
  }
  function closeChannel() {
    if (channel) {
      channel.onmessage = null;
      channel.close();
      channel = null;
    }
    subscriptions = "";
  }
  function stopQuotes() {
    batch?.abort();
    batch = null;
    lastRefresh = 0;
    window.WaveTape?.showHomeQuotes?.(null);
    closeChannel();
  }
  function streamCoins(indices) {
    const ids = indices
      .filter((i) => tape.get(i)?.source === "Coinbase Exchange")
      .map((i) => symbols[i])
      .sort();
    const key = ids.join(",");
    if (key === subscriptions && channel) return;
    if (!key) {
      closeChannel();
      return;
    }
    if (Date.now() - lastSocketTry < 8000) return;
    closeChannel();
    lastSocketTry = Date.now();
    try {
      const socket = new WebSocket("wss://ws-feed.exchange.coinbase.com");
      channel = socket;
      subscriptions = key;
      socket.onopen = () => {
        if (channel === socket)
          socket.send(JSON.stringify({ type: "subscribe", product_ids: ids, channels: ["ticker"] }));
      };
      socket.onclose = () => {
        if (channel === socket) {
          channel = null;
          subscriptions = "";
        }
      };
      socket.onmessage = (e) => {
        if (!active() || channel !== socket) return;
        let msg;
        try {
          msg = JSON.parse(e.data);
        } catch {
          return;
        }
        if (msg?.type !== "ticker" || !ids.includes(msg.product_id)) return;
        const i = symbols.indexOf(msg.product_id),
          s = tape.get(i);
        const price = Number(msg.price),
          ms = Date.parse(msg.time);
        if (
          !s ||
          s.source !== "Coinbase Exchange" ||
          !positive(price) ||
          !positive(ms) ||
          ms / 1000 < s.as_of ||
          ms > Date.now() + 5000 ||
          ms < Date.now() - 90000 ||
          new Date(ms).toISOString().slice(0, 10) !== s.date
        )
          return;
        const time = Math.floor(ms / 300000) * 300;
        if (s.points) {
          const end = s.points.at(-1);
          if (time > end.time) s.points.push({ time, open: price, high: price, low: price, close: price });
          else {
            end.high = Math.max(price, end.high ?? price);
            end.low = Math.min(price, end.low ?? price);
            end.close = price;
          }
        } else if (s.samples?.length) s.samples[s.samples.length - 1] = price;
        s.as_of = ms / 1000;
        s.stream = true;
        setQuote(i, s);
        if (!lastPaint)
          lastPaint = setTimeout(() => {
            lastPaint = 0;
            if (!active()) return;
            showTape();
            if (!editing) {
              market();
              radar();
              movement();
              updatePeriod();
            }
            if (range === 5 && tape.get(selected)?.stream && tip.hidden) chart();
          }, 650);
      };
    } catch {
      channel = null;
    }
  }
  function acceptQuote(i, s) {
    const old = tape.get(i);
    if (
      !s ||
      s.unavailable ||
      s.symbol !== symbols[i] ||
      !validDate(s.date) ||
      !positive(s.as_of) ||
      s.as_of * 1000 > Date.now() + 60000 ||
      ![60, 300].includes(s.interval)
    )
      throw Error();
    if (Array.isArray(s.points)) {
      if (
        !s.points.length ||
        !s.points.every(
          (p, j) =>
            positive(p.close) &&
            positive(p.time) &&
            p.time <= s.as_of &&
            (!j || p.time > s.points[j - 1].time),
        )
      )
        throw Error();
    } else if (i === selected || !s.samples?.length || !s.samples.every(positive)) throw Error();
    if (old && old.as_of > s.as_of && (old.points || old.stream || !s.points)) {
      // A newer socket trade can arrive while the selected chart is loading.
      if (!old.points && s.points && old.source === s.source && old.date === s.date && old.stream) {
        const end = s.points.at(-1),
          price = old.samples.at(-1);
        if (Math.floor(old.as_of / s.interval) === Math.floor(end.time / s.interval)) {
          end.close = price;
          end.high = Math.max(end.high ?? price, price);
          end.low = Math.min(end.low ?? price, price);
        } else
          s.points.push({
            time: Math.floor(old.as_of / s.interval) * s.interval,
            open: null,
            low: null,
            high: null,
            close: price,
          });
        old.points = s.points;
      }
      return;
    }
    setQuote(i, s);
    sources(
      "quotes:" + symbols[i],
      "מסחר תוך יומי · " + assets[i][0],
      s.source +
        " · " +
        new Date(s.as_of * 1000).toISOString() +
        (s.session === "crypto"
          ? " · שער בדולר ביחס לפתיחת היום לפי UTC"
          : " · שינוי מול הסגירה הקודמת. כולל מסחר מורחב כשזמין.") +
        " · הזמינות והעיכוב תלויים בספק. הנר האחרון עשוי להשתנות.",
    );
  }
  async function refreshQuotes(force = false) {
    if (!active() || (!force && (batch || Date.now() - lastRefresh < 16000))) return;
    batch?.abort();
    const request = new AbortController();
    batch = request;
    lastRefresh = Date.now();
    const focus = selected,
      ids = [
        ...new Set([
          focus,
          ...profile.watch,
          ...tapeItems.keys(),
          ...profile.follow,
          ...movers[profile.opt.movers],
        ]),
      ];
    const timeout = setTimeout(() => request.abort(), 18000);
    try {
      const r = await fetch(
        API + "/api/home-intraday?symbols=" + encodeURIComponent(ids.map((i) => symbols[i]).join(",")),
        { signal: request.signal, cache: "no-store" },
      );
      if (!r.ok) throw Error();
      const { items } = await r.json();
      if (batch !== request || !active()) return;
      if (!Array.isArray(items)) throw Error();
      ids.forEach((i) => {
        try {
          acceptQuote(
            i,
            items.find((s) => s.symbol === symbols[i]),
          );
        } catch {
          interrupted.add(i);
        }
      });
      streamCoins(ids);
      remember();
    } catch {
      if (batch === request) ids.forEach((i) => interrupted.add(i));
    } finally {
      clearTimeout(timeout);
      if (batch === request) {
        batch = null;
        if (active()) showTape();
        if (active() && !editing) {
          market();
          chart();
          radar();
          updatePeriod();
          movement();
          updateSector();
        }
      }
    }
  }
  function getPrices(i, first = false) {
    const sym = symbols[i];
    if (!sym) return;
    read(
      "price" + i,
      "price-history?symbol=" + encodeURIComponent(sym) + "&range=1y",
      (d) => {
        if (d.symbol !== sym || !Array.isArray(d.points)) throw Error();
        const points = d.points
          .filter((p) => validDate(p.date) && num(p.close) && p.close > 0)
          .sort((a, b) => a.date.localeCompare(b.date));
        if (points.length < 2) throw Error();
        const last = points.at(-1);
        data[i] = points;
        if (!tape.has(i)) {
          assets[i][2] = num(last.raw_close) ? last.raw_close : last.close;
          assets[i][3] = num(last.change_pct) ? last.change_pct : null;
          snapshot[sym] = { price: assets[i][2], date: last.date };
        }
        remember();
        sources(
          "price:" + sym,
          "מחירים · " + sym,
          [
            d.meta?.price_source || "Wave price history",
            d.price_basis,
            "טווחים מרובי ימים מציגים סדרה מתואמת עד הסגירה האחרונה. בהיעדר מסחר תוך יומי מוצג שער הסגירה ברשימה.",
            dateLabel(last.date),
          ]
            .filter(Boolean)
            .join(" · "),
        );
      },
      first,
    );
  }
  function receive(k, d) {
    if (!d) return;
    values[k] = d;
    failures.delete(k);
    schedule();
  }
  window.WaveHome = { receive };
  function extras() {
    movers[profile.opt.movers].forEach((i) => getPrices(i));
    [0, 1, 6].forEach((i) => getPrices(i));
    const pair = profile.opt.flows ? "ETHUSD" : "BTCUSD";
    read(pair, "flows/crypto?pair=" + pair + "&period=1h", (d) => {
      if (!d.series) throw Error();
      values[pair] = d;
      sources(
        pair,
        "פוזיציות · " + pair,
        "יחס לונג ושורט בחוזים לפי " +
          (d.meta?.source || "Wave") +
          ". שיעור הפוזיציות אינו מדד לגיוסים ולפדיונות.",
      );
    });
    const ticker = ["SPY", "GLD", "BTC-USD"][profile.opt.season],
      sk = "season" + ticker;
    read(
      sk,
      "research-seasonality?symbol=" + encodeURIComponent(ticker),
      (d) => {
        if (d.symbol !== ticker || !Array.isArray(d.historical_average) || !d.years_used?.length)
          throw Error();
        values[sk] = d;
        sources(
          sk,
          "עונתיות · " + ticker,
          "תשואה מצטברת ממוצעת מתחילת השנה עד סוף כל חודש בשנים " +
            d.years_used.join(", ") +
            ". " +
            (d.meta?.source || ""),
        );
      },
      false,
      3600000,
    );
    const firm = profile.follow.find((i) => i >= 9 && i <= 13) ?? 9;
    const skey = "forms" + firm;
    read(
      skey,
      "research-insider-filings?symbol=" + symbols[firm],
      (d) => {
        if (!Array.isArray(d.filings)) throw Error();
        values[skey] = d.filings
          .filter((x) => validDate(x.filed) && /^https:\/\/www\.sec\.gov\/Archives\//.test(x.source_url))
          .slice(0, 3);
        sources(
          skey,
          "דיווחי בעלי עניין · " + symbols[firm],
          "דיווח בטופס 4 אינו בהכרח קנייה או מכירה. תאריך ההגשה עשוי להיות מאוחר מתאריך הפעולה.",
          values[skey].map((x) => ({ title: dateLabel(x.filed), url: x.source_url })),
        );
      },
      false,
      3600000,
    );
  }
  function ensureData() {
    if (host.hidden || !page.classList.contains("active")) return;
    refreshQuotes(true);
    getPrices(selected, true);
    read(
      "risk",
      "risk-signals",
      (d) => {
        if (!num(d.score?.composite)) throw Error();
        values.risk = d;
        snapshot.risk = d.score.composite;
        remember();
        sources(
          "risk",
          "תיאבון לסיכון · Wave",
          "השינוי מוצג בנקודות ביחס לקריאה שנשמרה בביקור הקודם בדפדפן הזה. " +
          Object.entries(d.score.signals || {})
            .map(
              ([key, s]) =>
                (signals[key] || key) +
                " " +
                fmt(s.score, 0) +
                " מתוך 100 · משקל " +
                fmt(100 * s.weight, 0) +
                "%",
            )
            .join(" · ") +
            " · " +
            (d.meta?.source || "") +
            " " +
            (d.meta?.calculated_at || ""),
        );
      },
      true,
    );
    new Set([...profile.watch, ...profile.follow]).forEach((i) => getPrices(i));
    extras();
  }
  function spark(i) {
    const s = tape.get(i);
    const a = s?.samples || s?.points?.map((p) => p.close) || data[i].slice(-22).map((p) => p.close);
    if (a.length < 2) return "<span></span>";
    const min = Math.min(...a),
      height = Math.max(Math.max(...a) - min, 1e-8);
    const line = a
      .map(
        (v, j) => ((j * 100) / (a.length - 1)).toFixed(2) + "," + (23 - ((v - min) * 20) / height).toFixed(2),
      )
      .join(" ");
    const color = "var(--" + (assets[i][3] >= 0 ? "up" : "down") + ")";
    return (
      '<svg class="wspark" viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true"><polygon opacity=".08" fill="' +
      color +
      '" points="0,26 ' +
      line +
      ' 100,26"/><polyline vector-effect="non-scaling-stroke" stroke-linejoin="round" fill="none" stroke="' +
      color +
      '" stroke-width="1.3" points="' +
      line +
      '"/></svg>'
    );
  }

  function marketLead() {
    const lead = one(".marketLead");
    const ids = [1, 0].filter((i) =>
      num(assets[i][3]) && !interrupted.has(i) && validDate(tape.get(i)?.date)
    );
    const date = ids.map((i) => tape.get(i).date).sort().at(-1);
    const parts = ids.filter((i) => tape.get(i).date === date).map((i) => {
      const pct = assets[i][3];
      const direction = Math.abs(pct) < 0.005 ? "ללא שינוי" :
        (pct > 0 ? "בעלייה של " : "בירידה של ") + fmt(Math.abs(pct)) + "%";
      return assets[i][0] + " " + direction;
    });
    lead.hidden = !parts.length;
    const summary = parts.join("  ·  ") + (date && date !== new Date().toISOString().slice(0, 10) ? " (" + dateLabel(date) + ")" : "");
    if (lead.textContent !== summary) {
      lead.textContent = summary;
      sources("headline", "תמונת השוק", summary ? dateLabel(date) + " · שינוי ביחס לסגירה הקודמת · " + summary : "אין נתונים");
    }
  }
  function market() {
    marketLead();
    const ids = profile.watch.slice();
    if (sort) ids.sort((i, j) => (sort === 1 ? 1 : -1) * ((assets[j][3] ?? 0) - (assets[i][3] ?? 0)));
    one("#wlist").style.gridTemplateRows =
      "repeat(" + ids.length + "," + (ids.length >= 6 ? "1fr" : "minmax(44px,66px)") + ")";
    one("#wlist").innerHTML = ids
      .map((i) => {
        const a = assets[i];
        return (
          '<button class="wrow" data-id="' +
          i +
          '" aria-label="' +
          a[1] +
          " " +
          a[7] +
          '" aria-pressed="' +
          (selected === i) +
          '"><span class="wname">' +
          coin(i) +
          a[0] +
          "</span>" +
          spark(i) +
          '<span class="liveValue" dir="ltr">' +
          fmt(a[2], a[4]) +
          (i === 3 && num(a[2]) ? "%" : "") +
          '<small dir="rtl" class="' +
          (interrupted.has(i) || Date.now() / 1000 - tape.get(i)?.as_of > 180 ? "lag" : "") +
          '">' +
          quoteStatus(i, true) +
          "</small>" +
          "</span>" +
          (!tape.has(i) && failures.has("price" + i) ? '<span class="wdown">לא עודכן</span>' : change(a[3])) +
          "</button>"
        );
      })
      .join("");
    one("#wsort").firstChild.textContent = ["שינוי יומי", "מהעלייה החדה", "מהירידה החדה"][sort];
  }
  const plot = one("#wgraph"),
    tip = one(".wtip");
  let pick = null;
  function chart() {
    const a = assets[selected],
      prices = data[selected];
    const end = Date.parse(prices.at(-1)?.date);
    const day = range === 5,
      session = tape.get(selected);
    const rows = day
      ? session?.points || []
      : range === 0
        ? prices.slice(-2)
        : prices.filter((p) => Date.parse(p.date) >= end - [1, 7, 31, 92, 366][range] * 864e5);
    const v = rows.map((p) => p.close),
      N = v.length;
    one("#wselection").innerHTML =
      coin(selected) +
      '<span dir="ltr">' +
      a[1] +
      "</span>" +
      (a[1] === a[0] ? "" : '<small dir="ltr">' + a[0] + "</small>");
    const delta = day ? (N ? a[3] : null) : N > 1 ? 100 * (v[N - 1] / v[0] - 1) : null;
    one("#wquote").innerHTML =
      "<small>" +
      a[6] +
      "</small>" +
      change(delta) +
      "<strong>" +
      fmt(v[N - 1], a[4]) +
      (selected === 3 ? "%" : "") +
      "</strong>";
    pick = null;
    tip.hidden = true;
    const candles = mode === "candle" && rows.every((p) => num(p.open) && num(p.high) && num(p.low));
    const date = rows.at(-1)?.date;
    const label = one(".wdemo");
    label.classList.toggle(
      "recent",
      !!(day && session && !interrupted.has(selected) && Date.now() / 1000 - session.as_of < 180),
    );
    label.textContent = day
      ? quoteStatus(selected)
      : N < 2
        ? ""
        : (failures.has("price" + selected) ? "עדכון נכשל · " : "סגירה · ") + dateLabel(date);
    if (N && mode === "candle" && !candles) label.textContent += " · קו בלבד";
    if (N < 2) {
      const retry = day
        ? interrupted.has(selected) && !batch
        : failures.has("price" + selected) || prices.length > 1;
      plot.replaceChildren();
      const msg = N ? "ממתין לתצפית נוספת" : retry ? "אין נתונים בטווח" : "טוען מחירים";
      plot.setAttribute("aria-label", msg);
      one(".graphState").innerHTML = retry
        ? button("retry", msg + " · ניסיון נוסף", "ghost") +
          (day ? button("weekly", "לגרף השבועי", "ghost") : "")
        : msg + "…";
      return;
    }
    one(".graphState").replaceChildren();
    const W = Math.floor(plot.clientWidth),
      H = Math.floor(plot.clientHeight);
    if (W < 110 || H < 65) return;
    const dt = (f) =>
      day
        ? shortTime(rows[Math.round(f * (N - 1))].time)
        : dateLabel(rows[Math.round(f * (N - 1))].date).slice(0, range === 4 ? 10 : 5);
    const firstTime = rows[0].time,
      span = day ? rows.at(-1).time - firstTime : 0;
    const fraction = (j) => (day && span > 0 ? (rows[j].time - firstTime) / span : j / (N - 1));
    const mx = Math.max(...(candles ? rows.map((r) => r.high) : v)),
      mn = Math.min(...(candles ? rows.map((r) => r.low) : v)),
      gap = Math.max(mx - mn, mx * 0.00001);

    const step0 = gap / 3.8,
      pow = 10 ** Math.floor(Math.log10(step0)),
      step = pow * [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((x) => x * pow >= step0 * 0.999);
    const prec = Math.max(
      0,
      Math.min(
        4,
        Math.ceil(-Math.log10(step * 1.001)) + (Number.isInteger(+(step / pow).toFixed(4)) ? 0 : 1),
      ),
    );
    const pmax = mx + 0.12 * gap,
      pmin = mn - 0.1 * gap,
      top = 5,
      bot = H - 24,
      left = candles ? Math.min(17, W / (2 * N)) : 6;
    const digits = Math.max(prec, Math.min(a[4], 3)),
      right = W - 18 - Math.max(53, fmt(v[N - 1], digits).length * 7.9);
    const X = (f) => left + f * (right - left),
      Y = (y) => top + ((pmax - y) * (bot - top)) / (pmax - pmin);
    const formatVal = (n) => fmt(n, digits);
    const valueTag = fmt(v[N - 1], a[4]);
    const yEnd = Y(v[N - 1]),
      path = v
        .map((n, j) => (j === 0 ? "M" : "L") + X(fraction(j)).toFixed(2) + " " + Y(n).toFixed(2))
        .join(" ");
    const txt = (x, y, t, anchor = "start", cl = "var(--dim)") =>
      '<text x="' +
      x +
      '" y="' +
      y +
      '" text-anchor="' +
      anchor +
      '" fill="' +
      cl +
      '" font-size="12" font-family="Inter,Arial" font-weight="450">' +
      t +
      "</text>";
    let html =
      '<defs><linearGradient id="wfill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--blue)" stop-opacity=".37"/><stop offset=".54" stop-color="var(--blue)" stop-opacity=".1"/><stop offset="1" stop-color="var(--blue)" stop-opacity=".005"/></linearGradient></defs>';
    for (let j = Math.ceil(pmin / step); j * step < pmax; j++) {
      const q = j * step,
        y = Y(q);
      html +=
        '<path d="M' +
        left +
        " " +
        y +
        "H" +
        right +
        '" stroke="var(--line)" stroke-dasharray="3 4" stroke-width=".85"/>';
      if (Math.abs(y - yEnd) > 17 && y + 12 < bot + 7) html += txt(W - 5, y + 3.5, fmt(q, prec), "end");
    }
    const count = Math.min(N, Math.max(2, Math.floor((right - left) / (range === 4 ? 97 : 74)) + 1));
    for (let j = 0; j < count; j++) {
      const f = day ? j / (count - 1) : Math.round(((N - 1) * j) / (count - 1)) / (N - 1),
        x = X(f);
      if (j && j < count - 1)
        html +=
          '<path d="M' +
          x +
          " " +
          top +
          "V" +
          bot +
          '" stroke="var(--softer)" stroke-width=".7" opacity=".48" stroke-dasharray="2 5"/>';
      html += txt(
        x,
        H - 5,
        day ? shortTime(firstTime + span * f) : dt(f),
        j === 0 ? "start" : j === count - 1 ? "end" : "middle",
      );
    }
    if (!candles) {
      html +=
        '<path d="' +
        path +
        " L" +
        right +
        " " +
        bot +
        "H" +
        left +
        'Z" fill="url(#wfill)"/><path d="' +
        path +
        '" fill="none" stroke="var(--blue)" stroke-width="6" opacity=".08"/><path d="' +
        path +
        '" fill="none" stroke="var(--blue)" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.1"/>';
    } else {
      const dx = (right - left) / N;
      for (const [j, row] of rows.entries()) {
        const { open: o, close: c, high: h, low: l } = row,
          x = X(fraction(j)),
          col = c >= o ? "var(--up)" : "var(--down)";
        html +=
          '<path d="M' +
          x +
          " " +
          Y(h) +
          "V" +
          Y(l) +
          '" stroke="' +
          col +
          '" stroke-width="1.1"/><rect x="' +
          (x - Math.min(9, dx * 0.33)) +
          '" y="' +
          Math.min(Y(o), Y(c)) +
          '" width="' +
          Math.min(18, dx * 0.66) +
          '" height="' +
          Math.max(1.4, Math.abs(Y(o) - Y(c))) +
          '" fill="' +
          col +
          '" rx=".7"/>';
      }
    }
    html +=
      '<path d="M' +
      left +
      " " +
      yEnd +
      "H" +
      (right + 6) +
      '" stroke="var(--blue)" opacity=".63" stroke-dasharray="3 4"/>';
    if (!candles)
      html +=
        '<circle cx="' +
        right +
        '" cy="' +
        yEnd +
        '" r="8" opacity=".22" fill="var(--blue)"/><circle cx="' +
        right +
        '" cy="' +
        yEnd +
        '" r="4.4" fill="var(--blue)" stroke="var(--surface)" stroke-width="1.5"/>';
    html +=
      '<rect x="' +
      (right + 8) +
      '" y="' +
      (yEnd - 10) +
      '" rx="4" width="' +
      (W - right - 8) +
      '" height="20" fill="var(--price-tag)"/>' +
      txt((right + 8 + W) / 2, yEnd + 3.7, valueTag, "middle", "var(--price-text)") +
      '<g id="wcross" visibility="hidden"><path d="M0 ' +
      top +
      "V" +
      bot +
      '" stroke="var(--dim)" stroke-dasharray="4 3"/><circle r="4.6" fill="var(--ink)" stroke="var(--blue)" stroke-width="2"/></g>';
    plot.innerHTML = html;
    plot.setAttribute("aria-label", a[0] + " " + dt(0) + " עד " + dt(1) + " · " + a[6]);
    tip.hidden = true;
    pick = (e) => {
      const cx = e.clientX - plot.getBoundingClientRect().left;
      const f = Math.max(0, Math.min(1, (cx - left) / (right - left)));
      const ix = day
          ? rows.reduce((j, r, k) => (Math.abs(fraction(k) - f) < Math.abs(fraction(j) - f) ? k : j), 0)
          : Math.round(f * (N - 1)),
        x = X(fraction(ix)),
        y = Y(v[ix]);
      let cross = one("#wcross");
      cross.setAttribute("visibility", "visible");
      cross.setAttribute("transform", "translate(" + x + " 0)");
      cross.querySelector("circle").setAttribute("cy", y);
      tip.textContent =
        (day ? dayAt(rows[ix].time) + " " : "") + dt(ix / (N - 1)) + "  ·  " + formatVal(v[ix]);
      tip.hidden = false;
      tip.style.left =
        Math.max(2, Math.min(x + (x > right * 0.55 ? -tip.offsetWidth - 12 : 12), W - tip.offsetWidth - 2)) +
        "px";
      tip.style.top = Math.max(0, y - 38) + "px";
    };
  }
  plot.addEventListener("pointermove", (e) => pick && pick(e));
  plot.addEventListener("pointerdown", (e) => pick && pick(e));
  plot.addEventListener("pointerleave", () => {
    tip.hidden = true;
    one("#wcross")?.setAttribute("visibility", "hidden");
  });
  function repaint() {
    ui.classList.toggle("light", light);
    all("[data-range]").forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.range) === range));
    all("[data-type]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.type === mode));
    market();
    calendar();
    chart();
  }
  const resizer = new ResizeObserver(() => {
    if (!host.hidden) chart();
  });
  resizer.observe(one(".wchart"));
  function risk() {
    if (!num(values.risk?.score?.composite)) {
      empty("gauge", "risk");
      return;
    }
    const v = values.risk.score.composite,
      regime = typeof riskScoreToLabel === "function" ? riskScoreToLabel(v) : "",
      label = {
        "EXTREME RISK-OFF": "תיאבון נמוך מאוד לסיכון",
        "RISK-OFF": "תיאבון נמוך לסיכון",
        NEUTRAL: "תיאבון ניטרלי לסיכון",
        "RISK-ON": "תיאבון מוגבר לסיכון",
        "EXTREME RISK-ON": "תיאבון גבוה מאוד לסיכון",
      }[regime] || "תיאבון לסיכון",
      tone = regime.endsWith("-ON") ? "wup" : regime.endsWith("-OFF") ? "wdown" : "",
      a = (v / 100 - 1) * Math.PI;
    one("#gauge").innerHTML = button(
      "risk",
      '<svg viewBox="0 0 230 126" width="216" aria-label="' +
        v +
        ' מתוך 100"><defs><linearGradient id="heat"><stop stop-color="#f36480"/><stop offset=".48" stop-color="#f1ce67"/><stop offset="1" stop-color="#31d4bd"/></linearGradient></defs><path d="M17 109 A98 98 0 0 1 213 109" pathLength="100" fill="none" stroke="url(#heat)" stroke-width="13" stroke-dasharray="2.1 .4"/><circle cx="' +
        (115 + 98 * Math.cos(a)) +
        '" cy="' +
        (109 + 98 * Math.sin(a)) +
        '" fill="var(--ink)" stroke="var(--surface)" stroke-width="3" r="8"/><g text-anchor="middle" fill="var(--dim)" font-size="13"><text x="17" y="125">0</text><text x="213" y="125">100</text><text x="115" y="112">מתוך 100</text><text fill="var(--ink)" x="115" y="89" font-size="44" font-weight="650">' +
        v +
        '</text></g></svg><span class="' + tone + '">' + label + "</span><small>" +
        riskDelta(v) + "</small>",
      "meter",
    );
  }
  function art(j) {
    let p = "";
    for (let i = 0; i < 22; i++) {
      const a = i / 21;
      const d = [
        "M0 " +
          (90 - i * 3) +
          " Q70 " +
          (4 + i * 5) +
          " 131 51 T250 " +
          (30 + i * 2) +
          " T400 " +
          (5 + i * 3),
        "M0 " +
          (62 + i * 1.4) +
          " L90 " +
          (40 + i * 1.8) +
          " L130 " +
          (50 + i * 2) +
          " L240 " +
          (10 + i * 2.3) +
          " L320 " +
          (30 + i * 1.2) +
          " L400 " +
          i * 2,
        "M0 " +
          (30 + i * 2.4) +
          " C130 " +
          (160 - i * 6) +
          " 140 " +
          (-68 + i * 7) +
          " 235 " +
          (47 - a * 30) +
          " S345 " +
          (90 - i * 4) +
          " 410 7",
      ][j];
      p +=
        '<path fill="none" d="' +
        d +
        '" stroke="currentColor" opacity="' +
        (0.25 + Math.cos(i * 0.26) ** 2 * 0.5) +
        '"/>';
    }
    return '<svg viewBox="0 0 400 105" preserveAspectRatio="none" aria-hidden="true">' + p + "</svg>";
  }
  const sectorNames = {
    XLK: "טכנולוגיה",
    XLC: "תקשורת",
    XLB: "חומרי גלם",
    XLP: "צריכה בסיסית",
    XLV: "בריאות",
    XLY: "צריכה מחזורית",
    XLF: "פיננסים",
    XLE: "אנרגיה",
    XLU: "תשתיות",
    XLI: "תעשייה",
    XLRE: "נדל״ן",
  };
  const signals = {
    vix_level: "תנודתיות",
    breadth: "רוחב השוק",
    credit: "אשראי",
    sector_rotation: "תנועת סקטורים",
    put_call: "יחס אופציות",
    spy_200dma: "ממוצע 200 יום",
    vix_term_structure: "מבנה התנודתיות",
  };
  const riskDelta = (v) => {
    const prev = previous.risk;
    if (!num(prev)) {
      const date = dateLabel(values.risk.meta?.calculated_at?.slice(0, 10));
      return date ? "נכון ל־" + date : "לכל הרכיבים";
    }
    if (prev === v) return "ללא שינוי מאז הביקור האחרון";
    const delta = Number((v - prev).toFixed(4));
    return 'שינוי אחרון <bdi dir="ltr">' + (delta > 0 ? "+" : "") + delta +
      '</bdi> נק׳<br>מ־' + prev + " ל־" + v + " מאז הביקור האחרון";
  };
  function calendar() {
    const root = one("#eventsToday");
    const sameDay = new Intl.DateTimeFormat("en-CA", {
      timeZone: WaveTime.zone(),
      year: "numeric",
      day: "2-digit",
      month: "2-digit",
    });
    if (!Array.isArray(values.calendar)) {
      empty("eventsToday", "calendar");
      return;
    }
    const events = values.calendar
      .filter(
        (e) => num(Date.parse(e.date)) && sameDay.format(new Date(e.date)) === sameDay.format(new Date()),
      )
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
    values.today = events;
    root.innerHTML =
      events
        .map((e, i) => [e, i])
        .sort(
          ([a], [b]) =>
            ["High", "Medium", "Low"].indexOf(a.impact) - ["High", "Medium", "Low"].indexOf(b.impact),
        )
        .slice(0, 4)
        .sort((a, b) => a[1] - b[1])
        .map(([e, i]) =>
          button(
            "event:" + i,
            '<b dir="auto">' +
              esc(e.title) +
              "</b>" +
              (e.impact === "High" ? '<em class="importance">חשיבות גבוהה</em>' : "") +
              "<time>" + eventTime(e) +
              "</time>",
            "eventRow",
          ),
        )
        .join("") || '<p class="blank">אין אירועים להיום ביומן</p>';
  }
  const eventTime = (e) =>
    new Intl.DateTimeFormat("en-GB", {
      timeZone: WaveTime.zone(),
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(e.date));
  function news() {
    const lead = values.news?.stories?.[0];
    if (!lead) {
      empty("leadStory", "news");
      return;
    }
    const image = storyImageUrl(lead);
    if (one("#leadStory").dataset.story === lead.title) return;
    one("#leadStory").dataset.story = lead.title;
    one("#leadStory").innerHTML = button(
      "headline:0",
      (image ? '<img referrerpolicy="no-referrer" alt="" src="' + esc(image) + '">' : art(0)) +
        "<small>" +
        esc(_catalystLabel(lead)) +
        '</small><strong dir="auto">' +
        esc(lead.title) +
        "</strong>",
      "cover",
    );
    const img = one(".cover img");
    if (img)
      img.onerror = () => {
        img.remove();
        one(".cover").insertAdjacentHTML("afterbegin", art(0));
      };
  }
  function explain(text) {
    const match = profile.follow.filter((i) =>
      [assets[i][0], assets[i][1], assets[i][7]].some((word) =>
        text.toLowerCase().includes(word.toLowerCase()),
      ),
    );
    return match.length
      ? info("מוזכר ברשימת המעקב שלך") + match.map(stockopt).join("")
      : info("אין אזכור ישיר לנכס ברשימת המעקב שלך.");
  }
  function radar() {
    one("#wi-alerts").innerHTML =
      profile.follow
        .map((j) => {
          const a = assets[j],
            t = profile.thresholds[j],
            p = a[2],
            ready = num(p),
            diff = t && ready ? (p / t - 1) * 100 : null;
          const name = a[7],
            head =
              name +
              (num(diff)
                ? (diff < 0 ? " מתחת לרף " : diff > 0 ? " מעל לרף " : " ברף ") +
                  fmt(t, Number.isInteger(t) ? 0 : a[4])
                : ready
                  ? " · " + signed(a[3])
                  : failures.has("price" + j)
                    ? " · אין מחיר זמין"
                    : " · בטעינה");
          const meta = num(diff)
            ? "מרחק של " + fmt(Math.abs(diff), 1) + "%"
            : quoteStatus(j, true) || dateLabel(data[j].at(-1)?.date);
          const why = ready
            ? "המחיר האחרון הוא " +
              fmt(p, a[4]) +
              " " +
              a[6] +
              ". " +
              (num(diff)
                ? "המרחק מהרף שבחרת הוא " + fmt(Math.abs(t - p), a[4]) + "."
                : "אפשר לקבוע רף להשוואה מול המחיר האחרון.")
            : "אין כרגע מחיר זמין.";
          return (
            '<div class="wi-event"><button data-row="' +
            j +
            '" aria-expanded="' +
            (state.detail === j) +
            '">' +
            coin(j) +
            "<span><strong>" +
            head +
            "</strong><small><b>" +
            a[0] +
            "</b>　" +
            meta +
            "</small></span>" +
            I("chevron-down") +
            '</button><div class="alertDetail" ' +
            (state.detail === j ? "" : "hidden") +
            "><p>" +
            why +
            "</p>" +
            button("plot:" + j, "פתיחת גרף") +
            button("limit:" + j, t ? "שינוי רף" : "הגדרת רף") +
            "</div></div>"
          );
        })
        .join("") || button("follow", "בחירת נכסים למעקב", "ghost");
  }
  function updatePeriod() {
    all("[data-window]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.window === state.period));
    const moves = profile.watch
      .map((i) => {
        const last = data[i].at(-1),
          a = assets[i],
          prev = previous[symbols[i]],
          week = data[i].find((p) => Date.parse(p.date) >= Date.parse(last?.date) - 7 * 864e5);
        const pct =
          state.period === 0
            ? prev?.price > 0 && num(a[2]) && prev.date <= (tape.get(i)?.date ?? last?.date)
              ? (a[2] / prev.price - 1) * 100
              : null
            : state.period === 1
              ? a[3]
              : week && week !== last
                ? (last.close / week.close - 1) * 100
                : null;
        return { i, pct };
      })
      .filter((m) => num(m.pct))
      .sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct));
    const first = moves[0];
    one("#wi-lead").textContent = first
      ? first.pct === 0
        ? "המחירים לא השתנו"
        : "התנועה הבולטת ברשימה שלך"
      : "עדיין אין בסיס להשוואה";
    one("#wi-copy").textContent = first
      ? moves
          .slice(0, 2)
          .map((m) => assets[m.i][0] + " · " + signed(m.pct))
          .join("　")
      : state.period === 0
        ? "בביקור הבא נציג כאן את השינוי במחירים. אפשר לבחור גם ביום מסחר או בשבוע."
        : "ממתינים למחירים מתאימים.";
    one("#wi-spark").innerHTML = moves
      .slice(0, 3)
      .map(({ i, pct }) => "<div><small>" + assets[i][0] + "</small>" + change(pct) + "</div>")
      .join("");
  }
  const breadthKey = (fund) => "breadth:" + fund + ":" + values.sectors.session;
  function companyBreadth(fund) {
    const key = breadthKey(fund), session = values.sectors.session;
    if (!failures.has(key)) {
      read(key, "sector-breadth?sector=" + fund + "&session=" + encodeURIComponent(session), (d) => {
        const counts = [d.up, d.down, d.flat, d.missing];
        if (d.fund !== fund || d.session !== session || !validDate(session) ||
            !counts.every((n) => Number.isInteger(n) && n >= 0) || d.total <= d.missing ||
            counts.reduce((a,b) => a+b,0) !== d.total) throw Error();
        values[key] = d;
        sources("companies:" + fund, "רוחב הסקטור · " + sectorNames[fund],
          "הרכב קרן " + fund + " של State Street ליום " + dateLabel(d.as_of) +
          ". מחירי המסחר הרגיל מ Yahoo Finance ליום " + dateLabel(session) +
          " לעומת הסגירה ב " + dateLabel(d.previous_session) +
          ". כל חברה נספרת פעם אחת. באלפאבית, פוקס וניוז קורפ נבחרת מניית A כשיש לה נתון. " +
          "מחירים מושווים בסנטים. חברה ללא שני מחירים מוצגת בנפרד.");
      }, true, values[key]?.missing ? 60000 : 300000);
    }
    return failures.has(key) ? null : values[key];
  }
  function updateSector() {
    const rows = values.sectors?.sectors?.filter((s) => sectorNames[s.symbol] && num(s.pct)) || [];
    if (!rows.length) {
      empty("wi-map", "sectors");
      for (const id of ["wi-sector","wi-count","wi-band","wi-legend"]) one("#"+id).replaceChildren();
      return;
    }
    const selected = rows.find((s) => s.symbol === state.sector);
    if (!selected) state.sector = "SPY";
    const map = one("#wi-map");
    const html = [{ symbol: "SPY", pct: assets[0][3] }, ...rows]
      .map(
        ({ symbol, pct }, i) =>
          '<button data-tile="' +
          symbol +
          '" aria-pressed="' +
          (state.sector === symbol) +
          '" style="--tone:var(' +
          (i === 0 ? "--bl" : pct >= 0 ? "--em" : "--rs") +
          ");--intens:" +
          Math.min(60, 12 + Math.abs(pct || 0) * 19) +
          '%"><span>' +
          (sectorNames[symbol] || symbol) +
          '</span><b dir="ltr">' +
          (num(pct) ? (pct > 0 ? "↗ " : pct < 0 ? "↘ " : "") + fmt(Math.abs(pct), 2) + "%" : "⋯") +
          "</b></button>",
      )
      .join("");
    if (map.innerHTML !== html) {
      const focus = shadow.activeElement?.dataset.tile;
      map.innerHTML = html;
      if (focus) map.querySelector('[data-tile="' + focus + '"]')?.focus({preventScroll:true});
    }
    const title = one("#wi-sector"), info = one("#wi-count");
    const date = dateLabel(values.sectors.session);
    let up, flat, down, missing;
    if (selected) {
      const fund = selected.symbol, stats = companyBreadth(fund);
      title.textContent = sectorNames[fund] + " · " + fund;
      if (!stats) {
        const failed = failures.has(breadthKey(fund));
        info.textContent = failed ? "נתוני החברות אינם זמינים" : "טוען נתוני חברות…";
        one("#wi-band").replaceChildren();
        one("#wi-legend").innerHTML = failed ? '<button class="ghost" data-breadth-retry>ניסיון נוסף</button>' : "";
        return;
      }
      ({ up, down, flat, missing } = stats);
      info.textContent = stats.total + " חברות · " + date;
    } else {
      up = rows.filter((s) => s.pct > 0).length;
      flat = rows.filter((s) => s.pct === 0).length;
      down = rows.length - up - flat;
      title.textContent = "רוחב השוק לפי סקטורים";
      info.textContent = up + " מתוך " + rows.length + " עלו · " + date;
    }
    const parts = [
      [up, "עלו", "var(--em)"],
      [flat, "ללא שינוי", "var(--dim)"],
      [down, "ירדו", "var(--rs)"],
    ];
    if (missing) parts.push([missing, "חסר נתון", "var(--au)"]);
    one("#wi-band").innerHTML = parts
      .filter(([n]) => n)
      .map(([n, m, c]) => '<b style="flex:' + n + ";--tone:" + c + '"></b>')
      .join("");
    one("#wi-legend").innerHTML = parts
      .map(([n, m, c]) => '<span style="--tone:' + c + '"><b>' + n + "</b>" + m + "</span>")
      .join("");
  }
  function money() {
    const firm = profile.follow.find((i) => i >= 9 && i <= 13) ?? 9,
      k = "forms" + firm;
    const links = values[k];
    one("#smart").innerHTML =
      (links?.length
        ? links
            .slice(0, 2)
            .map(
              (row) =>
                '<a class="cash" target="_blank" rel="noopener noreferrer" href="' +
                esc(row.source_url) +
                '"><span>' +
                I("newspaper") +
                "</span><span><small>דיווח בעלי עניין</small><strong>" +
                symbols[firm] +
                " · " +
                esc(row.form) +
                "</strong></span><b>" +
                dateLabel(row.filed) +
                "</b></a>",
            )
            .join("")
        : '<div class="blank">' +
          (loading.has(k) ? "טוען דיווחים…" : "אין דיווחים זמינים כרגע עבור " + symbols[firm]) +
          "</div>") +
      button(
        "go:institutions",
        "<span>" +
          I("landmark") +
          "</span><span><small>מוסדיים וקרנות</small><strong>צפייה בשינויים באחזקות</strong></span>",
        "cash",
      );
  }
  function flows() {
    const k = profile.opt.flows ? "ETHUSD" : "BTCUSD",
      d = values[k]?.series;
    const pairs = [
      ["global_accounts", "כל החשבונות"],
      ["top_accounts", "סוחרים מובילים"],
      ["top_positions", "פוזיציות מובילות"],
    ];
    if (!d) {
      empty("flows", k);
      return;
    }
    const list = pairs
      .map(([key, title]) => {
        const x = d[key]?.at(-1);
        if (!num(x?.long_pct) || !num(x?.short_pct)) return "";
        return (
          '<div class="flow"><span>' +
          title +
          '</span><div class="posbar"><b style="width:' +
          Math.min(100, Math.max(0, x.long_pct)) +
          '%"></b></div><b dir="ltr">' +
          fmt(x.long_pct, 1) +
          "%</b></div>"
        );
      })
      .join("");
    one("#flows").innerHTML = list
      ? '<div class="meta">שיעור הלונג בחוזים · דיווח שעתי</div>' +
        list +
        '<div class="flowKey"><span class="wup">לונג</span><span class="wdown">שורט</span></div>' +
        button("go:comm-flows", "למסך הזרימות", "see")
      : '<div class="blank">אין פוזיציות זמינות</div>';
  }
  function movement() {
    const ids = movers[profile.opt.movers],
      list = ids
        .filter((i) => num(assets[i][3]))
        .sort((a, b) => Math.abs(assets[b][3]) - Math.abs(assets[a][3]));
    one("#movers").innerHTML =
      list
        .map((i) =>
          button(
            "move:" + i,
            coin(i) +
              '<span><strong dir="ltr">' +
              assets[i][0] +
              "</strong><small>" +
              (quoteStatus(i, true) || dateLabel(data[i].at(-1)?.date)) +
              "</small></span>" +
              change(assets[i][3]),
            "mover",
          ),
        )
        .join("") ||
      '<div class="blank">' +
        (ids.some((i) => loading.has("price" + i)) ? "טוען שינויים…" : "אין שינויים זמינים") +
        "</div>";
  }
  const histSets = [
    "SPY עלתה בזמן שקרן QQQ ירדה",
    "קרן SPY ירדה ביותר מאחוז ביום",
    "ביטקוין ירד ביותר משלושה אחוזים ביום",
  ];
  function stats() {
    const days = [5, 10, 20][profile.opt.history],
      rows = data[scenario === 2 ? 6 : 0],
      other = new Map(data[1].map((x) => [x.date, x.change_pct])),
      returns = [];
    for (let i = 1; i + days < rows.length; i++) {
      const p = rows[i];
      if (!num(p.change_pct)) continue;
      if (
        scenario === 0
          ? !(p.change_pct > 0 && other.get(p.date) < 0)
          : p.change_pct >= (scenario === 1 ? -1 : -3)
      )
        continue;
      returns.push(100 * (rows[i + days].close / p.close - 1));
      i += days - 1;
    }
    const n = returns.length;
    if (!n) return { n, days };
    returns.sort((a, b) => a - b);
    const wins = returns.filter((x) => x > 0).length,
      p = wins / n,
      z = 1.96,
      scale = 1 + (z * z) / n,
      center = (p + (z * z) / (2 * n)) / scale,
      half = (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / scale;
    return {
      n,
      wins,
      p,
      days,
      median: (returns[Math.floor((n - 1) / 2)] + returns[Math.floor(n / 2)]) / 2,
      lo: Math.floor(100 * (center - half)),
      hi: Math.ceil(100 * (center + half)),
    };
  }
  function history() {
    const s = stats();
    const picker = button("scenario", histSets[scenario] + I("chevron-down"), "scenario");
    one("#history").innerHTML =
      picker +
      (!s.n
        ? '<p class="blank">אין מספיק תצפיות לשנה האחרונה</p>'
        : '<div class="histnumbers"><div><b>' +
          s.n +
          "</b><small>מקרים בשנה האחרונה</small></div><div><b>" +
          Math.round(100 * s.p) +
          "%</b><small>סיימו בעלייה</small></div><div><b>" +
          change(s.median) +
          '</b><small>תשואה חציונית</small></div></div><div class="winterval"><b style="left:' +
          s.lo +
          "%;width:" +
          (s.hi - s.lo) +
          '%"></b><span style="left:' +
          s.p * 100 +
          '%"></span></div><div class="meta">שיעור העליות · טווח של 95% · ' +
          s.lo +
          "% עד " +
          s.hi +
          "%</div>");
  }
  function season() {
    const sk = "season" + ["SPY", "GLD", "BTC-USD"][profile.opt.season],
      d = values[sk];
    if (!d) {
      empty("season", sk);
      return;
    }
    const m = Array(12).fill(null);
    for (const p of d.historical_average) {
      const idx = Number(p.date_key?.slice(0, 2)) - 1;
      if (idx >= 0 && idx < 12 && num(p.return_pct)) m[idx] = p.return_pct;
    }
    if (!m.some(num)) {
      one("#season").innerHTML = '<p class="blank">אין היסטוריה מספקת</p>';
      return;
    }
    const max = Math.max(1, Math.ceil(Math.max(...m.map((v) => Math.abs(v || 0)))));
    const names = [
      "ינואר",
      "פברואר",
      "מרץ",
      "אפריל",
      "מאי",
      "יוני",
      "יולי",
      "אוגוסט",
      "ספטמבר",
      "אוקטובר",
      "נובמבר",
      "דצמבר",
    ];
    one("#season").innerHTML =
      '<div class="seasonlead"><b>' +
      names[month] +
      "</b>" +
      change(m[month], 1) +
      '<span>ממוצע מצטבר מתחילת השנה</span></div><div class="months" dir="ltr"><div class="axis"><span>' +
      max +
      "%</span><span>0</span><span>מינוס " +
      max +
      "%</span></div>" +
      m
        .map(
          (v, j) =>
            '<button aria-label="' +
            names[j] +
            " " +
            signed(v) +
            '" data-month="' +
            j +
            '" aria-pressed="' +
            (j === month) +
            '"><span class="column"><b class="' +
            shade(v) +
            '" style="' +
            (v > 0 ? "bottom" : "top") +
            ":50%;height:" +
            (Math.abs(v || 0) / max) * 50 +
            '%"></b></span><small>' +
            (j + 1) +
            "</small></button>",
        )
        .join("") +
      '</div><div class="meta">לפי חודש · ' +
      d.years_used.length +
      " שנים</div>";
  }
  const studies = [
    ["btc-bb-research", "קריפטו", "מחקר רצועות בולינגר בביטקוין", "btc-bb-cover.svg?v=20261116-banner1"],
    ["uber-tracker", "חברות", "מעקב אחר פעילות Uber", "uber-cover.svg"],
  ];
  one("#studies").innerHTML = studies
    .map(([route, label, name, cover]) =>
      button("go:" + route,
        '<img loading="lazy" decoding="async" alt="" src="assets/research/' + cover +
        '"><small>' + label + '</small><strong>' + name + '</strong>', "paper"),
    )
    .join("") + button("go:sector-research", "מחקר סקטורים וענפים ←", "sectorLink");
  all(".paper img").forEach((img) => {
    img.addEventListener("error", () => img.remove(), { once: true });
  });
  function render() {
    repaint();
    risk();
    radar();
    news();
    updatePeriod();
    updateSector();
    movement();
    flows();
    money();
    history();
    season();
    all("[data-option]").forEach((b) => {
      const [k, j] = b.dataset.option.split(":");
      b.setAttribute("aria-pressed", profile.opt[k] === +j);
    });
  }
  function start() {
    profile = session.profiles[session.p];
    selected = profile.asset;
    range = profile.range;
    mode = profile.mode;
    light = session.light;
    sort = 0;
    big = false;
    scenario = session.p === 2 ? 2 : 0;
    state.detail = -1;
    layout();
    clocks();
    ensureData();
    render();
  }
  function go(route) {
    hide();
    if (!document.getElementById("page-" + route)) return;
    if (editing) {
      editing = false;
      save();
      layout();
    }
    navigate(route);
    pane.scrollTop = 0;
  }
  function selectWatch(type) {
    const marketList = type === "watch",
      max = marketList ? 7 : 5,
      active = profile[type];
    popup(
      marketList ? "רשימת השווקים" : "הרדאר שלי",
      info(
        (marketList ? "בחר עד שבעה נכסים להצגה." : "בחר עד חמישה נכסים להתראות ולהסברים אישיים.") +
          " הבחירה נשמרת בתצוגה הנוכחית.",
      ) +
        '<div class="choices assets">' +
        assets
          .map((a, j) =>
            button(
              "pick:" + type + ":" + j,
              coin(j) + tag(a[0]) + (active.includes(j) ? I("check") : ""),
              active.includes(j) ? "shown" : "muted",
            ),
          )
          .join("") +
        '</div><div class="manage"><span>' +
        active.length +
        " מתוך " +
        max +
        "</span>" +
        button("close", "סיום", "blue") +
        "</div>",
    );
    all(".assets button").forEach((b, j) => b.setAttribute("aria-pressed", active.includes(j)));
  }
  function command(cmd) {
    let [action, arg, val] = cmd.split(":"),
      j = Number(arg);
    switch (action) {
      case "home":
        hide();
        pane.scrollTo({ top: 0, behavior: "smooth" });
        break;
      case "close":
        hide();
        return;
      case "edit":
        if (!editing) {
          backup = JSON.stringify(session);
          editing = true;
          big = false;
        } else {
          editing = false;
          save();
          toast(canStore ? "התצוגה נשמרה בדפדפן" : "השינויים נשמרו עד סגירת הדף");
        }
        hide();
        layout();
        return;
      case "cancel":
        session = JSON.parse(backup);
        editing = false;
        start();
        hide();
        return;
      case "choose":
        library();
        return;
      case "reset": {
        let p = init(session.p);
        Object.assign(profile, { order: p.order, sizes: {}, hidden: [] });
        layout();
        library();
        return;
      }
      case "next":
      case "prev": {
        const a = profile.order.filter((k) => !profile.hidden.includes(k)),
          d = a.indexOf(arg) + (action === "prev" ? -1 : 1);
        moveBox(arg, a[d]);
        boxes[arg].scrollIntoView({ block: "nearest" });
        return;
      }
      case "size":
        popup(
          "גודל הכרטיס · " + modules[arg][0],
          [
            [4, "צר"],
            [6, "חצי שורה"],
            [8, "רחב"],
            [12, "שורה מלאה"],
          ]
            .map(([n, name]) =>
              opt("resize:" + arg + ":" + n, name, (profile.sizes[arg] || modules[arg][1]) === n ? "✓" : ""),
            )
            .join("") + info("הרוחב מותאם למקום הפנוי בשורה. בטלפון הכרטיסים מוצגים בטור אחד."),
        );
        return;
      case "resize":
        resizeBox(arg, +val);
        return;
      case "show":
        if (profile.hidden.includes(arg)) profile.hidden = profile.hidden.filter((k) => k !== arg);
        else if (profile.hidden.length < ids.length - 1) profile.hidden.push(arg);
        else {
          toast("יש להשאיר לפחות כרטיס אחד");
          return;
        }
        layout();
        if (!layer.hidden) library();
        return;
      case "profile":
        popup(
          "בחירת תצוגה",
          styles
            .map((s, i) =>
              button(
                "preset:" + i,
                "<span><strong>" +
                  s +
                  "</strong><small>" +
                  [
                    "מדדים, מאקרו, מחקר וסקטורים",
                    "גרף נרות, תנועות חריגות ויומן מסחר",
                    "נכסים דיגיטליים, זרימות והתראות",
                  ][i] +
                  "</small>" +
                  (i === session.p ? I("check") : "") +
                  "</span>",
                i === session.p ? "preset chosen" : "preset",
              ),
            )
            .join("") +
            info("לכל תצוגה נשמרים הסידור, הנכסים וההתראות שלה בדפדפן הזה.") +
            button("edit", editing ? "שמירת הסידור" : "התאמה אישית", "ghost"),
        );
        return;
      case "preset":
        if (editing) editing = false;
        save();
        session.p = j;
        hide();
        start();
        save();
        pane.scrollTo({ top: 0, behavior: "smooth" });
        toast(styles[j]);
        return;
      case "theme":
        light = !light;
        repaint();
        layout();
        break;
      case "sort":
        sort = (sort + 1) % 3;
        market();
        break;
      case "expand":
        big = !big;
        layout();
        openWidget("chart");
        break;
      case "times":
        popup(
          "שעוני המסחר",
          info(
            "השעות מוצגות בזמן אמת לפי שעון המכשיר ואזור הזמן של כל עיר. מצב המסחר הוא הערכה לפי שעות רגילות בימי חול. חגים, ימי מסחר מקוצרים והפסקות חריגות אינם כלולים.",
          ) +
            [
              "טוקיו · 09:00 עד 11:30 ולאחר מכן 12:30 עד 15:30",
              "לונדון · 08:00 עד 16:30",
              "ניו יורק · 09:30 עד 16:00",
              "ירושלים · שעון מקומי",
            ]
              .map(info)
              .join(""),
        );
        return;
      case "search": {
        popup(
          "חיפוש נכס",
          '<input type="search" id="wfind" autocomplete="off" aria-label="חיפוש נכס" placeholder="חפש שם או סימול"><div id="wresults"></div>',
        );
        const search = one("#wfind"),
          show = () => {
            const q = search.value.trim().toLowerCase();
            one("#wresults").innerHTML =
              assets
                .map((a, i) =>
                  [a[0], a[1], a[7]].join(" ").replace("&amp;", "&").toLowerCase().includes(q)
                    ? stockopt(i)
                    : "",
                )
                .join("") || info("אין תוצאות ברשימת ההדגמה");
          };
        show();
        search.oninput = show;
        search.onkeydown = (e) => {
          if (e.key === "Enter") one("#wresults button")?.click();
        };
        return;
      }
      case "watch":
      case "follow":
        selectWatch(action);
        return;
      case "pick": {
        let a = profile[arg],
          n = +val,
          idx = a.indexOf(n);
        if (idx >= 0) {
          if (arg === "watch" && a.length === 1) {
            toast("בחר לפחות נכס אחד");
            return;
          }
          a.splice(idx, 1);
        } else if (a.length < (arg === "watch" ? 7 : 5)) a.push(n);
        else {
          toast("אפשר להסיר נכס מסומן כדי להוסיף אחר");
          return;
        }
        const scroll = one(".wpop").scrollTop;
        state.detail = -1;
        radar();
        market();
        ensureData();
        selectWatch(arg);
        one(".wpop").scrollTop = scroll;
        break;
      }
      case "limit": {
        const a = assets[j];
        popup(
          "רף מחיר · " + a[0],
          info("הרף נשמר בדפדפן ומושווה למחיר האחרון בזמן הצפייה ברדאר. אין שליחת הודעות מחוץ לטרמינל.") +
            '<label>הרף שלי<input id="level" dir="ltr" type="number" min="0.0001" max="10000000" step="any" required value="' +
            (profile.thresholds[j] || a[2] || "") +
            '"></label>' +
            button("set:" + j, "שמירת הרף", "blue") +
            button("unset:" + j, "הסרת הרף", "ghost"),
        );
        return;
      }
      case "set":
      case "unset":
        if (action === "set") {
          const input = one("#level");
          if (!input.reportValidity()) return;
          profile.thresholds[j] = input.valueAsNumber;
        } else delete profile.thresholds[j];
        hide();
        radar();
        break;
      case "plot":
        selected = j;
        hide();
        openWidget("chart");
        refreshQuotes(true);
        getPrices(j, true);
        repaint();
        break;
      case "go":
        go(arg);
        return;
      case "brief":
        go("brief");
        return;
      case "classic":
        hide();
        toggleView(true);
        return;
      case "tz":
        popup(
          "אזור זמן",
          Array.from(document.getElementById("homeTimezone").options)
            .map((o, i) => opt("zone:" + i, esc(o.text), o.selected ? "✓" : ""))
            .join(""),
        );
        return;
      case "zone": {
        const select = document.getElementById("homeTimezone");
        if (!select.options[j]) return;
        select.selectedIndex = j;
        select.dispatchEvent(new Event("change"));
        hide();
        return;
      }
      case "calendar":
        popup(
          "יומן האירועים",
          (values.today || []).map((e, i) => opt("event:" + i, esc(e.title), eventTime(e))).join("") +
            opt("go:macro", "לסקירת המאקרו"),
        );
        return;
      case "event": {
        const e = values.today[j];
        if (!e) return;
        const related = profile.follow.filter((i) => [0, 1, 2, 3, 5, 15, 17].includes(i));
        popup(
          e.title,
          info(eventTime(e) + " · " + esc(e.country)) +
            [
              ["בפועל", e.actual],
              ["צפי", e.forecast],
              ["קודם", e.previous],
            ]
              .filter((x) => x[1] != null && x[1] !== "")
              .map(([label, v]) => info(label + "　" + esc(v)))
              .join("") +
            (related.length
              ? info("להשוואה סביב הפרסום, אלה נכסי המאקרו והמדדים ברשימת המעקב שלך") +
                related.map(stockopt).join("")
              : "") +
            opt("go:macro", "לסקירת המאקרו"),
        );
        return;
      }
      case "news":
        popup(
          "בכותרות",
          (values.news?.stories || [])
            .slice(0, 5)
            .map((s, i) => opt("headline:" + i, esc(s.title)))
            .join("") + opt("brief", "לבריף המלא"),
        );
        return;
      case "headline": {
        const s = values.news.stories[j];
        popup(
          s.title,
          info(esc(s.desc)) +
            explain([s.title, s.desc].join(" ")) +
            button("read:" + j, "לכתבה המלאה", "blue") +
            button("news", "כותרות נוספות", "ghost"),
        );
        return;
      }
      case "read":
        hide();
        openArticleReader(j);
        return;
      case "risk":
        popup(
          "מד הסיכון של Wave",
          info("ציון גבוה יותר מצביע על תיאבון גבוה יותר לסיכון.") +
            Object.entries(values.risk?.score?.signals || {})
              .map(
                ([k, x]) =>
                  '<div class="fact"><b>' +
                  esc(signals[k] || k) +
                  "</b><span>" +
                  fmt(x.score, 0) +
                  " מתוך 100</span></div>",
              )
              .join("") +
            opt("go:risk", "למד הסיכון המלא"),
        );
        return;
      case "movers":
        go(profile.opt.movers ? "crypto" : "mover");
        return;
      case "move": {
        const a = assets[j],
          isCoin = [6, 7, 8, 16].includes(j);
        popup(
          a[1],
          info(signed(a[3]) + " · " + (quoteStatus(j, true) || dateLabel(data[j].at(-1)?.date))) +
            (profile.follow.includes(j) ? info("הנכס ברשימת המעקב שלך.") : "") +
            stockopt(j) +
            (isCoin ? opt("go:crypto", "לסקירת הקריפטו") : opt("why:" + j, "בדיקת אירועים סביב התנועה")),
        );
        return;
      }
      case "why":
        go("mover");
        document.getElementById("moverInput").value = symbols[j];
        loadMover();
        return;
      case "smart":
        go("institutions");
        return;
      case "flows":
        go("comm-flows");
        return;
      case "research":
        go("research");
        return;
      case "season":
        go("seasonality");
        return;
      case "scenario":
        popup(
          "בחירת תנאי הבדיקה",
          histSets.map((s, i) => opt("test:" + i, s, i === scenario ? "✓" : "")).join(""),
        );
        return;
      case "test":
        scenario = j;
        hide();
        history();
        return;
      case "history": {
        const s = stats();
        popup(
          histSets[scenario],
          info(
            s.n
              ? "לאחר " + s.days + " ימי מסחר נרשמה עלייה ב " + s.wins + " מתוך " + s.n + " מקרים."
              : "אין מספיק תצפיות בטווח הנבחר.",
          ) +
            opt("scenario", "שינוי תנאי הבדיקה") +
            opt("go:sources", "אופן החישוב") +
            opt("go:backtest", "לכלי הבקטסט"),
        );
        return;
      }
      case "weekly":
        range = 1;
        repaint();
        break;
      case "retry":
        failures.clear();
        completed.clear();
        ensureData();
        loadCalendar();
        loadNews();
        loadSectorPulse();
        render();
        return;
    }
    save();
  }
  ui.addEventListener("click", (e) => {
    if (e.target === layer) {
      hide();
      return;
    }
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if ("go" in d) {
      command(d.go);
      return;
    }
    if ("id" in d) {
      command("plot:" + d.id);
      return;
    }
    if ("range" in d) {
      range = +d.range;
      if (range === 5) refreshQuotes(true);
      repaint();
    }
    if ("type" in d) {
      mode = d.type;
      repaint();
    }
    if ("window" in d) {
      state.period = +d.window;
      updatePeriod();
    }
    if ("tile" in d) {
      state.sector = state.sector === d.tile ? "SPY" : d.tile;
      if (state.sector !== "SPY") failures.delete(breadthKey(state.sector));
      updateSector();
    }
    if ("breadthRetry" in d && state.sector !== "SPY") {
      failures.delete(breadthKey(state.sector));
      updateSector();
    }
    if ("row" in d) {
      state.detail = state.detail === +d.row ? -1 : +d.row;
      radar();
    }
    if ("option" in d) {
      let [k, n] = d.option.split(":");
      profile.opt[k] = +n;
      extras();
      render();
    }
    if ("month" in d) {
      month = +d.month;
      season();
    }
    save();
  });
  document.addEventListener("keydown", (e) => {
    if (host.hidden || !page.classList.contains("active")) return;
    if (e.key === "Escape") {
      if (!layer.hidden) hide();
      else if (editing) command("cancel");
      else if (big) command("expand");
    }
    if (e.key === "Tab" && !layer.hidden) {
      const f = all(".wpop button,.wpop input"),
        a = f[0],
        b = f.at(-1);
      if (e.shiftKey && shadow.activeElement === a) {
        e.preventDefault();
        b.focus();
      } else if (!e.shiftKey && shadow.activeElement === b) {
        e.preventDefault();
        a.focus();
      }
    }
  });
  const back = document.createElement("button");
  back.className = "waveBack";
  back.textContent = "לתצוגה החדשה";
  back.hidden = true;
  page.insertBefore(back, host);
  back.onclick = () => toggleView(false);
  function toggleView(classic) {
    host.hidden = classic;
    back.hidden = !classic;
    page.classList.toggle("hasOverview", !classic);
    pane.scrollTop = 0;
    if (!classic) start();
    else stopQuotes();
    if (typeof syncMobileDrawerTop === "function") syncMobileDrawerTop();
    try {
      sessionStorage.setItem("wave.classic", classic ? "1" : "0");
    } catch {}
  }
  new MutationObserver(() => {
    if (!page.classList.contains("active")) {
      stopQuotes();
      hide();
      return;
    }
    if (!host.hidden) {
      clocks();
      ensureData();
      schedule();
    }
  }).observe(page, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("wc-tz", () => {
    clocks();
    calendar();
    if (active()) {
      repaint();
      showTape();
    }
  });
  window.addEventListener("pagehide", () => {
    remember();
    stopQuotes();
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && active()) refreshQuotes(true);
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) ensureData();
    else stopQuotes();
  });
  sheet.onload = () => {
    try {
      const tools = document.querySelector(".wave-terminal-tools");
      if (tools) {
        const fit = document.createElement("button");
        fit.className = "waveFit";
        fit.type = "button";
        fit.textContent = "התאמת רוחב";
        fit.onclick = () => window.dispatchEvent(new Event("wave-fit"));
        document.getElementById("terminalMenuButton")?.setAttribute("aria-label", "תפריט הטרמינל");
        tools.insertBefore(fit, tools.querySelector(".top-nav-right"));
      }

      clocks();
      setInterval(clocks, 1000);
      let classic = false;
      try {
        classic = sessionStorage.getItem("wave.classic") === "1";
      } catch {}
      toggleView(classic);
      const navIcons = {
        welcome:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/></svg>',
        brief:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18h-5"/><path d="M18 14h-8"/><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2"/><rect width="8" height="4" x="10" y="6" rx="1"/></svg>',
        risk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>',
        macro:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>',
        fx: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/></svg>',
        rates:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16v5"/><path d="M16 14v7"/><path d="M20 10v11"/><path d="m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15"/><path d="M4 18v3"/><path d="M8 14v7"/></svg>',
        commodities:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0v-6.998a2 2 0 0 0-.59-1.42L18 5"/><path d="M14 21V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v16"/><path d="M2 21h13"/><path d="M3 9h11"/></svg>',
        hormuz:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 10.189V14"/><path d="M12 2v3"/><path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6"/><path d="M19.38 20A11.6 11.6 0 0 0 21 14l-8.188-3.639a2 2 0 0 0-1.624 0L3 14a11.6 11.6 0 0 0 2.81 7.76"/><path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1s1.2 1 2.5 1c2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/></svg>',
        btcgold:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11.767 19.089c4.924.868 6.14-6.025 1.216-6.894m-1.216 6.894L5.86 18.047m5.908 1.042-.347 1.97m1.563-8.864c4.924.869 6.14-6.025 1.215-6.893m-1.215 6.893-3.94-.694m5.155-6.2L8.29 4.26m5.908 1.042.348-1.97M7.48 20.364l3.126-17.727"/></svg>',
        pcr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>',
        housing:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
        seasonality:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/><path d="M16 18h.01"/></svg>',
        sectors:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>',
        breadth:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/></svg>',
        research:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/></svg>',
        "sector-research":
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z"/><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/></svg>',
        "btc-bb-research":
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5v4"/><rect width="4" height="6" x="7" y="9" rx="1"/><path d="M9 15v2"/><path d="M17 3v2"/><rect width="4" height="8" x="15" y="5" rx="1"/><path d="M17 13v3"/><path d="M3 3v16a2 2 0 0 0 2 2h16"/></svg>',
        catalysts:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>',
        mover:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/></svg>',
        institutions:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 18v-7"/><path d="M11.12 2.198a2 2 0 0 1 1.76.006l7.866 3.847c.476.233.31.949-.22.949H3.474c-.53 0-.695-.716-.22-.949z"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M3 22h18"/><path d="M6 18v-7"/></svg>',
        confluence:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/></svg>',
        earnings:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/><path d="M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14"/><path d="M8 6v8"/></svg>',
        correlation:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
        "comm-flows":
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/></svg>',
        ev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>',
        crypto:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.744 17.736a6 6 0 1 1-7.48-7.48"/><path d="M15 6h1v4"/><path d="m6.134 14.768.866-.5 2 3.464"/><circle cx="16" cy="8" r="6"/></svg>',
        scanner:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/></svg>',
        backtest:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2"/><path d="M6.453 15h11.094"/><path d="M8.5 2h7"/></svg>',
        ideas:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>',
        "uber-tracker":
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>',
        sources:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>',
      };
      document.querySelectorAll("#navPanel .nav-item[data-page]").forEach((item) => {
        const icon = navIcons[item.dataset.page];
        if (!icon) return;
        const node = document.createElement("span");
        node.className = "homeNavGlyph";
        node.innerHTML = icon;
        item.prepend(node);
      });
      const launcher = document.querySelector(".wave-search-launch");
      if (launcher) launcher.setAttribute("aria-label", "חיפוש בטרמינל");
      if (typeof syncMobileDrawerTop === "function") syncMobileDrawerTop();

      setInterval(ensureData, 300000);
      setInterval(refreshQuotes, 20000);
      setInterval(() => {
        if (page.classList.contains("active") && !host.hidden) loadCalendar();
      }, 900000);
      setTimeout(() => {
        for (const name of ["calendar", "news", "sectors"]) if (!values[name]) failures.add(name);
        schedule();
      }, 18000);
      sources(
        "history",
        "מה קרה בעבר",
        "חלונות ללא חפיפה בשנה האחרונה לפי סדרות המחירים המתואמות. תחילת כל חלון היא הסגירה שבה התקיים התנאי. רק חלונות שהושלמו נכללים. שיעור העליות כולל תשואות חיוביות בלבד במונה. טווח וילסון ברמת סמך של 95% הוא אומדן בהנחת עצמאות. ימי מסחר הם ימי תצפית בנכס. המדגם מוגבל ואין ניכוי עמלות.",
      );
      sources(
        "overview",
        "תמונת השוק",
        "רוחב השוק מציג את התפלגות השינוי בקרנות הסקטורים הזמינות. תנועות חריגות מדורגות לפי גודל השינוי המוחלט לפי העדכון האחרון בקבוצת מעקב נבחרת. ההשוואה לביקור האחרון מבוססת על מחירי סגירה שנשמרו בדפדפן זה. קווי המגמה ברשימה מציגים עד 22 ימי מסחר.",
      );
    } catch (error) {
      hide();
      page.classList.remove("hasOverview");
      host.hidden = true;
      console.error("Terminal overview", error);
    }
  };
  shadow.prepend(sheet);
})();
/*
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/

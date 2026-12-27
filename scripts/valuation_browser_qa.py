"""Scoped full-shell browser regression; fixture financial data, no external writes.

Covers real Chromium layout/events in the production Terminal shell. External
market requests are isolated from this UI regression and live-API checks run
separately after the backend deploy.
"""
import asyncio
import functools
import json
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / "fixtures/equity-valuation-history.json").read_text())["snapshots"]
OUT = ROOT / "valuation_browser_qa"
OUT.mkdir(exist_ok=True)

async def route_api(route):
    url = urlparse(route.request.url)
    symbol = parse_qs(url.query).get("symbol", ["AAPL"])[0]
    if url.path.endswith("/api/valuation-inputs"):
        if symbol not in DATA:
            await route.fulfill(status=404, json={"error": "unsupported test ticker"})
        else:
            await route.fulfill(status=200, json=DATA[symbol])
    else:
        await route.fulfill(status=200, json={"error": "outside isolated valuation UI fixture"})

async def check(browser, name, width, height, lang="he"):
    context = await browser.new_context(viewport={"width": width, "height": height}, has_touch=width<=1024)
    await context.add_init_script("localStorage.setItem('wc_lang',"+json.dumps(lang)+")")
    page = await context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    await page.route("**/api/**", route_api)
    # Prove the actual homepage -> Terminal -> Equities path, not just a deep link.
    await page.goto("http://127.0.0.1:8765/index.html", wait_until="domcontentloaded")
    await page.wait_for_function("() => /terminal_app\\.html$/.test(document.querySelector('a.btn--fill[data-app]')?.getAttribute('href')||'')")
    await page.evaluate("document.querySelector('a.btn--fill[data-app]').click()")
    await page.wait_for_url("**/terminal_app.html")
    assert await page.locator("#page-welcome").is_visible()
    menu = page.locator("#terminalMenuButton")
    panel = page.locator("#navPanel")
    assert await menu.is_visible()
    assert ("תפריט הטרמינל" if lang=="he" else "Terminal menu") in await menu.inner_text()
    menu_box = await menu.bounding_box()
    assert menu_box and menu_box["height"] >= 44 and menu_box["x"] >= 0 and menu_box["x"]+menu_box["width"] <= width
    if width <= 800:
        assert await panel.get_attribute("aria-hidden") == "true"
        assert await panel.evaluate("el=>el.inert")
        await menu.focus()
        await page.keyboard.press("Enter")
    assert await panel.get_attribute("aria-hidden") == "false"
    assert await menu.get_attribute("aria-expanded") == "true"
    if width <= 800:
        # The shared Home bar dispatches resize after insertion. Preserve an
        # already-open drawer when the viewport remains within the mobile range.
        await page.evaluate("window.dispatchEvent(new Event('resize'))")
        await page.wait_for_timeout(200)
        assert await menu.get_attribute("aria-expanded") == "true"
        # The floating mobile drawer sits over a full-width dismiss layer.
        await page.wait_for_function("""() => {
            const panel = document.querySelector('#navPanel').getBoundingClientRect();
            const backdrop = document.querySelector('#navBackdrop').getBoundingClientRect();
            const rtl = document.documentElement.dir === 'rtl';
            const gap = rtl ? backdrop.right-panel.right : panel.left-backdrop.left;
            return Math.abs(gap-9)<1 && backdrop.left===0 && backdrop.right===innerWidth
                && panel.left>0 && panel.right<innerWidth;
        }""")
        outside = 5 if lang == "he" else width - 5
        await page.locator("#navBackdrop").click(position={"x":outside,"y":55})
        assert await panel.get_attribute("aria-hidden") == "true"
        await menu.click()
    research_link = page.locator("#items-equities [data-page=research]")
    async def open_research():
        if width > 800 and await panel.locator("#wmDrawer.wmSmall").count():
            await panel.locator(".wmBrand").focus()
            await page.keyboard.press("Enter")
        group = panel.locator(".wmGroup[data-key=equities]")
        await group.wait_for(state="visible")
        if await group.get_attribute("aria-expanded") != "true":
            await group.click()
        assert await group.get_attribute("aria-expanded") == "true"
        label = await research_link.locator("[data-i18n]").first.text_content()
        await panel.locator("#wm-equities .wmLink").filter(has_text=label.strip()).first.click()
    await open_research()
    valuation_link = page.locator("#er-tab-valuation")
    await valuation_link.scroll_into_view_if_needed()
    await page.screenshot(path=str(OUT / f"{name}-menu.png"), full_page=True)
    await valuation_link.click()
    assert page.url.endswith("#valuation")
    assert await research_link.get_attribute("aria-current") == "page"
    assert await page.locator("#hd.wave-global-header").is_visible()
    if width <= 800:
        assert await panel.get_attribute("aria-hidden") == "true"
        await menu.click()
        assert await panel.get_attribute("aria-hidden") == "false"
        await page.keyboard.press("Escape")
        assert await panel.get_attribute("aria-hidden") == "true"
        assert await menu.evaluate("el=>el===document.activeElement")
    else:
        assert await panel.get_attribute("aria-hidden") == "false"
    await page.locator("#vw-summary-base").filter(has_text="$217.04").wait_for(timeout=30000)
    assert await page.locator("#items-equities [data-page=valuation]").count() == 0
    assert await page.locator(".vw-scenario").count() == 3
    assert await page.locator("#vw-advanced-toggle").get_attribute("aria-expanded") == "false"
    assert await page.locator("#vw-quick-panel").is_visible()
    assert not await page.locator("#vw-table-panel").is_visible()
    assert not await page.locator("[data-row=cash]").is_visible()
    await page.screenshot(path=str(OUT / f"{name}-basic.png"), full_page=True)
    for rate in ["-2", "0", "2"]:
        await page.locator("#vw-quick-base-shareGrowth").fill(rate)
        quick_price = await page.locator("#vw-summary-base").inner_text()
        await page.locator("#vw-advanced-toggle").click()
        assert await page.locator("#vw-cell-shareGrowth-4").input_value() == rate
        assert await page.locator("#vw-summary-base").inner_text() == quick_price
        await page.locator("#vw-advanced-toggle").click()
    await page.locator("#vw-quick-base-shareGrowth").fill("0")
    # Direct jump must bring the actual worksheet into the scrollable main pane.
    await page.locator(".vw-jump-table").click()
    await page.locator("[data-row=revenue]").scroll_into_view_if_needed()
    metrics = await page.evaluate("""() => {
      const main=document.querySelector('.main'), table=document.querySelector('#vw-table-panel');
      const cell=document.querySelector('[data-row=revenue]').getBoundingClientRect();
      return {pageWidth:document.documentElement.scrollWidth,viewport:innerWidth,
        mainOverflow:getComputedStyle(main).overflowY,mainClient:main.clientHeight,mainScroll:main.scrollHeight,
        tableClient:table.clientWidth,tableScroll:table.scrollWidth,tableHeight:table.clientHeight,
        tableContent:table.scrollHeight,rowTop:cell.top,rowBottom:cell.bottom,viewportHeight:innerHeight};
    }""")
    assert metrics["pageWidth"] <= metrics["viewport"]+2, metrics
    assert metrics["mainOverflow"] == "auto", metrics
    assert metrics["mainScroll"] > metrics["mainClient"], metrics
    assert metrics["tableContent"] <= metrics["tableHeight"]+3, metrics
    assert 0 <= metrics["rowTop"] < metrics["viewportHeight"], metrics
    assert page.url.endswith("#valuation"), page.url
    # Per-year edit propagates without a hidden acknowledgement step.
    await page.locator("#vw-cell-growth-0").fill("20")
    assert "$217.04" != await page.locator("#vw-summary-base").inner_text()
    assert ("השתנה" if lang=="he" else "changed") in await page.locator("#vw-change-sentence").inner_text()
    assert await page.locator("#vw-advanced-toggle").get_attribute("aria-expanded") == "true"
    assert await page.locator("[data-row=cash]").is_visible()
    before = await page.locator("#vw-summary-base").inner_text()
    await page.locator("#vw-cell-claims-4").fill("10000")
    assert before != await page.locator("#vw-summary-base").inner_text()
    # Advanced rows can be reached vertically; last forecast year horizontally.
    await page.locator("#vw-cell-claims-4").scroll_into_view_if_needed()
    scrolled = await page.locator("#vw-table-panel").evaluate("el=>el.scrollLeft")
    assert scrolled>0, scrolled
    await page.screenshot(path=str(OUT / f"{name}-advanced.png"), full_page=True)
    await page.locator("#vw-advanced-toggle").click()
    assert not await page.locator("[data-row=cash]").is_visible()
    assert await page.locator("#vw-cell-growth-0").input_value() == "20"
    await page.locator("#vw-reference summary").click()
    model_price = await page.locator("#vw-summary-base").inner_text()
    await page.locator("#vw-reference-price").fill("200")
    assert ("ללא מחיר" if lang=="he" else "No price comparison") in await page.locator("#vw-upside-base").inner_text()
    await page.locator("#vw-reference-date").fill("2020-01-01")
    assert "%" in await page.locator("#vw-upside-base").inner_text()
    assert await page.locator("#vw-summary-base").inner_text() == model_price
    await page.locator("[data-company=MSFT]").click()
    await page.locator("#vw-company-symbol").filter(has_text="MSFT").wait_for(timeout=30000)
    assert await page.locator("#vw-reference-price").input_value() == ""
    assert "331,839" in await page.locator("#vw-history-context").inner_text()
    # Return through another real menu item and reopen valuation in the same shell.
    if width <= 800: await menu.click()
    await open_research()
    assert await page.locator("#page-research").is_visible()
    assert not page.url.endswith("#valuation")
    await valuation_link.click()
    assert await page.locator("#er-panel-valuation").is_visible()
    assert page.url.endswith("#valuation")
    # A reload and the legacy route retain the full shell and the saved Apple draft.
    await page.reload(wait_until="domcontentloaded")
    await page.locator("#vw-summary-base").filter(has_text=model_price).wait_for(timeout=30000)
    assert await page.locator('#items-equities [aria-current="page"]').get_attribute("data-page") == "research"
    await page.goto("http://127.0.0.1:8765/terminal.html#valuation", wait_until="domcontentloaded")
    await page.wait_for_url("**/terminal_app.html#valuation")
    await page.locator("#vw-summary-base").filter(has_text=model_price).wait_for(timeout=30000)
    assert await page.locator("#terminalMenuButton").is_visible()
    assert await page.locator("#hd.wave-global-header").is_visible()
    # Source navigation and return do not expose private admin navigation.
    await page.locator("#vw-advanced-toggle").click()
    await page.locator("#vw-method").click()
    assert await page.locator("#page-data-log").is_visible()
    await page.evaluate("navigate('valuation')")
    assert await page.locator("#er-panel-valuation").is_visible()
    assert await page.locator(".nav-panel a[href*='calculation']").count() == 0
    # Analyst export: exact saved snapshot, independent of subsequent calculator edits.
    await page.locator("#vw-horizon").select_option("10")
    await page.locator(".vw-report summary").click()
    await page.locator("#vw-report-title").fill("QA analyst report")
    await page.locator("#vw-report-thesis").fill("<script>not executable</script>\nQA only")
    for field in ["opportunity","moat","notes","risks"]:
        await page.locator("#vw-report-"+field).fill(field+" - "+("טקסט עברי ארוך לבדיקת חלוקת עמודים.\n"*80))
    await page.locator("#vw-report-save").click()
    saved_price=await page.locator("#vw-summary-base").inner_text()
    async with page.expect_popup() as popup:
        await page.locator("#vw-report-export").click()
    exported=await popup.value
    await exported.locator("h1").filter(has_text="QA analyst report").wait_for()
    assert saved_price[1:] in await exported.locator("main").inner_text()
    assert "<script>not executable</script>" in await exported.locator(".commentary").first.inner_text()
    assert await exported.locator("script").count()==0
    assert "FY2035" in await exported.locator("main").inner_text()
    assert "טבלת התחזית המלאה" in await exported.locator("main").inner_text()
    assert "החפיר התחרותי" in await exported.locator("main").inner_text()
    assert ("חוב לזמן ארוך" if lang=="he" else "Term debt") in await exported.locator("main").inner_text()
    assert await exported.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
    await exported.screenshot(path=str(OUT/f"{name}-analyst-report.png"),full_page=True)
    await exported.emulate_media(media="print")
    assert await exported.evaluate("Array.from(document.querySelectorAll('table')).every(t=>t.scrollWidth<=t.clientWidth+1)")
    if name in ["desktop","phone"]:
        await exported.pdf(path=str(OUT/f"{name}-analyst-report.pdf"),prefer_css_page_size=True)
    await exported.close()
    await page.reload(wait_until="domcontentloaded")
    await page.locator(".vw-report summary").click()
    assert await page.locator("#vw-report-title").input_value()=="QA analyst report"
    assert await page.locator("#vw-report-export").is_enabled()
    report={"viewport":name,"dimensions":[width,height],"passed":True,"layout":metrics,"other_page_errors":errors}
    await context.close()
    return report

async def main():
    server = ThreadingHTTPServer(("127.0.0.1",8765), functools.partial(SimpleHTTPRequestHandler,directory=str(ROOT/"apps/terminal/public")))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        async with async_playwright() as p:
            browser=await p.chromium.launch(**({"executable_path": __import__("os").environ["CHROME_BIN"]} if __import__("os").environ.get("CHROME_BIN") else {}))
            results=[]
            for args in [("desktop",1440,900),("desktop-compact",1100,800),("desktop-compact-en",1100,800,"en"),("tablet-boundary",800,800),("desktop-boundary",801,800),("narrow-embed",750,650),("ipad-landscape",1024,768),("ipad-portrait",768,1024),("phone",390,844)]:
                print("Checking viewport: "+args[0],flush=True)
                results.append(await check(browser,*args))
                (OUT/"report.json").write_text(json.dumps(results,ensure_ascii=False,indent=2))
            await browser.close()
            (OUT/"report.json").write_text(json.dumps(results,ensure_ascii=False,indent=2))
            print(json.dumps(results,ensure_ascii=False))
    finally:
        server.shutdown()

if __name__=="__main__":asyncio.run(main())

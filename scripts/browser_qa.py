#!/usr/bin/env python3
import asyncio
import json
import os
from pathlib import Path
from playwright.async_api import async_playwright, TimeoutError as PlaywrightTimeout

BASE=os.getenv("WAVE_BROWSER_BASE","http://127.0.0.1:5001").rstrip("/")
IS_PRODUCTION=not ("127.0.0.1" in BASE or "localhost" in BASE)
OUT=Path("browser_qa")
OUT.mkdir(exist_ok=True)

PAGES=[
    ("seasonality","Seasonality Scanner"),
    ("commodities","Gold / Silver Ratio"),
    ("comm-flows","Cross-Asset Flows"),
    ("confluence","Confluence Monitor"),
    ("hormuz","Hormuz Energy Risk Monitor"),
]

# Broad navigation regression coverage. Detailed assertions remain focused on
# rebuilt research modules, but every page must still activate without an
# uncaught JavaScript exception after bundle extraction.
ALL_NAV_PAGES=[
    "welcome","mover","brief","macro","fx","rates","commodities","hormuz","ev",
    "crypto","sectors","breadth","research","institutions","comm-flows","fundchart",
    "confluence","earnings","correlation","btcgold","pcr","scanner","backtest",
    "ideas","risk","housing","seasonality",
]

async def assert_no_horizontal_overflow(page, label):
    overflow = await page.evaluate("""() => ({
      sw: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth
    })""")
    if overflow["sw"] > overflow["cw"] + 8:
        raise AssertionError(f"{label}: horizontal overflow {overflow}")

async def wait_not_loading(page, selector, timeout=45000):
    loc=page.locator(selector)
    await loc.wait_for(state="visible", timeout=timeout)
    try:
        await page.wait_for_function(
            """sel => {
              const el=document.querySelector(sel);
              if(!el) return false;
              const t=(el.innerText||'').toLowerCase();
              return !t.includes('loading') && !t.includes('select a lens');
            }""",
            arg=selector,
            timeout=timeout,
        )
    except PlaywrightTimeout:
        pass

async def run_viewport(browser, name, width, height):
    context=await browser.new_context(viewport={"width":width,"height":height}, has_touch=(width <= 480), is_mobile=(width <= 480))
    await context.add_init_script("localStorage.setItem('wc_lang','en')")  # these checks assert the English UI
    page=await context.new_page()
    page_errors=[]
    page.on("pageerror", lambda exc: page_errors.append(str(exc)))

    report={"viewport":name,"pages":[]}

    # Public Home: the Wave opener (scroll film landing). Market data is checked on the Terminal below.
    await page.goto(BASE + "/index.html", wait_until="domcontentloaded", timeout=60000)
    await page.wait_for_function("""() => {
      const a=document.querySelector('a[data-app]');
      return a && /terminal_app\.html$/.test(a.getAttribute('href')||'');
    }""", timeout=30000)
    await assert_no_horizontal_overflow(page, f"{name}/home")
    await page.screenshot(path=str(OUT/f"{name}-home.png"))
    report["home"]={"ok":True,"opener":True}

    # Terminal application.
    await page.goto(BASE + "/terminal_app.html", wait_until="domcontentloaded", timeout=60000)
    await page.wait_for_function("typeof navigate === 'function'", timeout=30000)

    # Terminal Home itself must populate market data from the production gateway.
    await page.wait_for_function("""() => {
      const ids=['s-sp','s-qqq','s-vix','s-10y','s-wti','s-gold','s-btc'];
      return ids.every(id => {
        const el=document.getElementById(id);
        return el && el.innerText.trim() && el.innerText.trim() !== '—';
      });
    }""", timeout=90000)
    report["terminal_home_market_data"]={
        "sp":await page.locator("#s-sp").inner_text(),
        "qqq":await page.locator("#s-qqq").inner_text(),
        "vix":await page.locator("#s-vix").inner_text(),
        "ten_year":await page.locator("#s-10y").inner_text(),
        "wti":await page.locator("#s-wti").inner_text(),
        "gold":await page.locator("#s-gold").inner_text(),
        "btc":await page.locator("#s-btc").inner_text(),
    }

    # The Hebrew overview uses a scoped component. Validate actual visible cards,
    # including the far right edge, instead of the classic news sidebar behind it.
    if await page.locator('html').get_attribute('lang') == 'he':
        overview = page.locator('#waveOverview')
        await overview.wait_for(state='visible', timeout=15000)
        cards = overview.locator('#board > .module:visible')
        assert await cards.count() == 15
        bounds = await cards.evaluate_all('els => els.map(el => { const r=el.getBoundingClientRect();return [r.left,r.right,r.top,r.bottom] })')
        assert all(-1 <= left < right <= width+1 for left,right,_,_ in bounds), bounds
        if width <= 480:
            assert all(b[2]>=a[3]-1 for a,b in zip(bounds,bounds[1:])), bounds
    elif width <= 480:
        news = await page.locator('.home-news-side').bounding_box()
        sidebar = await page.locator('.hero-sidebar').bounding_box()
        assert news and sidebar and sidebar['y'] >= news['y'] + news['height'] - 2
        cols = await page.locator('.home-content-row').evaluate('(el)=>getComputedStyle(el).gridTemplateColumns')
        assert ' ' not in cols.strip(), cols
    if width <= 480:
        await page.evaluate("navigate('welcome')")
        # Mobile drawer is closed by default and must not cover the content.
        await page.wait_for_function("""() => {
          const p=document.querySelector('#navPanel');
          return p && p.classList.contains('collapsed');
        }""", timeout=10000)
        reopen=page.locator("#terminalMenuButton")
        await reopen.wait_for(state="visible")
        await reopen.click()
        await page.wait_for_function("""() => {
          const p=document.querySelector('#navPanel');
          return p && !p.classList.contains('collapsed');
        }""", timeout=10000)

        # Drawer must be viewport-fixed below the topbar+ticker, not tied to page scroll.
        nav=page.locator("#navPanel")
        pos=await nav.evaluate("(el)=>({position:getComputedStyle(el).position,top:parseFloat(getComputedStyle(el).top)})")
        ticker_bottom=await page.locator(".ticker-bar").evaluate("(el)=>el.getBoundingClientRect().bottom")
        assert pos["position"] == "fixed", pos
        assert abs(float(pos["top"]) - float(ticker_bottom) - 7) < 2, f"drawer top {pos['top']} != ticker bottom {ticker_bottom}"
        before=await nav.bounding_box()
        await page.locator(".main").evaluate("(el)=>{el.scrollTop=700}")
        await page.wait_for_timeout(120)
        after=await nav.bounding_box()
        assert before and after and abs(before["y"]-after["y"]) < 2, f"Drawer moved with page scroll: {before} -> {after}"

        # Drawer itself must scroll to the last navigation item.
        last_item=page.locator("#wmDrawer .wmList .wmUtility").last
        await last_item.scroll_into_view_if_needed()
        last_box=await last_item.bounding_box()
        nav_box=await nav.bounding_box()
        assert last_box and nav_box and last_box["y"] + last_box["height"] <= nav_box["y"] + nav_box["height"] + 4

        # A real scroll gesture inside the drawer must never close it.
        await nav.hover()
        await page.mouse.wheel(0,-700)
        await page.wait_for_timeout(150)
        assert not await nav.evaluate("(el)=>el.classList.contains('collapsed')")

        await page.locator("#wmDrawer .wmSearch input").fill("Risk Meter")
        await page.locator("#wmDrawer .wmLink").first.wait_for()
        # Simulate iOS touch movement ending over a nav item; gesture guard must
        # suppress the synthetic click that used to close the drawer.
        await page.evaluate("""() => {
          const p=document.querySelector('#navPanel');
          const item=p.querySelector('#wmDrawer .wmLink');
          const t={clientY:500,clientX:40};
          p.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[new Touch({identifier:1,target:item,clientX:40,clientY:500})]}));
          p.dispatchEvent(new TouchEvent('touchmove',{bubbles:true,touches:[new Touch({identifier:1,target:item,clientX:40,clientY:430})]}));
          item.click();
        }""")
        await page.wait_for_timeout(100)
        assert not await nav.evaluate("(el)=>el.classList.contains('collapsed')")

        # Choosing Risk with a genuine tap closes the drawer and leaves the Risk page full-width.
        risk_nav=page.locator('#wmDrawer .wmLink').filter(has_text="Risk Meter")
        await risk_nav.scroll_into_view_if_needed()
        await risk_nav.tap()
        await page.wait_for_function("""() => document.querySelector('#navPanel').classList.contains('collapsed')""")
        await page.locator("#page-risk").wait_for(state="visible")
        cols=await page.locator("#page-risk .rsig-top-row").evaluate("(el)=>getComputedStyle(el).gridTemplateColumns")
        assert " " not in cols.strip(), f"phone risk top row is not single-column: {cols}"
        grid_cols=await page.locator("#riskSignalGrid").evaluate("(el)=>getComputedStyle(el).gridTemplateColumns")
        assert " " not in grid_cols.strip(), f"phone risk cards are not single-column: {grid_cols}"
        await assert_no_horizontal_overflow(page, f"{name}/terminal-mobile")
        await page.screenshot(path=str(OUT/f"{name}-terminal-mobile.png"), full_page=True)
        report["mobile_drawer"]={"scrollable":True,"auto_closes":True,"risk_single_column":True}

    for slug,title in PAGES:
        await page.evaluate(f"navigate('{slug}')")
        active=page.locator(f"#page-{slug}")
        await active.wait_for(state="visible", timeout=15000)

        # Product-level checks
        if slug=="seasonality":
            await page.locator(".er-season-legacy > summary").click()
            await page.locator("#seas-line-chart").wait_for(state="visible")
            await page.wait_for_function("""() => {
                return window._seasLineChart &&
                       document.querySelector('#seasCurrentRet') &&
                       document.querySelector('#seasCurrentRet').innerText.trim() !== '—';
            }""", timeout=90000)
            await page.locator("#page-seasonality").screenshot(path=str(OUT/f"{name}-seasonality.png"))
        elif slug=="commodities":
            await page.locator("#gsrCurrent").wait_for(state="visible")
            await page.wait_for_function("""() => {
                const x=document.querySelector('#gsrCurrent');
                return x && x.innerText.trim() !== '—';
            }""", timeout=60000)
            body=(await active.inner_text()).upper()
            assert "STRONGLY FAVORS" not in body
            assert "FAVORS SILVER" not in body
            assert "FAVORS GOLD" not in body
            # Exercise the period control after JS modularization.
            await page.locator("#gsrTimeTabs .cd-vbtn").first.click()
            await page.wait_for_timeout(200)
            assert await page.locator("#gsrTimeTabs .cd-vbtn").first.evaluate("(el) => el.classList.contains('active')")
            await page.locator("#gsrTimeTabs .cd-vbtn").last.click()
            await active.screenshot(path=str(OUT/f"{name}-metals.png"))
        elif slug=="comm-flows":
            await page.locator("#flowTabCrypto").wait_for(state="visible")
            await wait_not_loading(page,"#flowContent",60000)
            assert "Advertising Intelligence" not in await active.inner_text()
            # Exercise every lens, not just the default.
            for selector in ("#flowTabFutures", "#flowTabOptions", "#flowTabShort", "#flowTabCrypto"):
                await page.locator(selector).click()
                await wait_not_loading(page,"#flowContent",90000)
            crypto_text=await page.locator("#flowContent").inner_text()
            if IS_PRODUCTION:
                crypto_labels=crypto_text.casefold()
                assert all(label in crypto_labels for label in ("global accounts", "top trader accounts", "top trader positions")), crypto_text
                assert "L/S ratio: —" not in crypto_text, f"Crypto positioning missing values: {crypto_text}"
            await active.screenshot(path=str(OUT/f"{name}-flows.png"))
        elif slug=="confluence":
            await page.locator("#confSymbol").fill("AAPL")
            await page.locator("#confSymbol").press("Enter")
            await page.wait_for_function("""() => {
                const x=document.querySelector('#confResults');
                return x && x.innerText.includes('/3');
            }""", timeout=120000)
            # Exercise alternate evidence windows.
            buttons=page.locator("#confWindowBtns .cd-vbtn")
            await buttons.nth(0).click()
            await page.wait_for_timeout(300)
            await buttons.nth(2).click()
            await page.wait_for_timeout(300)
            await buttons.nth(1).click()
            await page.wait_for_function("""() => {
                const x=document.querySelector('#confResults');
                return x && x.innerText.includes('/3') && !x.innerText.toLowerCase().includes('checking');
            }""", timeout=120000)
            await active.screenshot(path=str(OUT/f"{name}-confluence.png"))
        elif slug=="hormuz":
            await page.wait_for_function("""() => {
                const x=document.querySelector('#hormuzThreatBig');
                return x && ['GREEN','YELLOW','RED'].includes(x.innerText.trim());
            }""", timeout=60000)
            body=await active.inner_text()
            assert "Sensitivity Score" not in body
            assert "top 15 stocks" not in body.lower()
            await active.screenshot(path=str(OUT/f"{name}-hormuz.png"))

        await assert_no_horizontal_overflow(page, f"{name}/{slug}")
        report["pages"].append({"page":slug,"ok":True})

    # Canonical Risk Meter must render the backend composite exactly.
    await page.evaluate("navigate('risk')")
    await page.locator("#page-risk").wait_for(state="visible", timeout=15000)
    await page.wait_for_function("""() => {
      const x=document.querySelector('#riskScoreNum');
      return x && Number.isFinite(Number(x.innerText.trim()));
    }""", timeout=60000)
    canonical=await page.evaluate("""async () => {
      const r=await fetch(window.API + '/api/risk-signals');
      const d=await r.json();
      if(d.score && Number.isFinite(Number(d.score.composite))) return Number(d.score.composite);
      if(typeof scoreRiskSignals === 'function') return Number(scoreRiskSignals(d).composite);
      return null;
    }""")
    visible=int((await page.locator("#riskScoreNum").inner_text()).strip())
    assert canonical is not None, "Risk canonical/fallback score unavailable"
    assert visible == int(canonical), f"Risk UI {visible} != expected {canonical}"
    await page.locator("#page-risk").screenshot(path=str(OUT/f"{name}-risk.png"))
    report["risk"]={"visible":visible,"canonical":canonical}

    # Company Research UI contract. Live BE/CEG data-source correctness is
    # covered separately by end_user_logic_qa.py.
    await page.evaluate("navigate('research')")
    await page.locator("#page-research").wait_for(state="visible", timeout=15000)
    await page.evaluate("""() => {
      renderResearchResult({
        symbol:'BE', name:'Bloom Energy Corporation', sector:'Industrials',
        industry:'Electrical Equipment & Parts', exchange:'NYSE',
        price:295.78, market_cap:81050980345, beta:1.8, avg_volume:2500000,
        fifty_two_low:76.97, fifty_two_high:345.85,
        pe_trailing:357.39, pe_forward:null, peg_ratio:null,
        ps_ratio:null, pb_ratio:null, ev_ebitda:null,
        eps_trailing:null, eps_forward:null,
        revenue_growth:38.87, earnings_growth:-0.14,
        gross_margin:29.35, operating_margin:3.64, net_margin:-15.09,
        roe:-39.31, roa:-6.87, debt_to_equity:340.59,
        current_ratio:5.98, quick_ratio:null, dividend_yield:null,
        payout_ratio:null, total_revenue:2001614000
      });
    }""")
    await page.wait_for_function("""() => {
      const result=document.querySelector('#researchResult');
      const name=document.querySelector('#resNameLine');
      const price=document.querySelector('#resPriceLine');
      return result && result.style.display !== 'none' &&
             name && /Bloom Energy/i.test(name.innerText) &&
             price && price.innerText.trim() !== '—';
    }""", timeout=15000)
    assert "Industrials" in await page.locator("#resIndustryLine").inner_text()
    report["company_research_dynamic"]={"ticker":"BE","ok":True}

    # Fundamental comparison: two companies, multiple KPIs, real chart + table.
    await page.evaluate("navigate('fundchart')")
    await page.locator("#erFinancialEngine").wait_for(state="visible", timeout=15000)
    if not await page.locator(".er-chart-more").evaluate("el => el.open"):
        await page.locator(".er-chart-more summary").click()
    # Configure metrics before tickers so selection cannot auto start a request.
    await page.locator("#fcTicker1").fill("")
    net_margin=page.locator("#fcMetricPills button", has_text="Net Margin")
    await net_margin.click()
    await page.locator("#fcTicker1").fill("MSFT")
    await page.locator("#fcTicker2").fill("HOOD")
    assert await page.locator("#fcTicker1").input_value() == "MSFT"
    assert await page.locator("#fcTicker2").input_value() == "HOOD"
    await page.locator('#erFinancialEngine button[onclick="runFundChart()"]').click()
    print(json.dumps(await page.evaluate("""() => ({
      viewport:innerWidth,ticker1:document.querySelector('#fcTicker1').value,
      ticker2:document.querySelector('#fcTicker2').value,metrics:_fcMetrics,
      status:document.querySelector('#fcStatus').innerText
    })""")), flush=True)
    assert await page.locator("#fcTicker2").input_value() == "HOOD", "comparison field was cleared on run"
    await page.wait_for_function("""() => {
      const wrap=document.querySelector('#fcChartWrap');
      const legend=document.querySelector('#fcLegend');
      const table=document.querySelector('#fcTable');
      const status=document.querySelector('#fcStatus');
      if (status && status.innerText.startsWith('Error')) return true;
      return wrap && wrap.style.display !== 'none' &&
             legend && legend.innerText.includes('MSFT') && legend.innerText.includes('HOOD') &&
             table && table.innerText.includes('MSFT') && table.innerText.includes('HOOD') &&
             (!status || !status.innerText.startsWith('Error'));
    }""", timeout=120000)
    chart_status=await page.locator("#fcStatus").inner_text()
    assert not chart_status.startswith("Error"), chart_status
    chart_state=await page.evaluate("""() => {
      const c=document.querySelector('#fcCanvas');
      const r=c?c.getBoundingClientRect():null;
      return {width:r?.width||0,height:r?.height||0,hasChart:!!window._fcChart};
    }""")
    assert chart_state["width"] > 100 and chart_state["height"] > 100 and chart_state["hasChart"], f"Fundamental chart not rendered: {chart_state}"
    await page.locator("#erFinancialEngine").screenshot(path=str(OUT/f"{name}-fundamentals.png"))
    report["fundamentals"]={"pair":"MSFT vs HOOD","metrics":["revenue","net_margin"],"ok":True}

    # Broad page activation regression after JS domain extraction.
    generic_page_failures=[]
    for slug in ALL_NAV_PAGES:
        await page.evaluate(f"navigate('{slug}')")
        active_page=page.locator("#page-research" if slug == "fundchart" else f"#page-{slug}")
        await active_page.wait_for(state="visible", timeout=10000)
        await page.wait_for_timeout(350)
        body=(await active_page.inner_text()).lower()
        bad_markers=[
            "route_not_available_on_edge",
            "http 404",
            "http 500",
            "failed —",
            "failed to load",
            "networkerror",
            "typeerror:",
        ]
        hits=[x for x in bad_markers if x in body]
        if hits:
            generic_page_failures.append({"page":slug,"markers":hits})
    assert not generic_page_failures, f"Terminal page failures: {generic_page_failures}"
    report["navigation_pages"]=len(ALL_NAV_PAGES)

    # Exercise the visible grouped menu rather than its hidden routing source.
    for label, target in (("Cross-Asset Flows","comm-flows"),("Confluence","confluence"),("Hormuz Risk","hormuz")):
        if width <= 800:
            await page.locator("#terminalMenuButton").tap()
        else:
            await page.locator("#wmDrawer").hover()
        search=page.locator("#wmDrawer .wmSearch input")
        await search.fill(label,timeout=8000)
        link=page.locator("#wmDrawer .wmLink").filter(has_text=label)
        assert await link.count()==1, label
        if width <= 800:
            await link.tap()
            await page.locator("#navPanel.collapsed").wait_for(state="attached")
        else:
            await link.click()
            await page.mouse.move(width//2,350)
        await page.locator(f"#page-{target}.active").wait_for(state="visible",timeout=8000)
    report["menu_links"]=3

    # Simulate a failed refresh followed by the managed gateway response.
    # No refresh request is sent to a live provider.
    await page.route("**/api/earnings", lambda route: route.fulfill(json={"status": "ready", "results": []}))
    refresh_path = "**/api/earnings/refresh"
    await page.route(refresh_path, lambda route: route.fulfill(status=503, json={"error":"unavailable"}))
    await page.evaluate("navigate('earnings')")
    await page.locator("#earnContent").filter(has_text="No earnings scheduled").wait_for(timeout=10000)
    refresh = page.locator('button[onclick="earnRefresh()"]')
    await refresh.click()
    await page.locator("#earnStatus").filter(has_text="Try again").wait_for(timeout=5000)
    await page.unroute(refresh_path)
    await page.route(refresh_path, lambda route: route.fulfill(status=202, json={"status":"managed"}))
    await refresh.click()
    await page.locator("#earnStatus").filter(has_text="Latest calendar").wait_for(timeout=5000)
    await page.unroute(refresh_path)
    await page.unroute("**/api/earnings")
    report["earnings_refresh_recovery"] = True

    # Check the industry table and the shared lesson sidebar before leaving the public pages.
    await page.evaluate("navigate('ev')")
    company = page.locator("#evCompanyTable button.ev-company").first
    await company.wait_for(timeout=30000)
    symbol = (await company.locator("..").locator(".ev-symbol").inner_text()).strip()
    await company.click()
    assert (await page.locator("#researchInput").input_value()) == symbol
    assert await page.locator("#page-research").is_visible()
    await page.goto(BASE + "/candlesticks-unit-5.html?lesson=1", wait_until="domcontentloaded")
    for button, sequence in [("#lesson-next",range(2,9)),("#lesson-prev",range(7,0,-1))]:
        for n in sequence:
            await page.locator(button).click()
            assert f"5.{n}" in await page.locator("#lesson h1").inner_text()
            assert (await page.locator(".wave-lesson-link[aria-current=page]").get_attribute("data-lesson")) == f"5.{n}"
    await page.goto(BASE + "/research/sui.html",wait_until="domcontentloaded")
    assert await page.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth"), f"{name}/sui overflow"

    # Unified platform shell: Account persistence + University progress.
    await page.goto(BASE + "/account.html", wait_until="domcontentloaded", timeout=30000)
    await page.locator("#watchList").wait_for(state="visible")
    await page.wait_for_function("() => typeof WavePlatform === 'object' && typeof WaveCloud === 'object'")
    await page.locator("#watchSymbol").fill("AAPL")
    await page.locator("#watchForm button[type=submit]").click()
    await page.wait_for_function("() => document.querySelector('#watchList').innerText.includes('AAPL')")
    await assert_no_horizontal_overflow(page, f"{name}/account")
    await page.screenshot(path=str(OUT/f"{name}-account.png"), full_page=True)

    await page.goto(BASE + "/university.html", wait_until="domcontentloaded", timeout=30000)
    await page.locator("#courseGrid").wait_for(state="visible")
    await page.wait_for_function("() => typeof WavePlatform === 'object' && typeof WaveCloud === 'object' && typeof WaveSearch === 'object' && typeof WaveTutor === 'object'")
    await page.locator("#waveTutorLauncher").click()
    await page.locator("#waveTutorPanel").wait_for(state="visible")
    assert "university" in (await page.locator("#wtContext").inner_text()).lower()
    await page.locator("#wtClose").click()
    await page.keyboard.press("Control+K")
    await page.locator("#waveSearchOverlay").wait_for(state="visible")
    await page.locator("#waveSearchInput").fill("Risk Meter")
    assert "Risk Meter" in await page.locator("#waveSearchResults").inner_text()
    await page.keyboard.press("Escape")
    before = await page.evaluate("() => JSON.parse(localStorage.getItem('wave.platform.v1')).progress.macro_regimes")
    await page.locator("[data-advance='macro_regimes']").click()
    after = await page.evaluate("() => JSON.parse(localStorage.getItem('wave.platform.v1')).progress.macro_regimes")
    assert after > before
    await assert_no_horizontal_overflow(page, f"{name}/university")
    await page.screenshot(path=str(OUT/f"{name}-university.png"), full_page=True)
    report["platform_pages"]=["account","university"]

    # Internal operations page stays outside customer navigation, but must render
    # production telemetry correctly on desktop and iPad.
    if not IS_PRODUCTION:
        await page.route("**/wave-data/api/data-health**", lambda route: route.fulfill(
        status=200,
        content_type="application/json",
        body=json.dumps({
            "generated_at":"2026-10-03T20:00:00Z",
            "engine_cadence_minutes":60,
            "summary":{"total":3,"ok":3,"partial":0,"error":0,"stale":0,"fallback":0,"groups":3},
            "datasets":[
                {"dataset_key":"market:core","dataset_group":"market","source":"Yahoo Finance","source_timestamp":"2026-10-03T19:59:00Z","fetched_at":"2026-10-03T19:59:10Z","calculated_at":"2026-10-03T19:59:12Z","expires_at":"2026-10-03T20:14:12Z","logic_version":"market_snapshot_v1.0","freshness":"60m_snapshot","stale":False,"fallback":False,"status":"ok","error":None,"updated_at":"2026-10-03T19:59:12Z","age_seconds":48,"expires_in_seconds":852},
                {"dataset_key":"risk:composite","dataset_group":"risk","source":"Yahoo Finance + CBOE","source_timestamp":"2026-10-03T19:59:00Z","fetched_at":"2026-10-03T19:59:10Z","calculated_at":"2026-10-03T19:59:14Z","expires_at":"2026-10-03T20:14:14Z","logic_version":"risk_meter_v1.0","freshness":"15m_snapshot","stale":False,"fallback":False,"status":"ok","error":None,"updated_at":"2026-10-03T19:59:14Z","age_seconds":46,"expires_in_seconds":854},
                {"dataset_key":"api:/api/earnings","dataset_group":"earnings","source":"WAVE Flask route /api/earnings","source_timestamp":"2026-10-03T19:55:00Z","fetched_at":"2026-10-03T19:55:00Z","calculated_at":"2026-10-03T19:55:03Z","expires_at":"2026-10-04T01:55:03Z","logic_version":"flask_route_v1.0","freshness":"360m_snapshot","stale":False,"fallback":False,"status":"ok","error":None,"updated_at":"2026-10-03T19:55:03Z","age_seconds":297,"expires_in_seconds":21303}
            ]
        })
        ))
    await page.goto(BASE + "/data-health.html", wait_until="domcontentloaded", timeout=30000)
    if IS_PRODUCTION:
        await page.wait_for_function("() => Number(document.querySelector('#statTotal')?.innerText || 0) >= 300", timeout=30000)
        assert int((await page.locator("#statIssues").inner_text()).strip()) == 0
        assert await page.locator("#healthRows tr").count() >= 300
    else:
        await page.wait_for_function("() => document.querySelector('#statTotal') && document.querySelector('#statTotal').innerText === '3'", timeout=15000)
        assert "All production datasets healthy" in await page.locator("#bannerTitle").inner_text()
        assert await page.locator("#healthRows tr").count() == 3
    await page.locator("#searchInput").fill("risk:composite")
    await page.wait_for_timeout(100)
    assert await page.locator("#healthRows tr").count() == 1
    await page.locator("#healthRows tr").first.click()
    await page.locator("#detailDrawer").wait_for(state="visible")
    assert "risk:composite" in await page.locator("#drawerTitle").inner_text()
    await assert_no_horizontal_overflow(page, f"{name}/data-health")
    await page.screenshot(path=str(OUT/f"{name}-data-health.png"), full_page=True)
    report["platform_pages"].append("data-health")

    await page.goto(BASE + "/terminal_app.html#page=risk", wait_until="domcontentloaded", timeout=60000)
    await page.wait_for_function("typeof navigate === 'function'")
    await page.locator("#page-risk").wait_for(state="visible", timeout=15000)
    assert await page.locator("#page-risk").evaluate("(el) => el.classList.contains('active')")
    report["deep_link"]="risk"

    report["page_errors"]=page_errors
    # Only fail on actual uncaught JS errors, not console warnings.
    if page_errors:
        raise AssertionError(f"{name}: uncaught JS errors: {page_errors[:5]}")

    await context.close()
    return report

async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch()
        reports=[]
        reports.append(await run_viewport(browser,"desktop",1440,1000))
        reports.append(await run_viewport(browser,"ipad",1024,1366))
        reports.append(await run_viewport(browser,"iphone",390,844))
        await browser.close()

    (OUT/"report.json").write_text(json.dumps(reports,indent=2),encoding="utf-8")
    print(json.dumps(reports,indent=2))

asyncio.run(main())

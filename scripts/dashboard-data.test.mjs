import test from "node:test";
import assert from "node:assert/strict";
import { intradayResponse, parseSession } from "../supabase/functions/wave-data/intraday.ts";
import { reportedMarketCap } from "../supabase/functions/wave-data/calculations.ts";
import { augmentMarketCap } from "../supabase/functions/wave-data/calculation-service.ts";
const now = Date.parse("2026-12-23T09:10:00Z"),
  end = now / 1000;
function fixture() {
  const quote = { open: [10, 5, 9], high: [12, 7, 11], low: [10, 4, 9], close: [11, null, 10] };
  return {
    chart: {
      result: [
        {
          meta: {
            symbol: "SPY",
            dataGranularity: "1m",
            currency: "USD",
            regularMarketTime: end - 45000,
            regularMarketPrice: 10,
            previousClose: 8,
            currentTradingPeriod: {
              pre: { start: end - 600 },
              regular: { start: end + 18000, end: end + 40000 },
            },
          },
          timestamp: [end - 180, end - 120, end - 60],
          indicators: { quote: [quote] },
        },
      ],
    },
  };
}
test("extended session uses prior regular closing price and skips missing minutes", () => {
  const x = parseSession("SPY", fixture(), now);
  assert.equal(x.session, "pre");
  assert.equal(x.as_of, end - 60);
  assert.equal(x.previous, 10);
  assert.deepEqual(
    x.points.map((p) => p.time),
    [end - 180, end - 60],
  );
  assert.equal(x.points[1].low, 9);
});
test("invalid symbols and empty or out of order sources fail closed", async () => {
  assert.throws(() => parseSession("QQQ", fixture(), now));
  const d = fixture();
  d.chart.result[0].timestamp.reverse();
  assert.throws(() => parseSession("SPY", d, now));
  assert.throws(() => parseSession("SPY", fixture(), now + 8 * 86400000));
  const status = await intradayResponse(new URL("https://example.org/?symbols=BE"), (_, status) => status);
  assert.equal(status, 400);
});
test("concurrent chart requests share a quote and do not request unlisted instruments", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json(fixture());
  });
  t.mock.method(Date, "now", () => now);
  const url = new URL("https://example.org/?symbols=SPY,SPY");
  const [a, b] = await Promise.all([intradayResponse(url, (x) => x), intradayResponse(url, (x) => x)]);
  assert.equal(calls, 1);
  assert.equal(a.items[0].points.length, 2);
  assert.deepEqual(a, b);
});
test("current capitalization requires positive fully specified inputs", () => {
  assert.equal(reportedMarketCap(12, 17), 204);
  for (const x of [null, -1, NaN, 0, 10.1]) assert.equal(reportedMarketCap(12, x), null);
  for (const x of [0, null, Infinity, NaN, -1]) assert.equal(reportedMarketCap(x, 12), null);
});
function issuer(cik) {
  const filing = { form: "10-Q", filed: "2026-08-06", accn: "0001868275-26-000104", val: 354307379 };
  return {
    document: {
      cik,
      facts: {
        dei: {
          EntityCommonStockSharesOutstanding: { units: { shares: [{ ...filing, end: "2026-07-31" }] } },
        },
        "us-gaap": {
          CommonStockSharesOutstanding: { units: { shares: [{ ...filing, end: "2026-06-30" }] } },
          Revenues: {
            units: {
              USD: [
                {
                  form: "10-K",
                  fp: "FY",
                  filed: "2026-02-20",
                  accn: "0001868275-26-000001",
                  start: "2025-01-01",
                  end: "2025-12-31",
                  val: 20,
                },
              ],
            },
          },
        },
      },
    },
  };
}
test("dated corporate cover replaces only an older verified count for the matching issuer", () => {
  const facts = issuer(1868275);
  const quote = { symbol: "CEG", price_timestamp: "2026-12-22T21:00:00Z", price: 201, currency: "USD" };
  for (const [changes, expected] of [
    [{}, 351608504 * 201],
    [{ symbol: "OTHER" }, 354307379 * 201],
    [{ currency: "EUR" }, null],
    [{ market_cap: 1000 }, 1000],
    [{ price_timestamp: "2026-12-01" }, null],
  ]) {
    const body = { ...quote, ...changes };
    augmentMarketCap(body, facts, now);
    assert.equal(body.market_cap, expected);
  }
  const body = { ...quote };
  augmentMarketCap(body, { ...facts, stale_fallback: true }, now);
  assert.equal(body.market_cap, null);
  const recent = {
    end: "2026-11-20",
    filed: "2026-11-21",
    form: "10-Q/A",
    val: 360000000,
    accn: "0001868275-26-000123",
  };
  facts.document.facts.dei.EntityCommonStockSharesOutstanding.units.shares.push(recent);
  facts.document.facts["us-gaap"].CommonStockSharesOutstanding.units.shares.push(recent);
  augmentMarketCap(body, facts, now);
  assert.equal(body.market_cap, 360000000 * 201);
});

test('no extended prints returns the last actual regular session with original timestamps', async t => {
  const seen=[];
  t.mock.method(Date,'now',()=>now);
  t.mock.method(globalThis,'fetch',async url=>{
    seen.push(url);
    const d=fixture();
    d.chart.result[0].meta.symbol='FXE';
    if(url.endsWith('true'))d.chart.result[0].timestamp=[];
    if(url.endsWith('true'))d.chart.result[0].indicators.quote[0].close=[];
    return Response.json(d);
  });
  const x=await intradayResponse(new URL('https://example.org/?symbols=FXE'),x=>x);
  assert.equal(seen.length,2);
  assert.equal(x.items[0].as_of,end-60);
});

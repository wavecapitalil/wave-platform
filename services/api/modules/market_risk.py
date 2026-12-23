"""Cross-asset market risk and options-sentiment routes."""

from concurrent.futures import ThreadPoolExecutor
import time as _time

import requests
from flask import Blueprint, jsonify
from services import spy_pcr

bp = Blueprint("market_risk", __name__)

# ── Put/Call Ratio ────────────────────────────────────────────────────────────
# CBOE moved delayed quotes off cdn.cboe.com. That host now 307s to cdn-api.cboe.com,
# which answers automated clients with a Cloudflare HTML 403. The old
# volume_and_call_put_ratios CSVs still download but their last row is 2019-10-04.
PCR_SOURCE_URL = 'https://cdn-api.cboe.com/api/global/delayed_quotes/options/SPY.json'

class PcrUpstreamError(Exception):
    def __init__(self, status, detail):
        super().__init__(detail)
        self.status = status
        self.detail = detail

def parse_spy_chain(payload):
    data = payload.get('data') if isinstance(payload, dict) else None
    opts = data.get('options') if isinstance(data, dict) else None
    if not isinstance(opts, list):
        raise PcrUpstreamError(200, 'CBOE SPY chain did not include an options list')
    put_vol = call_vol = 0
    for opt in opts:
        symbol = str(opt.get('option') or '')
        if len(symbol) < 9:
            continue
        try:
            volume = int(opt.get('volume') or 0)
        except (TypeError, ValueError):
            volume = 0
        flag = symbol[-9]
        if flag == 'P':
            put_vol += volume
        elif flag == 'C':
            call_vol += volume
    pcr = round(put_vol / call_vol, 3) if call_vol else None
    return pcr, put_vol, call_vol

def _fetch_pcr_live():
    try:
        response = requests.get(
            PCR_SOURCE_URL,
            headers={'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json'},
            timeout=20,
        )
    except requests.RequestException as exc:
        raise PcrUpstreamError(0, 'CBOE delayed SPY option quotes could not be reached') from exc
    content_type = (response.headers.get('content-type') or '').lower()
    if response.status_code != 200 or 'json' not in content_type:
        raise PcrUpstreamError(
            response.status_code,
            'CBOE delayed SPY option quotes returned HTTP %s' % response.status_code,
        )
    try:
        payload = response.json()
    except ValueError as exc:
        raise PcrUpstreamError(response.status_code, 'CBOE delayed SPY option quotes were not JSON') from exc
    return parse_spy_chain(payload)

@bp.route('/api/pcr')
def pcr_route():
    try:
        report = spy_pcr.load()
        if report:
            return jsonify(report)
        # A live chain is a separate source. Never append it to cleared daily volume.
        try:
            ratio, puts, calls = _fetch_pcr_live()
        except PcrUpstreamError as exc:
            return jsonify(status="upstream_unavailable", code="cboe_blocked",
                           error=exc.detail, upstream_status=exc.status, source=PCR_SOURCE_URL,
                           pcr=None), 503
        if ratio is None:
            return jsonify(status="upstream_unavailable", code="empty_chain",
                           source=PCR_SOURCE_URL, pcr=None), 503
        return jsonify(pcr=ratio, put_vol=puts, call_vol=calls, source=PCR_SOURCE_URL,
                       status="intraday", stale=True, date=None, history=[], ma5=None, ma20=None)
    except Exception:
        return jsonify({'error': 'PCR request failed', 'code': 'internal', 'status': 'error'}), 500


# ── Risk Signals (7-factor composite) ─────────────────────────────────────────
_risk_signals_cache = {'data': None, 'ts': 0}
_RISK_SIGNALS_TTL   = 300  # 5-min cache

@bp.route('/api/risk-signals')
def risk_signals():
    import time as _t
    global _risk_signals_cache
    if _risk_signals_cache['data'] and (_t.time() - _risk_signals_cache['ts']) < _RISK_SIGNALS_TTL:
        return jsonify(_risk_signals_cache['data'])

    from services.yahoo import quote as yahoo_quote, history_frame
    SYMS = ['^VIX', '^VIX3M', 'HYG', 'LQD', 'SPY', 'RSP', 'XLK', 'XLY', 'XLC', 'XLU', 'XLP', 'XLV']

    def _get(sym):
        try:
            data = yahoo_quote(sym)
            return data.price, data.pct
        except Exception:
            return 0.0, 0.0

    with ThreadPoolExecutor(max_workers=12) as ex:
        futs = {sym: ex.submit(_get, sym) for sym in SYMS}
        d    = {sym: futs[sym].result(timeout=15) for sym in SYMS}

    vix_price, _       = d['^VIX']
    vxv_price, _       = d['^VIX3M']
    _, hyg_pct         = d['HYG']
    _, lqd_pct         = d['LQD']
    spy_price, spy_pct = d['SPY']
    _, rsp_pct         = d['RSP']

    # VIX recent closes for trend display
    vix_closes = []
    try:
        h = history_frame('^VIX', period='7d', interval='1d')
        vix_closes = [round(float(v), 2) for v in h['Close'].dropna().tolist()[-5:]]
        if vix_closes:
            vix_price = vix_closes[-1]
    except Exception:
        pass

    # SPY 200-day MA
    spy_200dma, spy_pct_vs_200 = 0.0, 0.0
    try:
        h = history_frame('SPY', period='1y', interval='1d')
        closes = h['Close'].dropna()
        if len(closes) >= 200:
            spy_200dma     = round(float(closes.tail(200).mean()), 2)
            spy_pct_vs_200 = round((spy_price - spy_200dma) / spy_200dma * 100, 2)
    except Exception:
        pass

    report = spy_pcr.load()
    pcr_val = report["pcr"] if report else None

    ro_avg  = round(sum(d[s][1] for s in ['XLK','XLY','XLC']) / 3, 3)
    rof_avg = round(sum(d[s][1] for s in ['XLU','XLP','XLV']) / 3, 3)

    result = {
        'vix':             {'current': round(vix_price, 2), 'closes': vix_closes},
        'vxv':             round(vxv_price, 2),
        'credit':          {'hyg_pct': round(hyg_pct, 3), 'lqd_pct': round(lqd_pct, 3)},
        'breadth':         {'spy_pct': round(spy_pct, 3),  'rsp_pct': round(rsp_pct, 3)},
        'sector_rotation': {
            'spread':           round(ro_avg - rof_avg, 3),
            'risk_on_avg':      ro_avg,
            'risk_off_avg':     rof_avg,
            'risk_on_detail':   {s: round(d[s][1], 2) for s in ['XLK','XLY','XLC']},
            'risk_off_detail':  {s: round(d[s][1], 2) for s in ['XLU','XLP','XLV']},
        },
        'spy_200dma':      {'current': spy_price, 'ma200': spy_200dma, 'pct_above': spy_pct_vs_200},
        'pcr':             pcr_val,
        'pcr_date': report['date'] if report else None,
    }
    _risk_signals_cache = {'data': result, 'ts': _t.time()}
    return jsonify(result)



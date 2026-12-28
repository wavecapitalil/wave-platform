"""Crypto dashboard, cohort, token-detail and on-chain routes."""

from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
import time, threading, math, re
import requests
import xml.etree.ElementTree as ET

from flask import Blueprint, jsonify, request
from services.coingecko import global_market as cg_global_market, markets as cg_markets, market_chart as cg_market_chart, coin_detail as cg_coin_detail
from services.defillama import protocol as llama_protocol, summary as llama_summary, protocols as llama_protocols, overview as llama_overview

bp = Blueprint("crypto_dashboard", __name__)

# ── Crypto Dashboard ──────────────────────────────────────────────────────────

# Cohort definitions: 1 representative per cohort for price history,
# multiple coins for average-change calculation
COHORT_COINS = {
    'BTC':           ['bitcoin'],
    'ETH Network':   ['ethereum', 'lido-dao', 'rocket-pool'],
    'SOL Network':   ['solana', 'jito-governance-token', 'marinade'],
    'Large Caps':    ['ethereum', 'binancecoin', 'ripple', 'cardano', 'solana', 'avalanche-2'],
    'L1s':           ['solana', 'avalanche-2', 'cardano', 'near', 'aptos', 'sui', 'sei-network'],
    'L2s':           ['matic-network', 'arbitrum', 'optimism', 'starknet'],
    'DEX Tokens':    ['uniswap', 'pancakeswap-token', 'curve-dao-token', 'aerodrome-finance', 'jupiter-exchange-solana'],
    'DeFi':          ['aave', 'maker', 'compound-governance-token', 'sky-governance-token'],
    'AI Tokens':     ['bittensor', 'render-token', 'fetch-ai', 'akash-network', 'ocean-protocol'],
    'Privacy':       ['monero', 'zcash', 'dash', 'secret'],
    'Infra/Oracle':  ['chainlink', 'the-graph', 'filecoin', 'api3'],
    'RWA':           ['ondo-finance', 'centrifuge', 'maple'],
    'Memes':         ['dogecoin', 'shiba-inu', 'pepe', 'bonk'],
}

COHORT_REP = {
    'BTC': 'bitcoin', 'ETH Network': 'ethereum', 'SOL Network': 'solana',
    'Large Caps': 'binancecoin', 'L1s': 'avalanche-2', 'L2s': 'arbitrum',
    'DEX Tokens': 'uniswap', 'DeFi': 'aave', 'AI Tokens': 'bittensor',
    'Privacy': 'monero', 'Infra/Oracle': 'chainlink', 'RWA': 'ondo-finance',
    'Memes': 'dogecoin',
}

_cg_global_cache = {'data': None, 'ts': 0}
_cohort_perf_cache = {}
_cohort_prices_cache = {}
_onchain_cache2 = {}

@bp.route('/api/crypto-global')
def crypto_global():
    import time as _t
    global _cg_global_cache
    if _cg_global_cache['data'] and (_t.time() - _cg_global_cache['ts']) < 120:
        return jsonify(_cg_global_cache['data'])
    try:
        d = cg_global_market()
        total_mc  = d.get('total_market_cap', {}).get('usd', 0)
        chg_24h   = round(float(d.get('market_cap_change_percentage_24h_usd', 0)), 2)
        btc_dom   = round(float(d.get('market_cap_percentage', {}).get('btc', 0)), 1)
        eth_dom   = round(float(d.get('market_cap_percentage', {}).get('eth', 0)), 1)
        total_vol = d.get('total_volume', {}).get('usd', 0)
        # 7d change: use BTC+ETH average as proxy
        coins = cg_markets(['bitcoin','ethereum'], price_change_percentage='7d', timeout=12) or []
        chg_7d = round(sum((c.get('price_change_percentage_7d_in_currency') or 0) for c in coins) / max(len(coins), 1), 2)
        result = {
            'total_market_cap': round(total_mc),
            'mc_change_24h': chg_24h,
            'mc_change_7d': chg_7d,
            'btc_dominance': btc_dom,
            'eth_dominance': eth_dom,
            'total_volume_24h': round(total_vol),
        }
        _cg_global_cache = {'data': result, 'ts': _t.time()}
        return jsonify(result)
    except Exception as e:
        return jsonify({'error': str(e)})


_basket_lock = threading.Lock()
_basket_ids = sorted({i for ids in COHORT_COINS.values() for i in ids} | set(COHORT_REP.values()))


@lru_cache(maxsize=12)
def _basket_prices(day_count, slot):
    now = slot*300
    target=now-day_count*86400
    endpoint="historical/"+str(target) if day_count else "current"
    keys=",".join("coingecko:"+coin for coin in _basket_ids)
    r=requests.get("https://coins.llama.fi/prices/"+endpoint+"/"+keys,timeout=16)
    r.raise_for_status()
    values={}
    for symbol, row in r.json()["coins"].items():
        if (symbol.removeprefix("coingecko:") in _basket_ids
                and abs(row.get("timestamp",0)-target)<3600
                and row.get("confidence",0)>=0.9 and row.get("price",0)>0
                and math.isfinite(row["price"]) and re.fullmatch(r"[A-Za-z0-9.-]{1,20}",row.get("symbol",""))):
            values[symbol.removeprefix("coingecko:")]=row
    return values


def _basket_fallback(period):
    slot=int(time.time()/300)
    with _basket_lock:
        latest=_basket_prices(0,slot)
        earlier=_basket_prices({"24h":1,"7d":7,"30d":30,"1y":365}[period],slot)
    groups=[]
    for cohort, ids in COHORT_COINS.items():
        coins=[]
        for cid in ids:
            if cid not in latest or cid not in earlier:
                continue
            curr=latest[cid]
            coins.append({"id":cid,"name":curr["symbol"],"price":curr["price"],"mcap_b":None,
                          "change":round((curr["price"]/earlier[cid]["price"]-1)*100,2),"as_of":curr["timestamp"]})
        if coins:
            groups.append({"cohort":cohort,"coins":coins,"n":len(coins),"expected":len(ids),
                           "source":"DeFiLlama","change":round(sum(x["change"] for x in coins)/len(coins),2)})
    if not groups:
        raise ValueError("No timestamped comparisons")
    return sorted(groups,key=lambda x:x["change"],reverse=True)


@bp.route('/api/cohort-performance')
def cohort_performance():
    import time as _t
    global _cohort_perf_cache
    period = request.args.get('period', '24h')   # 24h | 7d | 30d | 1y
    cache_key = period
    if _cohort_perf_cache.get(cache_key) and (_t.time() - _cohort_perf_cache.get(cache_key + '_ts', 0)) < 600:
        return jsonify(_cohort_perf_cache[cache_key])
    try:
        field_map = {
            '24h': 'price_change_percentage_24h_in_currency',
            '7d':  'price_change_percentage_7d_in_currency',
            '30d': 'price_change_percentage_30d_in_currency',
            '1y':  'price_change_percentage_1y_in_currency',
        }
        pct_field = field_map.get(period, field_map['24h'])
        all_ids = sorted({cid for coins in COHORT_COINS.values() for cid in coins} | set(COHORT_REP.values()))
        raw = {
            item['id']: item
            for item in cg_markets(
                all_ids,
                price_change_percentage='24h,7d,30d,1y',
                per_page=250,
                order='market_cap_desc',
                timeout=20,
            )
        }
        result = []
        for cohort, ids in COHORT_COINS.items():
            vals = [raw[i][pct_field] for i in ids if i in raw and raw[i].get(pct_field) is not None]
            if not vals:
                continue
            avg = round(sum(vals) / len(vals), 2)
            coins_detail = []
            for cid in ids:
                c = raw.get(cid)
                if not c or c.get(pct_field) is None:
                    continue
                coins_detail.append({
                    'id': cid,
                    'name': c.get('symbol', cid).upper(),
                    'change': round(c.get(pct_field) or 0, 2),
                    'price': c.get('current_price', 0),
                    'mcap_b': round((c.get('market_cap') or 0) / 1e9, 1),
                })
            result.append({'cohort': cohort, 'change': avg, 'n': len(vals), 'coins': coins_detail})
        result.sort(key=lambda x: x['change'], reverse=True)
        _cohort_perf_cache[cache_key] = result
        _cohort_perf_cache[cache_key + '_ts'] = _t.time()
        return jsonify(result)
    except Exception:
        try:
            return jsonify(_basket_fallback(period))
        except Exception:
            return jsonify({"error":"No recent cohort data"}),503


_chart_locks={key:threading.Lock() for key in COHORT_REP.values()}


def _llama_history(coin, day):
    with _chart_locks[coin]:
        return _fetch_daily(coin,day)


@lru_cache(maxsize=40)
def _fetch_daily(coin, day):
    key="coingecko:"+coin
    r=requests.get("https://coins.llama.fi/chart/"+key,params={
        "start":(day-365)*86400,"span":366,"period":"1d"},timeout=18)
    r.raise_for_status()
    series=r.json()["coins"][key]["prices"]
    valid={}
    for point in series:
        ts, value=point["timestamp"],point["price"]
        slot=round(ts/86400)
        if abs(ts-slot*86400)<=7200 and day-365<=slot<=day and value and value>0:
            valid[slot]=(ts*1000,value)
    if not valid or max(valid)<day-1:
        raise ValueError("Missing recent daily prices")
    return valid


def _daily_prices(coin, days):
    day=int(time.time()//86400)
    if coin not in COHORT_REP.values():
        return cg_market_chart(coin, days=days, interval="daily", timeout=12).get("prices",[])
    return list(sorted(_llama_history(coin,day).values()))[-(int(days)+1):]


@bp.route('/api/cohort-prices')
def cohort_prices():
    import time as _t
    global _cohort_prices_cache
    days = request.args.get('days', '30')
    cache_key = days
    if _cohort_prices_cache.get(cache_key) and (_t.time() - _cohort_prices_cache.get(cache_key + '_ts', 0)) < 1800:
        return jsonify(_cohort_prices_cache[cache_key])
    try:
        if days not in ("7","30","90","365"):
            return jsonify({"error":"unsupported range"}),400
        day=int(time.time()//86400)
        histories={k:_llama_history(v,day) for k,v in COHORT_REP.items()}
        end=min(max(series) for series in histories.values())
        start=end-int(days)
        common=set.intersection(*(set(v) for v in histories.values()))
        start=min(x for x in common if x>=start)
        if end-start<int(days)-2:
            raise ValueError("Incomplete common window")
        result={}
        for cohort, series in histories.items():
            base=series[start][1]
            result[cohort]={
                "timestamps":[x*86400000 for x in range(start,end+1)],
                "indexed":[round(series[x][1]/base*100,2) if x in series else None for x in range(start,end+1)],
                "source":"DeFiLlama · USD daily",
                "last_observation":series[end][0] if end in series else None,
            }
        _cohort_prices_cache[cache_key] = result
        _cohort_prices_cache[cache_key + '_ts'] = _t.time()
        return jsonify(result)
    except Exception as e:
        return jsonify({'error': str(e)})


_onchain_hist_cache = {}

ONCHAIN_DEFAULTS = {
    'tvl':        [('lido','Lido'),('aave-v3','Aave V3'),('makerdao','MakerDAO'),
                   ('compound-v3','Compound'),('uniswap','Uniswap'),('eigenlayer','EigenLayer')],
    'dex_volume': [('uniswap-v4','Uni V4'),('uniswap-v3','Uni V3'),('pancakeswap-v3','Cake V3'),
                   ('aerodrome-slipstream','Aerodrome'),('curve','Curve'),('raydium','Raydium')],
    'fees':       [('uniswap-v3','Uni V3'),('uniswap-v4','Uni V4'),('lido','Lido'),
                   ('aave-v3','Aave V3'),('pancakeswap-v3','Cake V3'),('hyperliquid-perp','Hyperliquid')],
    'revenue':    [('makerdao','MakerDAO'),('lido','Lido'),('aave-v3','Aave V3'),
                   ('compound-v3','Compound'),('uniswap-v3','Uni V3'),('curve','Curve')],
}

@bp.route('/api/onchain-history')
def onchain_history():
    import time as _t
    global _onchain_hist_cache
    kpi   = request.args.get('kpi', 'tvl')
    days  = int(request.args.get('days', '30'))
    slugs = request.args.get('protocols', '')   # comma-sep slug:name pairs, optional

    cache_key = f'{kpi}_{days}_{slugs}'
    if (_onchain_hist_cache.get(cache_key) and
            _t.time() - _onchain_hist_cache.get(cache_key+'_ts', 0) < 1800):
        return jsonify(_onchain_hist_cache[cache_key])

    cutoff  = int(_t.time()) - days * 86400

    if slugs:
        pairs = []
        for part in slugs.split(','):
            if ':' in part:
                s, n = part.split(':', 1)
                pairs.append((s.strip(), n.strip()))
            else:
                pairs.append((part.strip(), part.strip().title()))
    else:
        pairs = ONCHAIN_DEFAULTS.get(kpi, ONCHAIN_DEFAULTS['tvl'])

    def _fetch(slug_name):
        slug, name = slug_name
        try:
            if kpi == 'tvl':
                data = llama_protocol(slug)
                pts = [(p['date'], p['totalLiquidityUSD'])
                       for p in data.get('tvl', [])
                       if p.get('date', 0) >= cutoff]
            else:
                endpoint  = 'dexs' if kpi == 'dex_volume' else 'fees'
                data_type = {'dex_volume':'dailyVolume','fees':'dailyFees','revenue':'dailyRevenue'}.get(kpi,'dailyFees')
                data = llama_summary(endpoint, slug)
                key = 'totalDataChart'
                pts = [(p[0], p[1])
                       for p in data.get(key, [])
                       if p[0] >= cutoff]
            if len(pts) < 3:
                return name, None
            return name, {
                'timestamps': [p[0] * 1000 for p in pts],   # ms for JS
                'values':     [round(p[1]) for p in pts],
            }
        except Exception:
            return name, None

    result = {}
    with ThreadPoolExecutor(max_workers=6) as ex:
        futs = [ex.submit(_fetch, p) for p in pairs]
        for f in futs:
            name, data = f.result(timeout=25)
            if data:
                result[name] = data

    # Also return available protocol list for the picker
    result['__protocols__'] = [{'slug': s, 'name': n} for s, n in pairs]

    _onchain_hist_cache[cache_key]         = result
    _onchain_hist_cache[cache_key + '_ts'] = _t.time()
    return jsonify(result)


@bp.route('/api/onchain-kpi')
def onchain_kpi():
    import time as _t
    global _onchain_cache2
    kpi = request.args.get('kpi', 'tvl')   # tvl | dex_volume | fees | revenue
    if _onchain_cache2.get(kpi) and (_t.time() - _onchain_cache2.get(kpi + '_ts', 0)) < 600:
        return jsonify(_onchain_cache2[kpi])
    try:
        result = []
        if kpi == 'tvl':
            protos = llama_protocols()
            top = sorted(
                [p for p in protos if p.get('tvl') and p.get('category') not in ('Chain',)],
                key=lambda x: x.get('tvl', 0), reverse=True)[:20]
            result = [{'name': p['name'], 'value': round(p.get('tvl', 0)),
                       'change_1d': round(p.get('change_1d') or 0, 2),
                       'change_7d': round(p.get('change_7d') or 0, 2),
                       'category': p.get('category', ''), 'chain': p.get('chain', '')} for p in top]
        elif kpi in ('fees', 'revenue'):
            protos = llama_overview('fees', 'dailyRevenue' if kpi=='revenue' else 'dailyFees').get('protocols', [])
            key = 'total24h'
            top = sorted([p for p in protos if p.get(key)],
                         key=lambda x: x.get(key, 0) or 0, reverse=True)[:20]
            result = [{'name': p.get('displayName') or p.get('name', ''),
                       'value': round(p.get(key) or 0),
                       'value_7d': round(p.get('total7d') or 0),
                       'value_30d': round(p.get('total30d') or 0),
                       'category': p.get('category', '')} for p in top]
        elif kpi == 'dex_volume':
            protos = llama_overview('dexs').get('protocols', [])
            top = sorted([p for p in protos if p.get('total24h')],
                         key=lambda x: x.get('total24h', 0) or 0, reverse=True)[:20]
            result = [{'name': p.get('displayName') or p.get('name', ''),
                       'value': round(p.get('total24h') or 0),
                       'value_7d': round(p.get('total7d') or 0),
                       'value_30d': round(p.get('total30d') or 0),
                       'category': p.get('category', 'DEX')} for p in top]
        _onchain_cache2[kpi] = result
        _onchain_cache2[kpi + '_ts'] = _t.time()
        return jsonify(result)
    except Exception as e:
        return jsonify({'error': str(e)})


_token_detail_cache = {}

@bp.route('/api/token-detail')
def token_detail():
    import time as _t
    coin_id = request.args.get('id', '').strip().lower()
    if not coin_id:
        return jsonify({'error': 'missing id'})
    now = _t.time()
    if coin_id in _token_detail_cache:
        entry = _token_detail_cache[coin_id]
        if now - entry['ts'] < 300:
            return jsonify(entry['data'])
    try:
        d = cg_coin_detail(coin_id, timeout=12)
        try:
            hist = {'prices':_daily_prices(coin_id,30)}
        except Exception:
            hist = {}
        md = d.get('market_data', {})
        links = d.get('links', {})
        result = {
            'id': coin_id,
            'name': d.get('name'),
            'symbol': (d.get('symbol') or '').upper(),
            'image': d.get('image', {}).get('large'),
            'description': (d.get('description', {}).get('en') or '')[:3000],
            'categories': d.get('categories', [])[:6],
            'genesis_date': d.get('genesis_date'),
            'whitepaper': links.get('whitepaper') or '',
            'homepage': ((links.get('homepage') or [''])[0]) or '',
            'twitter': links.get('twitter_screen_name') or '',
            'reddit': links.get('subreddit_url') or '',
            'github': ((links.get('repos_url', {}).get('github') or [''])[0]) or '',
            'coingecko_score': d.get('coingecko_score'),
            'developer_score': d.get('developer_score'),
            'community_score': d.get('community_score'),
            'sentiment_up': d.get('sentiment_votes_up_percentage'),
            'watchlist_users': d.get('watchlist_portfolio_users'),
            'market_cap_rank': d.get('market_cap_rank'),
            'price': md.get('current_price', {}).get('usd'),
            'price_change_24h': md.get('price_change_percentage_24h'),
            'price_change_7d': md.get('price_change_percentage_7d'),
            'price_change_30d': md.get('price_change_percentage_30d'),
            'market_cap': md.get('market_cap', {}).get('usd'),
            'fdv': md.get('fully_diluted_valuation', {}).get('usd'),
            'volume_24h': md.get('total_volume', {}).get('usd'),
            'circulating_supply': md.get('circulating_supply'),
            'total_supply': md.get('total_supply'),
            'max_supply': md.get('max_supply'),
            'ath': md.get('ath', {}).get('usd'),
            'ath_change_pct': md.get('ath_change_percentage', {}).get('usd'),
            'ath_date': (md.get('ath_date', {}).get('usd') or '')[:10],
            'atl': md.get('atl', {}).get('usd'),
            'atl_change_pct': md.get('atl_change_percentage', {}).get('usd'),
            'prices_30d': hist.get('prices', []),
        }
        _token_detail_cache[coin_id] = {'ts': now, 'data': result}
        return jsonify(result)
    except Exception:
        # A verified market row still provides real quotes if the profile is rate limited.
        try:
            ids=sorted({cid for coins in COHORT_COINS.values() for cid in coins}|set(COHORT_REP.values()))
            row=next(x for x in cg_markets(ids,price_change_percentage="24h,7d,30d,1y") if x["id"]==coin_id)
            if not row.get("current_price"):
                raise ValueError("Missing price")
            try:
                hist=_daily_prices(coin_id,30)
            except Exception:
                hist=[]
            result={k:row.get(k) for k in ("id","name","image","market_cap","market_cap_rank","circulating_supply","total_supply","max_supply","ath","atl","ath_date")}
            result.update(symbol=row["symbol"].upper(),price=row["current_price"],fdv=row.get("fully_diluted_valuation"),
                          volume_24h=row.get("total_volume"),prices_30d=hist,categories=[],description="",
                          profile_unavailable=True,last_updated=row.get("last_updated"))
            for period in ("24h","7d","30d"):
                result["price_change_"+period]=row.get("price_change_percentage_"+period+"_in_currency")
            return jsonify(result)
        except Exception:
            try:
                if coin_id not in COHORT_REP.values():
                    raise ValueError("Not a representative")
                history=_daily_prices(coin_id,30)
                if len(history)<2:
                    raise ValueError("No history")
                return jsonify({"id":coin_id,"symbol":coin_id.upper(),"name":coin_id.title(),
                                "categories":[],"profile_unavailable":True,"history_only":True,
                                "price":history[-1][1],"prices_30d":history,"as_of":history[-1][0]})
            except Exception:
                return jsonify({"error":"Token data unavailable"}),503


from urllib.parse import urlsplit
_feed_lock = threading.Lock()
_feed_cache = {}


def _feed_xml(url, now):
    with _feed_lock:
        cached = _feed_cache.get(url)
        if cached and now-cached[0]<600:
            return cached[1]
        r = requests.get(url,headers={"User-Agent":"WaveCapital/1.0"},timeout=10)
        r.raise_for_status()
        _feed_cache[url] = (now,r.content)
        return r.content


_cohort_news_cache = {}
_COHORT_KEYWORDS = {
    'BTC': ['bitcoin','btc'],
    'ETH Network': ['ethereum','eth','lido','staking'],
    'SOL Network': ['solana','sol','jito'],
    'Large Caps': ['ethereum','bnb','xrp','cardano','ripple'],
    'L1s': ['solana','avalanche','cardano','near','aptos','sui','sei'],
    'L2s': ['polygon','arbitrum','optimism','starknet','base','layer 2'],
    'DEX Tokens': ['uniswap','pancakeswap','curve','aerodrome','dex','decentralized exchange'],
    'DeFi': ['aave','makerdao','compound','defi','lending','yield'],
    'AI Tokens': ['bittensor','render','fetch.ai','akash','ocean','ai tokens'],
    'Privacy': ['monero','zcash','dash','privacy coin'],
    'Infra/Oracle': ['chainlink','the graph','filecoin','oracle','infrastructure'],
    'RWA': ['ondo','centrifuge','maple','real world asset','rwa','tokenized'],
    'Memes': ['dogecoin','shiba','pepe','bonk','meme coin','memecoin'],
}

@bp.route('/api/cohort-news')
def cohort_news():
    import time as _t, xml.etree.ElementTree as ET, html as _html
    cohort = request.args.get('cohort', '')
    now = _t.time()
    cache_key = f'cnews_{cohort}'
    if cache_key in _cohort_news_cache:
        e = _cohort_news_cache[cache_key]
        if now - e['ts'] < 600:
            return jsonify(e['data'])
    keywords = [k.lower() for k in _COHORT_KEYWORDS.get(cohort, [cohort.lower()])]
    feeds = [
        'https://www.coindesk.com/arc/outboundfeeds/rss/',
        'https://cointelegraph.com/rss',
        'https://decrypt.co/feed',
    ]
    stories = []
    for feed_url in feeds:
        try:
            root = ET.fromstring(_feed_xml(feed_url,now))
            ns = {'atom': 'http://www.w3.org/2005/Atom'}
            items = root.findall('.//item')
            for item in items[:30]:
                title = (item.findtext('title') or '').strip()
                link  = (item.findtext('link') or '').strip()
                desc  = _html.unescape((item.findtext('description') or '')[:300]).strip()
                pub   = (item.findtext('pubDate') or '')[:16]
                host=urlsplit(link).hostname or ""
                if not link.startswith("https://") or host.removeprefix("www.")!=urlsplit(feed_url).hostname.removeprefix("www."):
                    continue
                if any(c in link for c in ("'",'"','<','>',chr(92))) or '<' in title or '>' in title:
                    continue
                combined = (title + ' ' + desc).lower()
                if any(kw in combined for kw in keywords):
                    stories.append({'title': title, 'url': link, 'desc': desc, 'pub': pub,
                                    'source': feed_url.split('/')[2].replace('www.','')})
            if len(stories) >= 8:
                break
        except Exception:
            continue
    stories = stories[:8]
    result = stories
    _cohort_news_cache[cache_key] = {'ts': now, 'data': result}
    return jsonify(result)



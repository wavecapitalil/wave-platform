"""Refresh independent home datasets. Keep previous snapshots on provider failures."""
import json,subprocess,datetime as dt,concurrent.futures as cf,math,re,xml.etree.ElementTree as ET,time,sys
from pathlib import Path
from zoneinfo import ZoneInfo
api='https://nqmtayofbhletydmiujz.supabase.co/functions/v1/wave-data/api/'
def get(path,xml=False):
 r=subprocess.check_output(['curl','-fsSL','--retry','1','--max-time','22','-A','Wave Capital Terminal (https://github.com/wavecapitalil/wave-platform)',path if path.startswith('https://') else api+path])
 return ET.fromstring(r) if xml else json.loads(r)
def batch(fn,args,n=4):
 def safe(x):
  try:return fn(x)
  except Exception as e:print(x,str(e)[:90],file=sys.stderr);return None
 with cf.ThreadPoolExecutor(n) as pool:return list(filter(None,pool.map(safe,args)))
def day(t,tz='America/New_York'):return dt.datetime.fromtimestamp(t,ZoneInfo(tz)).date().isoformat()
def spark(a):
 rows=get('https://query1.finance.yahoo.com/v7/finance/spark?symbols='+','.join(a)+'&range=1mo&interval=1d')['spark']['result']
 out={}
 for item in rows:
  q=item['response'][0];m=q['meta'];s=item['symbol']
  if not m.get('regularMarketTime') or not m.get('regularMarketPrice') or not q.get('timestamp'):continue
  if s!=m['symbol'] or m['currency']!='USD':continue
  ts=m['regularMarketTime'];p=m['regularMarketPrice'];d=day(ts)
  bars=[(day(t),v) for t,v in zip(q['timestamp'],q['indicators']['quote'][0]['close']) if v and v>0 and day(t)<d]
  if not bars or p<=0:continue
  out[s]=dict(t=s,p=p,d=d,ts=ts,prev=bars[-1][0],r=round(100*(round(p*100)/round(bars[-1][1]*100)-1),5),w=round(100*(p/bars[-5][1]-1),3) if len(bars)>=5 else None)
 return out
def align(prices):
 from collections import Counter
 target,previous=Counter((x['d'],x['prev']) for x in prices.values()).most_common(1)[0][0]
 for sym,x in list(prices.items()):
  if (x['d'],x['prev'])==(target,previous):continue
  del prices[sym]
  if x['d']!=target or len(prices)<450:continue
  try:
   q=get('https://query1.finance.yahoo.com/v8/finance/chart/'+sym+'?range=1mo&interval=1d')['chart']['result'][0]
   bars=[(day(t),v) for t,v in zip(q['timestamp'],q['indicators']['quote'][0]['close']) if v and v>0]
   if q['meta']['symbol']!=sym or x['d']!=target or bars[-1][0]!=target or bars[-2][0]!=previous:continue
   x.update(prev=previous,r=round(100*(round(x['p']*100)/round(bars[-2][1]*100)-1),5),w=round(100*(x['p']/bars[-6][1]-1),3) if len(bars)>=6 else None)
   prices[sym]=x
  except (IndexError,KeyError,ValueError,subprocess.SubprocessError):continue
def monthly(s):
 q=get('https://query1.finance.yahoo.com/v8/finance/chart/'+s+'?range=15y&interval=1d')['chart']['result'][0]
 z=q['meta']['exchangeTimezoneName'];now=day(time.time(),z)[:7]
 last={}
 for t,v in zip(q['timestamp'],q['indicators']['adjclose'][0]['adjclose']):
  if v and v>0:last[day(t,z)[:7]]=(day(t,z),v)
 data={}
 for k,(d,p) in last.items():
  y,m=map(int,k.split('-'));prev=(dt.date(y,m,1)-dt.timedelta(days=1)).isoformat()[:7]
  if prev in last and k<now and int(d[-2:])>=25 and int(last[prev][0][-2:])>=25 and y>=int(now[:4])-10:data[k]=round(100*(p/last[prev][1]-1),4)
 return s,data
def retail(s):
 a=get('https://fapi.binance.com/futures/data/globalLongShortAccountRatio?symbol='+s+'USDT&period=1h&limit=1')[0]
 if 0<=time.time()-a['timestamp']/1000<=7200 and abs(float(a['longAccount'])+float(a['shortAccount'])-1)<.001:return [s,float(a['longAccount'])*100,a['timestamp']]
def filing(cik):
 d=get('https://data.sec.gov/submissions/CIK'+cik+'.json')
 a=d['filings']['recent']
 i=a['form'].index('13F-HR')
 return [d['name'],'13F-HR',a['filingDate'][i],'https://www.sec.gov/Archives/edgar/data/'+str(int(cik))+'/'+a['accessionNumber'][i].replace('-','')+'/'+a['accessionNumber'][i]+'-index.html',a['reportDate'][i]]
def buys(s):
 out=[]
 for a in get('research-insider-filings?symbol='+s)['filings'][:3]:
  url=re.sub('/xslF345X[0-9]+/','/',a['source_url'])
  if not re.fullmatch(r'https://www.sec.gov/Archives/edgar/data/\d+/\d+/[\w.-]+\.xml',url):continue
  time.sleep(.35);r=get(url,True)
  if r.findtext('.//issuerTradingSymbol','').upper()!=s:continue
  for x in r.findall('.//nonDerivativeTransaction'):
   if x.findtext('.//transactionCode')=='P' and x.findtext('.//transactionAcquiredDisposedCode/value')=='A':
    out.append([s,'4',a['filed'],a['source_url'],x.findtext('.//transactionDate/value'),float(x.findtext('.//transactionShares/value'))])
 return out
def periods(syms):
 from urllib.parse import quote
 arg='?symbols='+quote(json.dumps(syms,separators=(',',':')))
 d=get('https://data-api.binance.vision/api/v3/ticker/tradingDay'+arg)
 w=get('https://data-api.binance.vision/api/v3/ticker'+arg+'&windowSize=7d')
 weekly={x['symbol']:float(x['priceChangePercent']) for x in w if float(x['openPrice'])>0 and x['closeTime']-x['openTime']>=604740000}
 return [dict(t=a['symbol'][:-4],p=float(a['lastPrice']),r=float(a['priceChangePercent']),ts=int(time.time()),w=weekly.get(a['symbol'])) for a in d if float(a['volume'])>0 and float(a['openPrice'])>0 and day(a['openTime']/1000,'UTC')==day(time.time(),'UTC')]
def calendar(key):
 from urllib.parse import quote
 a=get('https://biquote.io/api/calendar/'+quote(key,safe='')+'/history')
 return key,sorted([{k:x.get(k) for k in ['time','actual','forecast','unit','multiplier','currency','sourceUrl']} for x in a if x['eventId']==key and x['time'][:10]<=day(time.time()+86400*6,'UTC')],key=lambda x:x['time'])[-16:]
def equities():
 funds=batch(lambda f:get('sector-universe?sector='+f),[s['symbol'] for s in get('sectors')['sectors']])
 syms=sorted(set(sum([f['members'] for f in funds],[])))
 prices={k:v for a in batch(spark,[syms[i:i+20] for i in range(0,len(syms),20)]) for k,v in a.items()}
 if len(funds)!=11 or len(prices)<450:raise ValueError('Incomplete market universe')
 align(prices)
 if len(prices)<450:raise ValueError('Incomplete common session')
 return dict(funds={f['fund']:[f['as_of'],f['members']] for f in funds},prices=prices,expected=len(syms))
def crypto():
 spot=get('https://data-api.binance.vision/api/v3/ticker/24hr')
 syms=[x['symbol'] for x in spot if re.fullmatch('[A-Z0-9]+USDT',x['symbol']) and float(x['volume'])>0 and abs(time.time()-x['closeTime']/1000)<1200]
 prices=sum(batch(periods,[syms[j:j+60] for j in range(0,len(syms),60)]),[])
 if len(syms)<100 or len(prices)<len(syms)*.95:raise ValueError('Incomplete UTC crypto day')
 return dict(coins=prices,crypto_fetch=int(time.time()),crypto_expected=len(syms))
def accounts():
 a=batch(retail,'BTC ETH SOL XRP DOGE ADA LINK BNB AVAX LTC BCH SUI DOT NEAR TRX AAVE UNI HBAR'.split())
 if len(a)<10:raise ValueError('Insufficient account coverage')
 return dict(ratios=a)
def sec():
 filings=batch(filing,['0001067983','0002012383','0001350694','0001037389'],1)
 purchases=sum(batch(buys,'INTC NVDA AAPL JPM NKE MSFT UNH AMD'.split(),1),[])
 if not filings and not purchases:raise ValueError('SEC unavailable')
 return dict(filings=sorted(purchases,key=lambda x:x[2],reverse=True)[:6]+filings)
def history():
 a=dict(batch(monthly,['SPY','GLD','BTC-USD']))
 if len(a)!=3 or min(map(len,a.values()))<100:raise ValueError('Insufficient monthly history')
 return dict(months=a)
def events():
 a=dict(batch(calendar,'a:840510001 a:756050001 a:724010002 a:999010018 a:840200001 a:156010008 a:156010009 b:gb:nationwide-housing-prices-mom'.split()))
 if not a:raise ValueError('Calendar unavailable')
 return dict(events=a)
def main():
 now=dt.datetime.now(dt.timezone.utc)
 specs=[('stocks',equities,'State Street / Yahoo Finance',60),('coins',crypto,'Binance Spot',60),('accounts',accounts,'Binance USD-M',60),('events',events,'Biquote',120),('months',history,'Yahoo Finance adjusted close',1440),('filings',sec,'SEC EDGAR',720)]
 def run(spec):
  key,fn,source,ttl=spec
  if key in ('months','filings'):
   try:
    if time.time()-get('desk-'+key)['asof']<ttl*30:return None
   except Exception:pass
  data=fn()
  t=dt.datetime.now(dt.timezone.utc)
  data['asof']=int(t.timestamp())
  print(key,{k:len(v) for k,v in data.items() if isinstance(v,(list,dict))},flush=True)
  return dict(dataset_key='api:/api/desk-'+key,dataset_group='home',data=data,source=source,source_timestamp=None,fetched_at=t.isoformat(),calculated_at=t.isoformat(),expires_at=(t+dt.timedelta(minutes=ttl)).isoformat(),logic_version='home_v1',freshness=str(ttl)+'m_snapshot',stale=False,fallback=False,status='ok',error=None)
 rows=batch(run,specs,5)
 if not rows:raise SystemExit('No new data')
 Path(sys.argv[1]).write_text(json.dumps(dict(generated_at=now.isoformat(),snapshots=rows),allow_nan=False,separators=(',',':')))
if __name__=='__main__':main()

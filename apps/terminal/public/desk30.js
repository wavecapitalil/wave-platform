window.initDesk=function({shadow,one,esc,popup,hide,render,values,state,page,sectorNames,board,pane,calendar,updateSector,command,editing,dirty,saved}){
 const en=getLang()==='en',L=(h,e)=>en?e:h,X=s=>esc(String(s??'—')),fmt=t=>new Date(t).toLocaleString(en?'en-GB':'he-IL',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:WaveTime.zone()})
 let data,request,period='',macro,last
 const get=async path=>{const r=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error(r.status);return r.json()}
 const api=p=>get(API+'/api/'+p)
 const note=t=>'<small class="hint">'+X(t)+'</small>'
 const empty=L('אין נתונים מאומתים','No verified data')
 const html=(q,s)=>{const a=one('#'+q);if(a._last!==s){a.innerHTML=s;a._last=s}}
 const pct=n=>'<bdi class="'+(n>0?'wup':n<0?'wdown':'')+'">'+(n>0?'+':'')+n.toFixed(2)+'%</bdi>'
 const row=(a,b,c)=>'<div class="drow"><strong>'+X(a)+'</strong><span>'+X(b)+'</span><b>'+c+'</b></div>'
 function profile(){try{const b=JSON.parse(localStorage.getItem('wave.quotes.sandbox.v1')),u=b.users.find(x=>x.id===b.uid);return [u,u.books.find(p=>p.id===u.active)]}catch{return []}}
 function greet(){
  const h=+new Intl.DateTimeFormat('en-GB',{hourCycle:'h23',hour:'numeric',timeZone:WaveTime.zone()}).format(new Date())
  const n=profile()[0]?.name||window.WavePlatform?.getState()?.profile?.displayName
  const g=(h<12?L('בוקר טוב','Good morning'):h<17?L('צהריים טובים','Good afternoon'):L('ערב טוב','Good evening'))+(n&&n!=='WAVE Member'?', '+n:'')
  const a=one('.marketLead');a.hidden=false;if(a.textContent!==g)a.textContent=g
 }
 const additional=new Map()
 function outside(t){
  if(!last||!/^([A-Z0-9.-]{1,15})$/.test(t)||t.endsWith('-USD'))return
  const k=last+t
  if(!additional.has(k)){
   additional.set(k,null)
   api('price-history?symbol='+encodeURIComponent(t)+'&range=1y').then(d=>{
    const bars=d.points?.slice(-6)
    if(d.symbol!==t||bars?.length!==6||bars[5].date!==last||!bars.every(x=>Number.isFinite(x.close)&&x.close>0))return
    additional.set(k,{t,d:last,ts:Date.parse(last)/1000,w:100*(bars[5].close/bars[0].close-1)});week()
   }).catch(()=>{})
  }
  return additional.get(k)
 }
 function week(){
  const p=profile()[1],ts=[...new Set(p?.lots.map(l=>l.t)||[])],rows=ts.map(t=>data?.prices?.[t]||data?.coins?.find(x=>t===x.t+"-USD"||t===x.t+"USDT"||(!t.includes("-")&&x.t===t&&["BTC","ETH","SOL","XRP"].includes(t)))||outside(t)).filter(x=>x&&Number.isFinite(x.w)&&(x.d?x.d===last&&Date.now()/1000-x.ts<4*86400:Date.now()/1000-x.ts<86400))
  const moves=rows.filter(x=>Math.abs(x.w)>=5).sort((a,b)=>Math.abs(b.w)-Math.abs(a.w))
  one('#wi-lead').textContent=p?p.name:L('בחר תיק בעמוד החשבון','Select a portfolio in your account')
  one('#wi-copy').textContent=!ts.length?'':rows.length+'/'+ts.length+' · '+(last||'')+' / '+(data?.crypto_fetch?fmt(data.crypto_fetch*1000):'')+' · Yahoo Finance / Binance · '+L('סף 5% · 5 ימי מסחר או 7 ימים בקריפטו','5% · 5 equity sessions or 7 crypto days')+(moves.length?'':' · '+(rows.length?L('אין חריגה בנכסים שנבדקו','No exceptions in covered assets'):empty))
  html('wi-spark',moves.map(x=>row(x.t,'',pct(x.w))).join(''))
 }
 window.addEventListener('storage',e=>{if(e.key==='wave.quotes.sandbox.v1'){greet();week()}})
 const stamps={}
 const feeds={
  stocks:['prices','State Street / Yahoo Finance',L('חברות בקרנות הסקטורים. שינוי מול הסגירה הקודמת, שבוע מול חמישה ימי מסחר.','Sector fund holdings. Change vs prior close and five trading sessions ago.')],
  coins:['coins','Binance Spot',L('צמדי USDT פעילים. שינוי מאז חצות UTC ושינוי בשבעה ימים.','Active USDT pairs. Change since midnight UTC and over seven days.')],
  accounts:['ratios','Binance USD-M',L('יחס חשבונות לונג ושורט ב־18 חוזים נבחרים, כולל מוסדיים.','Long and short accounts in 18 selected contracts, including institutions.')],
  events:['events','Biquote / Fair Economy',L('נתוני עבר וצפי כשזמינים.','Previous releases and forecasts where available.')],
  months:['months','Yahoo Finance',L('שינוי בין מחירי סגירה מתואמים של חודשי לוח עוקבים שהסתיימו.','Change between consecutive completed calendar month adjusted closes.')],
  filings:['filings','SEC EDGAR',L('רכישות מדווחות בטופס 4 בקוד P ופעולת A בשמונה חברות במעקב ודיווחי 13F של ארבעה מנהלים.','Form 4 purchases (P/A) across eight tracked issuers and four managers’ 13F filings.')]
 }
 const when=k=>stamps[k]?fmt(stamps[k]*1000):'—'
 async function accounts(){
  if(data?.ratios?.length&&Date.now()/1000-stamps.accounts<900)return data
  const list='BTC ETH SOL XRP DOGE ADA LINK BNB AVAX LTC BCH SUI DOT NEAR TRX AAVE UNI HBAR'.split(' ')
  const ratios=(await Promise.all(list.map(async t=>{
   try{
    const [x]=await get('https://fapi.binance.com/futures/data/globalLongShortAccountRatio?symbol='+t+'USDT&period=1h&limit=1')
    if(x.symbol===t+'USDT'&&Math.abs(+x.longAccount + +x.shortAccount-1)<0.001&&x.longAccount>=0&&x.longAccount<=1&&Date.now()>=x.timestamp&&Date.now()-x.timestamp<7200000)return [t,x.longAccount*100,x.timestamp]
   }catch{}
  }))).filter(Boolean)
  return {asof:Math.floor(Date.now()/1000),ratios:ratios.length>=10?ratios:[]}
 }
 function refresh(){
  if(request)return
  request=Promise.allSettled(Object.entries(feeds).map(async ([k,[field,src,method]])=>{
   let d
   if(k==='accounts'){
    if(data?.ratios?.length&&Date.now()/1000-stamps.accounts<900)return
    try{d=await api('desk-accounts');if(!d.ratios?.length||Date.now()/1000-d.asof>3600)throw Error()}catch{d=await accounts()}
   }else d=await api('desk-'+k)
   if(!d[field]||!Number.isFinite(d.asof)||d.asof>Date.now()/1000+60||stamps[k]>d.asof)return
   stamps[k]=d.asof
   data??={prices:{},coins:[],ratios:[],filings:[]}
   Object.assign(data,d)
   last=Object.values(data.prices).map(x=>x.d).sort().at(-1)
   window.WaveSources?.record('desk-'+k,src+' · '+field,method+' · '+when(k)+' '+WaveTime.zone(),[])
   render()
  })).then(()=>{
   data??={prices:{},coins:[],ratios:[],filings:[]}
   render();restore()
  })
  setTimeout(()=>request=null,270000)
 }
 const root=document.getElementById('page-deskdetail')
 function detail(content,ref){
  if(!window.waveGuard())return
  hide()
  root.innerHTML='<article dir="'+(en?'ltr':'rtl')+'"><button id="deskBack">'+L('→ חזרה','← Back')+'</button>'+content+'</article>'
  root.querySelector('button').onclick=()=>history.back()

  navigate('deskdetail');pane.scrollTop=0
  history.replaceState({...history.state,desk:ref},'',location.href)
 }
 function restore(){
  const ref=history.state?.desk
  if(location.hash!=='#page=deskdetail')return
  if(ref?.story){openStory(ref.story);return}
  if(ref?.f&&data&&values.sectors){
   state.sector=ref.f;updateSector()
   const a=one('#wi-legend').querySelectorAll('[role=button]')[ref.i]
   if(a){a.click();return}
  }
  if(ref?.coin!=null&&data?.prices){moves(ref.coin,true);return}
  root.textContent=L('הפירוט אינו זמין כרגע.','Detail unavailable.')
 }
 window.addEventListener('popstate',()=>setTimeout(restore,0))
 window.addEventListener('load',()=>setTimeout(restore,50))
 function sector(f){
  if(!data?.funds?.[f]||!last)return
  const [date,symbols]=data.funds[f],rows=[],seen=new Set()
  for(let t of symbols){
   const k=({GOOG:'GOOGL',FOX:'FOXA',NWS:'NWSA'})[t]||t
   if(seen.has(k))continue;seen.add(k)
   const x=[k,t,({GOOGL:'GOOG',FOXA:'FOX',NWSA:'NWS'})[k]].map(a=>data.prices[a]).find(v=>v?.d===last)
   rows.push(x||{t:k,r:null})
  }
  return {rows,date,session:last,total:rows.length,up:rows.filter(x=>x.r>0).length,down:rows.filter(x=>x.r<0).length,flat:rows.filter(x=>x.r===0).length,missing:rows.filter(x=>x.r==null).length}
 }
 function quote(x){return row(x.t,x.p!=null?x.p.toLocaleString('en-US',{maximumSignificantDigits:7}):'—',x.r==null?'—':pct(x.r))}
 function links(f){
  const a=sector(f);if(!a)return
  const groups=[a.rows.filter(x=>x.r>0),a.rows.filter(x=>x.r===0),a.rows.filter(x=>x.r<0),a.rows.filter(x=>x.r==null)]
  const titles=[L('עולות','Gainers'),L('ללא שינוי','Flat'),L('יורדות','Decliners'),L('ללא מחיר','Unavailable')]
  one('#wi-legend').querySelectorAll('span').forEach((el,i)=>{
   el.tabIndex=0;el.setAttribute('role','button')
   el.onclick=()=>detail('<h1>'+X(f)+'</h1>'+note('State Street · '+a.date+' / Yahoo Finance · '+last+' · USD')+[i,...[0,2,1,3].filter(j=>j!==i)].map(j=>'<h2>'+titles[j]+' · '+groups[j].length+'</h2>'+groups[j].sort((a,b)=>Math.abs(b.r)-Math.abs(a.r)).map(quote).join('')).join(''),{f,i})
   el.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();el.click()}}
  })
 }
 function moves(coin,full=false){
  if(!data?.prices)return
  const a=coin?data.coins:Object.values(data.prices).filter(x=>x.d===last)
  if(!a.length)return html('movers',note(empty))
  const highest=a.filter(x=>x.r>0).sort((a,b)=>b.r-a.r),lowest=a.filter(x=>x.r<0).sort((a,b)=>a.r-b.r)
  const count=full?Infinity:3
  const stamp=coin?'Binance Spot · USDT · '+fmt(data.crypto_fetch*1000):'Yahoo Finance · USD · '+last+' · '+when('stocks')
  const delayed=Date.now()/1000-stamps[coin?'coins':'stocks']>3600||(coin&&new Date(data.crypto_fetch*1000).toISOString().slice(0,10)!==new Date().toISOString().slice(0,10))
  const display=(delayed?note(L('נתונים היסטוריים','Historical data')):'')+note(L('צילום נתונים · ','Snapshot · ')+stamp+' · '+a.length+'/'+(coin?data.crypto_expected:data.expected)+' · '+(coin?L('מתחילת היום ב־UTC','Since 00:00 UTC'):L('מניות בקרנות הסקטורים','Sector ETF holdings')))+highest.slice(0,count).concat(lowest.slice(0,count)).map(quote).join('')
  if(full)detail('<h1>'+L('תנועות חריגות','Daily movers')+'</h1>'+display,{coin});else html('movers',display)
 }
 function flows(){
  if(!data?.ratios)return
  const v=data.ratios.filter(x=>Date.now()-x[2]<7200000&&Date.now()>=x[2]).sort((a,b)=>b[1]-a[1])
  const rows=[...v.filter(x=>x[1]>50).slice(0,2),...v.filter(x=>x[1]<50).reverse().slice(0,2)]
  html('flows',note(L('קירוב לפי כלל החשבונות בחוזים, כולל מוסדיים','Proxy using all futures accounts, including institutions'))+(rows.length?rows.map(([s,l,t])=>row(s,fmt(t),'<bdi>'+(l>50?'Long ':'Short ')+Math.max(l,100-l).toFixed(1)+'%</bdi>')+'<div class="rail30"><i style="width:'+l+'%"></i></div>').join(''):note(empty))+note('Binance USD-M · 1h · '+v.length+'/18 · '+when('accounts')))
 }
 function money(){
  if(!data?.filings)return
  html('smart',!data.filings.length?note(empty):data.filings.map(([s,k,d,url,when,n])=>/^https:\/\/www\.sec\.gov\/Archives\//.test(url)?'<a class="filing30" rel="noopener noreferrer" target="_blank" href="'+X(url)+'">'+row(s,d,k==='4'?L('רכישה','Buy')+' · '+X(n):'13F ↗')+note((k==='4'?L('עסקה','Trade'):L('אחזקות לסוף רבעון','Holdings as of'))+' · '+when)+'</a>':'').join('')+note('SEC EDGAR · '+when('filings')))
 }
 function season(i){
  const m=data?.months?.[['SPY','GLD','BTC-USD'][i]];if(!m)return html("season",note(empty))
  const years=[...new Set(Object.keys(m).map(k=>k.slice(0,4)))].reverse()
  if(!years.includes(period))period=years[0]
  const r=Array.from({length:12},(_,j)=>m[period+'-'+String(j+1).padStart(2,'0')])
  const mx=Math.max(1,...r.map(x=>Math.abs(x||0)))
  html('season','<select id="year30" aria-label="'+L('שנה','Year')+'">'+years.map(y=>'<option '+(period===y?'selected':'')+'>'+y+'</option>').join('')+'</select>'+note(L('תשואה חודשית · חודשים שהסתיימו','Monthly returns · completed months'))+'<div class="bars30">'+r.map((v,j)=>'<div><bdi>'+(Number.isFinite(v)?v.toFixed(2)+'%':'—')+'</bdi><div><i style="height:'+Math.abs(v||0)/mx*50+'%;'+(v<0?'top:50%;background:var(--rs)':'bottom:50%')+'"></i></div>'+(j+1)+'</div>').join('')+'</div>'+note('Yahoo Finance · Adjusted close · '+when('months')))
  one('#year30').onchange=e=>{period=e.target.value;season(i)}
 }
 const approved=[["https://www.marketwatch.com/story/the-fed-may-be-finished-hiking-sooner-than-markets-think-why-this-strategist-sees-a-dovish-pivot-coming-ef6173a3?mod=mw_rss_topstories", "The Fed may be finished hiking sooner than markets think. Why this strategist sees a dovish pivot coming.", "Tom Lee forecast the Federal Reserve becoming neutral in 2027 before starting to loosen monetary policy.", "מתי הפד יפסיק להעלות ריבית? התחזית של טום לי", "טום לי מעריך שהפד יעבור לעמדה ניטרלית ב־2027 ורק אחר כך יתחיל להקל את המדיניות המוניטרית. זו תחזית של אסטרטג, לא החלטה של הפד."], ["https://finance.yahoo.com/economy/policy/articles/oil-prices-fed-minutes-cap-111510919.html?.tsrc=rss", "Oil Prices, Fed Minutes Cap Wall Street Pre-Bell; Asia, Europe Up", "Wall Street futures were mixed and muted pre-bell Wednesday as traders weighed softening oil prices", "בוול סטריט ממתינים לפרוטוקול הפד", "החוזים בוול סטריט נסחרו במגמה מעורבת ובתנודות קלות לפני הפתיחה, על רקע הירידה במחירי הנפט."], ["https://www.bloomberg.com/news/articles/2026-12-29/gold-holds-decline-as-treasury-yields-climb-on-inflation-risk", "Gold Steadies as Traders Look to Fed Minutes for Clues on Rates", "Gold steadied after two days of losses, tracking subdued moves across markets ahead of US Federal Reserve meeting minutes that could steer expectations for interest-rate policy.", "הזהב מתייצב לקראת פרסום הפרוטוקול", "אחרי יומיים של ירידות, הזהב התייצב. בשוק ממתינים לפרוטוקול הפד כדי לחפש רמזים לכיוון הריבית."], ["https://finance.yahoo.com/markets/live/stock-market-today-wednesday-december-30-dow-sp-500-nasdaq-123530806.html?.tsrc=rss", "Stock market today: Dow, S&P 500, Nasdaq futures edge higher, keeping Santa Claus rally in view", "Markets weighed concerns about the artificial intelligence boom, geopolitical uncertainty, and the Fed amid a holiday-shortened trading week.", "שבוע המסחר הקצר מציב את מניות הטכנולוגיה במבחן", "המשקיעים בוחנים את החששות סביב גל ההשקעות בבינה מלאכותית, את המתיחות הגיאופוליטית ואת מדיניות הפד."], ["https://www.bloomberg.com/news/articles/2026-12-29/latest-oil-market-news-and-analysis-for-dec-30", "Latest Oil Market News and Analysis for Dec. 30", "Oil extended declines as traders looked past a spate of ship attacks in the Middle East and a report showed a substantial rise in US stockpiles.", "הנפט ממשיך לרדת על רקע עלייה במלאים בארה״ב", "מחירי הנפט המשיכו לרדת למרות התקפות על ספינות במזרח התיכון. ברקע פורסם דיווח על עלייה ניכרת במלאי הנפט בארה״ב."], ["https://finance.yahoo.com/markets/stocks/articles/exchange-traded-funds-higher-equity-141545248.html?.tsrc=rss", "Exchange-Traded Funds Higher, Equity Futures Mixed Pre-Bell Wednesday Ahead of FOMC Meeting Minutes", "The broad market exchange-traded fund SPDR S&P 500 ETF Trust (SPY) was up 0.1%, and the actively tra", "לקראת פרסום פרוטוקול הפד, החוזים בוול סטריט נסחרו במגמה מעורבת", "לפני פתיחת המסחר ביום רביעי עלתה קרן SPY, שעוקבת אחרי מדד S&P 500, ב־0.1%. החוזים על המדדים הצביעו על מגמה מעורבת לקראת פרסום פרוטוקול הריבית."], ["https://www.marketwatch.com/story/the-fed-may-be-finished-hiking-sooner-than-markets-think-why-this-strategist-sees-a-dovish-pivot-coming-ef6173a3?mod=mw_rss_topstories", "The Fed may be finished hiking rates sooner than markets think. Why this strategist sees a dovish pivot coming.", "Tom Lee forecast the Federal Reserve becoming neutral in 2027 before starting to loosen monetary policy.", "מתי הפד יפסיק להעלות ריבית? התחזית של טום לי", "טום לי מעריך שהפד יעבור לעמדה ניטרלית ב־2027 ורק לאחר מכן יתחיל להקל את המדיניות המוניטרית."], ["https://www.bloomberg.com/news/articles/2026-12-29/gold-holds-decline-as-treasury-yields-climb-on-inflation-risk", "Gold Steadies as Traders Look to Fed Minutes for Clues on Rates", "Gold steadied after two days of losses, tracking subdued moves across markets ahead of US Federal Reserve meeting minutes that could steer expectations for interest-rate policy.", "הזהב התייצב אחרי יומיים של ירידות", "המסחר התנהל בתנודות מתונות לקראת פרסום פרוטוקול הפד. המשקיעים חיפשו בו רמזים לכיוון הריבית."], ["https://finance.yahoo.com/markets/stocks/articles/us-stock-market-today-p-130941062.html?.tsrc=rss", "US Stock Market Today: S&P 500 Futures Edge Up As Traders Parse Fed Minutes", "The Morning Bull - US Market Morning Update Wednesday, Dec, 30 2026 US stocks are set for a slightly firmer open, with major index futures ticking higher as attention locks on the Federal Reserve. The single driver today is interest rate expectations as investors brace for the December FOMC minutes. The 10 year Treasury yield sits near 5.07% after briefly mo", "עלייה קלה בחוזים על S&P 500", "החוזים על המדדים המרכזיים הצביעו על פתיחה חיובית מתונה. במוקד המסחר עמדו הציפיות לריבית בארה״ב."], ["https://www.bloomberg.com/news/articles/2026-12-30/ice-joins-race-with-kalshi-to-create-futures-tied-to-us-jobs-inflation-data", "ICE Joins Race With Kalshi to Create Futures Tied to US Jobs, Inflation Data", "Intercontinental Exchange Inc. is starting up a new futures market tied to the world’s most important economic data releases, joining the race to attract institutional investors who want to bet directly on US inflation and jobs reports.", "בורסת ICE נכנסת לשוק החוזים על נתוני התעסוקה והאינפלציה", "מפעילת הבורסות מקימה זירת חוזים שתאפשר לגופים מוסדיים לסחור ישירות על תוצאות דוחות התעסוקה והאינפלציה בארה״ב, בתחרות מול קלשי."]]
 function copy(a){
  const text=approved.find(v=>v[0]===a.link&&v[1]===a.title&&v[2]===a.desc)
  return !en&&text?text.slice(3):[a.title,a.desc]
 }
 function banner(a){
  const u=a.image_url||''
  return /^https:\/\//i.test(u)?'<img alt="" loading="lazy" referrerpolicy="no-referrer" src="'+X(u)+'">':''
 }
 function news(a,slot){
  if(slot.dataset.story===a.link+a.title+a.desc)return
  slot.dataset.story=a.link+a.title+a.desc
  const [title,desc]=copy(a)
  slot.innerHTML='<button class="cover hero30" data-go="headline:0">'+banner(a)+'<small>'+X(a.source)+'</small><strong dir="auto">'+X(title)+'</strong></button><div class="v3Editorial"><p dir="auto">'+X(desc)+'</p><button class="ghost" data-go="headline:0">'+L('לסיכום ב־Wave ←','Wave summary →')+'</button></div>'
  slot.querySelector('img')?.addEventListener('error',e=>e.target.remove())
 }
 function openStory(a){
  const [title,desc]=copy(a)
  const translated=title!==a.title
  detail('<div class="hero30">'+banner(a)+'<small>WAVE / '+X(a.source)+'</small><h1 dir="auto">'+X(title)+'</h1></div>'+note(Number.isFinite(Date.parse(a.published_at||a.pub))?fmt(Date.parse(a.published_at||a.pub))+' · '+WaveTime.zone():a.pub)+'<h2>'+L(translated?'תקציר על בסיס תיאור המקור':'תקציר המקור · תרגום טרם אומת','Publisher summary')+'</h2><p dir="auto">'+X(desc)+'</p>'+(/^https:\/\//i.test(a.link)?'<a target="_blank" rel="noopener noreferrer" href="'+X(a.link)+'">'+L('לכתבה המקורית','Read the original')+' ↗</a>':''),{story:a})
  root.querySelector('img')?.addEventListener('error',e=>e.target.remove())
 }
 const defs={
 'Nationwide HPI m/m':'השינוי החודשי במחירי הבתים בבריטניה לפי נתוני המשכנתאות של Nationwide.',
 'KOF Economic Barometer':'מדד משולב המאותת על כיוון הפעילות הכלכלית בשווייץ בחודשים הקרובים.',
 'Spanish Flash CPI y/y':'האומדן הראשון לשינוי השנתי במחירי הצרכן בספרד.',
 'M3 Money Supply y/y':'השינוי השנתי בכמות הכסף הרחבה בגוש האירו, כולל פיקדונות ומכשירים נזילים.',
 'Private Loans y/y':'קצב הגידול השנתי באשראי למגזר הפרטי.',
 'Chicago PMI':'סקר מנהלי רכש באזור שיקגו. קריאה מעל 50 מצביעה על התרחבות בפעילות לעומת החודש הקודם.',
 'Crude Oil Inventories':'השינוי השבועי במלאי הנפט הגולמי המסחרי בארה״ב במיליוני חביות. ערך שלילי מציין ירידה במלאי.',
 'FOMC Meeting Minutes':'פרוטוקול ישיבת הריבית של הפד. הוא מפרט את עמדות חברי הוועדה ואת הסיכונים שזיהו. אין לפרסום ערך מספרי.',
 'Bank Holiday':'יום חופשה בבנקים. ייתכנו מחזורי מסחר נמוכים ושינויים בשעות הפעילות.',
 'Manufacturing PMI':'סקר מנהלי רכש בתעשייה. מעל 50 מצביע על התרחבות ומתחת ל־50 על התכווצות.',
 'Non-Manufacturing PMI':'סקר פעילות בענפים מחוץ לתעשייה, כולל שירותים. 50 היא נקודת האיזון.',
 'Unemployment Claims':'מספר הבקשות הראשונות לדמי אבטלה בארה״ב בשבוע שחלף.',
 'Non-Farm Employment Change':'השינוי החודשי במספר המשרות בארה״ב מחוץ לחקלאות.',
 'Unemployment Rate':'חלקם של מחפשי העבודה שאינם מועסקים מתוך כוח העבודה.',
 'CPI y/y':'השינוי במחיר סל הצריכה לעומת החודש המקביל אשתקד.',
 'Core CPI m/m':'השינוי החודשי במדד המחירים לצרכן ללא מזון ואנרגיה.',
 'ISM Manufacturing PMI':'מדד פעילות מפעלי התעשייה בארה״ב. קריאה מעל 50 מצביעה על התרחבות.'
 }
 const english=Object.fromEntries(Object.keys(defs).map((k,i)=>[k,['Monthly UK house price change based on Nationwide mortgages.','A leading indicator of Swiss economic activity.','Preliminary annual Spanish consumer price inflation.','Annual change in broad euro area money supply.','Annual growth in private credit.','Chicago purchasing managers survey. Above 50 indicates expansion.','Weekly change in US commercial crude oil stocks in millions of barrels. Negative readings indicate a draw.','The Fed meeting record describes risks and policy views. There is no numerical release.','Banks are closed and trading hours may change.','Factory purchasing managers survey. Above 50 indicates expansion.','Non-manufacturing activity including services. 50 indicates no change.','New US unemployment insurance claims last week.','Monthly change in US nonfarm jobs.','Share of the labor force unemployed and looking for work.','Change in consumer prices over one year.','Monthly consumer price change excluding food and energy.','US manufacturing activity. Above 50 indicates expansion.'][i]]))
 const idMap={'Unemployment Claims':'claims','CPI y/y':'cpi','Non-Farm Employment Change':'nfp','Unemployment Rate':'unemployment','ISM Manufacturing PMI':'ism_manufacturing','ISM Services PMI':'ism_services','JOLTS Job Openings':'jolts'}
 function event(e){
  const id=e.country==='USD'&&idMap[e.title]
  const a=macro?.series.find(x=>x.id===id)
  const clean=x=>x==null||x===''?'—':String(x)
  const num=x=>/^[+-]?[0-9.]+[%KMB]?$/.test(x)?parseFloat(x):null
  const points=(a?.releases||[]).filter(x=>Number.isFinite(x.actual)&&Date.parse(x.released_at)<Math.min(Date.now(),Date.parse(e.date))).slice(-6).map(x=>{
   const c=a.calendar.find(k=>k.period===x.period)?.consensus
   return [x.released_at.slice(5,10),x.actual,c?.access_verified&&Date.parse(c.captured_at)<Date.parse(x.released_at)?c.value:null]
  })
  const ids={'Chicago PMI':'a:840510001','Nationwide HPI m/m':'b:gb:nationwide-housing-prices-mom','KOF Economic Barometer':'a:756050001','Spanish Flash CPI y/y':'a:724010002','M3 Money Supply y/y':'a:999010018','Crude Oil Inventories':'a:840200001','Manufacturing PMI':'a:156010008','Non-Manufacturing PMI':'a:156010009'}
  const hist=(data?.events?.[ids[e.title]]||[]).filter(x=>x.currency===e.country)
  const now=Date.parse(e.date),current=hist.find(x=>Date.parse(x.time)===now)
  const prior=hist.filter(x=>Date.parse(x.time)<Math.min(now,Date.now())&&Number.isFinite(x.actual)).slice(-6)
  for(const x of prior)points.push([x.time.slice(5,10),x.actual,x.forecast])
  const prev=num(e.previous),forecast=num(e.forecast),actual=now<=Date.now()?num(e.actual)??current?.actual??null:null
  if(!points.length&&prev!==null)points.push([L('קודם','Prior'),prev,null])
  if(actual!==null||forecast!==null)points.push([fmt(e.date).split(',')[0],actual,forecast])
  const mx=Math.max(1,...points.flatMap(p=>p.slice(1).map(x=>Math.abs(x||0))))
  const chart=points.length?note(L('עמודה ונקודה מלאה · בפועל   ○ צפי','Bar and dot · actual   ○ forecast'))+'<div class="bars30 macro30">'+points.map(([t,v,c])=>'<div><bdi>'+X(clean(v))+'</bdi><div>'+(Number.isFinite(v)?'<i style="height:'+Math.abs(v)/mx*46+'%;'+(v<0?'top:50%;background:var(--rs)':'bottom:50%')+'"></i><b style="bottom:'+(50+46*v/mx)+'%"></b>':'')+(Number.isFinite(c)?'<b class="est30" style="bottom:'+(50+46*c/mx)+'%"></b>':'')+'</div>'+X(t)+'<br>'+X(clean(c))+'</div>').join('')+'</div>':''
  popup(e.title,note(e.country+' · '+fmt(e.date)+' · Fair Economy')+(!en?'<p>'+X(defs[e.title]||'אין עדיין הסבר מאומת לאירוע הזה.')+'</p>':'<p>'+X(english[e.title]||'No verified description available.')+'</p>')+row(L('קודם','Prior'),'',X(clean(e.previous)))+row(L('צפי לפרסום','Forecast'),'',X(clean(e.forecast)))+row(L('בפועל','Actual'),'',X(actual==null?'—':actual+(/%$/.test(e.previous)?'%':/M$/.test(e.previous)?'M':'')))+chart+note(prior.length?L('היסטוריה וביצוע · Biquote | צפי לאירוע · Fair Economy','History & actual · Biquote | Event forecast · Fair Economy'):a?a.agency+' · '+a.unit:L('אין סדרה היסטורית מאומתת לאירוע הזה','No verified history available')))
 }
 api('macro-series').then(x=>macro=x).catch(()=>{})
 const bar=document.querySelector('.ticker-bar')
 const clocks=document.createElement('div');clocks.className='world30';clocks.dir='ltr';bar.append(clocks)
 function clock(){
  const str=['Asia/Tokyo','Europe/London','America/New_York','Asia/Jerusalem'].map((timeZone,i)=>'<span>'+['TYO','LON','NY','JLM'][i]+' <b>'+new Date().toLocaleTimeString('en-GB',{timeZone,hour:'2-digit',minute:'2-digit'})+'</b></span>').join('')
  if(clocks.innerHTML!==str)clocks.innerHTML=str
 }
 clock();setInterval(clock,15000)
 window.waveGuard=()=>{
  if(!editing())return true
  if(!dirty()){command('cancel');return true}
  if(confirm(L('השינויים בדף הבית לא נשמרו. לשמור לפני היציאה?','Save home changes before leaving?'))){
   command('edit');return saved()
  }
  if(confirm(L('לצאת ולבטל את השינויים?','Discard changes and leave?'))){command('cancel');return true}
  return false
 }
 window.addEventListener('beforeunload',e=>{if(dirty()){e.preventDefault();e.returnValue=''}})
 document.addEventListener('click',e=>{if(editing()&&e.composedPath().some(a=>a.tagName==='A'&&a.href&&a.target!=='_blank')&&!window.waveGuard()){e.preventDefault();e.stopImmediatePropagation()}},true)
 const css=document.createElement('link');css.rel='stylesheet';css.href='desk30.css?v=20261230-desk1';shadow.append(css)
 one('#box-flows .minitabs')?.remove()
 shadow.querySelector('#wave-desk')?.setAttribute('lang',getLang())
 one('.wstage').dir=en?'ltr':'rtl'
 const orig=window.onLangChange
 window.onLangChange=l=>{orig?.(l);if((l==='en')!==en){if(window.waveGuard())location.reload();else {localStorage.setItem('wc_lang',en?'en':'he');applyLang()}}}
 if(en){
   translate30(shadow)
   const frame=one('#localCard')
   const card=()=>{try{translate30(frame.contentDocument.body)}catch{}}
   frame.addEventListener('load',card);card()
  }
 setInterval(flows,60000);return {greet,week,refresh,money,flows,moves,season,news,event,openStory,links,breadth:sector,copy}
}

function translate30(root){
 if(!root||root.__translated)return
 root.__translated=true
 const names={'תמונת השוק':'Market overview','התיקים שלי':'My portfolios','התאמה אישית':'Customize','לבריף המלא':'Daily brief','מד הסיכון של Wave':'Wave risk meter','מתוך 100':'out of 100','תיאבון מוגבר לסיכון':'Risk on','תיאבון גבוה מאוד לסיכון':'Extreme risk on','תיאבון נמוך לסיכון':'Risk off','תיאבון נמוך מאוד לסיכון':'Extreme risk off','תיאבון ניטרלי לסיכון':'Neutral','שווקים':'Markets','שינוי יומי':'Daily change','תוך יומי':'Intraday','ירידה':'Down','עלייה':'Up','בחירת נכסים':'Select assets','בכותרות':'Headlines','אירועי היום':'Today’s events','חשיבות גבוהה':'High impact','תנועה בתיק שלך':'Portfolio moves','מפת הסקטורים':'Sector map','לכל הסקטורים':'All sectors','אנרגיה':'Energy','חומרי גלם':'Materials','בריאות':'Health care','פיננסים':'Financials','צריכה בסיסית':'Consumer staples','צריכה מחזורית':'Consumer discretionary','תשתיות':'Utilities','תעשייה':'Industrials','טכנולוגיה':'Technology','נדל״ן':'Real estate','תקשורת':'Communication','רוחב השוק לפי סקטורים':'Sector breadth','עלו':'Advanced','ירדו':'Declined','ללא שינוי':'Unchanged','תיק המסחר שלי':'My portfolio','ניהול תיק ←':'Manage →','תנועות חריגות':'Daily movers','מניות':'Stocks','קריפטו':'Crypto','כסף חכם':'Smart money','פוזיציית ריטייל':'Retail positioning','עונתיות':'Seasonality','מחקרי Wave':'Wave research','מחקר רצועות בולינגר בביטקוין':'Bitcoin Bollinger Bands','חברות':'Companies','מעקב אחר פעילות Uber':'Uber activity tracker','מחקר סקטורים וענפים ←':'Sector & industry research →','מקורות ומתודולוגיה':'Sources & methodology','התצוגה הקודמת':'Classic view','לראש הדף':'Back to top','לא עודכן':'Not updated','אין נתונים':'No data','הנתונים אינם זמינים · ניסיון נוסף':'Unavailable · Retry','שמירה':'Save','עריכת דף הבית':'Edit dashboard','גרור כרטיס או שנה את הסדר והגודל בכפתורים':'Drag a card or use the controls to move and resize it','הוספה והסתרה':'Show and hide','ביטול':'Cancel','הזזה למטה':'Move down','הזזה למעלה':'Move up','רכיבי דף הבית':'Home cards','חזרה לעריכה':'Back to editing','רשימת שווקים':'Market list','הסתרה':'Hide','שינוי גודל':'Resize','שינוי אחרון':'Last change','יומן האירועים':'Events','לסקירת המאקרו':'Macro overview','כותרות נוספות':'More headlines','שווי לפי מקור':'Market value','עלות רכישות':'Cost basis','רווח / הפסד על הנייר':'Unrealized gain / loss','במה אתה מחזיק?':'What do you own?','צור תיק מקומי לניסיון. המחירים נבדקים מול מקורות הטרמינל. השתמש בנתוני ניסיון בלבד.':'Create a local test portfolio with sample holdings.','פתיחת פרופיל ניסיון':'Create local profile','יצירת תיק':'Create portfolio','שינוי מול הסגירה הקודמת':'Change vs prior close','אין אירועים להיום ביומן':'No events today','מד הסיכון':'Risk meter','מפת הסקטורים ורוחב השוק':'Sector breadth','גרף ראשי':'Main chart','הוספת כרטיס':'Add card','התצוגה נשמרה בדפדפן':'Layout saved locally','חסר נתון':'Missing','טוען נתוני חברות…':'Loading companies…','שמירת התצוגה':'Save layout','שינוי סדר':'Reorder'}
 function tx(t){const v=t.trim();if(!/[א-ת]/.test(v))return t
 return names[v]||t.replace('נכון ל־','As of ').replace('תוך יומי','Intraday').replace('סגירת ','Close ').replace('ימי מסחר','sessions').replace('מתוך','of').replace('עלו','advanced').replace('חברות ·','companies ·').replace('מאז הביקור האחרון','since last visit').replace('נק׳','pts')
 }
 function walk(node){
  if(node.nodeType===3){if(node.parentElement?.closest('option,script,style,.marketLead,#wi-lead'))return;const t=tx(node.data);if(t!==node.data)node.data=t;return}
  if(node.nodeType===1)for(const k of ['aria-label','title','placeholder'])if(node.hasAttribute(k)){const v=node.getAttribute(k),w=tx(v);if(v!==w)node.setAttribute(k,w)}
  node.childNodes.forEach(walk)
 }
 walk(root)
 new MutationObserver(records=>{for(const r of records)if(r.type==='childList')r.addedNodes.forEach(walk);else walk(r.target)}).observe(root,{subtree:true,childList:true,characterData:true})
}

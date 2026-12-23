(function(){
 'use strict';
 var specs=[['SPY','S&P 500 · SPY ETF proxy'],['QQQ','Nasdaq 100 · QQQ ETF proxy'],['BTC-USD','Bitcoin · USD'],['ETH-USD','Ethereum · USD'],['GLD','Gold · GLD ETF proxy'],['TLT','US 20+ year Treasury bonds · TLT ETF'],['^TA125.TA','TA-125 · index'],['VGK','Europe · VGK ETF proxy'],['EEM','Emerging markets · EEM ETF proxy']];
 var sectors=[['XLK','Technology'],['XLF','Financials'],['XLE','Energy'],['XLV','Health Care'],['XLY','Consumer Discretionary'],['XLP','Consumer Staples'],['XLI','Industrials'],['XLB','Materials'],['XLU','Utilities'],['XLRE','Real Estate'],['XLC','Communication Services']];
 var gridStarted=false,queue=[],active=0;
 function el(id){return document.getElementById(id);}function runQueue(){while(active<3&&queue.length){active++;queue.shift()().finally(function(){active--;runQueue();});}}
 function tile(spec){var box=document.createElement('section');box.className='er-season-tile';var title=document.createElement('button');title.type='button';title.className='er-season-toggle';title.textContent=spec[1];title.setAttribute('aria-expanded','false');var body=document.createElement('div');body.className='er-season-body';body.textContent='Waiting for history…';box.append(title,body);title.onclick=function(){box.classList.toggle('expanded');title.setAttribute('aria-expanded',String(box.classList.contains('expanded')));var c=window.Chart&&Chart.getChart(body.querySelector('canvas'));if(c)c.resize();};queue.push(async function(){try{var r=await fetch(API+'/api/research-seasonality?symbol='+encodeURIComponent(spec[0]));var d=await r.json();if(!r.ok||d.error)throw Error();WaveResearch.renderSeasonality(body,d,spec[1]);if(window.WaveSources)WaveSources.record('seasonality-grid:'+spec[0],spec[1],JSON.stringify(d.meta)+'\nYears: '+JSON.stringify(d.years_used)+'; missing years: '+JSON.stringify(d.missing_years),[]);}catch(e){body.textContent='History unavailable for '+spec[0]+'. No replacement instrument substituted.';}});return box;}
 function open(){if(gridStarted)return;gridStarted=true;var page=el('page-seasonality').querySelector('.welcome-wrap');var old=document.createElement('details');old.className='er-season-legacy';var summary=document.createElement('summary');summary.textContent='Existing single-asset seasonality view';old.appendChild(summary);while(page.children.length>1)old.appendChild(page.children[1]);var main=document.createElement('div');main.className='er-season-grid';specs.forEach(function(s){main.appendChild(tile(s));});page.appendChild(main);var h=document.createElement('h2');h.textContent='US sectors · SPDR ETF proxies';page.appendChild(h);var sectorGrid=document.createElement('div');sectorGrid.className='er-season-grid';sectors.forEach(function(s){sectorGrid.appendChild(tile([s[0],s[1]+' · '+s[0]]));});page.appendChild(sectorGrid);page.appendChild(old);runQueue();}
 window.WaveResearchMarkets={open:open};
 var items=el('tickerItems'),paused=false;
 var button=document.createElement('button');button.id='erTapePause';button.type='button';button.textContent='Pause tape';button.setAttribute('aria-pressed','false');button.setAttribute('aria-controls','tickerItems');items.parentElement.insertBefore(button,items);items.classList.add('er-daily-tape');items.tabIndex=0;items.setAttribute('aria-label','Daily market tape. Completed sessions; dates shown with each value.');
 var track=document.createElement('div'),group=document.createElement('div'),copy=document.createElement('div');track.className='er-tape-track';group.className=copy.className='er-tape-group';copy.setAttribute('aria-hidden','true');copy.inert=true;while(items.firstChild)group.appendChild(items.firstChild);track.append(group,copy);items.appendChild(track);
 function syncTape(){copy.replaceChildren();[].forEach.call(group.children,function(n){var c=n.cloneNode(true);c.removeAttribute('id');c.querySelectorAll('[id]').forEach(function(e){e.removeAttribute('id');});copy.appendChild(c);});group.style.minWidth=copy.style.minWidth=items.clientWidth+'px';track.style.setProperty('--er-tape-duration',Math.max(30,group.getBoundingClientRect().width/32)+'s');}
 button.onclick=function(){paused=!paused;items.classList.toggle('paused',paused);button.textContent=paused?'Resume tape':'Pause tape';button.setAttribute('aria-pressed',String(paused));};
 async function refresh(){var specs=[['spy','SPY'],['qqq','QQQ'],['vix','^VIX'],['btc','BTC-USD'],['gold','GC=F'],['dxy','DX-Y.NYB'],['10y','^TNX'],['wti','CL=F']];for(var s of specs){var val=el('t-'+s[0]),chg=el('tc-'+s[0]);try{var r=await fetch(API+'/api/research-tape?symbol='+encodeURIComponent(s[1]));var d=await r.json();if(!r.ok||d.error||!Number.isFinite(d.price)||!d.session_date)throw Error();val.textContent=s[1]==='^TNX'?d.price.toFixed(2)+'%':d.price.toLocaleString('en-US',{maximumFractionDigits:2});chg.textContent=Number.isFinite(d.change_pct)?(d.change_pct>0?'+':'')+d.change_pct.toFixed(2)+'%':'—';chg.className='ticker-chg '+(Number.isFinite(d.change_pct)?d.change_pct>=0?'up':'dn':'');val.parentElement.title=s[1];if(window.WaveDataLog)WaveDataLog.record('daily-tape:'+s[1],{section:'Market tape',metric:s[1],source:d.performance_basis||'Daily session',pulledAt:d.fetched_at||'',coverage:d.session_date||'',notes:(d.exchange_timezone?d.exchange_timezone+' · ':'')+(Number.isFinite(d.change_pct)?'':'Daily change unavailable.'),skipSources:true});if(window.WaveSources)WaveSources.record('daily-tape:'+s[1],'Daily tape · '+s[1],JSON.stringify(d),[]);}catch(e){val.textContent='—';chg.textContent='—';chg.className='ticker-chg';val.parentElement.title='';if(window.WaveDataLog)WaveDataLog.record('daily-tape:'+s[1],{section:'Market tape',metric:s[1],source:'Daily session',notes:'Daily data unavailable. No current quote was supplied.',skipSources:true});}syncTape();}}
 new ResizeObserver(syncTape).observe(items);syncTape();
 // Keep the completed session tape intact for research. The overview owns
 // a distinct pair of live fields, so a late daily request cannot overwrite it.
 var dailyLabel=items.getAttribute('aria-label');
 function showHomeQuotes(quotes){
   var any=false,changed=false;
   Array.from(group.children).forEach(function(row){
     var daily=row.querySelector('.ticker-val[id]');if(!daily)return;
     var quote=quotes&&quotes[daily.id.slice(2)],price=row.querySelector('.wave-spot'),move=row.querySelector('.wave-spot-change');
     if(!quote){
       if(price){price.remove();move.remove();row.classList.remove('with-spot');changed=true;}
       return;
     }
     any=true;
     if(!price){
       price=document.createElement('span');move=document.createElement('span');
       price.className='ticker-val wave-spot';row.append(price,move);row.classList.add('with-spot');changed=true;
     }
     if(price.textContent!==quote.price||price.title!==quote.status||move.textContent!==quote.change){
       price.textContent=quote.price;price.title=quote.status;price.setAttribute('aria-label',quote.price+' · '+quote.status);
       move.className='ticker-chg wave-spot-change '+quote.tone;move.textContent=quote.change;
       changed=true;
     }
   });
   items.setAttribute('aria-label',any?'מחירי השווקים לפי העדכון האחרון לכל נכס':dailyLabel);
   if(changed)syncTape();
 }
 window.WaveTape={refresh:refresh,showHomeQuotes:showHomeQuotes};refresh();setInterval(refresh,300000);
})();

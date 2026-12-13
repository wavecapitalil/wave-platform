import test from 'node:test';
import assert from 'node:assert/strict';
import {MACRO_SERIES,catalogue,parseHistory,validateRelease,releaseSet,history} from '../supabase/functions/wave-data/macro.ts';
import {BREAKDOWNS,ROUNDING_BOUND,buildBreakdown,checkFiles} from './macro_breakdown.mjs';
import {MACRO_RELEASES} from '../supabase/functions/wave-data/macro-releases.ts';
const now=Date.parse('2026-10-14T20:00:00Z');
const clone=x=>structuredClone(x);
test('higherIsBetter is declared for every indicator and published on the catalogue',()=>{
 const expected={cpi:false,pce:false,core_cpi:false,industrial:true,gdp:true,retail:true,ism_manufacturing:true,ism_services:true,nfp:true,unemployment:false,claims:false,jolts:true,wages:'neutral'};
 assert.deepEqual(Object.fromEntries(MACRO_SERIES.map(s=>[s.id,s.higherIsBetter])),expected);
 assert.deepEqual(Object.fromEntries(catalogue(now).series.map(s=>[s.id,s.higherIsBetter])),expected);
});
test('13 requested slots, separate licensed ISM, consensus only when a frozen forecast matches',()=>{
 const c=catalogue(now);assert.equal(c.series.length,13);assert.equal(c.country,'US');assert.equal(c.automation,'consensus_snapshot');assert.equal(c.release_ingestion,'manual');assert.equal(c.series.filter(s=>s.status==='license_unverified').length,2);assert.equal(c.series.filter(s=>s.group==='inflation').length,3);
 for(const release of c.series.flatMap(s=>s.releases)){
  if(release.consensus===null)continue;
  assert.equal(release.consensus.access_verified,true);
  assert.equal(release.consensus.unit,release.unit);
  assert.equal(release.consensus.sa,release.sa);
  assert.equal(release.consensus.period,release.period);
  assert.match(release.consensus.source,/^https:\/\//);
  assert.ok(Date.parse(release.consensus.captured_at)<Date.parse(release.released_at));
 }
});
test('verified NFP gains AND losses reconcile exactly; revisions retain previous release',()=>{
 const rows=releaseSet(MACRO_RELEASES),n=rows.find(r=>r.id==='nfp:2026-10-02');assert.equal(n.components.reduce((sum,x)=>sum+x[1],0),29);assert.ok(n.components.some(x=>x[1]<0));assert.equal(n.residual,0);
 assert.equal(rows.find(r=>r.id==='nfp:2026-09-04').actual,162);assert.equal(n.prior,162);assert.equal(n.revised_prior,133);assert.equal(n.revisions.reduce((a,r)=>a+r.after-r.before,0),-60);
 assert.equal(MACRO_RELEASES[0].actual,162);
});
test('CPI uses Table 7 effects, honest rounding residual, no unweighted rates',()=>{
 const r=validateRelease(MACRO_RELEASES.find(r=>r.series==='cpi'));assert.equal(r.actual,3.7);assert.equal(r.residual,-.037);assert.deepEqual(r.components.map(x=>x[1]),[.338,1.353,2.046]);
 const broken=clone(r);broken.components[0][1]=2.5;assert.throws(()=>validateRelease(broken),/reconcile/);
 broken.components=r.components;broken.table='Component percent changes';assert.throws(()=>validateRelease(broken),/effects/);
});
test('invalid release snapshots fail closed: dates, nulls, overlapping duplicate rows, consensus timing',()=>{
 const r=clone(MACRO_RELEASES[1]);
 for(const patch of [{actual:null},{actual:NaN},{period:'unknown'},{released_at:'bad'},{source:'https://example.com'},{prior_period:null},{components:[['a',29],['a',0]]},{components:[['a',28]]}])assert.throws(()=>validateRelease({...r,...patch}));
 assert.throws(()=>releaseSet([r,r]),/Duplicate/);
 for(const consensus of [{value:50},{value:50,source:'provider',access_verified:true,captured_at:r.released_at},{value:50,source:'provider',access_verified:false,captured_at:'2026-10-01T12:00:00Z'}])assert.throws(()=>validateRelease({...r,consensus}),/consensus/);
 assert.equal(catalogue(Date.parse('2026-09-01')).series.flatMap(s=>s.releases).length,0);
});
test('native period arithmetic never bridges missing months or coerces missing values',()=>{
 const s=MACRO_SERIES.find(s=>s.id==='retail');
 const p=parseHistory('observation_date,RSAFS\n2026-05-01,100\n2026-06-01,110\n2026-07-01,.\n2026-08-01,121\n2026-09-01,121',s,now);
 assert.deepEqual(p,[{period:'2026-06-01',value:10},{period:'2026-09-01',value:0}]);
 assert.throws(()=>parseHistory('DATE,WRONG\n2026-09-01,100',s,now));
 assert.throws(()=>parseHistory('DATE,RSAFS\n2026-09-01,100\n2026-09-01,120',s,now));
 assert.throws(()=>parseHistory('DATE,RSAFS\n2026-09-01,NaN',s,now));
 const claims=MACRO_SERIES.find(s=>s.id==='claims');assert.equal(parseHistory('DATE,ICSA\n2026-09-05,200000\n2026-09-12,210000',claims,now).length,2);
});
test('year-over-year uses matching month and monthly NFP uses level differences',()=>{
 assert.equal(parseHistory('DATE,CPIAUCNS\n2025-09-01,100\n2026-08-01,102\n2026-09-01,103',MACRO_SERIES[0],now)[0].value,3);
 assert.equal(parseHistory('DATE,PAYEMS\n2026-08-01,1000\n2026-09-01,990',MACRO_SERIES.find(s=>s.id==='nfp'),now)[0].value,-10);
});
test('history failure stays missing; stale cache preserves retrieval time; no ISM request',async()=>{
 let calls=0;const fail=async()=>{calls++;return new Response('',{status:503});};
 assert.equal((await history('claims',fail,now)).status,'fetch_failed');
 const ok=await history('claims',async()=>new Response('DATE,ICSA\n2026-10-03,200000\n2026-10-10,210000'),now);
 assert.equal(ok.status,'schedule_unavailable');
 const stale=await history('claims',fail,now+3600001);assert.equal(stale.status,'fetch_failed');assert.equal(stale.fetched_at,ok.fetched_at);
 const before=calls;assert.equal((await history('ism_services',fail,now)).status,'license_unverified');assert.equal(calls,before);
 await assert.rejects(()=>history('../../secret',fail,now));
});

test('GDP official signed contribution partition reconciles and rejects malformed/missing data',async()=>{
 const {parseComponents}=await import('../supabase/functions/wave-data/macro.ts');
 const header='DATE,A191RL1Q225SBEA,DPCERY2Q224SBEA,A006RY2Q224SBEA,A020RY2Q224SBEA,A021RY2Q224SBEA,A822RY2Q224SBEA';
 const csv=header+'\n2026-04-01,2.2,2.51,.82,.56,-1.66,-.01';
 // FRED uses leading zeros; malformed numeric text must not be silently coerced.
 assert.throws(()=>parseComponents(csv,'gdp',now));
 const valid=header+'\n2026-04-01,2.2,2.51,0.82,0.56,-1.66,-0.01';
 const r=parseComponents(valid,'gdp',now)[0];assert.equal(r.sum,2.22);assert.equal(r.residual,-.02);assert.equal(r.reconciled,true);assert.equal(r.components[3].value,-1.66);
 assert.equal(parseComponents(valid.replace('-1.66','1.66'),'gdp',now)[0].reconciled,false);
 const missing=parseComponents(valid.replace('-1.66','.'),'gdp',now)[0];assert.equal(missing.sum,null);assert.equal(missing.complete,false);assert.equal(missing.components[3].value,null);
 for(const bad of [valid+'\n2026-04-01,2.2,2.51,0.82,0.56,-1.66,-0.01',valid.replace('2026-04-01','2026-05-01'),valid.replace('A006RY2Q224SBEA','WRONG'),valid+',10'])assert.throws(()=>parseComponents(bad,'gdp',now));
});
test('PCE price changes use matching-month price indices and never sum overlapping categories',async()=>{
 const {parseComponents}=await import('../supabase/functions/wave-data/macro.ts');
 const csv='DATE,PCEPI,DDURRG3M086SBEA,DNDGRG3M086SBEA,DSERRG3M086SBEA,DFXARG3M086SBEA,DNRGRG3M086SBEA\n2025-08-01,100,100,100,100,100,100\n2026-06-01,100,100,100,100,100,100\n2026-07-01,110,110,110,.,110,110\n2026-08-01,121,121,121,121,121,121';
 const r=parseComponents(csv,'pce',now).at(-1);assert.equal(r.mom,10);assert.equal(r.yoy,21);assert.equal(r.components[0].mom,10);assert.equal(r.components[0].yoy,21);assert.equal(r.components[2].mom,null);assert.equal(r.sum,null);assert.equal(r.residual,null);assert.equal(r.reconciled,null);
});
test('component fetch is allowlisted, cached and retains one whole batch on failure',async()=>{
 const {componentHistory}=await import('../supabase/functions/wave-data/macro.ts');
 let calls=0;const csv='DATE,A191RL1Q225SBEA,DPCERY2Q224SBEA,A006RY2Q224SBEA,A020RY2Q224SBEA,A021RY2Q224SBEA,A822RY2Q224SBEA\n2026-04-01,2.2,2.51,0.82,0.56,-1.66,-0.01';
 const fetcher=async url=>{calls++;assert.ok(url.startsWith('https://fred.stlouisfed.org/graph/fredgraph.csv?id='));return new Response(csv);};
 await assert.rejects(()=>componentHistory('claims',fetcher,now));assert.equal(calls,0);
 const first=await componentHistory('gdp',fetcher,now);assert.equal(first.status,'schedule_unavailable');
 const cached=await componentHistory('gdp',fetcher,now+10);assert.equal(cached.cached,true);assert.equal(calls,1);
 const stale=await componentHistory('gdp',async()=>new Response('',{status:503}),now+3600001);assert.equal(stale.status,'fetch_failed');assert.equal(stale.fetched_at,first.fetched_at);assert.deepEqual(stale.rows,first.rows);
 const unavailable=await componentHistory('pce',async()=>new Response('bad'),now);assert.equal(unavailable.status,'fetch_failed');assert.deepEqual(unavailable.rows,[]);
});
test('duplicate missing observations and nonnative monthly dates fail closed',()=>{
 assert.throws(()=>parseHistory('DATE,RSAFS\n2026-09-01,.\n2026-09-01,12',MACRO_SERIES.find(s=>s.id==='retail'),now));
 assert.throws(()=>parseHistory('DATE,PCEPI\n2026-08-02,100',MACRO_SERIES.find(s=>s.id==='pce'),now));
});

test('calendar-aware freshness distinguishes latest, overdue and missing schedule; DST is explicit',async()=>{
 const {calendarFreshness,releaseCalendar}=await import('../supabase/functions/wave-data/macro-calendar.ts');
 const oct=Date.parse('2026-10-25T10:00:00Z');
 assert.equal(calendarFreshness('pce','2026-08-01',oct).freshness,'latest_available');
 assert.equal(calendarFreshness('jolts','2026-08-01',oct).freshness,'latest_available');
 assert.equal(calendarFreshness('pce','2026-07-01',oct).freshness,'release_overdue');
 assert.equal(calendarFreshness('claims','2026-10-17',oct).freshness,'schedule_unavailable');
 const at=Date.parse('2026-10-29T12:30:00Z');
 assert.equal(calendarFreshness('pce','2026-08-01',at-1).freshness,'latest_available');
 assert.equal(calendarFreshness('pce','2026-08-01',at).freshness,'release_overdue');
 assert.equal(calendarFreshness('pce','2026-09-01',at).freshness,'latest_available');
 assert.equal(calendarFreshness('jolts','2026-09-01',Date.parse('2026-11-04')).freshness,'schedule_unavailable');
 const time=stamp=>new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(stamp));
 assert.equal(time(releaseCalendar('pce',oct).find(r=>r.period==='2026-09-01').scheduled_at),'08:30');
 assert.equal(time(releaseCalendar('jolts',oct).at(-1).scheduled_at),'10:00');
});
test('verified PCE/JOLTS releases preserve original values separately from revised observations',()=>{
 const c=catalogue(Date.parse('2026-10-25T10:00:00Z'));
 const p=c.series.find(s=>s.id==='pce').releases,j=c.series.find(s=>s.id==='jolts').releases;
 assert.deepEqual(p.map(r=>r.actual),[3.7,3.4]);
 assert.deepEqual(j.map(r=>r.actual),[7271,7079]);
 assert.equal(j.at(-1).revised_prior,7335);assert.equal(j.at(-1).prior,7271);
 assert.ok(p.every(r=>r.consensus===null));
 const august=j.find(r=>r.period==='2026-08-01');
 assert.equal(august.consensus && august.consensus.value,7106);
 assert.equal(august.consensus.provenance,'biquote history backfill');
 assert.equal(j.find(r=>r.period==='2026-07-01').consensus,null);
});
test('consensus must match reference period, units, seasonal basis and pre-release timestamp',()=>{
 const r=clone(MACRO_RELEASES.find(r=>r.series==='pce'));
 const c={value:3.6,unit:'% YoY',sa:'SA',period:r.period,access_verified:true,source:'https://example.org/pre-release-evidence',captured_at:'2026-08-25T12:00:00Z'};
 assert.equal(validateRelease({...r,consensus:c}).consensus.value,3.6);
 for(const patch of [{unit:'% MoM'},{sa:'NSA'},{period:'2026-06-01'},{captured_at:r.released_at},{source:'unverified'}])assert.throws(()=>validateRelease({...r,consensus:{...c,...patch}}),/consensus/);
});
test('transport failures retain exact HTTP diagnostic and timestamps; cached freshness advances at release time',async()=>{
 const t=Date.parse('2026-10-29T12:00:00Z');
 const csv='DATE,JTSJOL\n2026-07-01,7335\n2026-08-01,7079';
 const first=await history('jolts',async()=>new Response(csv),t);
 assert.equal(first.status,'latest_available');
 const failed=await history('jolts',async()=>new Response('',{status:429}),t+3600001);
 assert.equal(failed.status,'fetch_failed');assert.equal(failed.error.http_status,429);assert.equal(failed.fetched_at,first.fetched_at);assert.equal(failed.points.at(-1).value,7079);
 const pce=await history('pce',async()=>new Response('DATE,PCEPI\n2025-08-01,100\n2026-08-01,103.4'),t);
 assert.equal(pce.status,'latest_available');
 const cached=await history('pce',()=>{throw Error('Should use cache')},Date.parse('2026-10-29T12:30:00Z'));
 assert.equal(cached.cached,true);assert.equal(cached.status,'release_overdue');assert.equal(cached.cache_age_seconds,1800);
 const broken=await history('industrial',async()=>new Response('wrong schema'),t);
 assert.equal(broken.error.code,'provider_data_error');assert.equal(broken.error.message,'Unexpected provider schema');
});

test('bounded CPI archive preserves separate annual headline/core vintages and excludes unverified past captures',()=>{
 const c=catalogue(Date.parse('2026-10-21T14:00:00Z'));
 for(const [id,expected] of [['cpi',[3.5,3.4,3.4,3.7]],['core_cpi',[2.6,2.5,2.4,2.6]]]){
  const s=c.series.find(x=>x.id===id);assert.deepEqual(s.releases.map(r=>r.actual),expected);
  assert.ok(s.releases.every(r=>r.unit==='% YoY'&&r.sa==='NSA'&&(r.consensus===null||r.consensus.unit==='% YoY'&&r.consensus.sa==='NSA'&&r.consensus.period===r.period)));
  if(id==='cpi')assert.equal(s.releases.find(r=>r.period==='2026-09-01').consensus.value,3.5);
  if(id==='core_cpi')assert.ok(s.releases.every(r=>r.consensus===null));
  assert.ok(s.releases.slice(0,3).every(r=>r.components.length===0&&r.source.includes('/archives/')));
  assert.equal(s.releases[0].prior,null);assert.equal(s.releases[1].prior,s.releases[0].actual);
 }
 assert.equal(catalogue(Date.parse('2026-10-20')).series.find(s=>s.id==='cpi').releases.length,0);
});

test('official October CPI missing annual base is not overdue and never changes historical knowledge',async()=>{
 const {calendarFreshness}=await import('../supabase/functions/wave-data/macro-calendar.ts');
 const before=Date.parse('2026-11-10T14:31:00Z'),after=Date.parse('2026-11-10T14:33:00Z');
 for(const id of ['cpi','core_cpi']){
  assert.equal(calendarFreshness(id,'2026-09-01',before).freshness,'release_overdue');
  const current=calendarFreshness(id,'2026-09-01',after);
  assert.equal(current.freshness,'publication_unavailable');assert.equal(current.overdue_release,null);
  assert.equal(current.unavailable_periods[0].period,'2026-10-01');
  assert.match(current.unavailable_periods[0].source,/cpi_11102026/);
  assert.deepEqual(calendarFreshness(id,'2026-10-01',after).unavailable_periods,[]);
 }
 assert.deepEqual(calendarFreshness('pce','2026-09-01',after).unavailable_periods,[]);
});

test('JOLTS industry breakdown is a disjoint BLS partition and reconciles within rounding',()=>{
 const spec=BREAKDOWNS.jolts;
 assert.deepEqual(Object.keys(BREAKDOWNS),['jolts']);
 assert.deepEqual(spec.industries.map(row=>row.series),['JTS110099000000000JOL','JTS230000000000000JOL','JTS300000000000000JOL','JTS400000000000000JOL','JTS510000000000000JOL','JTS510099000000000JOL','JTS540099000000000JOL','JTS600000000000000JOL','JTS700000000000000JOL','JTS810000000000000JOL','JTS900000000000000JOL']);
 assert.equal(spec.headline.series,'JTS000000000000000JOL');
 assert.equal(spec.headline.fred,'JTSJOL');
 checkFiles();
 const base=Array(spec.industries.length).fill(100);
 function point(period,value,prelim){return {year:period.slice(0,4),period:'M'+period.slice(5,7),value:String(value),footnotes:prelim?[{code:'P',text:'preliminary'}]:[]};}
 function payload(months){
  const ids=[spec.headline.series,...spec.industries.map(row=>row.series)];
  const grouped=Object.fromEntries(ids.map(id=>[id,[]]));
  for(const month of months){
   grouped[spec.headline.series].push(point(month.period,month.headline,month.prelim));
   spec.industries.forEach((row,index)=>grouped[row.series].push(point(month.period,month.values[index])));
  }
  return {status:'REQUEST_SUCCEEDED',message:['Unable to get Catalog Data for series '+spec.headline.series],Results:{series:ids.map(id=>({seriesID:id,data:grouped[id]}))}};
 }
 const months=[{period:'2026-08-01',headline:1100,values:base},{period:'2026-09-01',headline:1137,values:base.map((value,index)=>index===1?136:value),prelim:true}];
 const doc=buildBreakdown(spec,payload(months),'2026-11-27T00:00:00.000Z',null);
 const latest=doc.periods.at(-1);
 assert.equal(latest.residual,1);assert.equal(latest.sum,1136);assert.equal(latest.rows[1].change,36);assert.equal(latest.preliminary,true);
 assert.equal(doc.periods[0].rows[0].prior,null);assert.equal(doc.periods[0].rows[0].change,null);
 assert.equal(doc.headline_crosscheck.status,'unavailable');assert.ok(Math.abs(latest.residual)<=ROUNDING_BOUND);
 const gap=buildBreakdown(spec,payload([{period:'2026-08-01',headline:1100,values:base},{period:'2026-10-01',headline:1100,values:base}]),'2026-11-27T00:00:00.000Z',null);
 assert.equal(gap.periods[1].rows[0].prior,null);assert.equal(gap.periods[1].rows[0].change,null);
 assert.throws(()=>buildBreakdown(spec,payload([{period:'2026-08-01',headline:2000,values:base}]),'2026-11-27T00:00:00.000Z',null),/reconcile/);
 const missing=payload([{period:'2026-08-01',headline:1100,values:base}]);
 missing.Results.series=missing.Results.series.filter(series=>series.seriesID!==spec.industries[0].series);
 assert.throws(()=>buildBreakdown(spec,missing,'2026-11-27T00:00:00.000Z',null),/Missing/);
 const duplicate=payload([{period:'2026-08-01',headline:1100,values:base}]);
 duplicate.Results.series[0].data.push(duplicate.Results.series[0].data[0]);
 assert.throws(()=>buildBreakdown(spec,duplicate,'2026-11-27T00:00:00.000Z',null),/Duplicate/);
 const decimal=payload([{period:'2026-08-01',headline:1100,values:base}]);
 decimal.Results.series[1].data[0].value='100.5';
 assert.throws(()=>buildBreakdown(spec,decimal,'2026-11-27T00:00:00.000Z',null),/Invalid BLS/);
 const rejected=payload([{period:'2026-08-01',headline:1100,values:base}]);
 rejected.message=['Series does not exist for Series JTS110099000000000JOL'];
 assert.throws(()=>buildBreakdown(spec,rejected,'2026-11-27T00:00:00.000Z',null),/rejected/);
 const fred='DATE,JTSJOL\n2026-08-01,1100\n2026-09-01,1137\n';
 const matched=buildBreakdown(spec,payload(months),'2026-11-27T00:00:00.000Z',fred);
 assert.equal(matched.headline_crosscheck.status,'matched');assert.equal(matched.headline_crosscheck.max_abs_difference,0);assert.equal(matched.headline_crosscheck.compared_periods,2);
 assert.throws(()=>buildBreakdown(spec,payload([{period:'2026-08-01',headline:1100,values:base}]),'2026-11-27T00:00:00.000Z','DATE,JTSJOL\n2026-08-01,1101\n'),/FRED headline/);
});

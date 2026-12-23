import {DEFINITIONS,buildInputs,runMetric,validateConfig} from './calculations.ts';
import {reportedMarketCap} from './calculations.ts';
import {buildValuationInputs} from './valuation-inputs.ts';
import {SOURCE_CATALOG} from './calculation-catalog.ts';

export async function settings(db:any){const {data,error}=await db.from('wave_calculation_settings').select('revision,formulas,updated_at').eq('id',1).single();if(error||!data)throw Error('Calculation settings unavailable');validateConfig(data.formulas);return data;}
export async function factsFor(db:any,symbol:string){const {data,error}=await db.rpc('wave_get_companyfacts',{p_ticker:symbol,p_force:false});if(error)throw Error('SEC data unavailable');return data;}
// CompanyFacts can omit a cover count from a combined registrant filing.
// Use the reviewed common stock line only until a newer filing supersedes it.
const constellationCover={
 asOf:'2026-10-31',filed:'2026-11-09',shares:351608504,accession:'0001868275-26-000119',
 url:'https://www.sec.gov/Archives/edgar/data/1868275/000186827526000119/ceg-20260930.htm'
};
export function augmentMarketCap(body:any,facts:any,now=Date.now()){
 if(typeof body.market_cap==='number' && Number.isFinite(body.market_cap) && body.market_cap>0)return;
 body.market_cap=null;
 const stamp=Date.parse(body.price_timestamp);
 if(!facts?.document||facts.stale_fallback||body.currency!=='USD'||!(body.price>0)||
    !Number.isFinite(stamp)||stamp>now+60_000||now-stamp>7*86400000)return;
 const fields=buildValuationInputs(body.symbol,facts,body,now).fields;
 const reported=fields.latest_shares_outstanding;
 if(reported?.status!=='ok'||reported.unit!=='shares'||!reported.period_end)return;
 let shares=reported.value,asOf=reported.period_end,url=reported.url,accession=reported.accession;
 const review=constellationCover;
 if(body.symbol==='CEG' && Number(facts.document.cik)===1868275 && asOf<review.asOf && Date.parse(review.filed)<=stamp){
  shares=review.shares;asOf=review.asOf;url=review.url;accession=review.accession;
 }
 const age=stamp-Date.parse(asOf);
 if(!Number.isFinite(age)||age<0||age>155*86400000||!url||!accession)return;
 const amount=reportedMarketCap(body.price,shares);
 if(amount==null)return;
 body.market_cap=amount;
 body.market_cap_detail={source:'SEC filing and quoted price',estimated:true,currency:'USD',price:body.price,
  price_timestamp:body.price_timestamp,shares,shares_as_of:asOf,accession,url,calculation:'current_market_cap'};
}
export async function calculateCompany(db:any,body:any,config:any,withTrace=false){
 const baseline=body.calculation_meta?.baseline||Object.fromEntries(DEFINITIONS.map(d=>[d.key,body[d.key]??null]));
 for(const def of DEFINITIONS)body[def.key]=baseline[def.key]??null;
 const facts=await factsFor(db,body.symbol).catch(()=>null);
 augmentMarketCap(body,facts);
 const context=buildInputs(facts?.document,body),results:any={};
 if(body.eps_trailing==null&&context.inputs.eps_ttm!=null)body.eps_trailing=context.inputs.eps_ttm;
 for(const def of DEFINITIONS){
  const expression=config.formulas[def.key]??def.expression;
  const value=runMetric(def,expression,context.inputs);
  const active=def.always||Object.hasOwn(config.formulas,def.key);
  results[def.key]={value,active,expression,basis:def.basis,inputs:Object.fromEntries(def.variables.map((k:string)=>[k,context.trace[k]??null]))};
  if(active){body[def.key]=value;}
  // Keep an available vendor P/E if its underlying EPS is unavailable to us.
  // An explicit owner formula never silently falls back to another method.
  if(def.key==='pe_trailing'&&value==null&&!Object.hasOwn(config.formulas,def.key))body[def.key]=baseline[def.key]??null;
 }
 body.calculation_meta={revision:config.revision,balance_date:context.balance_date,fiscal_year:context.fiscal_year,custom_metrics:Object.keys(config.formulas),sec_stale:Boolean(facts?.stale_fallback),baseline};
 return withTrace?{body,results,...context}:body;
}

export async function adminCalculations(req:Request,db:any,baseURL:string,reply:any){
 const headers={'cache-control':'no-store','vary':'Authorization'};
 const token=req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
 if(!token)return reply({error:'Private access link required'},401,headers);
 let actor:string|null=null;
 if(token.startsWith('wc_')){
  if(!/^wc_[a-f0-9]{64}$/.test(token))return reply({error:'Invalid access link'},401,headers);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  const tokenHash=Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,'0')).join('');
  const {data:link,error}=await db.from('wave_calculation_links').select('user_id,revoked_at').eq('token_hash',tokenHash).maybeSingle();
  if(error||!link||link.revoked_at)return reply({error:'Invalid access link'},401,headers);
  actor=link.user_id;
 }else{
  const {data:auth,error:authError}=await db.auth.getUser(token);
  if(authError||!auth?.user||!auth.user.email_confirmed_at)return reply({error:'Invalid session'},401,headers);
  actor=auth.user.id;
 }
 const {data:owner,error:ownerError}=await db.from('wave_calculation_owners').select('user_id').eq('user_id',actor).maybeSingle();
 if(ownerError||!owner)return reply({error:'Owner access only'},403,headers);
 if(req.method==='GET'){
  const config=await settings(db);
  const {data:history,error}=await db.from('wave_calculation_history').select('revision,formulas,changed_at,reason').order('revision',{ascending:false}).limit(50);
  if(error)throw Error('History unavailable');
  return reply({config,definitions:DEFINITIONS,history,catalog:SOURCE_CATALOG,provider_fields:['peg_ratio','ev_ebitda','dividend_yield','payout_ratio','beta','eps_trailing','market_cap','debt_to_equity'],coverage:'Editable live formulas apply to Company Research. Other engines are documented as source code and require a code release; they are not runtime-editable.'},200,headers);
 }
 if(req.method!=='POST')return reply({error:'Method not allowed'},405,headers);
 const raw=await req.text();if(raw.length>20000)return reply({error:'Request too large'},413,headers);
 let input:any;try{input=JSON.parse(raw);validateConfig(input.formulas);}catch(e){return reply({error:String((e as Error).message)},400,headers);}
 const config=await settings(db);
 if(input.expected_revision!==config.revision)return reply({error:'Revision changed. Reload before publishing.'},409,headers);
 if(input.action==='preview'){
  const symbol=String(input.symbol||'').trim().toUpperCase();if(!/^[A-Z0-9][A-Z0-9.-]{0,19}$/.test(symbol))return reply({error:'Valid symbol required'},400,headers);
  const response=await fetch(baseURL+'/functions/v1/wave-data/api/stock-info?symbol='+encodeURIComponent(symbol));
  if(!response.ok)return reply({error:'Company data unavailable for preview'},502,headers);
  const body=await response.json();
  const candidate=await calculateCompany(db,{...body},{...config,formulas:input.formulas},true);
  return reply({symbol,revision:config.revision,current:body,candidate},200,headers);
 }
 if(input.action==='publish'){
  if(typeof input.reason!=='string'||input.reason.trim().length<3)return reply({error:'Change reason required'},400,headers);
  const {data,error}=await db.rpc('wave_publish_calculations',{p_actor:actor,p_expected:config.revision,p_formulas:input.formulas,p_reason:input.reason});
  if(error)return reply({error:error.message.includes('revision conflict')?'Revision changed. Reload.':'Could not publish'},409,headers);
  return reply({revision:data,published:true},200,headers);
 }
 return reply({error:'Unknown action'},400,headers);
}


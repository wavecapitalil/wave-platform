import test from "node:test";
import assert from "node:assert/strict";
import {tally,sectorBreadth} from "../supabase/functions/wave-data/sector-breadth.ts";
const time = d => Date.parse(d+"T19:00:00Z")/1000;
const day="2026-12-22",prev="2026-12-21";
function quote(symbol,price,close,date=day,prior=prev) {
  return {symbol,meta:{symbol,regularMarketTime:time(date),regularMarketPrice:price},
    timestamp:[time(prior),time(date)],indicators:{quote:[{close:[close,null]}]}};
}
test("regular session, coverage, flat precision and issuer share classes",()=>{
  const rows=[quote("A",10,9),quote("B",4,4.0000001),quote("GOOG",26,25),
    quote("GOOGL",25,26),quote("C",7,null),quote("D",5,4,prev),quote("E",5,4,day,"2026-12-18"),
    quote("FOX",3,2),quote("X",0,2),quote("EXTRA",99,10)];
  assert.deepEqual(tally(["A","B","A","GOOG","GOOGL","C","D","E","FOX","FOXA","X"],day,rows),
    {session:day,previous_session:prev,up:2,down:1,flat:1,missing:4,total:8});
});
test("last trading day skips full holiday and weekend",()=>{
  assert.equal(tally(["X"],"2026-12-28",[quote("X",2,4,"2026-12-28","2026-12-24")]).down,1);
});
test("invalid sector does not request data and concurrent views share the same price request",async t=>{
  let calls=0;
  const snap=async k=> k==="sectors:sp500" ? {data:{session:day}} :
    {data:{payload:{fund:"XLK",as_of:prev,members:["A","B"]}}};
  const json=(body,status=200)=>Response.json(body,{status});
  const get=f=>sectorBreadth(new URL("https://test.invalid/?sector="+f),snap,json);
  t.mock.method(globalThis,"fetch",async()=>{
    calls++;return Response.json({spark:{result:[{symbol:"A",response:[quote("A",2,3)]}]}});
  });
  assert.equal((await get("UNKNOWN")).status,400);
  const [a,b]=await Promise.all([get("XLK"),get("XLK")]);
  assert.equal(calls,1);assert.equal((await a.json()).missing,1);assert.equal((await b.json()).down,1);
  assert.equal((await get("XLK&session=2026-12-20")).status,409);
});
test("empty or invalid holdings do not produce zeroes",async()=>{
  const response=await sectorBreadth(new URL("https://test.invalid/?sector=XLC"),async()=>null,(body,status)=>Response.json(body,{status}));
  assert.equal(response.status,503);
});

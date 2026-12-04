import test from 'node:test';
import assert from 'node:assert/strict';
import {aggregateGF,GF_REVISIONS,gfSymbols,calculateEtfGFHistory} from '../lib/etf-market-fear-greed-gf-r1.mjs';
import {ETF_GF_PUBLIC_CONTRACTS,projectEtfGFStoredScore,readPreferredEtfScore,projectNasdaqStoredScore,projectDowStoredScore,projectRussellStoredScore,NASDAQ_FG_PUBLIC_KEY,DOW_FG_PUBLIC_KEY,RUSSELL_FG_PUBLIC_KEY} from '../worker/nasdaq-fg-public-r1.mjs';
import {planPaidEtfMarketHistory} from '../scripts/pc-writer/etf-market-fear-greed-stored-r2.mjs';
const now=Date.parse('2026-12-03T01:00:00Z'),throughDate='2026-12-02';
const markets=['nasdaq','dow','russell'];
const legacyKeys=[NASDAQ_FG_PUBLIC_KEY,DOW_FG_PUBLIC_KEY,RUSSELL_FG_PUBLIC_KEY];
const legacySchemas=['ZGMINI_NASDAQ_ETF_FG_PUBLIC_V2','ZGMINI_DOW_ETF_FG_PUBLIC_V1','ZGMINI_RUSSELL_ETF_FG_PUBLIC_V1'];
const legacyRevisions=['NASDAQ_ETF_FG_R2','DOW_ETF_FG_R1','RUSSELL_ETF_FG_R1'];
const legacyProject=[projectNasdaqStoredScore,projectDowStoredScore,projectRussellStoredScore];
test('fixed G-F weights, intermediate rounding and bounds',()=>{
 assert.deepEqual(aggregateGF([100,100,0,0,0,0,100],0),{f:35,score:31.5});
 assert.deepEqual(aggregateGF(Array(7).fill(50),100),{f:50,score:55});
 assert.throws(()=>aggregateGF(Array(7).fill(50),101));
});
for(const [i,market] of markets.entries()){
 test(market+' G-F: 753 input, 250 output, independent version, no lookahead or missing credit fill',()=>{
  const plan=planPaidEtfMarketHistory('',{market,formula:'GF',now,throughDate,store:{paidDates:()=>[]}});
  assert.equal(plan.required,753);assert.equal(plan.revision,GF_REVISIONS[market]);
  const sessions=plan.sessions, symbols=gfSymbols(market);
  const observations=new Map(sessions.map((d,j)=>[d,Object.fromEntries(symbols.map(s=>[s,{close:100+j*.1,volume:100}]))]));
  const full=calculateEtfGFHistory({sessions,observations,market});
  assert.equal(full.ready,250);assert.equal(full.publicationAllowed,false);
  assert.equal(calculateEtfGFHistory({sessions:sessions.slice(0,-1),observations,market}).status,'UNAVAILABLE');
  const previous=calculateEtfGFHistory({sessions:sessions.slice(0,-1),observations,market,outputDays:1});
  assert.equal(previous.points[0].score,full.points.at(-2).score);
  const last=sessions.at(-1);observations.set(last,{...observations.get(last),HYG:undefined});
  assert.equal(calculateEtfGFHistory({sessions,observations,market,outputDays:1}).ready,0);
 });
 test(market+' public G-F complete history, separate key, legacy fallback',async()=>{
  const c=ETF_GF_PUBLIC_CONTRACTS[market];
  assert.equal(c.revision,GF_REVISIONS[market]);assert.ok(!legacyKeys.includes(c.key));
  const dates=planPaidEtfMarketHistory('',{market,now,throughDate,store:{paidDates:()=>[]}}).sessions.slice(-250);
  const stamp=new Date(now).toISOString();
  const body={schema:c.schema,revision:c.revision,market,status:'READY',publicationAllowed:true,source:'MARKETPARQUET_PAID',priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',sourceFileSha256:'a'.repeat(64),observationDate:throughDate,score:55,sourceStoredAt:stamp,updatedAt:stamp,history:dates.map(date=>({date,score:55}))};
  const gf={body,storedAt:now},legacy={body:{...body,schema:legacySchemas[i],revision:legacyRevisions[i],score:44,history:dates.map(date=>({date,score:44}))},storedAt:now};
  assert.equal(projectEtfGFStoredScore(gf,market,{now}).status,'READY');
  assert.equal(projectEtfGFStoredScore(legacy,market,{now}).status,'UNAVAILABLE');
  for(const patch of [{publicationAllowed:false},{sourceFileSha256:'bad'},{history:body.history.slice(1)},{revision:legacyRevisions[i]}])assert.equal(projectEtfGFStoredScore({...gf,body:{...body,...patch}},market,{now}).status,'UNAVAILABLE');
  const result=await readPreferredEtfScore({readOutput:async key=>key===c.key?gf:legacy},market,legacyKeys[i],legacyProject[i],{now});
  assert.equal(result.revision,c.revision);assert.ok(result.history.every(p=>p.score===55));
  const fallback=await readPreferredEtfScore({readOutput:async key=>key===c.key?null:legacy},market,legacyKeys[i],legacyProject[i],{now});
  assert.equal(fallback.revision,legacyRevisions[i]);assert.ok(fallback.history.every(p=>p.score===44));
  assert.equal((await readPreferredEtfScore({readOutput:async()=>null},market,legacyKeys[i],legacyProject[i],{now})).status,'UNAVAILABLE');
 });
}

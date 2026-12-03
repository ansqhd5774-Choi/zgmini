import test from 'node:test';
import assert from 'node:assert/strict';
import {ETF_FG_REVISION,METRICS,marketEtfSymbols,requiredEtfSessions,computeEtfMarketRaw,normalizeEtfMarketScore,calculateEtfMarketHistory} from '../lib/etf-market-fear-greed-r2.mjs';
import {planPaidEtfMarketHistory,calculateStoredEtfMarketHistory,backfillPaidEtfMarketHistory} from '../scripts/pc-writer/etf-market-fear-greed-stored-r2.mjs';
import {projectNasdaqStoredScore} from '../worker/nasdaq-fg-public-r1.mjs';
const symbols=marketEtfSymbols();
const fixtures=dates=>new Map(dates.map(date=>[date,Object.fromEntries(symbols.map(s=>[s,{close:100,volume:1000}]))]));
const windowFor=(dates,observations)=>dates.map(date=>({date,etfs:observations.get(date)}));
const now=Date.parse('2026-12-03T02:00:00Z');
const empty={paidDates:()=>[]};
const plan=planPaidEtfMarketHistory('fixture',{now,store:empty});
test('ETF-only model has seven fixed weights and 753 trading-day archive',()=>{
 assert.deepEqual(symbols,['ONEQ','QQQ','QQQE','QQQJ','IEF']);
 assert.equal(METRICS.reduce((n,[,w])=>n+w,0),100);
 assert.equal(requiredEtfSessions(1),504);
 assert.equal(requiredEtfSessions(250),753);
 assert.equal(plan.sessions.length,753);assert.equal(plan.lastDate,'2026-12-02');
 assert.equal(plan.sessions.includes('2025-01-09'),false);
 assert.equal(plan.missingDates.length,753);
});
test('neutral market, missing inputs and inverse realized volatility',()=>{
 const dates=plan.sessions.slice(-252),observations=fixtures(dates);
 const raw=computeEtfMarketRaw(windowFor(dates,observations));
 assert.deepEqual(raw,{momentum:0,priceStrength:0.5,volumePressure:0,participationProxy:0,realizedVolatility:0,riskAppetite:0,safeHaven:0});
 assert.equal(normalizeEtfMarketScore(raw,Array(252).fill(raw)).score,50);
 const higher=Object.fromEntries(METRICS.map(([k])=>[k,1]));
 const lower={...higher,realizedVolatility:0};
 assert.equal(normalizeEtfMarketScore(lower,Array(252).fill(higher)).score,57.5);
 delete observations.get(dates.at(-1)).QQQE;
 assert.equal(computeEtfMarketRaw(windowFor(dates,observations)),null);
});
test('rising benchmark with real volume and relative growth strength',()=>{
 const dates=plan.sessions.slice(-252),observations=fixtures(dates);
 for(let i=0;i<dates.length;i++){
  const x=observations.get(dates[i]);x.ONEQ.close=100+i;x.QQQE.close=100+i*2;x.QQQJ.close=100+i*3;
 }
 const raw=computeEtfMarketRaw(windowFor(dates,observations));
 assert.ok(raw.momentum>0);assert.equal(raw.priceStrength,1);assert.equal(raw.volumePressure,1);
 assert.ok(raw.participationProxy>0&&raw.riskAppetite>0&&raw.safeHaven>0);
 for(const x of observations.values())x.ONEQ.volume=0;
 assert.equal(computeEtfMarketRaw(windowFor(dates,observations)),null);
});
test('250 point history excludes future data and preserves missing gaps',()=>{
 const dates=plan.sessions,observations=fixtures(dates);
 const result=calculateEtfMarketHistory({sessions:dates,observations});
 assert.equal(result.ready,250);assert.equal(result.points[0].date,dates[503]);
 assert.ok(result.points.every(x=>x.score===50));assert.equal(result.publicationAllowed,false);
 observations.delete(dates.at(-1));
 const gap=calculateEtfMarketHistory({sessions:dates,observations});
 assert.equal(gap.ready,249);assert.equal(gap.points.at(-1).score,null);
 assert.equal(calculateEtfMarketHistory({sessions:dates.slice(1),observations}).reason,'INSUFFICIENT_SESSIONS');
});
test('existing paid archive is read only when all required dates are present',async()=>{
 let reads=0;const store={paidDates:()=>plan.sessions,readPaidEtfSeries:async(_base,{symbols,dates})=>{
  reads++;return {source:'MARKETPARQUET_PAID',priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',
   proofs:dates.map(date=>({date,sha256:'a'.repeat(64)})),
   series:Object.fromEntries(symbols.map(s=>[s,dates.map(date=>({date,close:100,volume:1000}))]))};
 }};
 const result=await calculateStoredEtfMarketHistory('fixture',{now,store});
 assert.equal(reads,1);assert.equal(result.ready,250);assert.equal(result.sourceReceipts.length,753);
 const missing=await calculateStoredEtfMarketHistory('fixture',{now,store:{...store,paidDates:()=>plan.sessions.slice(1)}});
 assert.equal(missing.status,'INPUTS_MISSING');assert.equal(reads,1);
});
test('public reader accepts only licensed ETF R2 derived score records',()=>{
 const stamp='2026-12-03T01:00:00Z',body={schema:'ZGMINI_NASDAQ_ETF_FG_PUBLIC_V2',revision:ETF_FG_REVISION,market:'nasdaq',status:'READY',publicationAllowed:true,source:'MARKETPARQUET_PAID',priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',observationDate:'2026-12-02',score:62,sourceStoredAt:stamp,updatedAt:stamp,history:[{date:'2026-12-02',score:62,rawPrice:123}]};
 const row={body,storedAt:Date.parse(stamp)};
 assert.deepEqual(projectNasdaqStoredScore(row,{now}).history,[{date:'2026-12-02',score:62}]);
 for(const patch of [{publicationAllowed:false},{revision:'NASDAQ_FG_R1'},{source:'FREE_SAMPLE'},{market:'usa'},{score:61}])assert.equal(projectNasdaqStoredScore({...row,body:{...body,...patch}},{now}).status,'UNAVAILABLE');
 assert.equal(projectNasdaqStoredScore(row,{now:now+9*86400000}).reason,'STORED_DATA_STALE');
});

test('ETF archive backfill uses only unused shared file budget and no new stock requests',async()=>{
 const present=plan.sessions.slice(10);
 let calls=0;
 const store={paidDates:(_base,type)=>{assert.equal(type,'etf_daily');return present;},
  collectPaidDaily:async(_base,opts)=>{calls++;assert.deepEqual(opts,{start:plan.sessions[0],end:plan.sessions[2],maxFiles:3,assetTypes:['etf_daily']});return {status:'STORED_READBACK_VERIFIED',downloaded:3,remaining:0};}};
 const skipped=await backfillPaidEtfMarketHistory('fixture',{now,budget:0,store});
 assert.equal(skipped.status,'BUDGET_EXHAUSTED');assert.equal(calls,0);
 const run=await backfillPaidEtfMarketHistory('fixture',{now,budget:3,store});
 assert.equal(run.downloaded,3);assert.equal(run.requestedDates,3);assert.equal(calls,1);
});

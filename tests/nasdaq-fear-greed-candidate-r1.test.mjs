import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {collectPaidDaily,paidDates} from '../scripts/pc-writer/marketparquet-paid-store.mjs';
import {ETF_FG_REVISION,marketEtfRevision,METRICS,marketEtfSymbols,requiredEtfSessions,computeEtfMarketRaw,normalizeEtfMarketScore,calculateEtfMarketHistory} from '../lib/etf-market-fear-greed-r2.mjs';
import {planPaidEtfMarketHistory,calculateStoredEtfMarketHistory,backfillPaidEtfMarketHistory} from '../scripts/pc-writer/etf-market-fear-greed-stored-r2.mjs';
import {NASDAQ_FG_PUBLIC_KEY,DOW_FG_PUBLIC_KEY,RUSSELL_FG_PUBLIC_KEY,projectNasdaqStoredScore,projectDowStoredScore,projectRussellStoredScore} from '../worker/nasdaq-fg-public-r1.mjs';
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
  collectPaidDaily:async(_base,opts)=>{calls++;assert.deepEqual(opts,{start:plan.sessions[0],end:plan.sessions[9],maxFiles:3,assetTypes:['etf_daily'],targetDates:plan.sessions.slice(0,10)});present.unshift(...plan.sessions.slice(0,3));return {status:'RUNNING',downloaded:3,remaining:7};}};
 const skipped=await backfillPaidEtfMarketHistory('fixture',{now,budget:0,store});
 assert.equal(skipped.status,'BUDGET_EXHAUSTED');assert.equal(calls,0);
 const run=await backfillPaidEtfMarketHistory('fixture',{now,budget:3,store});
 assert.equal(run.downloaded,3);assert.equal(run.requestedDates,3);assert.equal(run.missing,7);assert.equal(calls,1);
});

// Real collector implementation, isolated fixture storage and mock licensed HTTP.
test('unoffered first missing date cannot block later offered ETF dates',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'nasdaq-targeted-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const base=path.join(root,'pc-writer');
 const [first,unrelated,later,last]=['2026-11-23','2026-11-24','2026-11-25','2026-11-27'];
 const bytes=date=>Buffer.from('PAR1'+date+'PAR1');
 const offered=[unrelated,later,last];
 const downloads=[];
 const fetchImpl=async url=>{
  const u=new URL(url);
  if(u.pathname==='/api/v1/assets')return new Response(JSON.stringify({plan:'full',assets:[{asset_type:'etf_daily',access:'full',latest_date:last}]}));
  if(u.pathname==='/api/v1/manifest/etf_daily')return new Response(JSON.stringify({asset_type:'etf_daily',files:offered.map(date=>({date,file_size_bytes:bytes(date).length,download_url:'https://marketparquet.com/file/'+date}))}));
  const date=u.pathname.split('/').at(-1);downloads.push(date);return new Response(bytes(date));
 };
 const result=await collectPaidDaily(base,{start:first,end:last,maxFiles:1,assetTypes:['etf_daily'],targetDates:[first,later,last],apiKey:'fixture',sleep:async()=>{},fetchImpl,readParquet:async raw=>[{date:Buffer.from(raw).toString().slice(4,-4),symbol:'ONEQ',close:100,volume:100}]});
 assert.deepEqual(downloads,[later]);assert.deepEqual(paidDates(base,'etf_daily'),[later]);
 assert.equal(result.downloaded,1);assert.equal(result.remaining,1);assert.equal(result.status,'RUNNING');
});
test('missing provider dates remain incomplete after the offered subset is exhausted',async()=>{
 const present=plan.sessions.filter((_,i)=>i!==0&&i!==5);
 const store={paidDates:()=>present,collectPaidDaily:async(_base,opts)=>{
  assert.deepEqual(opts.targetDates,[plan.sessions[0],plan.sessions[5]]);
  present.push(plan.sessions[5]);present.sort();
  return {status:'STORED_READBACK_VERIFIED',downloaded:1,remaining:0};
 }};
 const result=await backfillPaidEtfMarketHistory('fixture',{now,budget:3,store});
 assert.equal(result.status,'PARTIAL');assert.equal(result.missing,1);assert.equal(result.downloaded,1);
});

test('Dow candidate has isolated symbols and revision with the intended risk direction',()=>{
 const ds=marketEtfSymbols('dow');
 assert.deepEqual(ds,['DIA','EDOW','DJD','IEF']);
 assert.equal(marketEtfRevision('dow'),'DOW_ETF_FG_R1');
 assert.equal(marketEtfRevision(),ETF_FG_REVISION);
 assert.throws(()=>marketEtfSymbols('unregistered'),/ETF_MARKET_UNREGISTERED/);
 const dates=plan.sessions.slice(-252);
 const observations=new Map(dates.map((date,i)=>[date,{
  DIA:{close:100+i,volume:1000},EDOW:{close:100+i*2,volume:1000},
  DJD:{close:100,volume:1000},IEF:{close:100,volume:1000}
 }]));
 const raw=computeEtfMarketRaw(windowFor(dates,observations),'dow');
 assert.ok(raw.riskAppetite>0&&raw.participationProxy>0&&raw.safeHaven>0);
 for(let i=0;i<dates.length;i++)observations.get(dates[i]).DJD.close=100+i*3;
 assert.ok(computeEtfMarketRaw(windowFor(dates,observations),'dow').riskAppetite<0);
 assert.equal(computeEtfMarketRaw(windowFor(dates,observations),'nasdaq'),null);
 delete observations.get(dates.at(-1)).DJD;
 assert.equal(computeEtfMarketRaw(windowFor(dates,observations),'dow'),null);
});
test('Dow candidate shares the paid archive but never promotes fixture results to public',async()=>{
 const ds=marketEtfSymbols('dow'),dates=plan.sessions;
 const observations=new Map(dates.map(date=>[date,Object.fromEntries(ds.map(s=>[s,{close:100,volume:1000}]))]));
 const first=calculateEtfMarketHistory({market:'dow',sessions:dates.slice(0,504),observations,outputDays:1});
 assert.equal(first.ready,1);assert.equal(first.points[0].score,50);
 assert.equal(calculateEtfMarketHistory({market:'dow',sessions:dates.slice(0,503),observations,outputDays:1}).reason,'INSUFFICIENT_SESSIONS');
 const result=calculateEtfMarketHistory({market:'dow',sessions:dates,observations});
 assert.equal(result.revision,'DOW_ETF_FG_R1');assert.equal(result.ready,250);
 assert.ok(result.points.every(p=>p.score===50));assert.equal(result.publicationAllowed,false);
 observations.delete(dates.at(-1));
 assert.equal(calculateEtfMarketHistory({market:'dow',sessions:dates,observations}).ready,249);
 let reads=0;
 const store={paidDates:()=>dates,readPaidEtfSeries:async(_base,input)=>{
  reads++;assert.deepEqual(input.symbols,ds);assert.deepEqual(input.dates,dates);
  return {source:'MARKETPARQUET_PAID',priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',
   proofs:dates.map(date=>({date,sha256:'a'.repeat(64)})),
   series:Object.fromEntries(ds.map(s=>[s,dates.map(date=>({date,close:100,volume:1000}))]))};
 }};
 const saved=await calculateStoredEtfMarketHistory('fixture',{market:'dow',now,store});
 assert.equal(reads,1);assert.equal(saved.ready,250);assert.equal(saved.revision,'DOW_ETF_FG_R1');
 assert.equal(saved.publicationAllowed,false);assert.equal(saved.providerCalls,0);assert.equal(saved.d1Writes,0);
 const missing=await calculateStoredEtfMarketHistory('fixture',{market:'dow',now,store:{...store,paidDates:()=>dates.slice(1)}});
 assert.equal(missing.status,'INPUTS_MISSING');assert.equal(missing.revision,'DOW_ETF_FG_R1');assert.equal(reads,1);
});

test('Dow public projection is isolated from Nasdaq and requires complete paid results',()=>{
 const stamp='2026-12-03T01:00:00Z',dates=plan.sessions.slice(-250);
 const body={schema:'ZGMINI_DOW_ETF_FG_PUBLIC_V1',revision:'DOW_ETF_FG_R1',market:'dow',
  status:'READY',publicationAllowed:true,source:'MARKETPARQUET_PAID',priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',
  observationDate:dates.at(-1),score:50,sourceStoredAt:stamp,updatedAt:stamp,
  history:dates.map(date=>({date,score:50,rawPrice:123})),sourceFileSha256:'a'.repeat(64)};
 const row={body,storedAt:Date.parse(stamp)};
 assert.notEqual(DOW_FG_PUBLIC_KEY,NASDAQ_FG_PUBLIC_KEY);
 assert.equal(projectDowStoredScore(row,{now}).status,'READY');
 assert.equal(projectDowStoredScore(row,{now}).history.length,250);
 assert.deepEqual(projectDowStoredScore(row,{now}).history.at(-1),{date:dates.at(-1),score:50});
 assert.equal(projectNasdaqStoredScore(row,{now}).status,'UNAVAILABLE');
 for(const patch of [{publicationAllowed:false},{market:'nasdaq'},{revision:ETF_FG_REVISION},
  {schema:'ZGMINI_NASDAQ_ETF_FG_PUBLIC_V2'},{source:'FREE_SAMPLE'},
  {history:body.history.slice(1)},{history:[{...body.history[0],score:null},...body.history.slice(1)]}])
  assert.equal(projectDowStoredScore({...row,body:{...body,...patch}},{now}).status,'UNAVAILABLE');
 assert.equal(projectDowStoredScore(row,{now:now+9*86400000}).reason,'STORED_DATA_STALE');
 const nasdaq={...row,body:{...body,schema:'ZGMINI_NASDAQ_ETF_FG_PUBLIC_V2',revision:ETF_FG_REVISION,market:'nasdaq'}};
 assert.equal(projectDowStoredScore(nasdaq,{now}).status,'UNAVAILABLE');
 assert.equal(projectNasdaqStoredScore(nasdaq,{now}).status,'READY');
});

test('Russell model shares the existing seven-factor engine and isolates revision, direction and gaps',async()=>{
 const rs=marketEtfSymbols('russell'),dates=plan.sessions;
 assert.deepEqual(rs,['IWM','IWC','IWO','IWN','IEF']);
 assert.equal(marketEtfRevision('russell'),'RUSSELL_ETF_FG_R1');
 assert.equal(marketEtfRevision('dow'),'DOW_ETF_FG_R1');
 assert.equal(marketEtfRevision(),ETF_FG_REVISION);
 const observations=new Map(dates.map(date=>[date,Object.fromEntries(rs.map(s=>[s,{close:100,volume:1000}]))]));
 const first=calculateEtfMarketHistory({market:'russell',sessions:dates.slice(0,504),observations,outputDays:1});
 assert.equal(first.ready,1);assert.equal(first.points[0].score,50);
 const all=calculateEtfMarketHistory({market:'russell',sessions:dates,observations});
 assert.equal(all.ready,250);assert.equal(all.publicationAllowed,false);
 assert.ok(all.points.every(p=>p.score===50));
 let reads=0;
 const store={paidDates:()=>dates,readPaidEtfSeries:async(_base,input)=>{
  reads++;assert.deepEqual(input.symbols,rs);assert.deepEqual(input.dates,dates);
  return {source:'MARKETPARQUET_PAID',priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',
   proofs:dates.map(date=>({date,sha256:'a'.repeat(64)})),
   series:Object.fromEntries(rs.map(s=>[s,dates.map(date=>({date,close:100,volume:1000}))]))};
 }};
 const saved=await calculateStoredEtfMarketHistory('fixture',{market:'russell',now,store});
 assert.equal(reads,1);assert.equal(saved.ready,250);assert.equal(saved.revision,'RUSSELL_ETF_FG_R1');
 assert.equal(saved.publicationAllowed,false);assert.equal(saved.providerCalls,0);assert.equal(saved.d1Writes,0);
 for(let i=0;i<dates.length;i++){const x=observations.get(dates[i]);x.IWM.close=100+i;x.IWC.close=100+i*2;x.IWO.close=100+i*3;}
 let raw=computeEtfMarketRaw(windowFor(dates.slice(-252),observations),'russell');
 assert.ok(raw.participationProxy>0&&raw.riskAppetite>0&&raw.safeHaven>0);
 for(let i=0;i<dates.length;i++)observations.get(dates[i]).IWN.close=100+i*4;
 raw=computeEtfMarketRaw(windowFor(dates.slice(-252),observations),'russell');
 assert.ok(raw.riskAppetite<0);
 delete observations.get(dates.at(-1)).IWC;
 assert.equal(calculateEtfMarketHistory({market:'russell',sessions:dates,observations}).ready,249);
});

test('Russell public reader isolates identity and refuses partial or unlicensed history',()=>{
 const stamp='2026-12-03T01:00:00Z',dates=plan.sessions.slice(-250);
 const body={schema:'ZGMINI_RUSSELL_ETF_FG_PUBLIC_V1',revision:'RUSSELL_ETF_FG_R1',market:'russell',
 status:'READY',publicationAllowed:true,source:'MARKETPARQUET_PAID',priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',
 observationDate:dates.at(-1),score:50,sourceStoredAt:stamp,updatedAt:stamp,
 history:dates.map(date=>({date,score:50,rawPrice:123}))};
 const row={body,storedAt:Date.parse(stamp)};
 assert.equal(new Set([RUSSELL_FG_PUBLIC_KEY,DOW_FG_PUBLIC_KEY,NASDAQ_FG_PUBLIC_KEY]).size,3);
 const projected=projectRussellStoredScore(row,{now});
 assert.equal(projected.status,'READY');assert.equal(projected.history.length,250);
 assert.deepEqual(projected.history.at(-1),{date:dates.at(-1),score:50});
 assert.equal(projectDowStoredScore(row,{now}).status,'UNAVAILABLE');
 assert.equal(projectNasdaqStoredScore(row,{now}).status,'UNAVAILABLE');
 for(const patch of [{publicationAllowed:false},{market:'dow'},{revision:'DOW_ETF_FG_R1'},{source:'FREE_SAMPLE'},{history:body.history.slice(1)},{history:[{...body.history[0],score:null},...body.history.slice(1)]}])
  assert.equal(projectRussellStoredScore({...row,body:{...body,...patch}},{now}).status,'UNAVAILABLE');
 assert.equal(projectRussellStoredScore(row,{now:now+9*86400000}).reason,'STORED_DATA_STALE');
});

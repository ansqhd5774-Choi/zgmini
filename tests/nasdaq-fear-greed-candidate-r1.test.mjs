import test from 'node:test';
import assert from 'node:assert/strict';
import {METRICS,LOOKBACK,calculateNasdaqFearGreed,computeNasdaqDailyBreadth} from '../lib/nasdaq-fear-greed-candidate-r1.mjs';

const values=v=>Object.fromEntries(METRICS.map(([key])=>[key,v]));
const history=Array.from({length:LOOKBACK},(_,i)=>({date:new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10),values:values(50)}));
const current={date:'2026-12-02',values:values(50)};
test('candidate scoring uses fixed weights and percentile ties',()=>{
 assert.equal(METRICS.reduce((n,[,w])=>n+w,0),100);
 assert.equal(calculateNasdaqFearGreed(current,history).score,50);
 assert.equal(calculateNasdaqFearGreed({...current,values:{...values(100),putCall:0,volatility:0}},history).score,100);
 assert.equal(calculateNasdaqFearGreed({...current,values:{...values(0),putCall:100,volatility:100}},history).score,0);
});
test('missing data and duplicate dates cannot create a candidate score',()=>{
 assert.equal(calculateNasdaqFearGreed(current,history.slice(1)).score,null);
 assert.equal(calculateNasdaqFearGreed({...current,values:{...values(50),putCall:null}},history).score,null);
 assert.equal(calculateNasdaqFearGreed(current,[...history,history[0]]).score,null);
});
test('future observations never change earlier scores',()=>{
 assert.deepEqual(calculateNasdaqFearGreed(current,[...history,{date:'2026-12-03',values:values(100)}]),calculateNasdaqFearGreed(current,history));
});
test('breadth uses only explicit dated members and real volume',()=>{
 const args={date:'2026-12-02',previousDate:'2026-12-01',members:['A','B'],current:[{date:'2026-12-02',symbol:'A',close:11,volume:300},{date:'2026-12-02',symbol:'B',close:9,volume:100},{date:'2026-12-02',symbol:'C',close:11,volume:10000}],previous:[{date:'2026-12-01',symbol:'A',close:10,volume:1},{date:'2026-12-01',symbol:'B',close:10,volume:1},{date:'2026-12-01',symbol:'C',close:10,volume:1}]};
 assert.equal(computeNasdaqDailyBreadth(args).volumeBreadth,0.5);
 assert.equal(computeNasdaqDailyBreadth({...args,members:['A','MISSING']}).status,'UNAVAILABLE');
 assert.equal(computeNasdaqDailyBreadth({...args,members:['A','A']}).status,'UNAVAILABLE');
});

import {buildNasdaqRawCandidate} from '../lib/nasdaq-fear-greed-raw-candidate-r1.mjs';
test('seven raw candidate observations use explicit dated inputs',()=>{
 const sessions=Array.from({length:253},(_,i)=>new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10));
 const date=sessions.at(-1),readStocks=d=>[{date:d,symbol:'A',close:d===date?110:100,volume:300},{date:d,symbol:'B',close:d===date?90:100,volume:100}];
 const marketSeries=Object.fromEntries(['nasdaqIndex','nasdaqSmallCap','qqq','treasury','putCall','vxn'].map(n=>[n,sessions.map(d=>({date:d,value:n==='putCall'?0.5:n==='vxn'?20:100}))]));
 const input={sessions,universe:{date,members:['A','B'],strengthMembers:['A','B']},readStocks,marketSeries};
 assert.deepEqual(buildNasdaqRawCandidate(input).values,{momentum:0,stockStrength:0,volumeBreadth:0.5,putCall:0.5,volatility:20,riskAppetite:0,safeHaven:0});
 assert.equal(buildNasdaqRawCandidate({...input,universe:{...input.universe,date:sessions[0]}}).values,null);
 assert.equal(buildNasdaqRawCandidate({...input,marketSeries:{...marketSeries,vxn:[]}}).values,null);
 assert.equal(buildNasdaqRawCandidate({...input,readStocks:d=>d===sessions[0]?[]:readStocks(d)}).reason,'INCOMPLETE_STRENGTH_HISTORY');
 assert.equal(buildNasdaqRawCandidate({...input,universe:{...input.universe,members:['A','B','C']}}).reason,'INCOMPLETE_DAILY_BREADTH');
});

import {buildNasdaqCandidateHistory} from '../lib/nasdaq-fear-greed-history-candidate-r1.mjs';
test('historical calculation retains trading-session gaps and does not reread raw scores',()=>{
 const sessions=Array.from({length:754},(_,i)=>new Date(Date.UTC(2023,0,i+1)).toISOString().slice(0,10));
 let calls=0;
 const input={sessions,buildRaw:({date,sessions:window})=>{
  calls++;assert.equal(window.length,253);assert.equal(window.at(-1),date);
  return {status:'CANDIDATE',date,values:values(50)};
 }};
 const full=buildNasdaqCandidateHistory(input);
 assert.equal(full.status,'CANDIDATE');assert.equal(full.ready,250);assert.equal(calls,502);
 assert.equal(full.points[0].date,sessions[504]);assert.equal(full.points.at(-1).date,sessions.at(-1));
 assert.ok(full.points.every(p=>p.score===50));
 assert.equal(full.publicationAllowed,false);
 const gap=buildNasdaqCandidateHistory({...input,buildRaw:ctx=>ctx.date===sessions[504]?{status:'UNAVAILABLE',date:ctx.date,reason:'MISSING'}:input.buildRaw(ctx)});
 assert.equal(gap.ready,0);assert.equal(gap.points[0].reason,'MISSING');
 assert.equal(gap.points[1].reason,'INCOMPLETE_HISTORY');
 const lastGap=buildNasdaqCandidateHistory({...input,buildRaw:ctx=>ctx.date===sessions.at(-1)?null:input.buildRaw(ctx)});
 assert.equal(lastGap.ready,249);assert.equal(lastGap.points.at(-1).score,null);
 assert.equal(buildNasdaqCandidateHistory({...input,sessions:sessions.slice(1)}).minimumSessions,754);
});

import {projectNasdaqStoredScore} from '../worker/nasdaq-fg-public-r1.mjs';
test('stored Nasdaq public reader excludes unapproved, stale and mismatched candidates',()=>{
 const now=Date.parse('2026-12-03T02:00:00Z'),stamp='2026-12-03T01:00:00Z';
 const body={schema:'ZGMINI_NASDAQ_FG_PUBLIC_V1',revision:'NASDAQ_FG_R1',market:'nasdaq',status:'READY',
  publicationAllowed:true,observationDate:'2026-12-02',score:62,sourceStoredAt:stamp,updatedAt:stamp,
  history:[{date:'2026-11-30',score:53,rawPrice:123},{date:'2026-12-01',score:null},{date:'2026-12-02',score:62}],
  rawInputs:{private:true}};
 const row={body,storedAt:Date.parse(stamp)};
 const projected=projectNasdaqStoredScore(row,{now});
 assert.deepEqual(projected,{status:'READY',market:'nasdaq',revision:'NASDAQ_FG_R1',observationDate:'2026-12-02',
  score:62,updatedAt:stamp,history:[{date:'2026-11-30',score:53},{date:'2026-12-01',score:null},{date:'2026-12-02',score:62}]});
 for(const patch of [{publicationAllowed:false},{market:'usa'},{revision:'NASDAQ_FG_CANDIDATE_R1'},{score:61}]){
  assert.equal(projectNasdaqStoredScore({...row,body:{...body,...patch}},{now}).status,'UNAVAILABLE');
 }
 assert.equal(projectNasdaqStoredScore(row,{now:now+9*86400000}).reason,'STORED_DATA_STALE');
 assert.equal(projectNasdaqStoredScore(null,{now}).status,'UNAVAILABLE');
});

import {planStoredNasdaqHistory} from '../scripts/pc-writer/nasdaq-fear-greed-stored-candidate-r1.mjs';
test('backfill plan counts only required dates and keeps metadata separate from verified input',()=>{
 const sessions=Array.from({length:754},(_,i)=>new Date(Date.UTC(2023,0,i+1)).toISOString().slice(0,10));
 const rows=sessions.map(date=>({date,value:1}));
 const universes=new Map(sessions.slice(252).map(date=>[date,{date,members:['A'],strengthMembers:['A']}]));
 const marketSeries=Object.fromEntries(['nasdaqIndex','nasdaqSmallCap','putCall','vxn'].map(key=>[key,rows]));
 const store={paidDates:(_base,type)=>type==='stock_daily'?sessions:sessions.slice(232)};
 const result=planStoredNasdaqHistory('fixture',{sessions,universes,marketSeries,store});
 assert.equal(result.status,'DATES_PRESENT_UNVERIFIED');
 assert.equal(result.coverage.stockDaily.required,754);
 assert.equal(result.coverage.etfDaily.required,522);
 assert.equal(result.coverage.nasdaqIndex.required,626);
 assert.equal(result.coverage.putCall.required,502);
 assert.equal(result.coverage.universe.required,502);
 assert.equal(result.firstScoreDate,sessions[504]);
 assert.equal(result.publicationAllowed,false);
 const missing=planStoredNasdaqHistory('fixture',{sessions,universes,marketSeries:{...marketSeries,vxn:[]},store});
 assert.equal(missing.status,'INPUTS_MISSING');
 assert.equal(missing.coverage.vxn.missing,502);
});
test('missing market series does not scan paid stock history',()=>{
 const sessions=Array.from({length:253},(_,i)=>new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10));
 const date=sessions.at(-1);
 let reads=0;
 const result=buildNasdaqRawCandidate({sessions,universe:{date,members:['A'],strengthMembers:['A']},
  readStocks:()=>{reads++;throw Error('unexpected read');},marketSeries:{}});
 assert.equal(result.reason,'MISSING_MARKET_SERIES');
 assert.equal(reads,0);
});

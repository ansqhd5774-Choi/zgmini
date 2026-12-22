import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {candidateImportBoundary} from '../scripts/candidate-import-boundary.mjs';
import {overlayStoredCreditDailyHistory,readCreditScoreHistory} from '../worker/credit-stored-daily-history.mjs';
import {marketOperationalStore,storedMarketResponse} from '../worker/market-operational-store.mjs';
import {verifiedEconomicCreditChart,isEconomicCreditChartCurrent} from '../lib/economic-credit-stored-display-r4.mjs';

const day='2026-12-22',at=Date.parse(day+'T01:00:00Z');
const reference=[{label:'2026-11-20',value:64.9}];
const make=(date=day,score=65.2)=>({id:'credit',status:'READY',score,
 methodologyVersion:'CREDIT_R2_NFCI_4FACTOR_R1',freshness:'SOFT_STALE',
 interpretation:'채권·신용 R2: HY CMDI 35% + IG CMDI 35% + Chicago Fed NFCI Credit 10% + 미 국채 변동성 20%.',
 updatedAt:date,missingFactors:[],historyMode:'CURRENT_VINTAGE_ONLY',lookAheadSafe:false,
 indicators:[['credit-41','HY CMDI'],['credit-42','IG CMDI'],['credit-43','NFCICREDIT'],['credit-44','2Y/5Y/10Y/30Y 20D realized volatility']]
  .map(([id,sourceKey])=>({id,sourceKey,status:'READY',score,observationDate:date})),trend:reference});
const body=(date=day,score=65.2)=>({status:'SUCCESS',asOfDate:date,
 overall:{status:'READY',score:55,trend:[{label:date,value:55}]},domains:[{id:'rates',score:40},make(date,score)]});
const row=(date='2026-12-21',score=66)=>({date,asOfDate:date,status:'SUCCESS',
 storedAt:Date.parse(date+'T01:00:00Z'),domain:make(date,score)});
const overlay=(b,history,options={})=>overlayStoredCreditDailyHistory(b,{storedAt:at,readHistory:async()=>history,...options});

test('only genuinely stored days form the chart; original curve, scores and other domains stay intact',async()=>{
 const b=body(),before=structuredClone(b);
 const result=await overlay(b,[row('2026-12-18',66.3),row('2026-12-21',65.2)]);
 const d=result.domains[1];
 assert.deepEqual(d.trend,[{label:'2026-12-18',value:66.3},{label:'2026-12-21',value:65.2},{label:day,value:65.2}]);
 assert.equal(d.historyMode,'STORED_DAILY_CREDIT_R2');
 assert.deepEqual(d.creditReferenceHistory,{historyMode:'CURRENT_VINTAGE_ONLY',lookAheadSafe:false,trend:reference});
 assert.deepEqual(d.indicators,b.domains[1].indicators);
 assert.equal(d.score,b.domains[1].score);
 assert.equal(result.overall,b.overall);assert.equal(result.domains[0],b.domains[0]);
 assert.deepEqual(b,before);
 const chart=verifiedEconomicCreditChart(d,day,65.2);
 assert.equal(isEconomicCreditChartCurrent(chart,day,65.2),true);
 assert.equal(chart.some(p=>p.date==='2026-12-19'),false);
});

test('reject partial, mismatched, future, wrong-method and nonnumeric historical evaluations',async()=>{
 const mutations=[
  r=>r.status='FAILED',r=>r.asOfDate='2026-12-20',r=>r.date='2026-02-30',
  r=>r.storedAt=at+1,r=>r.storedAt=Date.parse('2026-12-20T01:00:00Z'),
  r=>r.domain.status='PARTIAL',r=>r.domain.methodologyVersion='OTHER',
  r=>r.domain.score=null,r=>r.domain.score='66',r=>r.domain.missingFactors=['credit-43'],
  r=>r.domain.indicators[0].score=2,r=>r.domain.indicators[0].observationDate=day,
  r=>r.domain.indicators[2].sourceKey='NFCI',r=>r.domain.interpretation='UNVERIFIED',
 ];
 for(const mutate of mutations){const bad=row();mutate(bad);const b=body();assert.equal(await overlay(b,[bad]),b);}
 const b=body();assert.equal(await overlay(b,[row(day)]),b);
 assert.equal(await overlay(b,[row('2025-12-21')]),b);
});

test('conflicts are excluded; 0 is a valid stored value and missing days are not filled',async()=>{
 const result=await overlay(body(),[row('2026-12-19',0),row(),row('2026-12-21',67)]);
 assert.deepEqual(result.domains[1].trend,[{label:'2026-12-19',value:0},{label:day,value:65.2}]);
});

test('unverified current score or history failure preserves the original response',async()=>{
 const b=body();b.domains[1].score=10;
 assert.equal(await overlay(b,[row()]),b);
 const valid=body();
 assert.equal(await overlay(valid,[row()],{storedAt:Date.parse('2026-12-21T01:00:00Z')}),valid);
 assert.equal(await overlay(valid,[],{readHistory:async()=>{throw Error('D1_UNAVAILABLE');}}),valid);
 assert.equal(await overlay(valid,[]),valid);
});

function adapter(sqlite){return {prepare(sql){const s=sqlite.prepare(sql);const bound=args=>({
 bind:(...values)=>bound(values),first:async()=>s.get(...args),all:async()=>({results:s.all(...args)})});return bound([]);}};}

test('SQLite SELECT-only history query and JSON/NDJSON GET return the same verified chart without writes',async()=>{
 const sqlite=new DatabaseSync(':memory:');
 try{
  sqlite.exec('CREATE TABLE market_public_snapshots_v1(snapshot_key TEXT PRIMARY KEY,body TEXT,stored_at INTEGER)');
  const insert=sqlite.prepare('INSERT INTO market_public_snapshots_v1 VALUES(?,?,?)');
  insert.run('2026-12-21',JSON.stringify({...body('2026-12-21',66),privateMarker:'MUST_NOT_PROJECT'}),Date.parse('2026-12-21T01:00:00Z'));
  insert.run(day,JSON.stringify(body()),at);insert.run('current',JSON.stringify(body()),at);
  const before=sqlite.prepare('SELECT * FROM market_public_snapshots_v1 ORDER BY snapshot_key').all();
  sqlite.exec('PRAGMA query_only=ON');
  const db=adapter(sqlite);
  const rows=await readCreditScoreHistory(db,{sinceDate:'2025-12-22',beforeDate:day,storedAt:at});
  assert.equal(rows.length,1);assert.equal(rows[0].domain.id,'credit');
  assert.equal(rows[0].domain.trend,undefined);assert(!JSON.stringify(rows).includes('MUST_NOT_PROJECT'));
  // Use the same build import rewrite as the public Worker, not just the
  // source route's untransformed (write-capable) operational adapter.
  const route=fileURLToPath(new URL('../app/api/market-score/route.ts',import.meta.url));
  const transformed=candidateImportBoundary(fileURLToPath(new URL('../',import.meta.url))).transform(readFileSync(route,'utf8'),route);
  const selected=transformed.code.match(/from\s+"([^"]*candidate-market-operational-store\.mjs)"/);
  assert.ok(selected,'public build must select its actual SELECT-only store');
  const built=await import(pathToFileURL(selected[1]).href);
  const responses=[];
  for(const api of [{marketOperationalStore,storedMarketResponse},built]){
  const store=api.marketOperationalStore(db);
  for(const accept of ['application/json','application/x-ndjson']){
   const response=await api.storedMarketResponse(new Request('https://zgmini.kr/api/market-score/',{headers:{accept}}),{store,now:at+1000});
   assert.equal(response.status,200);assert.equal(response.headers.get('x-market-snapshot-at'),new Date(at).toISOString());
   const parsed=JSON.parse(await response.text()),result=parsed.body??parsed;
   assert.deepEqual(result.domains[1].trend,[{label:'2026-12-21',value:66},{label:day,value:65.2}]);
   assert.deepEqual(result.overall,body().overall);responses.push(result);
  }}
  for(const result of responses)assert.deepEqual(result,responses[0]);
  assert.deepEqual(sqlite.prepare('SELECT * FROM market_public_snapshots_v1 ORDER BY snapshot_key').all(),before);
 }finally{sqlite.close();}
});

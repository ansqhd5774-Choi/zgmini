import test from 'node:test';
import assert from 'node:assert/strict';
import {isValidMarketParquetAuditMetadata,prospectiveWalkForward,summarizeMarketParquetSectorRows,calculateMarketParquetOnlyR2C} from '../scripts/pc-writer/sector-rotation-r2-marketparquet-coverage-readonly.mjs';
import {buildRelativeRanks,buildR2} from '../scripts/pc-writer/sector-rotation-r2-frozen-validation-readonly.mjs';

const symbols=['XLK','XLC','XLY','XLI','XLF','XLU','XLV','XLB','XLE','XLP','XLRE'];

test('coverage summary requires all 11 sector ETFs for a complete post-lock session',()=>{
 const result=summarizeMarketParquetSectorRows([
  {date:'2026-10-16',symbols},
  {date:'2026-10-19',symbols:symbols.filter(x=>x!=='XLK')},
  {date:'2026-10-20',symbols},
 ]);
 assert.equal(result.sessionCount,3);
 assert.equal(result.completeSessions,2);
 assert.equal(result.firstDate,'2026-10-16');
 assert.equal(result.lastDate,'2026-10-20');
 assert.deepEqual(result.sessionCoverage[1].missing,['XLK']);
 assert.equal(result.sectorCoverage.find(x=>x.ticker==='XLK').presentSessions,2);
 assert.equal(result.sectorCoverage.find(x=>x.ticker==='XLK').missingSessions,1);
});

test('coverage summary deduplicates repeated sector rows',()=>{
 const result=summarizeMarketParquetSectorRows([
  {date:'2026-10-16',symbols:[...symbols,'XLK','XLK','XLF']},
 ]);
 assert.equal(result.completeSessions,1);
 assert.equal(result.sectorCoverage.find(x=>x.ticker==='XLK').presentSessions,1);
});

test('coverage summary rejects invalid dates',()=>{
 assert.throws(()=>summarizeMarketParquetSectorRows([{date:'2026-02-31',symbols}]),/R2362_MARKETPARQUET_DATE_INVALID/);
});

test('audit metadata accepts a 64-character hexadecimal SHA and rejects malformed digests',()=>{
 const valid={date:'2026-10-16',source:'MARKETPARQUET_ETF_DAILY_SPLIT_ADJUSTED',sha256:'a'.repeat(64)};
 assert.equal(isValidMarketParquetAuditMetadata('2026-10-16',valid),true);
 assert.equal(isValidMarketParquetAuditMetadata('2026-10-17',valid),false);
 assert.equal(isValidMarketParquetAuditMetadata('2026-10-16',{...valid,sha256:'g'.repeat(64)}),false);
 assert.equal(isValidMarketParquetAuditMetadata('2026-10-16',{...valid,sha256:'a'.repeat(63)}),false);
});

test('MarketParquet-only source uses the frozen R2-C 10-session formula without changing weights',()=>{
 const ids=['technology','communication','discretionary','industrials','financials','utilities','healthcare','materials','energy','staples','realEstate'];
 const tickers=['XLK','XLC','XLY','XLI','XLF','XLU','XLV','XLB','XLE','XLP','XLRE'];
 const maps={SPY:new Map()};
 for(let i=0;i<tickers.length;i++)maps[tickers[i]]=new Map();
 const dates=Array.from({length:70},(_,i)=>new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10));
 for(let i=0;i<dates.length;i++){
  maps.SPY.set(dates[i],100*Math.pow(1.001,i));
  for(let j=0;j<tickers.length;j++)maps[tickers[j]].set(dates[i],100*Math.pow(1+0.002+(j*.0002),i));
 }
 const ranks=buildRelativeRanks(maps,dates,1);
 const scores=buildR2(ranks,{roll:10});
 const last=scores.at(-1);
 assert.equal(last.status,'READY');
 assert.equal(last.E,0);
 assert.equal(last.T,0);
 assert.equal(last.D,0);
 const history=ranks.slice(-60).filter(x=>x.valid===true&&Number.isFinite(x.dispersion));
 const expectedP=100*history.filter(x=>x.dispersion<=ranks.at(-1).dispersion).length/history.length;
 assert.equal(last.p60SampleSize,60);
 assert.equal(last.P,expectedP);
 assert.equal(last.score,.1*expectedP);
 // Exact ties must receive the inclusive percentile of 100.
 const tied=buildR2(ranks.map(x=>({...x,dispersion:1})),{roll:10}).at(-1);
 assert.equal(tied.P,100);
 assert.equal(tied.score,10);
});

test('post-lock walk-forward uses the prior 60 pre-lock samples for thresholds',()=>{
 const samples=Array.from({length:100},(_,i)=>({
  date:i<=79?'2026-10-09':'2026-10-12',
  sessionIndex:i,
  delta3:i,
  delta5:i/2,
  highChurn:i>=80,
 }));
 const result=prospectiveWalkForward(samples,'delta3');
 assert.equal(result.length,5);
 assert.ok(result.every(x=>x.base.n>0));
 assert.ok(result.every(x=>x.upper.n>0));
 assert.ok(result.every(x=>x.lower.n===0&&x.lower.highChurnEventRate===null));
 const descending=prospectiveWalkForward(samples.map(x=>({...x,delta3:-x.delta3})),'delta3');
 assert.ok(descending.every(x=>x.lower.n===x.base.n&&x.lower.n>0));
 assert.ok(descending.every(x=>x.upper.n===0&&x.upper.highChurnEventRate===null));
});

test('MarketParquet-only calculation returns a bounded diagnostic instead of leaking a filesystem exception',async()=>{
 const result=await calculateMarketParquetOnlyR2C('/this/path/does/not/exist');
 assert.equal(result.status,'DIAGNOSTIC_BLOCKED');
 assert.equal(result.diagnostic.length,1);
 assert.equal(result.diagnostic[0].stage,'RESOLVE_LOCAL_PATHS');
 assert.equal(result.diagnostic[0].code,'ENOENT');
 assert.equal(result.rawPricesReturned,false);
 assert.equal(result.writes,0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeMarketParquetSectorRows} from '../scripts/pc-writer/sector-rotation-r2-marketparquet-coverage-readonly.mjs';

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

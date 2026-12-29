import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRateR3} from '../lib/market-score/rate-r3.mjs';
const rows=(date,value)=>[{observationDate:date,value}];
const kinds={DGS2:'TREASURY_XML',DFII10:'TREASURY_XML',DGS10:'TREASURY_XML',DGS3MO:'TREASURY_XML'};
const fixture=(policy='2026-12-24',day='2026-12-28',asOfDate='2026-12-29',evaluatedAt=Date.parse('2026-12-29T05:24:04Z'))=>({sourceKinds:kinds,effrRows:rows(policy,4),twoYearRows:rows(day,4),realTenYearRows:rows(day,2),threeMonthRows:rows(day,3),tenYearRows:rows(day,4),asOfDate,evaluatedAt,minValid:1});
test('Christmas and pre-release EFFR hold clears soft stale without score change',()=>{
 const a=buildRateR3(fixture()),b=buildRateR3(fixture('2026-12-24','2026-12-28','2026-12-29',Date.parse('2026-12-29T15:00:00Z')));
 assert.equal(a.freshness,'CURRENT');assert.equal(b.freshness,'SOFT_STALE');assert.equal(a.score,b.score);assert.deepEqual(a.trend,b.trend);
});
test('overdue source remains soft stale',()=>assert.equal(buildRateR3(fixture('2026-12-23')).freshness,'SOFT_STALE'));
test('unsupported year cannot clear soft stale',()=>assert.equal(buildRateR3(fixture('2028-12-21','2028-12-26','2028-12-27',Date.parse('2028-12-27T05:00:00Z'))).freshness,'SOFT_STALE'));
test('hard stale remains unavailable',()=>assert.equal(buildRateR3(fixture('2026-12-15')).status,'UNAVAILABLE'));

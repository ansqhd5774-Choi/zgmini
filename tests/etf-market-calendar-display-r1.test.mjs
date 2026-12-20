import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {etfMarketCalendarDisplayWindow} from '../lib/etf-market-calendar-display-r1.mjs';

const markets=[
 ['nasdaq','NASDAQ_ETF_FG_R2','NASDAQ_ETF_FG_GF_R1'],
 ['dow','DOW_ETF_FG_R1','DOW_ETF_FG_GF_R1'],
 ['russell','RUSSELL_ETF_FG_R1','RUSSELL_ETF_FG_GF_R1']
];
const payload=(market,revision)=>({status:'READY',market,revision,
 observationDate:'2026-12-14',score:60,history:[
  {date:'2026-12-10',score:52},
  {date:'2026-12-11',score:57},
  {date:'2026-12-14',score:60}
 ]});
for(const [market,oldRevision,newRevision] of markets){
 for(const revision of [oldRevision,newRevision]){
  test(market+' '+revision+' displays a real-observation axis bounded by KST calendar day',()=>{
   const data=payload(market,revision),previous=structuredClone(data);
   for(const period of ['1W','1M','3M','6M','1Y']){
    const result=etfMarketCalendarDisplayWindow(data,'2026-12-16',period);
    assert.ok(result,period);
    assert.equal(result.timeAxis.domain[1],Date.parse('2026-12-16T00:00:00Z'));
    assert.equal(result.points.at(-1).date,'2026-12-14');
    assert.equal(result.points.at(-1).score,60);
    assert.equal(result.points.some(x=>x.date==='2026-12-16'),false);
    assert.equal(result.latestPoint.score,60);
    assert.ok(result.retentionSegments.every(x=>x.kind!=='VERIFIED_HOLD'));
   }
   assert.deepEqual(data,previous,'public stored points must not be mutated');
  });
 }
}
test('ETF public display does not forward-fill an omitted market session',()=>{
 const p=payload('nasdaq','NASDAQ_ETF_FG_R2');
 p.history=[p.history[0],p.history[2]];
 const result=etfMarketCalendarDisplayWindow(p,'2026-12-16','1M');
 assert.ok(result);
 assert.deepEqual(result.points.filter(x=>x.date==='2026-12-11'),
  [{date:'2026-12-11',score:null}]);
 assert.equal(result.points.some(x=>x.date==='2026-12-16'),false);
});
test('invalid, stale, conflicting, future, and unapproved ETF snapshots fail closed',()=>{
 const p=payload('dow','DOW_ETF_FG_R1');
 const invalid=[
  {...p,status:'PARTIAL'},
  {...p,revision:'UNKNOWN'},
  {...p,observationDate:'2026-12-16'},
  {...p,history:p.history.slice(0,-1)},
  {...p,history:[...p.history,{date:'2026-12-14',score:61}]},
  {...p,history:[...p.history.slice(0,2),{date:'2026-12-14',score:59}]},
  {...p,history:p.history.map(x=>({...x,score:'60'}))},
  {...p,history:[{date:'2026-12-12',score:50},...p.history]}
 ];
 for(const sample of invalid)
  assert.equal(etfMarketCalendarDisplayWindow(sample,'2026-12-16','1Y'),null);
 assert.equal(etfMarketCalendarDisplayWindow(p,'2026-12-13','1Y'),null);
 assert.equal(etfMarketCalendarDisplayWindow(p,'2026-12-16','invalid'),null);
});
test('only ETF single-market component gains a calendar axis while preserving the legacy non-mobile comparison route',()=>{
 const page=readFileSync(new URL('../app/fear-greed/usa/cnn-panel.tsx',import.meta.url),'utf8');
 assert.match(page,/const calendarWindow=useMemo\(\(\)=>etfMarketCalendarDisplayWindow\(payload,/);
 assert.match(page,/calendarAxisInspection=\{Boolean\(calendarWindow\)\}/);
 assert.match(page,/retentionSegments=\{calendarWindow\?\.retentionSegments/);
 assert.match(page,/const unifiedComparison=mobileMarketLayout&&comparison&&activeMarkets\.includes\('usa'\);/);
 assert.match(page,/const overlay=comparison&&!unifiedComparison\?<Suspense/);
 assert.match(page,/<SectorSentimentChart data=\{overlayRows\} series=\{comparisonSeries\}/);
 assert.match(page,/\{comparison&&!unifiedComparison\?overlay:/);
});

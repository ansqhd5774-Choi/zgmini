import test from 'node:test';
import assert from 'node:assert/strict';
import {etfMarketCalendarDisplayWindow} from '../lib/etf-market-calendar-display-r1.mjs';
const revisions={nasdaq:'NASDAQ_ETF_FG_GF_R1',dow:'DOW_ETF_FG_GF_R1',russell:'RUSSELL_ETF_FG_GF_R1'};
const payload=market=>({status:'READY',market,revision:revisions[market],observationDate:'2026-12-04',score:50,history:[{date:'2026-11-27',score:40},{date:'2026-11-30',score:42},{date:'2026-12-01',score:45},{date:'2026-12-02',score:48},{date:'2026-12-03',score:49},{date:'2026-12-04',score:50}]});
test('all three independent markets retain actual Friday score through verified weekend',()=>{
 for(const market of Object.keys(revisions)){
  const p=payload(market),before=structuredClone(p);
  const x=etfMarketCalendarDisplayWindow(p,'2026-12-06','1W');
  assert.ok(x,market);
  assert.deepEqual(x.timeAxis.domain,['2026-11-29','2026-12-06'].map(Date.parse));
  assert.equal(x.periodDelta,10);
  assert.deepEqual(x.latestPoint,{date:'2026-12-04',score:50});
  assert.equal(x.retentionSegments[0].kind,'VERIFIED_HOLD');
  assert.equal(x.retentionSegments[0].to.date,'2026-12-06');
  assert.equal(x.timeAxis.labels.get(Date.parse('2026-12-06')),'12.06');
  assert.deepEqual(x.points,p.history.slice(1));
  assert.deepEqual(p,before);
 }
});
test('missing expected completed session or fetch failure never certifies hold',()=>{
 const p=payload('nasdaq');
 for(const [day,failed] of [['2026-12-08',false],['2026-12-06',true]]){
  const x=etfMarketCalendarDisplayWindow(p,day,'1W',failed);
  assert.equal(x.periodDelta,null);
  assert.equal(x.retentionSegments[0].kind,'UNVERIFIED_RETAINED');
  assert.equal(x.latestPoint.date,'2026-12-04');
 }
});
test('missing session breaks numeric history without fabricating points',()=>{
 const p=payload('dow');
 p.history.splice(2,1);
 const x=etfMarketCalendarDisplayWindow(p,'2026-12-06','1W');
 assert.deepEqual(x.points.find(row=>row.date==='2026-12-01'),{date:'2026-12-01',score:null});
 assert.equal(p.history.some(row=>row.date==='2026-12-01'),false);
});
test('invalid revision, mismatched headline, duplicate/future/invalid observations rejected',()=>{
 const p=payload('russell');
 for(const patch of [{revision:revisions.dow},{status:'PARTIAL'},{score:51},{observationDate:'2026-12-07'},{history:[...p.history,p.history.at(-1)]},{history:[{date:'2026-11-31',score:20},...p.history]}])
  assert.equal(etfMarketCalendarDisplayWindow({...p,...patch},'2026-12-06','1W'),null);
 assert.equal(etfMarketCalendarDisplayWindow(p,'2026-12-06','1D'),null);
});
test('calendar month clamps and hold-only windows retain no fake marker',()=>{
 const p=payload('nasdaq');
 const x=etfMarketCalendarDisplayWindow(p,'2027-01-31','1M');
 assert.deepEqual(x.timeAxis.domain,['2026-12-31','2027-01-31'].map(Date.parse));
 assert.equal(x.latestPoint,null);
 assert.deepEqual(x.points,[]);
 assert.equal(x.retentionSegments[0].kind,'UNVERIFIED_RETAINED');
 assert.equal(x.periodDelta,null);
});

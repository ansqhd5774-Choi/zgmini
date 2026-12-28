import test from 'node:test';
import assert from 'node:assert/strict';
import {E1_R5_SCORE_KEYS,E1_R5_WEIGHTS} from '../lib/market-score/earnings-e1-r5.mjs';
import {
 EARNINGS_REFERENCE_DISPLAY_MODE,verifiedEconomicEarningsReferenceChart,
 isEconomicEarningsChartCurrent,earningsGapGuides,verifiedEconomicEarningsDisplayChart,verifiedEconomicEarningsChart,
} from '../lib/economic-earnings-stored-display-r4.mjs';
import {readyEconomicCalendarDisplayWindow} from '../lib/economic-ready-calendar-display-r1.mjs';
const asOf='2026-12-11',fingerprint='a'.repeat(64);
function currentDomain(){
 const indicators=E1_R5_SCORE_KEYS.map(id=>({id,status:'READY',score:70,asOfDate:asOf}));
 const score=indicators.reduce((sum,row)=>sum+E1_R5_WEIGHTS[row.id]*row.score,0);
 return {id:'earnings',status:'READY',methodologyVersion:'E1-R5',score,missingFactors:[],indicators};
}
function dateAt(daysBack){return new Date(Date.parse(asOf+'T00:00:00Z')-daysBack*86400000).toISOString().slice(0,10);}
function validHistory(){
 const points=Array.from({length:365},(_,i)=>({
  date:dateAt(365-i),score:65,status:'READY',kind:EARNINGS_REFERENCE_DISPLAY_MODE,
 }));
 const actualDate='2026-12-04';
 const idx=points.findIndex(p=>p.date===actualDate);
 points[idx]={date:actualDate,score:55,kind:'VERIFIED_ACTUAL'};
 const partialDate='2026-11-30';
 const partial=points.find(p=>p.date===partialDate);
 partial.score=null;
 points.push({date:asOf,score:70,kind:'VERIFIED_ACTUAL'});
 return {mode:EARNINGS_REFERENCE_DISPLAY_MODE,universeMode:'CURRENT_UNIVERSE',
  methodologyVersion:'E1-R5',asOf,sourceFingerprint:fingerprint,
  actualHistoryMode:'VERIFIED_STORED_E1_R5_SNAPSHOTS',points};
}
function display(){
 const d=currentDomain();d.earningsReferenceHistory=validHistory();return d;
}
test('detail guides and dashboard connect only bounded gaps without fabricating observations',()=>{
 const d=display(),before=structuredClone(d);
 const points=verifiedEconomicEarningsReferenceChart(d,asOf,d.score);
 const guides=earningsGapGuides(points);
 assert.deepEqual(guides,[{from:{date:'2026-11-29',score:65},to:{date:'2026-12-01',score:65}}]);
 const view=readyEconomicCalendarDisplayWindow(d,asOf,asOf,'1Y');
 assert.ok(view.mini.gapPath.startsWith('M'));
 assert.equal(view.points.find(p=>p.date==='2026-11-30').score,null);
 assert.deepEqual(d,before);
 assert.deepEqual(earningsGapGuides([{date:'2026-01-01',score:null},{date:'2026-01-02',score:0},{date:'2026-01-03',score:null}]),[]);
 assert.deepEqual(earningsGapGuides([{date:'2026-01-01',score:0},{date:'2026-01-02',score:1}]),[]);
});
test('verified one-year reference display preserves daily dates, PARTIAL gaps and actual priority',()=>{
 const d=display(),chart=verifiedEconomicEarningsReferenceChart(d,asOf,d.score);
 assert.equal(chart.length,366);
 assert.equal(chart.find(p=>p.date==='2026-12-04').score,55);
 assert.equal(chart.find(p=>p.date==='2026-11-30').score,null);
 assert.equal(chart.at(-1).date,asOf);
 assert.equal(chart.at(-1).score,d.score);
 assert.equal(isEconomicEarningsChartCurrent(chart,d,asOf,d.score),true);
});
test('reject wrong mode, vintage, fingerprint or current score',()=>{
 const d=display();
 d.earningsReferenceHistory.mode='PIT';
 assert.deepEqual(verifiedEconomicEarningsReferenceChart(d,asOf,d.score),[]);
 const e=display();e.earningsReferenceHistory.sourceFingerprint='bad';
 assert.deepEqual(verifiedEconomicEarningsReferenceChart(e,asOf,e.score),[]);
 const f=display();f.earningsReferenceHistory.asOf='2026-12-10';
 assert.deepEqual(verifiedEconomicEarningsReferenceChart(f,asOf,f.score),[]);
 const g=display();g.score+=1;
 assert.deepEqual(verifiedEconomicEarningsReferenceChart(g,asOf,g.score),[]);
});
test('reject incomplete dates, duplicate dates, out-of-order rows and future dates',()=>{
 const cases=[
  rows=>rows.splice(12,1),
  rows=>rows.splice(12,0,{...rows[11]}),
  rows=>rows.splice(0,2,rows[1],rows[0]),
  rows=>{rows[20].date='2026-12-12';},
 ];
 for(const mutate of cases){
  const d=display();mutate(d.earningsReferenceHistory.points);
  assert.deepEqual(verifiedEconomicEarningsReferenceChart(d,asOf,d.score),[]);
 }
});
test('reject reference series without a verified current actual endpoint',()=>{
 const d=display();
 d.earningsReferenceHistory.points.pop();
 assert.deepEqual(verifiedEconomicEarningsReferenceChart(d,asOf,d.score),[]);
 const e=display();e.earningsReferenceHistory.points.at(-1).score=69;
 assert.deepEqual(verifiedEconomicEarningsReferenceChart(e,asOf,e.score),[]);
});
test('detail panel selects only the verified reference chart and labels its non-PIT basis',async()=>{
 const fs=await import('node:fs');
 const source=fs.readFileSync('app/economic-indicators/economic-detail-panel.tsx','utf8');
 assert.match(source,/verifiedEconomicEarningsReferenceChart\(domain,payload\?\.asOfDate,score\)/);
 assert.match(source,/earningsReferenceComparisons\?earningsReferenceChart:verifiedEconomicEarningsDisplayChart/);
 assert.match(source,/현재 빈티지 관측기간 재구성\(NOT PIT\)/);
});


test('R5 presentation never falls back to sparse actual history when reference is missing or rejected',()=>{
 for(const corrupt of [d=>{delete d.earningsReferenceHistory;},d=>{d.earningsReferenceHistory.sourceFingerprint='bad';}]){
  const d=display();d.trend=[{label:asOf,value:d.score}];corrupt(d);
  assert.equal(verifiedEconomicEarningsChart(d,asOf,d.score).length,1,'explicit saved-history reader stays compatible');
  assert.deepEqual(verifiedEconomicEarningsDisplayChart(d,asOf,d.score),[]);
 }
 const d=display();
 assert.deepEqual(verifiedEconomicEarningsDisplayChart(d,asOf,d.score),verifiedEconomicEarningsReferenceChart(d,asOf,d.score));
});
test('both UI entry points block R5 calendar and sparse-trend bypasses',async()=>{
 const {readFileSync}=await import('node:fs');
 const panel=readFileSync('app/economic-indicators/economic-detail-panel.tsx','utf8');
 const dashboard=readFileSync('app/dashboard-ui.tsx','utf8');
 assert.ok(panel.includes('id==="earnings"&&domain?.methodologyVersion==="E1-R5"&&!earningsReferenceComparisons?null:'));
 assert.ok(dashboard.includes("if(earningsDomain.methodologyVersion==='E1-R5'&&!verifiedEconomicEarningsDisplayChart(earningsDomain,asOf,earningsDomain.score).length)return null;"));
 assert.ok(dashboard.includes("if(id==='earnings'&&domain?.methodologyVersion==='E1-R5')return [];"));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {economicCreditCalendarDisplayWindow} from '../lib/economic-credit-calendar-display-r1.mjs';
import {verifiedEconomicCreditChart} from '../lib/economic-credit-stored-display-r4.mjs';

const day='2026-12-22';
function fixture(){
 const trend=[];
 for(let t=Date.parse('2026-10-01');t<=Date.parse(day);t+=86400000)
  trend.push({label:new Date(t).toISOString().slice(0,10),value:65.2});
 return {id:'credit',status:'READY',score:65.2,methodologyVersion:'CREDIT_R2_NFCI_4FACTOR_R1',
  freshness:'SOFT_STALE',updatedAt:'2026-12-17',missingFactors:[],
  interpretation:'채권·신용 R2: HY CMDI 35% + IG CMDI 35% + Chicago Fed NFCI Credit 10% + 미 국채 변동성 20%.',
  indicators:[['credit-41','HY CMDI'],['credit-42','IG CMDI'],['credit-43','NFCICREDIT'],['credit-44','2Y/5Y/10Y/30Y 20D realized volatility']]
   .map(([id,sourceKey])=>({id,sourceKey,status:'READY',score:65.2,observationDate:'2026-11-20'})),
  historyMode:'STORED_DAILY_CREDIT_R2',trend,
  creditReferenceHistory:{trend:[
   {label:'2025-12-26',value:86},{label:'2026-01-09',value:86.2},
   {label:'2026-09-18',value:72},{label:'2026-11-20',value:64.9},
  ]}};
}

test('year chart retains every reference point and extends to the actual saved current score',()=>{
 const d=fixture(),before=structuredClone(d),w=economicCreditCalendarDisplayWindow(d,day);
 assert.equal(w.points[0].date,'2025-12-26','January-September history must remain visible');
 assert.ok(Date.parse(w.points.at(-1).date)-Date.parse(w.points[0].date)>350*86400000);
 for(const p of d.creditReferenceHistory.trend)
  assert.deepEqual(w.points.find(x=>x.date===p.label),{date:p.label,score:p.value});
 assert.deepEqual(w.latestPoint,{date:day,score:65.2});
 assert.deepEqual(w.points.at(-1),{date:day,score:65.2});
 assert.deepEqual(w.points.find(p=>p.date==='2026-11-21'),{date:'2026-11-21',score:65.2});
 assert.equal(w.points.filter(p=>p.date==='2026-11-20'&&p.score!==null).length,1);
 assert.match(w.provenanceNote,/참조 이력.*2026. 11. 21.*실제 저장.*2026. 12. 22/);
 assert.deepEqual(d,before,'display must not rewrite either source history');
});

test('reference and actual paths have a null rendering separator without invented numeric observations',()=>{
 const d=fixture(),w=economicCreditCalendarDisplayWindow(d,day);
 const seam=w.points.findIndex(p=>p.score===null);
 assert.equal(w.points[seam-1].date,'2026-11-20');
 assert.equal(w.points[seam+1].date,'2026-11-21');
 const allowed=new Set([...d.creditReferenceHistory.trend,...d.trend].map(p=>p.label+'|'+p.value));
 for(const p of w.points.filter(p=>p.score!==null))assert.ok(allowed.has(p.date+'|'+p.score));
 assert.equal((w.mini.path.match(/M/g)??[]).length,2,'separate drawing paths');
});

test('long reference history cannot manufacture 3M/6M/1Y saved comparisons',()=>{
 const d=fixture(),w=economicCreditCalendarDisplayWindow(d,day);
 const daily=economicCreditCalendarDisplayWindow({...d,creditReferenceHistory:undefined},day);
 assert.deepEqual(w.periods,daily.periods);
 assert.deepEqual(w.periods,{week:0,month:0,threeMonth:null,sixMonth:null,year:null});
 assert.equal(verifiedEconomicCreditChart(d,day,d.score)[0].date,'2026-10-01','saved comparison input remains daily');
});

test('missing/conflicting reference cannot replace the valid actual saved history',()=>{
 for(const reference of [undefined,{trend:[]},{trend:[{label:'2026-01-09',value:86},{label:'2026-01-09',value:42}]}]){
  const d={...fixture(),creditReferenceHistory:reference},w=economicCreditCalendarDisplayWindow(d,day);
  assert.equal(w.points[0].date,'2026-10-01');assert.equal(w.latestPoint.score,65.2);
 }
});

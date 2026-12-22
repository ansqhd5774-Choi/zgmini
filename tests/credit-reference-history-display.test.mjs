import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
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
   {label:'2025-12-19',value:85.8},{label:'2025-12-26',value:86},{label:'2026-01-09',value:86.2},
   {label:'2026-06-19',value:75},{label:'2026-09-18',value:72},{label:'2026-11-20',value:64.9},
  ]}};
}

test('year chart retains every reference point and extends continuously to the actual saved score',()=>{
 const d=fixture(),before=structuredClone(d),w=economicCreditCalendarDisplayWindow(d,day);
 assert.equal(w.points[0].date,'2025-12-26','January-September history must remain visible');
 assert.ok(Date.parse(w.points.at(-1).date)-Date.parse(w.points[0].date)>350*86400000);
 for(const p of d.creditReferenceHistory.trend.filter(x=>x.label>='2025-12-22'))
  assert.deepEqual(w.points.find(x=>x.date===p.label),{date:p.label,score:p.value});
 assert.deepEqual(w.latestPoint,{date:day,score:65.2});
 assert.deepEqual(w.points.at(-1),{date:day,score:65.2});
 assert.deepEqual(w.points.find(p=>p.date==='2026-11-21'),{date:'2026-11-21',score:65.2});
 assert.equal(w.points.filter(p=>p.date==='2026-11-20'&&p.score!==null).length,1);
 assert.match(w.provenanceNote,/과거 참조 이력 포함.*2026. 11. 21.*실제 저장.*2026. 12. 22/);
 assert.deepEqual(d,before,'display must not rewrite either source history');
});

test('reference and actual paths render continuously without a null seam or invented observations',()=>{
 const d=fixture(),w=economicCreditCalendarDisplayWindow(d,day);
 assert.equal(w.points.filter(p=>p.score===null).length,0,'no null seam between reference and actual');
 const allowed=new Set([...d.creditReferenceHistory.trend,...d.trend].map(p=>p.label+'|'+p.value));
 for(const p of w.points)assert.ok(allowed.has(p.date+'|'+p.score));
 assert.equal((w.mini.path.match(/M/g)??[]).length,1,'single continuous drawing path');
});

test('all five period deltas are derived from the combined 1-year curve while stored chart stays actual-only',()=>{
 const d=fixture(),w=economicCreditCalendarDisplayWindow(d,day);
 for(const key of ['week','month','threeMonth','sixMonth','year']){
  assert.equal(typeof w.periods[key],'number',key);
  assert.ok(Number.isFinite(w.periods[key]),key);
 }
 assert.equal(Number(w.periods.year.toFixed(1)),-20.6);
 assert.equal(verifiedEconomicCreditChart(d,day,d.score)[0].date,'2026-10-01','saved comparison input remains daily');
});

test('missing/conflicting reference cannot replace the valid actual saved history',()=>{
 for(const reference of [undefined,{trend:[]},{trend:[{label:'2026-01-09',value:86},{label:'2026-01-09',value:42}]}]){
  const d={...fixture(),creditReferenceHistory:reference},w=economicCreditCalendarDisplayWindow(d,day);
  assert.equal(w.points[0].date,'2026-10-01');assert.equal(w.latestPoint.score,65.2);
 }
});

test('dashboard wires economicCreditCalendarDisplayWindow for the credit mini-chart',()=>{
 const src=fs.readFileSync(new URL('../app/dashboard-ui.tsx',import.meta.url),'utf8');
 assert.match(src,/economicCreditCalendarDisplayWindow/);
 assert.match(src,/r55DomainIds\[index\]==='credit'\?creditCalendar:/);
});

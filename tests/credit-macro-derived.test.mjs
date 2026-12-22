import test from 'node:test';import assert from 'node:assert/strict';
import {deriveCreditMacro,buildCreditMacroSnapshot,validCreditMacroSnapshot} from '../lib/credit-macro-derived.mjs';
test('spreads join the same observation date, preserve negative/zero and never forward fill',()=>{
 const p=(date,value)=>({date,value});
 const derived=deriveCreditMacro({RIFSPPNA2P2D30NB:[p('2026-12-17',4),p('2026-12-18',0)],RIFSPPNAAD30NB:[p('2026-12-18',1)],IORB:[p('2026-12-17',0),p('2026-12-18',0)]});
 const spread=derived.find(r=>r.id==='CP_SPREAD_30D');assert.deepEqual(spread.trend,[p('2026-12-17',null),p('2026-12-18',-100)]);
 assert.equal(derived.find(r=>r.id==='RIFSPPNA2P2D30NB_IORB').value,0);
});
test('HQM Par monthly average and end-month use distinct matching Treasury benchmarks',()=>{
 const derived=deriveCreditMacro({CMT_2Y:[{date:'2026-11-02',value:3},{date:'2026-11-30',value:5}],HQM_AVG_2Y:[{date:'2026-11-30',value:6}],HQM_EOM_2Y:[{date:'2026-11-30',value:6}]});
 assert.equal(derived.find(r=>r.id==='HQM_SPREAD_AVG_2Y').value,200);assert.equal(derived.find(r=>r.id==='HQM_SPREAD_EOM_2Y').value,100);
});
test('loan growth needs the exact previous week/52 weeks and rejects a zero denominator',()=>{
 const d=deriveCreditMacro({TOTCI:[{date:'2025-12-10',value:100},{date:'2026-12-02',value:0},{date:'2026-12-09',value:110},{date:'2026-12-23',value:120}]});
 assert.ok(Math.abs(d.find(r=>r.id==='TOTCI_YOY').trend.find(p=>p.date==='2026-12-09').value-10)<1e-10);
 assert.equal(d.find(r=>r.id==='TOTCI_WOW').trend.find(p=>p.date==='2026-12-09').value,null);assert.equal(d.find(r=>r.id==='TOTCI_WOW').trend.at(-1).value,null);
});
test('absence cannot become READY and future observations never enter public projection',()=>{
 const now=Date.parse('2026-12-21T12:00:00Z'),v=buildCreditMacroSnapshot({now,rows:[{seriesId:'IORB',observationDate:'2026-12-22',value:4}],groups:{},history:{status:'BACKLOG',nextYear:1990}});
 assert.equal(v.status,'UNAVAILABLE');assert.equal(v.scoreIncluded,false);assert.equal(v.series.find(r=>r.id==='IORB').value,null);assert.equal(validCreditMacroSnapshot(v),true);assert.equal(v.derived.length,20);
});
test('failed source metadata retains its stored values while distinguishing source failure and stale dates',()=>{
 const now=Date.parse('2026-12-21T12:00:00Z'),v=buildCreditMacroSnapshot({now,rows:[{seriesId:'IORB',observationDate:'2026-12-18',value:0}],groups:{iorb:{status:'SOURCE_FAILED',lastSuccessAt:'2026-12-18T12:00:00Z'}},history:{status:'COMPLETE',nextYear:2026}});
 assert.equal(v.datasets.find(r=>r.id==='iorb').status,'SOURCE_FAILED');assert.equal(v.series.find(r=>r.id==='IORB').value,0);assert.equal(v.series.find(r=>r.id==='IORB').observationDate,'2026-12-18');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildCreditMacroSnapshot} from '../lib/credit-macro-derived.mjs';
import {creditMacroTableRows} from '../lib/credit-macro-table-rows.mjs';

const now=Date.parse('2026-12-22T00:00:00Z');
const snapshot=(points,groups={})=>buildCreditMacroSnapshot({now,rows:points.map(([seriesId,observationDate,value])=>({seriesId,observationDate,value})),groups,history:{status:'COMPLETE',nextYear:2026}});

test('table rows preserve zero, real previous observation, probability units and no invented score',()=>{
 const saved=snapshot([['IORB','2026-12-18',4],['IORB','2026-12-19',null],['IORB','2026-12-20',0],['EBP_RECESSION_PROB','2026-11-30',0.15]]);
 const before=JSON.stringify(saved),rows=creditMacroTableRows(saved),iorb=rows.find(r=>r.id==='credit-macro-IORB');
 assert.equal(rows.length,57);assert.equal(iorb.value,0);assert.equal(iorb.previousValue,4);assert.equal(iorb.previousObservationDate,'2026-12-18');
 assert.equal(iorb.trend.at(-1).breakBefore,true);
 assert.equal(rows.find(r=>r.id==='credit-macro-EBP_RECESSION_PROB').value,15);
 assert.equal(rows.find(r=>r.id==='credit-macro-EBP_RECESSION_PROB').unit,'%');
 assert.ok(rows.every(r=>r.score===null&&r.criterionLabel.includes('점수 미포함')));
 assert.equal(JSON.stringify(saved),before);
});

test('failed sources retain saved values and label failure; missing series stay empty',()=>{
 const saved=snapshot([['IORB','2026-12-20',0]],{iorb:{status:'SOURCE_FAILED',lastSuccessAt:'2026-12-20T12:00:00Z'}});
 const rows=creditMacroTableRows(saved),iorb=rows.find(r=>r.id==='credit-macro-IORB'),missing=rows.find(r=>r.id==='credit-macro-OFR_FSI');
 assert.equal(iorb.rawStatus,'STALE');assert.equal(iorb.value,0);assert.match(iorb.releaseNotice,/수집 실패/);
 assert.equal(iorb.retrievedAt,'2026-12-20T12:00:00Z');
 assert.equal(missing.value,null);assert.equal(missing.previousValue,null);assert.equal(missing.rawStatus,'UNAVAILABLE');assert.deepEqual(missing.trend,[]);
 assert.deepEqual(creditMacroTableRows({...saved,schema:'invalid'}),[]);
});

test('mini charts use one year of actual observations and saved derived units',()=>{
 const rows=creditMacroTableRows(snapshot([
  ['CMT_10Y','2025-12-21',4],['CMT_10Y','2025-12-22',4.1],['CMT_10Y','2026-12-18',4.3],
  ['CMT_2Y','2025-12-22',4.1],['CMT_2Y','2026-12-18',4.5],
 ]));
 const curve=rows.find(r=>r.id==='credit-macro-CMT_10Y_2Y');
 assert.ok(Math.abs(curve.value+20)<1e-10);assert.equal(curve.unit,'bp');
 assert.deepEqual(curve.trend.map(p=>p.date),['2025-12-22','2026-12-18']);
 assert.equal(rows.find(r=>r.id==='credit-macro-CMT_10Y').trend[0].date,'2025-12-22');
});

test('existing shared table and score domain remain the only rendering path',()=>{
 const source=readFileSync(new URL('../app/economic-indicators/economic-detail-panel.tsx',import.meta.url),'utf8');
 assert.match(source,/id==="credit"\?\[\.\.\.observations,\.\.\.creditMacroTableRows\(creditMacroData\)\]/);
 assert.equal((source.match(/<table className="inflation-indicator-table inflation-indicator-table-r2 economic-table">/g)??[]).length,1);
 assert.match(source,/verifiedEconomicCreditScore\(domain,payload\?\.asOfDate\)/);
 assert.doesNotMatch(source,/CreditMacroPanel|credit-macro-panel\.css/);
});

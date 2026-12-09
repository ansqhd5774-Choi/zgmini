import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCompanyHistoryFromFacts,buildIonqHistoryFromFacts} from '../lib/ionq-financial-history-source.mjs';
const asOf='2026-12-09',tag='RevenueFromContractWithCustomerExcludingAssessedTax';
const identity=(ticker,cik,exchange='NASDAQ')=>({status:'RESOLVED',ticker,cik,exchange,securityKey:exchange+'|'+ticker,issuerKey:'SEC:'+cik});
const row=(start,end,val,filed,fy,fp,accn)=>({start,end,val,filed,fy,fp,form:fp==='FY'?'10-K':'10-Q',accn:'0000000001-26-'+String(accn).padStart(6,'0')});
const doc=(cik,rows,extra={})=>({cik:Number(cik),facts:{'us-gaap':{[tag]:{units:{USD:rows}},...extra}}});
const series=(h,id='revenue')=>h.series.find(s=>s.id===id);
const point=(s,end)=>s.quarterly.find(p=>p.end===end);
test('June fiscal year uses July YTD and derives Q4 only with reconciled quarters',()=>{
 const rows=[row('2025-07-01','2025-09-30',10,'2025-10-30',2026,'Q1',1),row('2025-10-01','2025-12-31',20,'2026-01-30',2026,'Q2',2),row('2026-01-01','2026-03-31',30,'2026-04-30',2026,'Q3',3),row('2025-07-01','2026-03-31',60,'2026-04-30',2026,'Q3',3),row('2025-07-01','2026-06-30',100,'2026-08-05',2026,'FY',4)];
 const h=buildCompanyHistoryFromFacts(doc('0000008670',rows),asOf,identity('ADP','0000008670'),{fiscalYearEnd:'0630'});
 assert.equal(point(series(h),'2026-06-30').value,40);
 assert.equal(series(h).annual.find(p=>p.end==='2026-06-30').start,'2025-07-01');
 assert.equal(h.ticker,'ADP');
});
test('52 week annual and quarters use reported boundaries and cumulative cash flow',()=>{
 const rows=[row('2025-11-02','2026-01-31',10,'2026-02-18',2026,'Q1',1),row('2026-02-01','2026-05-02',20,'2026-05-20',2026,'Q2',2),row('2025-11-02','2026-05-02',30,'2026-05-20',2026,'Q2',2),row('2026-05-03','2026-08-01',30,'2026-08-19',2026,'Q3',3),row('2025-11-02','2026-08-01',60,'2026-08-19',2026,'Q3',3),row('2025-11-02','2026-10-31',100,'2026-11-24',2026,'FY',4)];
 const cf=rows.filter(r=>r.start==='2025-11-02').map(r=>({...r,val:r.val*2}));
 const h=buildCompanyHistoryFromFacts(doc('0000006281',rows,{NetCashProvidedByUsedInOperatingActivities:{units:{USD:cf}}}),asOf,identity('ADI','0000006281'),{fiscalYearEnd:'1031'});
 assert.equal(point(series(h),'2026-08-01').value,30);assert.equal(point(series(h),'2026-10-31').value,40);
 assert.equal(point(series(h,'operatingCashFlow'),'2026-08-01').value,60);
 assert.equal(series(h).annual.find(p=>p.end==='2026-10-31').start,'2025-11-02');
});
test('53 week annual does not fabricate unobserved quarter boundaries',()=>{
 const rows=[row('2025-10-26','2026-10-31',100,'2026-11-24',2026,'FY',1)];
 const h=buildCompanyHistoryFromFacts(doc('0000006281',rows),asOf,identity('ADI','0000006281'),{fiscalYearEnd:'1031'});
 assert.equal(series(h).annual.find(p=>p.end==='2026-10-31').value,100);assert.equal(series(h).quarterly.length,0);
});
test('issuer mismatch and absent fiscal metadata are rejected',()=>{
 const d=doc('0000006281',[]),i=identity('ADP','0000008670');
 assert.throws(()=>buildCompanyHistoryFromFacts(d,asOf,i,{fiscalYearEnd:'0630'}),/IONQ_HISTORY_SOURCE_INVALID/);
 assert.throws(()=>buildCompanyHistoryFromFacts(d,asOf,identity('ADI','0000006281')),/COMPANY_HISTORY_FISCAL_CALENDAR_REQUIRED/);
});
test('legacy December adapter retains identical shared result',()=>{
 const d=doc('0001824920',[row('2025-01-01','2025-12-31',100,'2026-02-25',2025,'FY',1)]);
 assert.deepEqual(buildIonqHistoryFromFacts(d,asOf),buildCompanyHistoryFromFacts(d,asOf,identity('IONQ','0001824920','NYSE'),{fiscalYearEnd:'1231'}));
});

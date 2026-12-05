import test from 'node:test';
import assert from 'node:assert/strict';
import {buildIonqFinancialHistory} from '../lib/ionq-financial-history.mjs';
const asOf='2026-12-04';
const row=(tag,value,start,end,filed,form='10-Q',extra={})=>({namespace:'us-gaap',tag,unit:'USD',value,start,end,filed,form,accession:'0001193125-26-000001',...extra});
const group=(field,unit,observations=[])=>({field,unit,observations});
const fixture=()=>({ticker:'IONQ',cik:'0001824920',asOf,financials:[
 group('revenue','USD',[
 row('RevenueFromContractWithCustomerExcludingAssessedTax',10,'2024-01-01','2024-03-31','2024-05-01'),
 row('RevenueFromContractWithCustomerExcludingAssessedTax',20,'2024-04-01','2024-06-30','2024-08-01'),
 row('RevenueFromContractWithCustomerExcludingAssessedTax',30,'2024-07-01','2024-09-30','2024-11-01'),
 row('RevenueFromContractWithCustomerExcludingAssessedTax',60,'2024-01-01','2024-09-30','2024-11-01'),
 row('RevenueFromContractWithCustomerExcludingAssessedTax',100,'2024-01-01','2024-12-31','2025-02-01','10-K')]),
 group('netIncome','USD',[row('NetIncomeLoss',-8,'2024-01-01','2024-03-31','2024-05-01'),row('ProfitLoss',-9,'2024-01-01','2024-03-31','2024-05-01')]),
 group('operatingIncome','USD'),group('assets','USD'),group('liabilities','USD'),group('equity','USD'),group('cash','USD'),
 group('operatingCashFlow','USD',[row('NetCashProvidedByUsedInOperatingActivities',-10,'2024-01-01','2024-03-31','2024-05-01'),row('NetCashProvidedByUsedInOperatingActivities',-25,'2024-01-01','2024-06-30','2024-08-01'),row('NetCashProvidedByUsedInOperatingActivities',-60,'2024-01-01','2024-09-30','2024-11-01')]),
 group('eps','USD/shares',[row('EarningsPerShareBasic',1,'2024-01-01','2024-09-30','2024-11-01','10-Q',{unit:'USD/shares'}),row('EarningsPerShareBasic',2,'2024-01-01','2024-12-31','2025-02-01','10-K',{unit:'USD/shares'})]),
 group('shares','shares',[row('EntityCommonStockSharesOutstanding',100,null,'2024-04-25','2024-05-01','10-Q',{namespace:'dei',unit:'shares'}),row('CommonStockSharesOutstanding',90,null,'2024-03-31','2024-05-01','10-Q',{unit:'shares'})])
]});
const series=(d,id)=>buildIonqFinancialHistory(d,asOf).series.find(s=>s.id===id);
const p=(s,end)=>s.quarterly.find(x=>x.end===end);
test('IONQ history preserves reported quarterly and annual values and labels derived Q4',()=>{
 const d=fixture(),s=series(d,'revenue');
 assert.equal(p(s,'2024-09-30').value,30);assert.equal(p(s,'2024-12-31').value,40);assert.equal(p(s,'2024-12-31').method,'DERIVED_DIFFERENCE');
 assert.equal(p(s,'2024-12-31').sources.length,2);assert.equal(s.annual.find(x=>x.end==='2024-12-31').value,100);
 assert.equal(buildIonqFinancialHistory(d,asOf).publicationAllowed,false);
});
test('does not subtract EPS; separates attribution and two share-date definitions',()=>{
 const d=fixture();assert.equal(p(series(d,'basicEps'),'2024-12-31').value,null);
 assert.equal(p(series(d,'parentIncome'),'2024-03-31').value,-8);assert.equal(p(series(d,'consolidatedIncome'),'2024-03-31').value,-9);
 assert.equal(series(d,'coverShares').points[0].end,'2024-04-25');assert.equal(series(d,'balanceShares').points[0].value,90);
});
test('cashflow differences retain cumulative observations and preserve negative values',()=>{
 const s=series(fixture(),'operatingCashFlow');assert.equal(p(s,'2024-06-30').value,-15);assert.equal(p(s,'2024-09-30').value,-35);
 assert.equal(s.cumulative.find(x=>x.end==='2024-09-30').value,-60);assert.equal(p(s,'2024-12-31').value,null);
});
test('rejects Q4 if YTD is newer than annual or direct quarters do not reconcile',()=>{
 const d=fixture();d.financials[0].observations[3].filed='2025-11-01';assert.equal(p(series(d,'revenue'),'2024-12-31').value,null);
 const e=fixture();e.financials[0].observations[3].value=61;assert.equal(p(series(e,'revenue'),'2024-12-31').value,null);
});
test('same-date conflicting values stay missing and future filings are excluded',()=>{
 const d=fixture(),r=d.financials[0].observations[0];d.financials[0].observations.push({...r,value:99},{...r,value:500,filed:'2027-01-01'});
 assert.equal(p(series(d,'revenue'),'2024-03-31').reason,'CONFLICT');
 assert.equal(p(series(d,'revenue'),'2024-12-31').value,null);
 assert.throws(()=>buildIonqFinancialHistory({...d,ticker:'OTHER'},asOf),/IONQ_HISTORY_INPUT_INVALID/);
});

test('same-value later comparatives recover Q4 using original filing vintages',()=>{
 const d=fixture(),original=d.financials[0].observations.slice(0,4);
 d.financials[0].observations=original.map(r=>({...r,filed:'2026-05-01'})).concat(d.financials[0].observations[4]);
 const audit={ticker:d.ticker,cik:d.cik,asOf,series:[{id:'revenue',tag:original[0].tag,unit:'USD',rows:original}]};
 const get=(input,vintage)=>p(buildIonqFinancialHistory(input,asOf,vintage).series.find(s=>s.id==='revenue'),'2024-12-31');
 assert.equal(get(d,null).value,null);
 assert.equal(get(d,audit).value,40);
 assert.equal(get(d,audit).sources[1].filed,'2024-11-01');
 d.financials[0].observations[3].value=61;
 assert.equal(get(d,audit).value,null);
});

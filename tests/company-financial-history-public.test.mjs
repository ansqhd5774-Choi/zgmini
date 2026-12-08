import test from 'node:test';
import assert from 'node:assert/strict';
import {projectCompanyHistory,parseCompanyHistory,projectIonqHistory} from '../lib/ionq-financial-history-public.mjs';
const asOf='2026-12-09';
const identity=(ticker,cik,exchange='NASDAQ')=>({status:'RESOLVED',ticker,cik,exchange,securityKey:exchange+'|'+ticker,issuerKey:'SEC:'+cik});
const adp=identity('ADP','0000008670'),adi=identity('ADI','0000006281');
const defs=[
 ['revenue','RevenueFromContractWithCustomerExcludingAssessedTax','USD','flow'],
 ['operatingIncome','OperatingIncomeLoss','USD','flow'],
 ['parentIncome','NetIncomeLoss','USD','flow'],
 ['consolidatedIncome','ProfitLoss','USD','flow'],
 ['basicEps','EarningsPerShareBasic','USD/shares','eps'],
 ['assets','Assets','USD','balance'],['liabilities','Liabilities','USD','balance'],
 ['parentEquity','StockholdersEquity','USD','balance'],
 ['cash','CashAndCashEquivalentsAtCarryingValue','USD','balance'],
 ['operatingCashFlow','NetCashProvidedByUsedInOperatingActivities','USD','cashflow'],
 ['coverShares','EntityCommonStockSharesOutstanding','shares','cover'],
 ['balanceShares','CommonStockSharesOutstanding','shares','balance']
];
const point=(start,end,value,form='10-Q')=>({start,end,value,method:'REPORTED',sources:[{start,end,value,form,filed:'2026-12-01',accession:'0000000001-26-000001'}]});
function candidate(id,start,end,quarterStart,quarterEnd){
 return {ticker:id.ticker,cik:id.cik,asOf,series:defs.map(([id,tag,unit,kind])=>({id,tag,unit,kind,quarterly:kind==='flow'||kind==='eps'||kind==='cashflow'?[point(quarterStart,quarterEnd,10)]:[],annual:kind==='flow'||kind==='eps'||kind==='cashflow'?[point(start,end,100,'10-K')]:[],cumulative:[],points:kind==='cover'||kind==='balance'?[point(null,quarterEnd,100)]:[]}))};
}
test('June fiscal year and canonical parse',()=>{
 const c=candidate(adp,'2025-07-01','2026-06-30','2026-07-01','2026-09-30'),opt={fiscalYearEnd:'0630'};
 const p=projectCompanyHistory(c,asOf,adp,opt);assert.ok(p);assert.deepEqual(parseCompanyHistory(p,asOf,adp,opt),p);
 assert.equal(projectCompanyHistory(c,asOf,adi,opt),null);
 assert.equal(projectCompanyHistory(c,asOf,adp,{fiscalYearEnd:'1231'}),null);
 assert.equal(parseCompanyHistory({...p,extra:true},asOf,adp,opt),null);
});
test('reported weekly boundaries and malformed periods',()=>{
 const c=candidate(adi,'2025-11-02','2026-10-31','2026-05-03','2026-08-01');
 const reportedPeriods=[{fiscalYear:2026,quarter:3,fyStart:'2025-11-02',quarterStart:'2026-05-03',end:'2026-08-01'},{fiscalYear:2026,quarter:4,fyStart:'2025-11-02',quarterStart:'2026-08-02',end:'2026-10-31'}];
 const opt={fiscalYearEnd:'1031',reportedPeriods};
 assert.ok(projectCompanyHistory(c,asOf,adi,opt));
 assert.equal(projectCompanyHistory(c,asOf,adi,{...opt,reportedPeriods:reportedPeriods.map(p=>({...p,fyStart:'2025-11-03'}))}),null);
 assert.equal(projectCompanyHistory(c,asOf,adi,{fiscalYearEnd:'1031'}),null);
});
test('wrong source and unsupported EPS subtraction rejected',()=>{
 const c=candidate(adp,'2025-07-01','2026-06-30','2026-07-01','2026-09-30'),opt={fiscalYearEnd:'0630'};
 c.series[0].quarterly[0].sources[0].value++;assert.equal(projectCompanyHistory(c,asOf,adp,opt),null);
});
test('legacy IONQ wrapper retains canonical output and anchor floor',()=>{
 const id=identity('IONQ','0001824920','NYSE'),c=candidate(id,'2025-01-01','2025-12-31','2026-07-01','2026-09-30');
 assert.ok(projectIonqHistory(c,asOf));assert.deepEqual(projectCompanyHistory(c,asOf,id,{fiscalYearEnd:'1231'}),projectIonqHistory(c,asOf));
 assert.equal(projectCompanyHistory(c,asOf,id,{fiscalYearEnd:'1231',anchorFloor:'2026-12-31'}),null);
});

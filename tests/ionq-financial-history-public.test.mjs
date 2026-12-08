import test from 'node:test';
import assert from 'node:assert/strict';
import {buildIonqHistoryFromFacts} from '../lib/ionq-financial-history-source.mjs';
import {IONQ_HISTORY_KEY,projectIonqHistory,parseIonqHistory,readIonqHistory} from '../lib/ionq-financial-history-public.mjs';
const asOf='2026-12-04',accn='0001193125-26-449829',now=Date.parse(asOf+'T12:00:00Z');
function fixture(){
 const gaap={},dei={};
 const put=(ns,tag,unit,rows)=>ns[tag]={units:{[unit]:rows}};
 const r=(val,start,end,filed='2026-11-05',form='10-Q')=>({val,start,end,filed,form,accn});
 for(const tag of ['RevenueFromContractWithCustomerExcludingAssessedTax','OperatingIncomeLoss','NetIncomeLoss','ProfitLoss','EarningsPerShareBasic','NetCashProvidedByUsedInOperatingActivities']){
  const ocf=tag==='NetCashProvidedByUsedInOperatingActivities',unit=tag==='EarningsPerShareBasic'?'USD/shares':'USD';
  put(gaap,tag,unit,[r(10,ocf?'2026-01-01':'2026-07-01','2026-09-30'),r(30,'2025-01-01','2025-12-31','2026-02-25','10-K'),...(ocf?[r(5,'2026-01-01','2026-03-31','2026-05-07')]:[])]);
 }
 for(const tag of ['Assets','Liabilities','StockholdersEquity','CashAndCashEquivalentsAtCarryingValue','CommonStockSharesOutstanding'])put(gaap,tag,tag==='CommonStockSharesOutstanding'?'shares':'USD',[r(100,undefined,'2026-09-30')]);
 put(dei,'EntityCommonStockSharesOutstanding','shares',[r(123,undefined,'2026-10-28')]);
 return buildIonqHistoryFromFacts({cik:1824920,facts:{'us-gaap':gaap,dei}},asOf);
}
test('history projection preserves periods and sources and removes private metadata',()=>{
 const f=fixture();f.rawPrice=999;f.series[0].privateMetadata='hidden';
 const body=projectIonqHistory(f,asOf);assert.ok(body);
 assert.equal(body.anchor.periodEnd,'2026-09-30');assert.equal(body.series.length,12);
 assert.equal(body.rawPrice,undefined);assert.equal(body.series[0].privateMetadata,undefined);
 assert.deepEqual(parseIonqHistory(body,asOf),body);
 const eps=body.series.find(s=>s.id==='basicEps');
 assert.equal(eps.quarterly.find(p=>p.end==='2025-12-31').value,null);
});
test('rejects wrong source value, noncanonical payload, invalid date and EPS subtraction',()=>{
 const f=fixture();const p=f.series[0].quarterly.find(p=>p.method==='REPORTED');p.sources[0].value++;
 assert.equal(projectIonqHistory(f,asOf),null);
 const g=fixture();g.asOf='2027-01-01';assert.equal(projectIonqHistory(g,asOf),null);
 const h=fixture(),e=h.series.find(s=>s.id==='basicEps').quarterly.find(p=>p.end==='2025-12-31');
 e.method='DERIVED_DIFFERENCE';e.value=1;e.sources=[{accession:accn,filed:'2026-02-25',form:'10-K',start:'2025-01-01',end:'2025-12-31',value:2},{accession:accn,filed:'2025-11-05',form:'10-Q',start:'2025-01-01',end:'2025-09-30',value:1}];
 assert.equal(projectIonqHistory(h,asOf),null);
 const body=projectIonqHistory(fixture(),asOf);assert.equal(parseIonqHistory({...body,extra:true},asOf),null);
});
test('history reader uses a fixed read-only key and no daily expiry',async()=>{
 const body=projectIonqHistory(fixture(),asOf);
 let calls=0;
 const db={prepare(sql){assert.match(sql,/^SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=\?$/);return {bind(key){assert.equal(key,IONQ_HISTORY_KEY);return {async first(){calls++;return {body:JSON.stringify(body),stored_at:now};}}}}}};
 assert.deepEqual(await readIonqHistory(db,now+30*86400000),body);
 assert.equal(await readIonqHistory(db,now-1),null);assert.equal(calls,2);
});

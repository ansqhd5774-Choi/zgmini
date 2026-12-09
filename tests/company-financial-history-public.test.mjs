import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCompanyHistoryFromFacts} from '../lib/ionq-financial-history-source.mjs';
import {projectCompanyHistory,parseCompanyHistory,projectIonqHistory,projectPublishedCompanyHistory,parsePublishedCompanyHistory,readCompanyHistory,readIonqHistory,companyHistoryNamespace} from '../lib/ionq-financial-history-public.mjs';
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

test('extractor emits opt-in actual weekly context, not fabricated quarter boundaries',()=>{
 const rows=[{start:'2025-10-26',end:'2026-10-31',val:100,filed:'2026-11-24',fy:2026,fp:'FY',form:'10-K',accn:'0000000001-26-000001'}];
 const doc={cik:6281,facts:{'us-gaap':{RevenueFromContractWithCustomerExcludingAssessedTax:{units:{USD:rows}}}}};
 const c=buildCompanyHistoryFromFacts(doc,asOf,adi,{fiscalYearEnd:'1031',includePeriodContext:true});
 assert.deepEqual(c.periodContext.reportedPeriods,[{fiscalYear:2026,quarter:4,fyStart:'2025-10-26',quarterStart:null,end:'2026-10-31'}]);
 const publicBody=projectCompanyHistory(c,asOf,adi,c.periodContext);
 assert.ok(publicBody);assert.equal(publicBody.periodContext,undefined);
 assert.equal(publicBody.series[0].quarterly.length,0);
 assert.equal(publicBody.series[0].annual[0].value,100);
 assert.equal(buildCompanyHistoryFromFacts(doc,asOf,adi,{fiscalYearEnd:'1031'}).periodContext,undefined);
 c.series[0].quarterly.push(point(null,'2026-10-31',100));
 assert.equal(projectCompanyHistory(c,asOf,adi,c.periodContext),null);
});
test('derived difference checks actual previous quarter and arithmetic',()=>{
 const c=candidate(adp,'2025-07-01','2026-06-30','2026-07-01','2026-09-30'),opt={fiscalYearEnd:'0630'};
 const s=c.series.find(s=>s.id==='operatingCashFlow');
 s.quarterly.push({start:'2026-04-01',end:'2026-06-30',value:40,method:'DERIVED_DIFFERENCE',sources:[point('2025-07-01','2026-06-30',100,'10-K').sources[0],point('2025-07-01','2026-03-31',60).sources[0]]});
 s.quarterly.sort((a,b)=>a.end.localeCompare(b.end));
 assert.ok(projectCompanyHistory(c,asOf,adp,opt));
 s.quarterly[0].value=41;assert.equal(projectCompanyHistory(c,asOf,adp,opt),null);
});

const now=Date.parse(asOf+'T12:00:00Z');
function dbFor(rows,keys){
 return {prepare(sql){assert.equal(sql,'SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?');return {bind(key){keys.push(key);return {async first(){return rows.get(key)??null;}}}}}};
}
test('published fiscal context is bounded and canonical; no local fields exposed',()=>{
 const c=candidate(adi,'2025-11-02','2026-10-31','2026-05-03','2026-08-01');
 const reportedPeriods=[{fiscalYear:2026,quarter:4,fyStart:'2025-11-02',quarterStart:'2026-08-02',end:'2026-10-31',private:'omit'},{fiscalYear:2026,quarter:3,fyStart:'2025-11-02',quarterStart:'2026-05-03',end:'2026-08-01'}];
 const p=projectPublishedCompanyHistory(c,asOf,adi,{fiscalYearEnd:'1031',reportedPeriods});
 assert.ok(p);assert.equal(p.reportedPeriods[0].quarter,3);assert.equal(p.reportedPeriods[1].private,undefined);
 assert.deepEqual(parsePublishedCompanyHistory(p,asOf,adi),p);
 assert.equal(parsePublishedCompanyHistory({...p,private:'x'},asOf,adi),null);
 assert.equal(parsePublishedCompanyHistory({...p,reportedPeriods:null},asOf,adi),null);
 assert.equal(parsePublishedCompanyHistory(p,asOf,adp),null);
});
test('common reader uses exact company key and returns null for unpublished or wrong issuer',async()=>{
 const c=candidate(adp,'2025-07-01','2026-06-30','2026-07-01','2026-09-30');
 const p=projectPublishedCompanyHistory(c,asOf,adp,{fiscalYearEnd:'0630'});
 const ka=companyHistoryNamespace(adp).key,kb=companyHistoryNamespace(adi).key,rows=new Map([[ka,{body:JSON.stringify(p),stored_at:now}]]),keys=[];
 const db=dbFor(rows,keys);
 assert.deepEqual(await readCompanyHistory(db,adp,now),p);
 assert.equal(await readCompanyHistory(db,adi,now),null);
 rows.set(kb,rows.get(ka));assert.equal(await readCompanyHistory(db,adi,now),null);
 assert.equal(await readCompanyHistory(db,{...adp,securityKey:'bad'},now),null);
 assert.deepEqual(keys,[ka,kb,kb]);
});
test('read rejects invalid stored timestamp or malformed body, without daily expiry',async()=>{
 const c=candidate(adp,'2025-07-01','2026-06-30','2026-07-01','2026-09-30'),p=projectPublishedCompanyHistory(c,asOf,adp,{fiscalYearEnd:'0630'}),key=companyHistoryNamespace(adp).key;
 const rows=new Map([[key,{body:JSON.stringify(p),stored_at:now}]]),db=dbFor(rows,[]);
 assert.deepEqual(await readCompanyHistory(db,adp,now+30*86400000),p);
 assert.equal(await readCompanyHistory(db,adp,now-1),null);
 rows.set(key,{body:'invalid',stored_at:now});assert.equal(await readCompanyHistory(db,adp,now),null);
 assert.equal(await readCompanyHistory({prepare(){throw Error('unavailable')}},adp,now),null);
});
test('legacy read wrapper remains byte-compatible with common reader',async()=>{
 const id=identity('IONQ','0001824920','NYSE'),c=candidate(id,'2025-01-01','2025-12-31','2026-07-01','2026-09-30');
 const p=projectPublishedCompanyHistory(c,asOf,id,{fiscalYearEnd:'1231'});
 assert.deepEqual(p,projectIonqHistory(c,asOf));
 const key=companyHistoryNamespace(id).key,keys=[],db=dbFor(new Map([[key,{body:JSON.stringify(p),stored_at:now}]]),keys);
 assert.deepEqual(await readIonqHistory(db,now),p);assert.deepEqual(await readCompanyHistory(db,id,now),p);assert.deepEqual(keys,[key,key]);
});

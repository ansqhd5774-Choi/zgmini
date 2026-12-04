import test from 'node:test';
import assert from 'node:assert/strict';
import {buildIonqFilingCandidate} from '../scripts/research/ionq-filing-candidate.mjs';
const cik=1824920,accn='0001193125-26-449829',filed='2026-11-05',end='2026-09-30',start='2026-07-01';
const row=(val,extra={})=>({val,start,end,filed,accn,form:'10-Q',...extra});
const balance=val=>row(val,{start:undefined});
function fixture(){
 const gaap={};
 function put(tag,unit,rows){gaap[tag]={units:{[unit]:rows}}}
 put('RevenueFromContractWithCustomerExcludingAssessedTax','USD',[row(173831000),row(318549000,{start:'2026-01-01'}),row(999,{start:'2025-07-01',end:'2025-09-30'})]);
 put('OperatingIncomeLoss','USD',[row(-433075000)]);
 put('NetIncomeLoss','USD',[row(563957000)]);
 put('ProfitLoss','USD',[row(563114000)]);
 put('EarningsPerShareBasic','USD/shares',[row(1.42)]);
 for(const [tag,v] of Object.entries({Assets:7852952000,Liabilities:2828513000,StockholdersEquity:4990373000,StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest:5024439000,CashAndCashEquivalentsAtCarryingValue:209454000}))put(tag,'USD',[balance(v)]);
 put('NetCashProvidedByUsedInOperatingActivities','USD',[row(-570318000,{start:'2026-01-01'})]);
 return {cik,facts:{'us-gaap':gaap,dei:{EntityCommonStockSharesOutstanding:{units:{shares:[row(432462651,{start:undefined,end:'2026-10-28'})]}}}}};
}
test('selects IONQ single accession, matching duration, balance and cover dates',()=>{
 const c=buildIonqFilingCandidate(fixture(),'2026-12-04');
 assert.equal(c.status,'CANDIDATE');assert.equal(c.availableFields,12);
 assert.equal(c.accession,accn);assert.equal(c.fields.find(x=>x.id==='revenue').value,173831000);
 assert.equal(c.fields.find(x=>x.id==='operatingCashFlow').start,'2026-01-01');
 assert.equal(c.fields.find(x=>x.id==='shares').end,'2026-10-28');
 assert.equal(c.publicationAllowed,false);
});
test('does not substitute another accession or fabricate missing facts',()=>{
 const d=fixture();d.facts['us-gaap'].ProfitLoss.units.USD[0].accn='0001193125-26-000001';
 const c=buildIonqFilingCandidate(d,'2026-12-04');
 assert.equal(c.status,'PARTIAL');assert.equal(c.availableFields,11);
 assert.equal(c.fields.find(x=>x.id==='consolidatedIncome').value,null);
});
test('rejects incorrect issuer and excludes filings after as-of',()=>{
 assert.throws(()=>buildIonqFilingCandidate({...fixture(),cik:123},'2026-12-04'),/IONQ_IDENTITY_INVALID/);
 assert.equal(buildIonqFilingCandidate(fixture(),'2026-10-01').status,'MISSING');
});
test('conflicting duplicate fact is not selected',()=>{
 const d=fixture();d.facts['us-gaap'].Assets.units.USD.push(balance(1));
 assert.equal(buildIonqFilingCandidate(d,'2026-12-04').fields.find(x=>x.id==='assets').available,0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {classifySic,verifiedValuation,acceptanceIndex,marketInputs,selectResearchSample} from '../scripts/research/company-analysis-v4-readonly.mjs';
const asOf='2026-12-27T00:00:00Z',cik='0000000001',symbol='TEST';
const evidence={cik,symbol,date:'2026-12-24',shareDate:'2026-12-24',acceptance_at:'2026-12-24T20:00:00Z',priceBasis:'UNADJUSTED',shareBasis:'ACTUAL_OUTSTANDING',verified:true,price:10,shares:100,debt:200,cash:100};
test('SIC classification',()=>{assert.deepEqual(classifySic('3571'),{profile:'GENERAL',sector:'35'});assert.equal(classifySic('6021').profile,'EXCLUDED');assert.equal(classifySic(null).profile,'UNKNOWN');});
test('valuation requires matching authenticated evidence',()=>{assert.deepEqual(verifiedValuation(evidence,cik,symbol,asOf),{market_cap:1000,ev:1100});for(const patch of [{verified:false},{shareDate:'2026-12-23'},{priceBasis:'SPLIT_ADJUSTED'},{acceptance_at:'2027-01-01T00:00:00Z'},{symbol:'OTHER'}])assert.deepEqual(verifiedValuation({...evidence,...patch},cik,symbol,asOf),{market_cap:null,ev:null});});
test('missing debt never becomes zero',()=>assert.equal(verifiedValuation({...evidence,debt:null},cik,symbol,asOf).ev,null));
test('missing acceptance timezone rejected',()=>assert.equal(acceptanceIndex({filings:{recent:{accessionNumber:['0000000001-26-000001'],acceptanceDateTime:['2026-12-24T12:00:00'],form:['10-K'],filingDate:['2026-12-24']}}}).size,0));
test('market insufficient and duplicate dates fail closed',()=>{assert.equal(marketInputs([]).volatility,null);assert.throws(()=>marketInputs([{date:'2026-12-24',close:1},{date:'2026-12-24',close:2}]));});
test('ambiguous issuer excluded from sample',()=>assert.equal(selectResearchSample([{cik,ticker:'A'},{cik,ticker:'B'}]).length,0));

import {actualShareObservations} from '../scripts/research/company-analysis-v4-readonly.mjs';
test('actual shares require PIT accession and reject diluted averages',()=>{
 const accn='0000000001-26-000001',row={accn,form:'10-K',filed:'2026-12-24',end:'2026-12-23',val:100};
 const submissions={cik:1,filings:{recent:{accessionNumber:[accn],acceptanceDateTime:['2026-12-24T20:00:00Z'],form:['10-K'],filingDate:['2026-12-24']}}};
 const doc={cik:1,facts:{dei:{EntityCommonStockSharesOutstanding:{units:{shares:[row]}}},'us-gaap':{WeightedAverageNumberOfDilutedSharesOutstanding:{units:{shares:[{...row,val:999}]}}}}};
 assert.equal(actualShareObservations(doc,submissions,cik,asOf)[0].shares,100);
 assert.equal(actualShareObservations(doc,submissions,cik,'2026-12-24T19:00:00Z').length,0);
 doc.facts['us-gaap'].CommonStockSharesOutstanding={units:{shares:[{...row,val:101}]}};
 assert.equal(actualShareObservations(doc,submissions,cik,asOf).length,0);
});
test('foreign annual forms exclude general peer membership',()=>{
 for(const form of ['20-F','40-F','20-F/A','40-F/A'])assert.equal(classifySic('3571',{filings:{recent:{form:[form]}}}).profile,'EXCLUDED');
});

import {publicSnapshot} from '../lib/company-analysis-v4/public-guard.mjs';
test('missing valuation and private fields cannot leak into public snapshot',()=>{
 const out=publicSnapshot({status:'PARTIAL',risk:{grade:'Normal'},axes:{V:null},rawValues:{market_cap:123456,ev:789},metricScores:{V01:99},baseScore:88},{cik,as_of_date:'2026-12-27'},{revenue:100,market_cap:123456,ev:789,close:10});
 assert.equal(out.axis_v,null);
 assert.deepEqual(JSON.parse(out.sec_public_facts_json),{revenue:100});
 for(const key of ['rawValues','metricScores','baseScore','market_cap','ev','close'])assert.equal(Object.hasOwn(out,key),false);
});

import {convertCompanyFacts} from '../scripts/research/company-analysis-v4-readonly.mjs';
test('debt components require identical accession and period',()=>{
 const accn='0000000001-26-000001',row={accn,form:'10-K',filed:'2026-12-24',end:'2026-12-23',val:100};
 const submissions={cik:1,filings:{recent:{accessionNumber:[accn],acceptanceDateTime:['2026-12-24T20:00:00Z'],form:['10-K'],filingDate:['2026-12-24']}}};
 const gaap={DebtCurrent:{units:{USD:[row]}},LongTermDebtNoncurrent:{units:{USD:[{...row,val:200}]}}};
 const doc={cik:1,facts:{'us-gaap':gaap}};
 const debt=()=>convertCompanyFacts(doc,submissions,cik,asOf).filter(f=>f.metric_key==='total_debt');
 assert.equal(debt()[0].value_num,300);
 gaap.LongTermDebtNoncurrent.units.USD[0].end='2026-12-22';
 assert.equal(debt().length,0);
 gaap.DebtCurrentAndNoncurrent={units:{USD:[{...row,val:400}]}};
 assert.equal(debt()[0].value_num,400);
});

test('sector sample is deterministic, balanced and excludes ambiguous issuers',()=>{
 const securities=Array.from({length:60},(_,i)=>({cik:String(i+1).padStart(10,'0'),ticker:'T'+i,sector:['20','35','73'][i%3]}));
 const ambiguous={cik:'0000000099',ticker:'X',sector:'20'};
 securities.push(ambiguous,{...ambiguous,ticker:'Y'},{cik:'0000000098',ticker:'Z',sector:null});
 const pick=items=>selectResearchSample(items,s=>s.sector);
 const sample=pick(securities);
 assert.equal(sample.length,30);
 assert.equal(new Set(sample.map(s=>s.cik)).size,30);
 for(const sector of ['20','35','73'])assert.equal(sample.filter(s=>s.sector===sector).length,10);
 assert.deepEqual(sample,pick([...securities].reverse()));
 assert.ok(sample.every(s=>s.cik!==ambiguous.cik&&s.sector));
});

import {cashAxisDiagnostic} from '../scripts/research/company-analysis-v4-readonly.mjs';
test('cash diagnostic distinguishes missing, zero and nonpositive inputs without leaking into public snapshot',()=>{
 const row={cik,axes:{C:null},status:'PARTIAL',risk:{grade:'Normal'}};
 const f={sector:'35',profile:'GENERAL',operating_income:0,income_tax:0,pretax_income:0,avg_invested_capital:-1,total_debt:null,stockholders_equity:10,cash:0};
 const d=cashAxisDiagnostic(row,f);
 assert.equal(d.cashAxisMissing,true);assert.deepEqual(d.missingInputs,['total_debt']);assert.equal(d.nonpositiveCapital,true);assert.equal(d.sector,'35');
 const ready=cashAxisDiagnostic({...row,axes:{C:0}},{...f,total_debt:0,avg_invested_capital:10});
 assert.equal(ready.cashAxisMissing,false);assert.deepEqual(ready.missingInputs,[]);assert.equal(ready.nonpositiveCapital,false);
 const out=publicSnapshot({...row,diagnostics:d},{cik,as_of_date:'2026-12-27'},{...f,diagnostics:d});
 assert.equal(Object.hasOwn(out,'diagnostics'),false);assert.equal(Object.hasOwn(JSON.parse(out.sec_public_facts_json),'diagnostics'),false);
});

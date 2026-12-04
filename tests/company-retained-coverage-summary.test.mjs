import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeStoredCoverage} from '../scripts/research/company-retained-coverage-summary.mjs';
const fields=['revenue','netIncome','operatingIncome','assets','liabilities','equity','cash','operatingCashFlow','eps','shares'];
const fixture=()=>({scope:'STORED_SUBMISSIONS_REPORTED_NASDAQ_NYSE_NYSE_AMERICAN_NOT_OFFICIAL_LISTED_UNIVERSE',operationalWrites:0,providerCalls:0,publicationAllowed:false,stockObservationDate:'2026-12-02',coverage:{scope:'USER_SELECTED_SECURITY_UNIVERSE',asOf:'2026-12-03',uniqueMatchedIssuers:3,total:{securities:4,priceAvailable:3,priceMissing:1,priceAmbiguous:0,priceInvalid:0,cikMatched:4,cikMissing:0,cikAmbiguous:0,cikExchangeMismatch:0,factsAvailable:3,factsMissing:1,factsInvalid:0,fields:Object.fromEntries(fields.map(k=>[k,3])),recentFields:Object.fromEntries(fields.map(k=>[k,2]))}}});
test('retained coverage ratios use securities not unique issuers or archive size',()=>{
 const r=summarizeStoredCoverage(fixture());assert.equal(r.metrics.length,10);assert.equal(r.population[0].pricePct,75);assert.equal(r.metrics[0].historicalPct,75);assert.equal(r.metrics[0].recentPct,50);assert.equal(r.metrics[0].missingRecent,2);assert.equal(r.publicationAllowed,false);
});
test('reject scope and inconsistent counts',()=>{
 const x=fixture();x.coverage.total.recentFields.revenue=4;assert.throws(()=>summarizeStoredCoverage(x),/FIELD_COUNTS_INVALID/);
 const y=fixture();y.coverage.total.factsMissing=2;assert.throws(()=>summarizeStoredCoverage(y),/COVERAGE_ACCOUNTING_INVALID/);
 const z=fixture();z.scope='ALL';assert.throws(()=>summarizeStoredCoverage(z),/PRIOR_SCOPE_INVALID/);
});

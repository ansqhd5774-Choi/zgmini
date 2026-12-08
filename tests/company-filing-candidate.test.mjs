import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCompanyFilingCandidate,buildIonqFilingCandidate,readCompanyFilingCandidate} from '../lib/ionq-filing-candidate.mjs';
import {fiscalCalendar,identifySubmissionFiscalCalendar} from '../lib/company-fiscal-calendar.mjs';
import {createCompanyIdentityResolver} from '../lib/company-security-identity.mjs';
const asOf='2026-12-08',options={fiscalYearEnd:'1231'};
const resolver=createCompanyIdentityResolver({fields:['cik','ticker','exchange'],data:[[1824920,'IONQ','NYSE'],[1652044,'GOOG','NASDAQ']]},{asOf});
const ionq=resolver.resolve({ticker:'IONQ',exchange:'NYSE'}),goog=resolver.resolve({ticker:'GOOG',exchange:'NASDAQ'});
const row={start:'2026-07-01',end:'2026-09-30',filed:'2026-11-05',form:'10-Q',accn:'0001824920-26-000001',val:100};
function doc(cik,amount=100){return {cik,facts:{'us-gaap':{RevenueFromContractWithCustomerExcludingAssessedTax:{units:{USD:[{...row,val:amount}]}},Assets:{units:{USD:[{end:row.end,filed:row.filed,form:row.form,accn:row.accn,val:500}]}}}}};}
const value=(out,id)=>out.fields.find(x=>x.id===id).value;
test('legacy IONQ and shared result match including missing slots',()=>{const d=doc(1824920),out=buildCompanyFilingCandidate(d,asOf,ionq,options);assert.deepEqual(out,buildIonqFilingCandidate(d,asOf));assert.equal(out.fields.length,12);assert.equal(out.availableFields,2);assert.equal(value(out,'revenue'),100);assert.equal(value(out,'assets'),500);assert.equal(value(out,'basicEps'),null);assert.equal(out.publicationAllowed,false);});
test('different issuer values and SEC path isolated',()=>{const d=doc(1652044,200);d.facts['us-gaap'].RevenueFromContractWithCustomerExcludingAssessedTax.units.USD[0].accn='0001652044-26-000001';const a=buildCompanyFilingCandidate(d,asOf,goog,options);assert.equal(a.ticker,'GOOG');assert.equal(a.cik,'0001652044');assert.equal(value(a,'revenue'),200);assert.equal(a.source,'https://www.sec.gov/Archives/edgar/data/1652044/000165204426000001/0001652044-26-000001-index.htm');assert.throws(()=>buildCompanyFilingCandidate(d,asOf,ionq,options),/COMPANY_FACTS_IDENTITY_INVALID/);});
test('missing and unsupported fiscal period fail closed',()=>{assert.equal(buildCompanyFilingCandidate(null,asOf,ionq,options).status,'MISSING');for(const o of [{},{fiscalYearEnd:'0931'}]){assert.equal(buildCompanyFilingCandidate(doc(1824920),asOf,ionq,o).status,'UNSUPPORTED_FISCAL_CALENDAR');assert.equal(readCompanyFilingCandidate('not-opened',asOf,ionq,o).status,'UNSUPPORTED_FISCAL_CALENDAR');}});
test('invalid identity and invalid asOf rejected',()=>{assert.throws(()=>buildCompanyFilingCandidate(doc(1824920),asOf,{...ionq,issuerKey:'SEC:wrong'},options),/COMPANY_IDENTITY_INVALID/);assert.throws(()=>buildCompanyFilingCandidate(doc(1824920),'2026-02-31',ionq,options),/INVALID_AS_OF/);assert.throws(()=>buildIonqFilingCandidate(doc(1),asOf),/IONQ_IDENTITY_INVALID/);});
test('future and conflicting filings not used',()=>{const d=doc(1824920);const rows=d.facts['us-gaap'].RevenueFromContractWithCustomerExcludingAssessedTax.units.USD;rows.push({...row,filed:'2027-01-01',val:999});assert.equal(value(buildCompanyFilingCandidate(d,asOf,ionq,options),'revenue'),100);rows.push({...row,val:101});assert.equal(value(buildCompanyFilingCandidate(d,asOf,ionq,options),'revenue'),null);});

test('fixed quarter boundaries across calendar years',()=>{
 for(const [fye,end,quarter,fyStart,quarterStart,fiscalYear] of [
 ['1231','2026-09-30',3,'2026-01-01','2026-07-01',2026],
 ['0930','2025-12-31',1,'2025-10-01','2025-10-01',2026],
 ['0630','2026-03-31',3,'2025-07-01','2026-01-01',2026],
 ['0331','2026-03-31',4,'2025-04-01','2026-01-01',2026],
 ['0831','2024-02-29',2,'2023-09-01','2023-12-01',2024]
 ])assert.deepEqual(fiscalCalendar(fye).period(end),{quarter,fyStart,quarterStart,end,fiscalYear});
 assert.equal(fiscalCalendar('0930').period('2026-09-26'),null);
 assert.equal(fiscalCalendar('0931'),null);
});
test('September fiscal year uses October YTD not calendar YTD',()=>{
 const d=doc(1824920),g=d.facts['us-gaap'];
 const q={...row,start:'2026-01-01',end:'2026-03-31',filed:'2026-05-05'};
 g.RevenueFromContractWithCustomerExcludingAssessedTax.units.USD=[q];
 g.NetCashProvidedByUsedInOperatingActivities={units:{USD:[{...q,start:'2025-10-01',val:42},{...q,val:999}]}};
 const a=buildCompanyFilingCandidate(d,asOf,ionq,{fiscalYearEnd:'0930'});
 assert.equal(a.periodEnd,q.end);assert.equal(value(a,'operatingCashFlow'),42);
 const annual={...q,start:'2025-10-01',end:'2026-09-30',filed:'2026-11-05',form:'10-K',val:400};
 g.RevenueFromContractWithCustomerExcludingAssessedTax.units.USD.push(annual);
 assert.equal(value(buildCompanyFilingCandidate(d,asOf,ionq,{fiscalYearEnd:'0930'}),'revenue'),400);
});
test('submission calendar requires matching issuer and observed date',()=>{
 const dates={observedDate:'2026-12-07',asOf};
 assert.equal(identifySubmissionFiscalCalendar({cik:1824920,fiscalYearEnd:'0930'},ionq,dates).fiscalYearEnd,'0930');
 assert.throws(()=>identifySubmissionFiscalCalendar({cik:1,fiscalYearEnd:'0930'},ionq,dates),/SUBMISSION_CIK_MISMATCH/);
 assert.throws(()=>identifySubmissionFiscalCalendar({cik:1824920,fiscalYearEnd:'0930'},ionq,{...dates,observedDate:'2026-12-09'}),/FISCAL_METADATA_DATE_INVALID/);
 assert.equal(identifySubmissionFiscalCalendar(null,ionq,dates).status,'MISSING_FISCAL_METADATA');
});

test('reported 52-week annual period uses actual fiscal start',()=>{
 const d=doc(1824920),g=d.facts['us-gaap'];
 const annual={...row,start:'2025-11-02',end:'2026-10-31',filed:'2026-11-24',form:'10-K',fy:2026,fp:'FY',val:400};
 g.RevenueFromContractWithCustomerExcludingAssessedTax.units.USD=[annual];
 g.NetCashProvidedByUsedInOperatingActivities={units:{USD:[{...annual,val:42}]}};
 const a=buildCompanyFilingCandidate(d,asOf,ionq,{fiscalYearEnd:'1031'});
 assert.equal(a.periodEnd,annual.end);assert.equal(value(a,'revenue'),400);assert.equal(value(a,'operatingCashFlow'),42);
});
test('reported week quarter uses same-filing cumulative start and rejects comparatives',()=>{
 const d=doc(1824920),g=d.facts['us-gaap'];
 const q={...row,start:'2026-05-03',end:'2026-08-01',filed:'2026-08-19',fy:2026,fp:'Q3'};
 const ytd={...q,start:'2025-11-02',val:300};
 g.RevenueFromContractWithCustomerExcludingAssessedTax.units.USD=[q,ytd,{...q,start:'2025-05-04',end:'2025-08-02',val:999}];
 g.NetCashProvidedByUsedInOperatingActivities={units:{USD:[{...ytd,val:42}]}};
 const a=buildCompanyFilingCandidate(d,asOf,ionq,{fiscalYearEnd:'1031'});
 assert.equal(a.periodEnd,q.end);assert.equal(value(a,'revenue'),100);assert.equal(value(a,'operatingCashFlow'),42);
 g.RevenueFromContractWithCustomerExcludingAssessedTax.units.USD=[q];assert.equal(buildCompanyFilingCandidate(d,asOf,ionq,{fiscalYearEnd:'1031'}).status,'MISSING');
});
test('reported 53-week annual period is accepted',()=>{
 const d=doc(1824920),g=d.facts['us-gaap'];
 g.RevenueFromContractWithCustomerExcludingAssessedTax.units.USD=[{...row,start:'2025-10-26',end:'2026-10-31',filed:'2026-11-24',form:'10-K',fy:2026,fp:'FY'}];
 assert.equal(buildCompanyFilingCandidate(d,asOf,ionq,{fiscalYearEnd:'1031'}).periodEnd,'2026-10-31');
});

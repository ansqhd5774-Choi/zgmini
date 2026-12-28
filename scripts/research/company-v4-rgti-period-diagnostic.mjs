// #2782 independent read-only SEC diagnostic. No network, D1 writes or provider calls.
import fs from 'node:fs';
import path from 'node:path';
import {withCompanyFactsArchive} from '../../lib/company-facts-archive-readonly.mjs';
import {readStoredSubmission,extractFinancialPeriods} from './company-v4-targeted.mjs';
import {acceptanceIndex} from './company-analysis-v4-readonly.mjs';
const TAGS=['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet'];
const req=['Q','Y'];
export function diagnoseRgtiFinancialPeriods(mpBase,asOf='2026-12-28'){
 if(typeof mpBase!=='string'||!mpBase||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(asOf))throw Error('V4_DIAGNOSTIC_INPUT_INVALID');
 const cik='0001838359',incoming=path.join(mpBase,'manual-input','e1-r5','incoming');
 const submissions=readStoredSubmission(incoming,cik,'RGTI');
 const companyfacts=withCompanyFactsArchive(path.join(incoming,'companyfacts.zip'),read=>read(cik));
 if(!companyfacts)throw Error('V4_COMPANYFACTS_MISSING');
 const index=acceptanceIndex(submissions);
 const candidate=new Map(),rejections={noMatchingAccession:0,formOrFiledMismatch:0,futureFiling:0,invalidPeriodOrValue:0,outsideDuration:0,accepted:0};
 for(const tag of TAGS)for(const r of companyfacts.facts?.['us-gaap']?.[tag]?.units?.USD??[]){
  const meta=index.get(r.accn);
  if(!meta){rejections.noMatchingAccession++;continue;}
  if(meta.form_type!==r.form||meta.filed!==r.filed){rejections.formOrFiledMismatch++;continue;}
  if(r.filed>asOf){rejections.futureFiling++;continue;}
  if(!r.start||!r.end||r.start>r.end||r.end>r.filed||!Number.isFinite(r.val)){rejections.invalidPeriodOrValue++;continue;}
  const days=Math.round((Date.parse(r.end)-Date.parse(r.start))/86400000)+1;
  const kind=days>=70&&days<=110?'Q':days>=350&&days<=380?'Y':null;
  if(!kind){rejections.outsideDuration++;continue;}
  rejections.accepted++;
  const key=kind+'|'+r.end;
  const bucket=candidate.get(key)??{kind,end:r.end,filingCount:0,tags:new Set(),starts:new Set(),accessions:new Set()};
  bucket.filingCount++;bucket.tags.add(tag);bucket.starts.add(r.start);bucket.accessions.add(r.accn);candidate.set(key,bucket);
 }
 const actual=extractFinancialPeriods(companyfacts,submissions,cik,asOf);
 const publicBuckets=req.map(kind=>{
  const delivered=actual.filter(x=>x.period_kind===kind).map(x=>x.period_end);
  const eligible=[...candidate.values()].filter(x=>x.kind===kind).sort((a,b)=>b.end.localeCompare(a.end)).map(x=>x.end);
  return {kind,delivered,eligible,eligibleButNotDelivered:eligible.filter(end=>!delivered.includes(end)).slice(0,12),count:delivered.length,limit:kind==='Q'?8:4};
 });
 const recent=submissions.filings?.recent??{};
 const form4={recentFilings:0,eligibleXml:0,missingPrimaryXml:0};
 const windowStart=new Date(Date.parse(asOf)-105*86400000).toISOString().slice(0,10);
 for(let i=0;i<(recent.accessionNumber?.length??0);i++){
  const form=recent.form?.[i],filed=recent.filingDate?.[i];
  if(!['4','4/A'].includes(form)||!filed||filed>asOf||filed<windowStart)continue;
  form4.recentFilings++;
  if(String(recent.primaryDocument?.[i]??'').endsWith('.xml'))form4.eligibleXml++;else form4.missingPrimaryXml++;
 }
 return {symbol:'RGTI',cik,asOf,periods:publicBuckets,rejections,form4,storedOnlyForm4Status:'MISSING',publicationAllowed:false,operationalWrites:0};
}

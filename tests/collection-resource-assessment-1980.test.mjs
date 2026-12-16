import test from 'node:test';
import assert from 'node:assert/strict';
import {assessFedResource as fed,assessSecResource as sec,safeResourceAssessment as safe} from '../lib/collection-resource-assessment.mjs';

const frame={frame:'CY2026Q2',priorFrame:'CY2025Q2',end:'2026-06-30'},retrievedAt='2026-12-04T19:02:33.000Z';
const tag='RevenueFromContractWithCustomerExcludingAssessedTax',tags=[tag,'Revenues','SalesRevenueNet'];
const receipts=tags.flatMap(tag=>[{kind:'revenueCurrent',tag,frame:frame.frame,status:tag==='SalesRevenueNet'?404:200},{kind:'revenuePrior',tag,frame:frame.priorFrame,status:tag==='SalesRevenueNet'?404:200}]).concat([{kind:'epsCurrent',tag:'EarningsPerShareDiluted',frame:frame.frame,status:200},{kind:'epsPrior',tag:'EarningsPerShareDiluted',frame:frame.priorFrame,status:200},{kind:'opCurrent',tag:'OperatingIncomeLoss',frame:frame.frame,status:200}]);
function makeRows(){return Array.from({length:500},(_,i)=>{
 const cik=String(i+1).padStart(10,'0'),current={end:frame.end,accn:'fixture-current'},prior={end:'2025-06-30',accn:'fixture-prior'};
 const provenance={epsGrowth:{tag:'EarningsPerShareDiluted',currentFrame:frame.frame,priorFrame:frame.priorFrame,current,prior},revenueGrowth:{tag,currentFrame:frame.frame,priorFrame:frame.priorFrame,current,prior},operatingMargin:{revenueTag:tag,operatingTag:'OperatingIncomeLoss',currentFrame:frame.frame,operating:current,revenue:current}};
 return {cik,epsGrowth:i<420?0.1:null,revenueGrowth:i<409?0.2:null,operatingMargin:i<319?0.3:null,provenance};
});}
function facts(rows){return rows.flatMap(r=>['epsGrowth','revenueGrowth','operatingMargin'].filter(k=>Number.isFinite(r[k])).map(metric=>({cik:r.cik,metric,value:r[metric],retrieved_at:retrievedAt,period_end:frame.end,frame:frame.frame,prior_frame:frame.priorFrame,provenance_json:JSON.stringify(r.provenance[metric])})));}
function secInput(){const issuerRows=makeRows();return {frame,receipts,issuerRows,retrievedAt,facts:facts(issuerRows)};}
function fedInput(){return {currentMonth:'2026-12',attempts:[{month:'2026-12',status:200,inputVerified:true,eventCount:64},{month:'2027-01',status:404},{month:'2027-02',status:404}],outputVerified:true,source:{status:'READY',coveredMonths:['2026-12'],missingMonths:['2027-01','2027-02']}};}
const good='OPTIONAL_UNAVAILABLE',bad='UNVERIFIED';
const cases=[
 ['FED optional 404',()=>assert.equal(fed(fedInput()).resource,good)],
 ['FED raw 404 preserved',()=>assert.equal(fed(fedInput()).raw.failed,2)],
 ['FED invalid month',()=>assert.equal(fed({...fedInput(),currentMonth:'2026-13'}),null)],
 ['FED output unverified',()=>assert.equal(fed({...fedInput(),outputVerified:false}).resource,bad)],
 ['FED input unverified',()=>{const x=fedInput();x.attempts[0].inputVerified=false;assert.equal(fed(x).resource,bad);}],
 ['FED current 404',()=>{const x=fedInput();x.attempts[0].status=404;assert.equal(fed(x).resource,bad);}],
 ['FED future 503',()=>{const x=fedInput();x.attempts[2].status=503;assert.equal(fed(x).resource,bad);}],
 ['FED wrong horizon',()=>{const x=fedInput();x.attempts[2].month='2027-03';assert.equal(fed(x),null);}],
 ['FED covered and missing contradiction',()=>{const x=fedInput();x.source.coveredMonths.push('2027-01');assert.equal(fed(x).resource,bad);}],
 ['FED exact missing set',()=>{const x=fedInput();x.source.missingMonths.push('2027-03');assert.equal(fed(x).resource,bad);}],
 ['SEC same-run counts',()=>{const x=sec(secInput());assert.equal(x.resource,good);assert.deepEqual(x.verified,{frame:'CY2026Q2',priorFrame:'CY2025Q2',missingFrames:['CY2026Q2','CY2025Q2'],issuerCount:500,epsCount:420,revenueCount:409,marginCount:319,optional404:2});}],
 ['SEC single optional 404 maps only the failed frame',()=>{
  const x=secInput();
  x.receipts=x.receipts.map(r=>r.tag==='SalesRevenueNet'&&r.frame===frame.priorFrame?{...r,status:200}:r);
  const v=safe(sec(x));
  assert.equal(v.verified.optional404,1);
  assert.deepEqual(v.optionalUnavailableRoutes,[{host:'data.sec.gov',id:'9e7444da6de02dc7a20566f6b49e9232'}]);
 }],
 ['SEC raw 404 preserved',()=>assert.equal(sec(secInput()).raw.failed,2)],
 ['SEC duplicate receipt',()=>{const x=secInput();x.receipts=[...receipts.slice(0,8),receipts[0]];assert.equal(sec(x),null);}],
 ['SEC malformed prior frame',()=>assert.equal(sec({...secInput(),frame:{...frame,priorFrame:'CY2025Q1'}}),null)],
 ['SEC required 503',()=>{const x=secInput();x.receipts=[...receipts.slice(0,8),{...receipts[8],status:503}];assert.equal(sec(x).resource,bad);}],
 ['SEC stale fact',()=>{const x=secInput();x.facts[0].retrieved_at='2026-12-03T00:00:00Z';assert.equal(sec(x).resource,bad);}],
 ['SEC value mismatch',()=>{const x=secInput();x.facts[0].value=999;assert.equal(sec(x).resource,bad);}],
 ['SEC corrupt provenance',()=>{const x=secInput();x.facts[0].provenance_json='{';assert.equal(sec(x).resource,bad);}],
 ['SEC provenance mismatch',()=>{const x=secInput();x.facts[0].provenance_json='{}';assert.equal(sec(x).resource,bad);}],
 ['SEC duplicate CIK',()=>{const x=secInput();x.issuerRows[499]=x.issuerRows[0];assert.equal(sec(x).resource,bad);}],
 ['SEC missing prior pair',()=>{const x=secInput();x.issuerRows[0].provenance.revenueGrowth.prior=null;x.facts=facts(x.issuerRows);assert.equal(sec(x).resource,bad);}],
 ['SEC coverage below 80 percent',()=>{const x=secInput();x.issuerRows=x.issuerRows.map((r,i)=>i>=399?{...r,revenueGrowth:null}:r);assert.equal(sec(x).resource,bad);}],
 ['SEC coverage exactly 80 percent',()=>{const x=secInput();x.issuerRows=x.issuerRows.map((r,i)=>i>=400?{...r,revenueGrowth:null}:r);x.facts=facts(x.issuerRows);assert.equal(sec(x).resource,good);}],
 ['SEC stale extra rows cannot count',()=>{const x=secInput();x.issuerRows=x.issuerRows.map((r,i)=>i>=399?{...r,revenueGrowth:null}:r);assert.equal(sec(x).resource,bad);}],
 ['SEC null is not zero',()=>{const x=secInput();x.issuerRows[0].epsGrowth=0;x.facts=facts(x.issuerRows);x.facts[0].value=null;assert.equal(sec(x).resource,bad);}],
 ['SEC zero CIK',()=>{const x=secInput();x.issuerRows[0].cik='0000000000';x.facts=facts(x.issuerRows);assert.equal(sec(x).resource,bad);}],
 ['SEC wrong operating tag',()=>{const x=secInput();x.issuerRows[0].provenance.operatingMargin.operatingTag='WRONG';x.facts=facts(x.issuerRows);assert.equal(sec(x).resource,bad);}],
 ['SEC frame end mismatch',()=>{const x=secInput();x.frame={...frame,end:'2026-09-30'};x.facts=x.facts.map(f=>({...f,period_end:x.frame.end}));assert.equal(sec(x),null);}],
 ['local allowlist strips extra fields',()=>{const x=fed(fedInput());assert.ok(!JSON.stringify(safe({...x,secret:'PRIVATE',verified:{...x.verified,raw:'PRIVATE'}})).includes('PRIVATE'));}],
 ['local SEC assessment binds exact optional route fingerprints',()=>{const x=safe(sec(secInput()));assert.deepEqual(x.optionalUnavailableRoutes,[{host:'data.sec.gov',id:'9e7444da6de02dc7a20566f6b49e9232'},{host:'data.sec.gov',id:'48220ed8f7add1c47ff3336b2827ffb6'}]);}],
 ['local Fed assessment binds only future month routes',()=>{const x=safe(fed(fedInput()));assert.deepEqual(x.optionalUnavailableRoutes,[{host:'www.federalreserve.gov',id:'5af71b87cd6102fb491e32d4085c4170'},{host:'www.federalreserve.gov',id:'76ddec75f019e019b76e9e5f6b8342a4'}]);}],
 ['local allowlist rejects malformed accounting',()=>assert.equal(safe({...fed(fedInput()),raw:{ok:3,failed:2,unknown:0,total:3}}),null)],
 ['input immutability',()=>{const f=fedInput(),s=secInput(),before=JSON.stringify([f,s]);fed(f);sec(s);assert.equal(JSON.stringify([f,s]),before);}],
];
for(const [name,fn] of cases)test(name,fn);

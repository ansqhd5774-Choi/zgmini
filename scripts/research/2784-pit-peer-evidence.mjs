import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {acceptanceIndex} from './company-analysis-v4-readonly.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
export function extractFilingEvidence(raw,cik,cutoff){
 const ms=Date.parse(cutoff);
 if(!Number.isFinite(ms)||!/^\d{10}$/.test(cik))throw Error('PIT_SCOPE_INVALID');
 const doc=JSON.parse(raw.toString('utf8').replace(/^\uFEFF/,''));
 if(String(doc.cik).padStart(10,'0')!==cik)throw Error('PIT_IDENTITY_INVALID');
 const filings=[...acceptanceIndex(doc)].filter(([,v])=>Date.parse(v.acceptance_at)<=ms).sort((a,b)=>Date.parse(b[1].acceptance_at)-Date.parse(a[1].acceptance_at));
 const latest=filings[0];
 return {cik,sourceSha256:hash(raw),latestFiling:latest?{accession:latest[0],acceptedAt:latest[1].acceptance_at}:null,historicalListingVerified:false,historicalIndustryVerified:false,eligible:false};
}
export function inventoryHistoricalPeers(base,{cutoffs}){
 if(!path.isAbsolute(base)||!Array.isArray(cutoffs)||cutoffs.length!==12||cutoffs.some(x=>!Number.isFinite(Date.parse(x))))throw Error('PIT_SCOPE_INVALID');
 const dir=path.join(base,'manual-input','e1-r5','incoming','submissions');
 const names=fs.readdirSync(dir).filter(x=>/^CIK\d{10}\.json$/.test(x)).sort();
 const quarters=cutoffs.map(asOf=>({asOf,filingCandidates:0,eligiblePeers:0}));
 let invalidFiles=0;
 for(const name of names){
  try{
   const file=path.join(dir,name),st=fs.lstatSync(file);
   if(!st.isFile()||st.isSymbolicLink()||st.size>33554432)throw Error('SOURCE_INVALID');
   const raw=fs.readFileSync(file);
   const rows=cutoffs.map(c=>extractFilingEvidence(raw,name.slice(3,13),c));
   rows.forEach((row,i)=>{if(row.latestFiling&&row.cik!=='0001824920')quarters[i].filingCandidates++;});
  }catch{invalidFiles++;}
 }
 return {files:names.length,invalidFiles,quarters,replayEligible:false,operationalWrites:0,publicationAllowed:false};
}

import {calculateTargetPriceV4,calculateFcfRunwayMonths} from '../../lib/company-analysis-v4/target-price.mjs';
import {evaluateUniverse} from '../../lib/company-analysis-v4/engine.mjs';
const fullStamp=x=>typeof x==='string'&&/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(x)?Date.parse(x):NaN;
// Evidence must be independently authenticated by the caller; a current SEC profile is not historical proof.
export function eligiblePeerEvidence(records,cutoff){
 const ms=fullStamp(cutoff);
 if(!Number.isFinite(ms)||!Array.isArray(records))throw Error('PIT_SCOPE_INVALID');
 const byCik=new Map(),duplicates=new Set();
 for(const r of records){
  if(!/^\d{10}$/.test(r?.cik??'')||r.cik==='0001824920'||r.profile!=='GENERAL'||!r.sector||!['NYSE','NASDAQ'].includes(r.exchange)||!Number.isFinite(fullStamp(r.observedAt))||fullStamp(r.observedAt)>ms||!Number.isFinite(fullStamp(r.validFrom))||fullStamp(r.validFrom)>ms||(r.validUntil!=null&&(!Number.isFinite(fullStamp(r.validUntil))||fullStamp(r.validUntil)<=ms))||! /^[a-f0-9]{64}$/.test(r.sourceSha256??''))continue;
  if(byCik.has(r.cik))duplicates.add(r.cik);
  byCik.set(r.cik,r);
 }
 return [...byCik.values()].filter(r=>!duplicates.has(r.cik));
}
export function evaluateHistoricalQuarter({facts,market,peers=[],cutoff,qRev=null}){
 const runway=calculateFcfRunwayMonths(facts);
 if(!Number.isFinite(fullStamp(cutoff))||facts?.cik!=='0001824920')throw Error('PIT_SCOPE_INVALID');
 const valid=eligiblePeerEvidence(peers.map(p=>p.evidence),cutoff);
 const ids=new Set(valid.map(e=>e.cik));
 const selected=peers.filter(p=>ids.has(p.evidence?.cik)&&p.facts?.cik===p.evidence.cik&&p.facts.profile==='GENERAL'&&p.facts.sector===p.evidence.sector&&p.asOf===cutoff);
 const missing={score:null,target:null,fcfRunway:runway,peerCount:selected.length,replayEligible:false,provenance:'RECONSTRUCTED'};
 if(selected.length<30)return missing;
 const median=values=>{const a=values.filter(Number.isFinite).sort((a,b)=>a-b);return a.length<30?null:(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2;};
 const sales=[],ebitda=[];
 for(const p of selected){
  const ev=p.market?.ev,rev=p.facts.revenue,eb=p.facts.operating_income+p.facts.da;
  if(Number.isFinite(ev)&&ev>0&&rev>0&&ev/rev<100)sales.push(ev/rev);
  if(Number.isFinite(ev)&&ev>0&&Number.isFinite(eb)&&eb>0&&ev/eb<150)ebitda.push(ev/eb);
 }
 const evaluation=evaluateUniverse([{facts,market},...selected.map(p=>({facts:p.facts,market:p.market}))])[0];
 const target=calculateTargetPriceV4({facts,evaluation,peerMultiples:{evToSalesMedian:median(sales),evToEbitdaMedian:median(ebitda)},qRev,asOf:new Date(fullStamp(cutoff)).toISOString().slice(0,10)});
 return {...missing,score:evaluation.finalScore,target:target.target_price,scoreStatus:evaluation.status};
}

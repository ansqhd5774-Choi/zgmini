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

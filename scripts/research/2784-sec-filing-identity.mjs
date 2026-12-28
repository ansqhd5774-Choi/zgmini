import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const cik10=x=>String(x??'').trim().padStart(10,'0');
const clean=x=>String(x??'').replace(/<[^>]*>/g,' ').replace(/&amp;/gi,'&').replace(/\s+/g,' ').trim();
function values(html,name){
 const out=[];const re=/<(?:ix:nonNumeric|ix:nonFraction)\b([^>]*)>([\s\S]*?)<\/(?:ix:nonNumeric|ix:nonFraction)\s*>/gi;
 for(const m of html.matchAll(re))if(new RegExp('\\bname\\s*=\\s*["\\\']dei:'+name+'["\\\']','i').test(m[1]))out.push(clean(m[2]));
 return [...new Set(out.filter(Boolean))];
}
export function extractHistoricalIdentity(raw,{cik,accession,acceptedAt,cutoff,expectedSha256}){
 if(!Buffer.isBuffer(raw)||hash(raw)!==expectedSha256)throw Error('FILING_SHA_MISMATCH');
 const stamp=x=>typeof x==='string'&&/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(x)?Date.parse(x):NaN;
 if(!/^\d{10}$/.test(cik)||!/^\d{10}-\d{2}-\d{6}$/.test(accession)||!Number.isFinite(stamp(acceptedAt))||!Number.isFinite(stamp(cutoff))||stamp(acceptedAt)>stamp(cutoff))throw Error('FILING_SCOPE_INVALID');
 const text=raw.toString('utf8'),header=text.match(/<SEC-HEADER>([\s\S]*?)<\/SEC-HEADER>/i)?.[1]??'';
 const filers=[...header.matchAll(/(?:^|\n)\s*CENTRAL INDEX KEY:\s*(\d{1,10})/gi)].map(m=>cik10(m[1]));
 const names=[...header.matchAll(/(?:^|\n)\s*COMPANY CONFORMED NAME:\s*([^\r\n]+)/gi)].map(m=>clean(m[1]));
 const sic=[...header.matchAll(/STANDARD INDUSTRIAL CLASSIFICATION:[^\r\n]*\[(\d{4})\]/gi)].map(m=>m[1]);
 const headerAcc=header.match(/ACCESSION NUMBER:\s*(\d{10}-\d{2}-\d{6})/i)?.[1]??null;
 const coverCiks=values(text,'EntityCentralIndexKey').map(cik10);
 const coverNames=values(text,'EntityRegistrantName'),symbols=values(text,'TradingSymbol'),exchanges=values(text,'SecurityExchangeName');
 const identityMatched=headerAcc===accession&&filers.length===1&&filers[0]===cik&&names.length===1&&coverCiks.length===1&&coverCiks[0]===cik;
 return {cik,accession,acceptedAt,sourceSha256:hash(raw),headerName:names.length===1?names[0]:null,coverNames,sic:sic.length===1?sic[0]:null,symbols,exchanges,identityMatched,industryEvidencePresent:identityMatched&&sic.length===1,listingEvidencePresent:identityMatched&&symbols.length===1&&exchanges.length===1,historicalListingVerified:false,eligible:false};
}

import fs from 'node:fs';
import path from 'node:path';
import {runPitCrosswalk} from './2784-pit-crosswalk.mjs';
export function runHistoricalFilingIdentity(base,options){
 const cross=runPitCrosswalk(base,options);
 const root=path.join(base,'manual-input','e1-r5','sec-guidance-r17','documents');
 const cache=new Map();
 const quarters=cross.quarters.map(q=>{
  const evidence=[];let missing=0,unverified=0;
  for(const c of q.candidates){
   const key=c.cik+'|'+c.filing.accession;
   if(!cache.has(key)){
    const dir=path.join(root,c.cik,c.filing.accession.replaceAll('-',''));
    let result=null;
    if(fs.existsSync(dir)&&!fs.lstatSync(dir).isSymbolicLink()){
     for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
      if(!entry.isFile()||! /\.(txt|html?|sgml)$/i.test(entry.name))continue;
      const file=path.join(dir,entry.name),st=fs.lstatSync(file);
      if(st.size>33554432||st.isSymbolicLink())continue;
      const raw=fs.readFileSync(file);
      const item=extractHistoricalIdentity(raw,{cik:c.cik,accession:c.filing.accession,acceptedAt:c.filing.acceptedAt,cutoff:q.asOf,expectedSha256:hash(raw)});
      if(item.identityMatched){result={...item,retainedFile:entry.name,independentSourceHashVerified:false};break;}
      result??={identityMatched:false};
     }
    }
    cache.set(key,result);
   }
   const item=cache.get(key);
   if(!item)missing++;else if(!item.identityMatched)unverified++;else evidence.push(item);
  }
  return {asOf:q.asOf,candidates:q.candidates.length,missing,unverified,evidence,eligiblePeers:0};
 });
 return {quarters,operationalWrites:0,publicationAllowed:false,replayEligible:false};
}

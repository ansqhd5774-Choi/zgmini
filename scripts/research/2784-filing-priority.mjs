import {runPitCrosswalk} from './2784-pit-crosswalk.mjs';
import {extractHistoricalIdentity} from './2784-sec-filing-identity.mjs';
import fs from 'node:fs';
import path from 'node:path';

export const IONQ_HISTORICAL_SIC='7373';
const key=c=>c.cik+'|'+c.filing.accession;
export function verifyRetained(raw,c,cutoff,expectedSha256){
 if(!/^[a-f0-9]{64}$/.test(expectedSha256??''))return null;
 try{
  const e=extractHistoricalIdentity(raw,{cik:c.cik,accession:c.filing.accession,acceptedAt:c.filing.acceptedAt,cutoff,expectedSha256});
  return e.identityMatched&&e.industryEvidencePresent&&e.listingEvidencePresent&&e.exchanges.every(x=>/^(NYSE|NASDAQ|New York Stock Exchange|The Nasdaq Stock Market LLC)$/i.test(x))?e:null;
 }catch{return null;}
}
export function prioritizeFilings(quarters,{perQuarter=45,sectorId=null,targetSic=IONQ_HISTORICAL_SIC,retained=()=>null}={}){
 if(!Number.isInteger(perQuarter)||perQuarter<30||perQuarter>500||!Array.isArray(quarters))throw Error('PRIORITY_SCOPE_INVALID');
 if(targetSic!==null&&!/^\d{4}$/.test(targetSic))throw Error('PRIORITY_SIC_INVALID');
 const selected=new Map(),coverage=[];
 for(const q of [...quarters].sort((a,b)=>a.asOf.localeCompare(b.asOf))){
  const cutoff=Date.parse(q.asOf);if(!Number.isFinite(cutoff))throw Error('PRIORITY_CUTOFF_INVALID');
  const unique=new Map();
  for(const c of q.candidates){
   const f=c.filing;if(!/^\d{10}$/.test(c.cik)||!/^\d{10}-\d{2}-\d{6}$/.test(f?.accession??'')||!Number.isFinite(Date.parse(f.acceptedAt))||Date.parse(f.acceptedAt)>cutoff)continue;
   if(!unique.has(c.cik)){
    const stored=retained(c,q.asOf);
    const evidence=stored?verifyRetained(stored.raw,c,q.asOf,stored.expectedSha256):null;
    const rank=targetSic&&evidence?.sic===targetSic?0:targetSic&&evidence?.sic?.slice(0,2)===targetSic.slice(0,2)?1:sectorId!==null&&c.sectorId===sectorId?2:3;
    unique.set(c.cik,{...c,evidence,rank});
   }
  }
  const rows=[...unique.values()].sort((a,b)=>a.rank-b.rank||Number(!!b.evidence)-Number(!!a.evidence)||Number(selected.has(key(b)))-Number(selected.has(key(a)))||a.cik.localeCompare(b.cik));
  let reused=0;
  for(const c of rows.slice(0,perQuarter)){
   const k=key(c),f=c.filing;
   if(c.evidence)reused++;
   if(!selected.has(k))selected.set(k,{cik:c.cik,accession:f.accession,acceptedAt:f.acceptedAt,sectorId:c.sectorId,priority:c.rank,reuseVerified:!!c.evidence,url:'https://www.sec.gov/Archives/edgar/data/'+Number(c.cik)+'/'+f.accession.replaceAll('-','')+'/'+f.accession+'.txt',cutoffs:[]});
   const item=selected.get(k);item.reuseVerified=item.reuseVerified&&!!c.evidence;item.cutoffs.push(q.asOf);
  }
  coverage.push({asOf:q.asOf,candidates:rows.length,selected:Math.min(rows.length,perQuarter),reused,eligiblePeers:0});
 }
 const all=[...selected.values()];
 return {requests:all.filter(x=>!x.reuseVerified),reused:all.filter(x=>x.reuseVerified),coverage,sectorId,targetSic,perQuarter,operationalWrites:0,publicationAllowed:false,replayEligible:false};
}
export function runFilingPriority(base,options){
 const root=path.join(base,'manual-input','e1-r5','sec-guidance-r17','documents');
 const pins=options.retainedHashes??{};
 const retained=(c)=>{
  const expectedSha256=pins[key(c)];if(!/^[a-f0-9]{64}$/.test(expectedSha256??''))return null;
  for(const cik of new Set([c.cik,String(Number(c.cik))]))for(const acc of [c.filing.accession,c.filing.accession.replaceAll('-','')]){
   const dir=path.join(root,cik,acc);
   if(!fs.existsSync(dir)||fs.lstatSync(dir).isSymbolicLink()||fs.lstatSync(path.dirname(dir)).isSymbolicLink())continue;
   for(const e of fs.readdirSync(dir,{withFileTypes:true})){
    if(!e.isFile()||! /\.(txt|sgml|html?)$/i.test(e.name))continue;
    const file=path.join(dir,e.name),st=fs.lstatSync(file);if(!st.isFile()||st.size>33554432)continue;
    const raw=fs.readFileSync(file);
    if(verifyRetained(raw,c,c.filing.acceptedAt,expectedSha256))return {raw,expectedSha256};
   }
  }
  return null;
 };
 return prioritizeFilings(runPitCrosswalk(base,options).quarters,{...options,retained});
}

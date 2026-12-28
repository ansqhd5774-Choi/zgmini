import {runPitCrosswalk} from './2784-pit-crosswalk.mjs';
export function prioritizeFilings(quarters,{perQuarter=45,sectorId=null}={}){
 if(!Number.isInteger(perQuarter)||perQuarter<30||perQuarter>500||!Array.isArray(quarters))throw Error('PRIORITY_SCOPE_INVALID');
 const selected=new Map(),coverage=[];
 for(const q of [...quarters].sort((a,b)=>a.asOf.localeCompare(b.asOf))){
  const cutoff=Date.parse(q.asOf);if(!Number.isFinite(cutoff))throw Error('PRIORITY_CUTOFF_INVALID');
  const unique=new Map();
  for(const c of q.candidates){
   const f=c.filing;if(!/^\d{10}$/.test(c.cik)||!/^\d{10}-\d{2}-\d{6}$/.test(f?.accession??'')||!Number.isFinite(Date.parse(f.acceptedAt))||Date.parse(f.acceptedAt)>cutoff)continue;
   if(sectorId!==null&&c.sectorId!==sectorId)continue;
   if(!unique.has(c.cik))unique.set(c.cik,c);
  }
  const key=c=>c.cik+'|'+c.filing.accession;
  const rows=[...unique.values()].sort((a,b)=>Number(selected.has(key(b)))-Number(selected.has(key(a)))||a.cik.localeCompare(b.cik));
  for(const c of rows.slice(0,perQuarter)){
   const k=key(c),f=c.filing;
   if(!selected.has(k))selected.set(k,{cik:c.cik,accession:f.accession,acceptedAt:f.acceptedAt,sectorId:c.sectorId,url:'https://www.sec.gov/Archives/edgar/data/'+Number(c.cik)+'/'+f.accession.replaceAll('-','')+'/'+f.accession+'.txt',cutoffs:[]});
   selected.get(k).cutoffs.push(q.asOf);
  }
  coverage.push({asOf:q.asOf,candidates:rows.length,selected:Math.min(rows.length,perQuarter),eligiblePeers:0});
 }
 return {requests:[...selected.values()],coverage,sectorId,perQuarter,operationalWrites:0,publicationAllowed:false,replayEligible:false};
}
export function runFilingPriority(base,options){return prioritizeFilings(runPitCrosswalk(base,options).quarters,options);}

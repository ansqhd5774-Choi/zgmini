import fs from 'node:fs';
import path from 'node:path';
import {acceptanceIndex} from './company-analysis-v4-readonly.mjs';
import {runPitCrosswalk} from './2784-pit-crosswalk.mjs';
const dirs=p=>fs.existsSync(p)?fs.readdirSync(p,{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name):[];
const norm=x=>x.replaceAll('-','');
export function matchInventory(filings,stored,cutoff){
 const ms=Date.parse(cutoff);if(!Number.isFinite(ms))throw Error('INVALID_CUTOFF');
 return filings.filter(f=>Number.isFinite(Date.parse(f.acceptedAt))&&Date.parse(f.acceptedAt)<=ms).sort((a,b)=>Date.parse(b.acceptedAt)-Date.parse(a.acceptedAt)).map(f=>({...f,stored:stored.has(norm(f.accession))}));
}
export function runCorpusInventory(base,options){
 const cross=runPitCrosswalk(base,options);
 const root=path.join(base,'manual-input','e1-r5','sec-guidance-r17','documents');
 const sub=path.join(base,'manual-input','e1-r5','incoming','submissions');
 const inventory=new Map(),topology=[];
 for(const name of dirs(root)){
  if(!/^\d{1,10}$/.test(name))continue;
  const cik=name.padStart(10,'0'),entries=dirs(path.join(root,name)).filter(x=>/^\d{18}$|^\d{10}-\d{2}-\d{6}$/.test(x));
  const set=inventory.get(cik)??new Set();for(const a of entries)set.add(norm(a));inventory.set(cik,set);
  topology.push({cik,directory:name,accessions:entries});
 }
 const missing=new Map(),cache=new Map();
 const quarters=cross.quarters.map(q=>{
  let anyPrior=0,exact=0;
  for(const c of q.candidates){
   if(!cache.has(c.cik)){const doc=JSON.parse(fs.readFileSync(path.join(sub,'CIK'+c.cik+'.json'),'utf8').replace(/^\uFEFF/,''));cache.set(c.cik,[...acceptanceIndex(doc)].map(([accession,v])=>({accession,acceptedAt:v.acceptance_at})));}
   const rows=matchInventory(cache.get(c.cik),inventory.get(c.cik)??new Set(),q.asOf);
   if(rows.some(x=>x.stored))anyPrior++;
   if(rows[0]?.stored)exact++;else if(rows[0]){const a=rows[0].accession;missing.set(c.cik+'|'+a,{cik:c.cik,accession:a,acceptedAt:rows[0].acceptedAt,url:'https://www.sec.gov/Archives/edgar/data/'+Number(c.cik)+'/'+a+'.txt'});}
  }
  return {asOf:q.asOf,candidates:q.candidates.length,anyPrior,exact};
 });
 return {rootPresent:fs.existsSync(root),topology,quarters,missing:[...missing.values()],operationalWrites:0,publicationAllowed:false,replayEligible:false};
}

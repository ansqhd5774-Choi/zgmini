import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import {inspectCurrentStores,readCompositeArchive,inspectFilingReceipt,inspectRotationReceipt,CATEGORIES} from './2784-ionq-historical-context.mjs';
function receipt(base,name,inspect,cutoff){
 const file=path.join(base,name);
 if(!fs.existsSync(file))return {status:'MISSING'};
 const stat=fs.lstatSync(file);
 if(!stat.isFile()||stat.isSymbolicLink()||stat.size>2000000)throw Error('RECEIPT_FILE_UNSAFE');
 return inspect(fs.readFileSync(file),cutoff);
}
export async function runHistoricalContextResearch(base,{cutoff='2026-12-24T23:59:59Z'}={}){
 if(!path.isAbsolute(base)||!Number.isFinite(Date.parse(cutoff)))throw Error('RESEARCH_ARGUMENT_INVALID');
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 try{
 db.exec('PRAGMA query_only=ON');
 const adapter={prepare(sql){const s=db.prepare(sql);return {bind(...args){return {first:async()=>s.get(...args)}},all:async()=>({results:s.all()})};}};
 const current=await inspectCurrentStores(adapter);
 const archive=await readCompositeArchive(adapter,cutoff);
 const filing=receipt(base,'ionq-filing-publication-ledger.json',inspectFilingReceipt,cutoff);
 const rotation=receipt(base,'local-writer-last-run.json',inspectRotationReceipt,cutoff);
 return {symbol:'IONQ',cutoff,current,archive,filing,rotation,missingHistoricalPublications:[...CATEGORIES],replayEligible:false,publicationAllowed:false,operationalWrites:0};
 }finally{db.close();}
}

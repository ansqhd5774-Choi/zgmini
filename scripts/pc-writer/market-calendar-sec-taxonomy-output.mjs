// Read only the existing SEC submissions directory; no network or new task.
import fs from 'node:fs';
import path from 'node:path';
import {buildSecCalendarTaxonomy,validateSecCalendarTaxonomy,SEC_CALENDAR_TAXONOMY_KEY} from '../../lib/market-calendar-sec-taxonomy.mjs';
export async function refreshSavedSecCalendarTaxonomy({store,pcHome,now=Date.now()}={}){
 if(!store||typeof store.readOutput!=='function'||typeof store.writeOutput!=='function'||typeof pcHome!=='string'||!path.isAbsolute(pcHome)||!Number.isSafeInteger(now)||now<=0)throw Error('SEC_TAXONOMY_WRITER_INPUT_INVALID');
 const root=path.join(pcHome,'manual-input','e1-r5','incoming','submissions');
 if(!fs.existsSync(root))return {status:'SOURCE_MISSING',providerCalls:0};
 const st=fs.lstatSync(root);
 if(!st.isDirectory()||st.isSymbolicLink())return {status:'SOURCE_INVALID',providerCalls:0};
 const files=fs.readdirSync(root,{withFileTypes:true}).filter(e=>/^CIK\d{10}\.json$/.test(e.name));
 if(!files.length||files.length>10000)return {status:'SOURCE_COVERAGE_INVALID',providerCalls:0};
 const records=[];let rejected=0;
 for(const e of files){
  try{
   const p=path.join(root,e.name),s=fs.lstatSync(p);
   if(!e.isFile()||!s.isFile()||s.isSymbolicLink()||s.size<1||s.size>32*1024*1024){rejected++;continue;}
   const bytes=fs.readFileSync(p);if(bytes.length!==s.size){rejected++;continue;}
   records.push({cik:e.name.slice(3,13),document:JSON.parse(bytes.toString('utf8'))});
  }catch{rejected++;}
 }
 const output=buildSecCalendarTaxonomy(records);
 if(!validateSecCalendarTaxonomy(output))return {status:'SOURCE_NOT_VERIFIED',providerCalls:0};
 const previous=await store.readOutput(SEC_CALENDAR_TAXONOMY_KEY);
 if(previous?.storedAt>now)return {status:'NEWER_PRESERVED',providerCalls:0};
 if(previous&&JSON.stringify(previous.body)===JSON.stringify(output))return {status:'UNCHANGED',classifiedCount:output.classifiedCount,providerCalls:0};
 // Do not shrink a previously valid snapshot on a partial source read.
 const old=validateSecCalendarTaxonomy(previous?.body);
 if(old&&(rejected||Object.keys(old.rows).some(t=>!Object.hasOwn(output.rows,t))))return {status:'PREVIOUS_PRESERVED',providerCalls:0};
 await store.writeOutput(SEC_CALENDAR_TAXONOMY_KEY,output,now);
 const saved=await store.readOutput(SEC_CALENDAR_TAXONOMY_KEY);
 if(saved?.storedAt!==now||JSON.stringify(saved.body)!==JSON.stringify(output))throw Error('SEC_TAXONOMY_READBACK_FAILED');
 return {status:'READY_OUTPUT',classifiedCount:output.classifiedCount,sourceFileCount:files.length,rejectedFileCount:rejected,providerCalls:0};
}

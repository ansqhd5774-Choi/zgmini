// #1883: existing Writer lane adapter, not a separate task or scheduler.
import fs from 'node:fs';
import path from 'node:path';
import {read,save} from './d1.mjs';
import {readIonqSupplementalSource} from '../../lib/ionq-supplemental-source.mjs';
import {publishSupplementalEffects} from '../../lib/ionq-supplemental-publication.mjs';
const active=new Set();
export async function publishStoredIonqSupplemental({pcHome,remote,coreDb,now=Date.now(),prepare=readIonqSupplementalSource}={}){
 if(!path.isAbsolute(pcHome??''))throw Error('IONQ_SUPPLEMENTAL_ARGUMENTS_INVALID');
 const base=path.resolve(pcHome),ledger=path.join(base,'ionq-supplemental-publication-ledger.json'),archive=path.join(base,'manual-input','e1-r5','incoming','companyfacts.zip');
 if(active.has(ledger))return {status:'LOCAL_BUSY',d1Writes:0,providerCalls:0};
 active.add(ledger);
 try{
  const fingerprint=()=>{
   let s;try{s=fs.lstatSync(archive);}catch(e){if(e?.code==='ENOENT')return null;throw e;}
   if(!s.isFile()||s.isSymbolicLink())throw Error('IONQ_SUPPLEMENTAL_ARCHIVE_UNSAFE');
   return JSON.stringify([s.size,s.mtimeMs,s.ctimeMs,s.ino,s.dev]);
  };
  const readLedger=()=>{
   let s;try{s=fs.lstatSync(ledger);}catch(e){if(e?.code==='ENOENT')return null;throw e;}
   if(!s.isFile()||s.isSymbolicLink()||s.size>262144)throw Error('IONQ_SUPPLEMENTAL_LEDGER_INVALID');
   return read(ledger);
  };
  return await publishSupplementalEffects({remote,coreDb,now,readLedger,saveLedger:v=>save(ledger,v),fingerprint,prepare:asOf=>prepare(archive,asOf)});
 }finally{active.delete(ledger);}
}

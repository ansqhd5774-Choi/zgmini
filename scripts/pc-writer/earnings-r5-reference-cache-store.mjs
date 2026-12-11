// Independent reference cache store. Never writes production candidate or snapshot files.
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {earningsReferenceCacheIdentity,readEarningsReferenceCache,buildEarningsReferenceCache} from './earnings-r5-reference-cache.mjs';
import {buildEarningsReferenceHistory} from '../../lib/market-score/earnings-e1-r5-reference-history.mjs';
const CACHE_NAME='earnings-reference-cache-r1.json';
export async function resolveEarningsReferenceCache({directory,input,calculate,recheck}={}){
 const identity=earningsReferenceCacheIdentity(input);
 if(!identity||typeof directory!=='string'||!directory||typeof calculate!=='function'||typeof recheck!=='function')throw Error('REFERENCE_CACHE_ARGUMENT_INVALID');
 const file=path.join(directory,CACHE_NAME);
 const started=Date.now();
 fs.mkdirSync(directory,{recursive:true});
 const lock=path.join(directory,CACHE_NAME+'.lock');
 try{fs.mkdirSync(lock)}catch(e){if(e.code==='EEXIST')return {status:'REFERENCE_CACHE_BUSY',reference:null,cacheHit:false};throw e;}
 try{
 const stable=async()=>{const fresh=earningsReferenceCacheIdentity(await recheck());return fresh?.sourceFingerprint===identity.sourceFingerprint;};
 let cached=null;
 try{cached=readEarningsReferenceCache(JSON.parse(fs.readFileSync(file,'utf8')),input)}catch(e){if(e.code!=='ENOENT'&&!(e instanceof SyntaxError))throw e;}
 if(cached){
  if(!await stable())return {status:'INPUT_CHANGED',reference:null,cacheHit:false};
  return {status:'READY',reference:cached,cacheHit:true,elapsedMs:Date.now()-started};
 }
 const result=await calculate();
 if(result?.status!=='RESEARCH_CURRENT_PARITY_PASS'||result.asOf!==identity.asOf||!['score','components','raw','historyCounts'].every(k=>result.parity?.[k]===true))return {status:'CURRENT_PARITY_FAILED',reference:null,cacheHit:false};
 const reference=buildEarningsReferenceHistory({...identity,points:result.reference});
 const cache=buildEarningsReferenceCache(reference,input);
 if(!cache)return {status:'REFERENCE_NOT_READY',reference:null,cacheHit:false};
 if(!await stable())return {status:'INPUT_CHANGED',reference:null,cacheHit:false};
 fs.mkdirSync(directory,{recursive:true});
 const temp=path.join(directory,CACHE_NAME+'.'+randomUUID()+'.tmp');
 try{
  fs.writeFileSync(temp,JSON.stringify(cache),{flag:'wx'});
  fs.renameSync(temp,file);
 }finally{if(fs.existsSync(temp))fs.unlinkSync(temp);}
 return {status:'READY',reference,cacheHit:false,elapsedMs:Date.now()-started};
 }finally{fs.rmdirSync(lock);}
}

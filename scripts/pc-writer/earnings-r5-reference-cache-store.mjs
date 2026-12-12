// Independent reference cache store. Never writes production candidate or snapshot files.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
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
 const owner={version:'E1-R5-REFERENCE-LOCK-R1',pid:process.pid,hostname:os.hostname(),token:randomUUID(),createdAt:new Date().toISOString()};
 const ownerFile=path.join(lock,'owner.json');
 try{
 fs.writeFileSync(ownerFile,JSON.stringify(owner),{flag:'wx'});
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
 }finally{
  if(fs.existsSync(ownerFile)){
   const saved=JSON.parse(fs.readFileSync(ownerFile,'utf8'));
   if(saved.token!==owner.token)throw Error('REFERENCE_LOCK_OWNER_CHANGED');
   fs.unlinkSync(ownerFile);
  }
  fs.rmdirSync(lock);
 }
}

 // Diagnostic only: never remove a lock based on age or an unverified PID.
 export function inspectEarningsReferenceLock(directory){
  const lock=path.join(directory,CACHE_NAME+'.lock');
  if(!fs.existsSync(lock))return {status:'ABSENT'};
  let owner;
  try{owner=JSON.parse(fs.readFileSync(path.join(lock,'owner.json'),'utf8'))}catch{return {status:'OWNER_UNVERIFIED',recovery:'REQUIRES_OPERATOR_VERIFICATION'};}
  if(owner?.version!=='E1-R5-REFERENCE-LOCK-R1'||owner.hostname!==os.hostname()||!Number.isSafeInteger(owner.pid)||owner.pid<1||typeof owner.token!=='string')return {status:'OWNER_UNVERIFIED',recovery:'REQUIRES_OPERATOR_VERIFICATION'};
  try{process.kill(owner.pid,0);return {status:'PROCESS_EXISTS',pid:owner.pid,createdAt:owner.createdAt,recovery:'DO_NOT_REMOVE'};}
  catch(e){return {status:e.code==='ESRCH'?'PROCESS_NOT_FOUND':'PROCESS_UNVERIFIED',pid:owner.pid,createdAt:owner.createdAt,recovery:'REQUIRES_OPERATOR_VERIFICATION'};}
 }

 // Read-only consumer: never calculate, create directories, or acquire/remove locks.
 export async function readVerifiedEarningsReferenceCache({directory,input,recheck}={}){
  const unavailable=status=>({status,reference:null,cacheHit:false});
  const identity=earningsReferenceCacheIdentity(input);
  if(!identity||typeof directory!=='string'||!directory||typeof recheck!=='function')return unavailable('REFERENCE_CACHE_ARGUMENT_INVALID');
  const file=path.join(directory,CACHE_NAME),lock=file+'.lock';
  const locked=()=>{try{fs.lstatSync(lock);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
  try{
   if(locked())return unavailable('REFERENCE_CACHE_BUSY');
   let bytes;
   try{bytes=fs.readFileSync(file);}catch(e){if(e.code==='ENOENT')return unavailable('REFERENCE_CACHE_MISSING');throw e;}
   let cache;
   try{cache=JSON.parse(bytes.toString('utf8'));}catch{return unavailable('REFERENCE_CACHE_INVALID');}
   const reference=readEarningsReferenceCache(cache,identity);
   if(!reference)return unavailable('REFERENCE_CACHE_INVALID');
   const fresh=earningsReferenceCacheIdentity(await recheck());
   if(fresh?.sourceFingerprint!==identity.sourceFingerprint)return unavailable('INPUT_CHANGED');
   if(locked())return unavailable('REFERENCE_CACHE_BUSY');
   if(!bytes.equals(fs.readFileSync(file)))return unavailable('REFERENCE_CACHE_CHANGED');
   if(locked())return unavailable('REFERENCE_CACHE_BUSY');
   return {status:'READY',reference,cacheHit:true};
  }catch{return unavailable('REFERENCE_CACHE_READ_UNVERIFIED');}
 }

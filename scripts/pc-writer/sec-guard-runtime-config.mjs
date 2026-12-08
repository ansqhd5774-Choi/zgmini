import path from 'node:path';
import fs from 'node:fs';

function stop(code){const e=new Error(code);e.code=code;throw e;}

// Read only explicitly approved SEC runtime settings. No implicit fallback to
// the collector-local base: that would silently split the SEC global budget.
export function secGuardOptionsFromEnv(env=process.env){
 const flag=env.ZGMINI_SEC_SHARED_GUARD_ENABLED;
 if(flag===undefined||flag==='false')return {secSharedGuard:false};
 if(flag!=='true')stop('SEC_GUARD_ENABLE_FLAG_INVALID');
 const root=env.ZGMINI_SEC_SHARED_STATE_ROOT;
 if(typeof root!=='string'||root.length===0||!path.isAbsolute(root))
  stop('SEC_GLOBAL_PERMIT_SCOPE_REQUIRED');
 return {secSharedGuard:true,secSharedBase:path.resolve(root)};
}

const SEC_LEDGER_NAME='sec-shared-reservations.json';
const SEC_LEDGER_MAX_BYTES=4096;
const SEC_LEDGER_KEYS=new Set(['version','lastReservedAt','cooldownUntil']);

// Bounded, non-mutating diagnostic for the *current collector process*.
// It returns enum states only: never a path, environment value, or ledger bytes.
export function inspectSecGuardRuntimeContext(env=process.env,{
 now=Date.now(),lstat=fs.lstatSync,realpath=fs.realpathSync.native,read=fs.readFileSync
}={}){
 const flag=env?.ZGMINI_SEC_SHARED_GUARD_ENABLED;
 const flagState=flag===undefined?'UNSET':flag==='true'?'TRUE':flag==='false'?'FALSE':'INVALID';
 const configuredRoot=env?.ZGMINI_SEC_SHARED_STATE_ROOT;
 const rootState=configuredRoot===undefined?'UNSET':
  typeof configuredRoot==='string'&&configuredRoot.length>0&&path.isAbsolute(configuredRoot)?'ABSOLUTE_SET':'INVALID';
 const out={flagState,rootState,enabled:flagState==='TRUE',rootStatus:'NOT_CHECKED',ledgerStatus:'NOT_CHECKED'};
 if(flagState!=='TRUE'||rootState!=='ABSOLUTE_SET')return out;
 if(!Number.isSafeInteger(now)||now<1)return {...out,rootStatus:'UNVERIFIED'};
 const root=path.resolve(configuredRoot);
 let rootStat,canonical;
 try{rootStat=lstat(root);canonical=realpath(root);}
 catch(e){return {...out,rootStatus:e?.code==='ENOENT'?'MISSING':'UNVERIFIED'};}
 const normalizePath=value=>{if(process.platform!=='win32')return value;const prefix=String.raw`\\?\`;return (value.startsWith(prefix)?value.slice(prefix.length):value).toLowerCase();};
 const samePath=normalizePath(canonical)===normalizePath(root);
 if(!rootStat.isDirectory()||rootStat.isSymbolicLink()||!samePath)
  return {...out,rootStatus:'UNSAFE'};
 out.rootStatus='EXISTS_VERIFIED';
 const ledger=path.join(root,SEC_LEDGER_NAME);
 let stat;
 try{stat=lstat(ledger);}
 catch(e){return {...out,ledgerStatus:e?.code==='ENOENT'?'MISSING':'UNVERIFIED'};}
 if(!stat.isFile()||stat.isSymbolicLink()||stat.nlink!==1||stat.size<2||stat.size>SEC_LEDGER_MAX_BYTES)
  return {...out,ledgerStatus:'UNSAFE'};
 try{
  const bytes=read(ledger);
  if(!Buffer.isBuffer(bytes)||bytes.length!==stat.size)return {...out,ledgerStatus:'UNVERIFIED'};
  const state=JSON.parse(bytes.toString('utf8'));
  const valid=state?.version===1&&Number.isSafeInteger(state.cooldownUntil)&&state.cooldownUntil>=0&&
   (state.lastReservedAt===null||Number.isSafeInteger(state.lastReservedAt)&&state.lastReservedAt>0)&&
   Object.keys(state).every(key=>SEC_LEDGER_KEYS.has(key))&&
   (state.lastReservedAt===null||state.lastReservedAt<=now+60000)&&
   state.cooldownUntil<=now+660000;
  return {...out,ledgerStatus:valid?'VALID':'INVALID'};
 }catch{return {...out,ledgerStatus:'INVALID'};}
}

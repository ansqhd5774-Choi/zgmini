// Read-only Census timeout incident audit; no provider calls or state writes.
import fs from 'node:fs';
import path from 'node:path';
import {providerEndpointFingerprint} from './provider-endpoint-fingerprint.mjs';
// Exact pure classifier from local-data-alert.mjs; avoid importing its
// Windows process-launch dependency into the read-only research runtime.
function classifyCommunication(row){
 const entries=Object.entries(row?.statuses??{});
 if(!Number.isSafeInteger(row?.requests)||row.requests<1||
  entries.some(([code,n])=>!(/^[1-5][0-9]{2}$/.test(code)||['NETWORK_ERROR','TIMEOUT','UNKNOWN'].includes(code))||!Number.isSafeInteger(n)||n<0)||
  entries.reduce((n,[,v])=>n+v,0)!==row.requests)return 'UNKNOWN';
 if(entries.some(([code,n])=>n>0&&(/^[45][0-9]{2}$/.test(code)||['NETWORK_ERROR','TIMEOUT'].includes(code))))return 'FAILED';
 return entries.every(([code,n])=>n===0||/^2[0-9]{2}$/.test(code)||code==='304')?'OK':'UNKNOWN';
}
const host='api.census.gov', prefix=host+':';
function read(base,name,max=8*1024*1024){
 const file=path.join(base,name),st=fs.lstatSync(file);
 if(!st.isFile()||st.isSymbolicLink()||st.size>max)throw Error('AUDIT_LEAF_INVALID');
 const fd=fs.openSync(file,'r');try{const a=fs.fstatSync(fd),buf=Buffer.alloc(a.size);let n=0;while(n<buf.length){const k=fs.readSync(fd,buf,n,buf.length-n,n);if(!k)throw Error('AUDIT_SHORT');n+=k;}const z=fs.fstatSync(fd);if(a.size!==st.size||z.size!==a.size||z.mtimeMs!==a.mtimeMs)throw Error('AUDIT_CHANGED');return buf.toString('utf8').replace(/^\ufeff/,'');}finally{fs.closeSync(fd);}
}
export function auditCensusTimeout(base){
 const now=Date.now(),state=JSON.parse(read(base,'data-alert-state.json'));
 const events=(state.events??[]).filter(e=>e.key?.startsWith(prefix)).slice(-30);
 const ids=new Set([...Object.keys(state.active??{}),...Object.keys(state.communicationSeen??{}),...events.map(e=>e.key)].filter(k=>k.startsWith(prefix)));
 const known=['/data/timeseries/eits/m3','/data/timeseries/eits/bfs','/data/timeseries/eits/marts','/data/timeseries/eits/ressales','/data/timeseries/eits/mwts','/data/timeseries/eits/ftd','/data/timeseries/eits/qtax','/data/timeseries/eits/vip','/data/timeseries/eits/resconst','/data/timeseries/eits/qfr','/data/timeseries/eits/advm3','/data/timeseries/eits/mtis','/data/timeseries/eits/hv','/data/timeseries/eits/qss'];
 const paths=new Map(known.flatMap(p=>['GET','POST'].map(method=>[prefix+providerEndpointFingerprint('https://'+host+p,{method}).id,{method,path:p}])));
 const lines=read(base,'provider-endpoint-events.jsonl').split('\n');const rows=new Map();let invalid=0;
 for(const line of lines){if(!line.trim())continue;let e;try{e=JSON.parse(line)}catch{invalid++;continue;}for(const [id,v] of Object.entries(e.communicationPaths?.[host]??{})){const key=prefix+id;if(!ids.has(key))continue;const list=rows.get(key)??[];list.push({at:e.at,observedAt:v.observedAt,requests:v.requests,statuses:v.statuses,outcome:classifyCommunication(v)});rows.set(key,list);}}
 const result=[...ids].map(key=>{const seen=state.communicationSeen?.[key]??null,active=state.active?.[key]??null,observations=(rows.get(key)??[]).sort((a,b)=>a.observedAt-b.observedAt);const matching=observations.filter(x=>x.observedAt===seen?.at&&x.outcome===seen?.outcome);const failed=observations.filter(x=>x.outcome==='FAILED').at(-1)??null;return {endpoint:paths.get(key)??null,identity:key.slice(prefix.length),seen,active,lastFailure:failed,receiptMatchesState:matching.length,latest:observations.slice(-6),historyCount:observations.length};});
 let failures=[];try{failures=read(base,'provider-request-failures.jsonl').split('\n').filter(Boolean).flatMap(line=>{try{const e=JSON.parse(line);return e.host===host&&Date.parse(e.at)>now-3*3600000?[{at:e.at,dataset:e.dataset,category:e.category,phase:e.phase,httpStatus:e.httpStatus,networkCode:e.networkCode}]:[];}catch{return[];}}).slice(-30);}catch{}
 let delivery=null;try{const d=JSON.parse(read(base,'data-alert-delivery.json'));delivery={status:d.status,at:d.at};}catch{}
 const target=Date.parse('2026-12-05T02:21:44.212Z');
 const selected=[];
 for(const line of read(base,'collection-events.jsonl').split('\n')){
  if(!line.trim())continue;
  try{const e=JSON.parse(line),at=Date.parse(e.at);
   if(Math.abs(at-target)<=120000)selected.push({at:e.at,lane:e.lane,job:e.job,status:e.status,phase:e.phase,reason:e.reason,sourceStatus:e.sourceStatus,census:e.providers?.[host]??null,fed:e.providers?.['www.federalreserve.gov']??null,bls:e.providers?.['api.bls.gov']??null});
  }catch{}
 }
 const paired=[];
 for(const line of lines){
  try{const e=JSON.parse(line),at=Date.parse(e.at);if(Math.abs(at-target)<=120000){const v=e.endpointPaths?.[host];if(v)paired.push({at:e.at,census:Object.fromEntries(Object.entries(v).map(([id,x])=>[id,{requests:x.requests,statuses:x.statuses}]))});}}catch{}
 }
 return {collectionEvidence:selected,pairedEndpointReceipts:paired,observedAt:new Date(now).toISOString(),version:state.communicationVersion,activeCount:result.filter(x=>x.active).length,allActiveCount:Object.keys(state.active??{}).length,delivery,events,results:result,failures,invalid,checks:[{id:'read-census-incident',ok:true}]};
}

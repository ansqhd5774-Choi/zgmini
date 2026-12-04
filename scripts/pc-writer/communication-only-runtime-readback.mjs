// #1961 bounded read-only operational evidence. Never import a live writer,
// invoke a provider, mutate alert state, launch a popup, or return raw records.
import fs from 'node:fs';
import path from 'node:path';
import {safeCommunicationPaths} from './provider-endpoint-fingerprint.mjs';
const endpoint=/^[a-z0-9.-]+:[a-f0-9]{32}$/;
function readSmall(base,file,parse){
 try{
  const p=path.join(base,file),a=fs.lstatSync(p);
  if(!a.isFile()||a.isSymbolicLink()||a.size>4*1024*1024)return {status:'UNAVAILABLE'};
  const raw=fs.readFileSync(p,'utf8'),b=fs.lstatSync(p);
  if(a.size!==b.size||a.mtimeMs!==b.mtimeMs)return {status:'CHANGED'};
  return {status:'OBSERVED',value:parse(raw.replace(/^\ufeff/,'')),mtimeMs:b.mtimeMs};
 }catch{return {status:'UNAVAILABLE'};}
}
function outcome(row){
 const entries=Object.entries(row.statuses);
 if(entries.some(([k,n])=>n>0&&(/^[45]\d\d$/.test(k)||k==='NETWORK_ERROR'||k==='TIMEOUT')))return 'FAILED';
 if(entries.every(([k,n])=>n===0||/^2\d\d$/.test(k)||k==='304'))return 'OK';
 return 'UNKNOWN';
}
export function inspectCommunicationRuntime(base,{afterUtc}={}){
 const after=Date.parse(afterUtc),state=readSmall(base,'data-alert-state.json',JSON.parse),
 status=readSmall(base,'data-alert-status.txt',s=>s),
 delivery=readSmall(base,'data-alert-delivery.json',JSON.parse);
 if(!Number.isFinite(after))throw Error('INVALID_OBSERVATION_START');
 const s=state.value??{},seen=s.communicationSeen??{},active=s.active??{},events=Array.isArray(s.events)?s.events:[];
 // The research ACL grants the exact log leaf, not its parent directory.
 // Use the existing authorized leaf reader; never broaden readPaths or alter ACLs.
 const leaf=readSmall(base,'provider-endpoint-events.jsonl',s=>s);
 const complete=typeof leaf.value==='string'&&leaf.value.endsWith('\n');
 const rows=complete?leaf.value.trimEnd().split(/\r?\n/):[];
 const log={status:leaf.status==='OBSERVED'&&!complete?'LOG_INCOMPLETE':leaf.status,lines:rows.slice(-16000),tailTruncated:false,rowsTruncated:rows.length>16000};
 const latest=new Map(),counts={OK:0,FAILED:0,UNKNOWN:0};
 let tagged=0,requests=0,first=null,last=null;
 for(const line of log.status==='OBSERVED'?log.lines:[]){
  let e;try{e=JSON.parse(line)}catch{continue}
  let any=false;
  for(const [host,routes] of Object.entries(safeCommunicationPaths(e?.communicationPaths))){
   for(const [id,row] of Object.entries(routes)){
    if(row.observedAt<after)continue;
    any=true;requests+=row.requests;first=first===null?row.observedAt:Math.min(first,row.observedAt);last=last===null?row.observedAt:Math.max(last,row.observedAt);
    const o=outcome(row);counts[o]++;
    if(o==='UNKNOWN')continue;
    const key=host+':'+id,prior=latest.get(key);
    if(!prior||row.observedAt>prior.at||row.observedAt===prior.at&&o==='FAILED')latest.set(key,{at:row.observedAt,outcome:o});
   }
  }
  if(any)tagged++;
 }
 let reflected=0,pending=0,mismatch=0,pendingBeforeStateWrite=0,pendingAfterStateWrite=0,pendingUnknownTime=0;
 for(const [k,v] of latest){
  const a=seen[k];
  if(!a||a.at<v.at){pending++;if(!Number.isFinite(state.mtimeMs))pendingUnknownTime++;else if(v.at<=state.mtimeMs)pendingBeforeStateWrite++;else pendingAfterStateWrite++;continue}
  if(a.at>v.at||a.outcome===v.outcome){reflected++;continue}
  mismatch++;
 }
 const activeEntries=Object.entries(active),activeTransportOnly=activeEntries.every(([k,v])=>endpoint.test(k)&&seen[k]?.outcome==='FAILED'&&v.lastSeen===seen[k].at&&typeof v.detail==='string'&&v.detail.split(', ').every(c=>/^[45]\d\d$/.test(c)||['NETWORK_ERROR','TIMEOUT'].includes(c)));
 const header=typeof status.value==='string'?status.value.split(/\r?\n/)[0]:null;
 const textMatches=status.status==='OBSERVED'&&header===(activeEntries.length?'ZGMINI 통신 경고':'ZGMINI: 확인된 활성 통신 경고 없음');
 const transitionCounts={failed:0,recovered:0,nonTransportPopup:0};
 for(const e of events){if(e.at<after)continue;if(e.status==='COMMUNICATION_FAILED')transitionCounts.failed++;if(e.status==='COMMUNICATION_RECOVERED')transitionCounts.recovered++;if(['ACTIVE','FAILED','RECOVERED'].includes(e.status))transitionCounts.nonTransportPopup++;}
 const allowedDelivery=['WINDOW_STARTED','WINDOW_ALREADY_OPEN','WINDOW_FAILED','WINDOW_STATE_UNKNOWN','PLATFORM_UNSUPPORTED'];
 return {stateRead:state.status,logRead:log.status,statusRead:status.status,communicationVersion:s.communicationVersion??null,legacyCount:Object.keys(s.legacyActive??{}).length,activeCount:activeEntries.length,activeTransportOnly,textMatches,logTailTruncated:log.tailTruncated??false,logRowsTruncated:log.rowsTruncated??false,taggedRecords:tagged,actualRequests:requests,firstObservation:first===null?null:new Date(first).toISOString(),lastObservation:last===null?null:new Date(last).toISOString(),counts,knownEndpoints:latest.size,reflected,pending,mismatch,pendingBeforeStateWrite,pendingAfterStateWrite,pendingUnknownTime,stateWrittenAt:Number.isFinite(state.mtimeMs)?new Date(state.mtimeMs).toISOString():null,transitionCounts,delivery:delivery.status==='OBSERVED'&&delivery.value?.at>=after&&allowedDelivery.includes(delivery.value.status)?delivery.value.status:null,checks:[{id:'readback',stateObserved:state.status==='OBSERVED',logObserved:log.status==='OBSERVED',newScope:s.communicationVersion===1,actualTransport:tagged>0&&requests>0,activeTransportOnly,textMatches,reflectedAll:latest.size>0&&pending===0&&mismatch===0}]};
}

 // Diagnose the exact log reader condition without returning paths or contents.
 export function inspectCommunicationExecution(base,{afterUtc}={}){
  const after=Date.parse(afterUtc);
  const probe=name=>{
   try{const p=path.join(base,name),s=fs.lstatSync(p);return {status:'PRESENT',file:s.isFile(),directory:s.isDirectory(),symlink:s.isSymbolicLink(),bytes:s.size,modifiedAt:new Date(s.mtimeMs).toISOString()};}
   catch(e){return {status:'UNAVAILABLE',code:['ENOENT','EACCES','EPERM','ERR_ACCESS_DENIED'].includes(e.code)?e.code:'OTHER'};}
  };
  const receipt=name=>{const p=probe(name),v=readSmall(base,name,JSON.parse),x=v.value??{},at=Date.parse(x.at??'');return {...p,read:v.status,at:Number.isFinite(at)?new Date(at).toISOString():null,afterInstallClaim:Number.isFinite(at)&&at>=after,source:/^[a-f0-9]{40}$/.test(x.source??'')?x.source:null,statusCode:/^[A-Z0-9_]{1,80}$/.test(x.status??'')?x.status:null,collectionExit:Number.isInteger(x.collection?.status)?x.collection.status:null};};
  const log=probe('provider-endpoint-events.jsonl');
  let parent,fd,readTest;
  try{const s=fs.lstatSync(base);parent={directory:s.isDirectory(),symlink:s.isSymbolicLink()};}catch(e){parent={code:e.code==='ERR_ACCESS_DENIED'?'ERR_ACCESS_DENIED':'OTHER'};}
  if(log.status==='PRESENT'&&log.file&&!log.symlink&&log.bytes>0)try{fd=fs.openSync(path.join(base,'provider-endpoint-events.jsonl'),'r');const st=fs.fstatSync(fd),buf=Buffer.alloc(1);readTest={bytes:fs.readSync(fd,buf,0,1,st.size-1)};}catch(e){readTest={code:['ENOENT','EACCES','EPERM','ERR_ACCESS_DENIED'].includes(e.code)?e.code:'OTHER'};}finally{if(fd!==undefined)try{fs.closeSync(fd)}catch{}}
  return {parent,log,readTest:readTest??null,alert:receipt('data-alert-state.json'),collection:receipt('local-collection-last-run.json'),cycle:receipt('local-cycle-last-run.json'),checks:[{id:'execution'}]};
 }

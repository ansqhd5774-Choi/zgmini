// One-way identity of an HTTP METHOD + hostname + pathname.
// No URL, query parameters, credentials or raw paths are persisted.
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const METHODS=new Set(['GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS']);
const HOST=/^(?=.{4,180}$)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;
export const PROVIDER_ENDPOINTS_PER_HOST_MAX=128;
export function providerEndpointFingerprint(input,init){
 try{
  const raw=typeof input==='string'||input instanceof URL?input:input?.url;
  if(typeof raw!=='string'&&!(raw instanceof URL))return null;
  const u=new URL(raw);
  if(!['http:','https:'].includes(u.protocol)||!HOST.test(u.hostname)||u.pathname.length>1500)return null;
  const m=String(init?.method??(typeof input==='object'?input?.method:null)??'GET').toUpperCase();
  if(!METHODS.has(m))return null;
  // Query strings distinguish SERIES/RESOURCES, not HTTP endpoint method+path.
  // Path secrets are never returned, only a bounded one-way digest.
  const id=createHash('sha256').update(m+'\0'+u.hostname+'\0'+u.pathname).digest('hex').slice(0,32);
  return {host:u.hostname,id};
 }catch{return null;}
}

// Observe only the real fetch, inside quota/retirement guards. Unknown local
// exceptions/cancellation are not promoted to network failures.
const TRANSPORT_CODES=new Set(['ENOTFOUND','EAI_AGAIN','ECONNRESET','ECONNREFUSED','ECONNABORTED','ETIMEDOUT','EHOSTUNREACH','ENETUNREACH','EPIPE','UND_ERR_CONNECT_TIMEOUT','UND_ERR_HEADERS_TIMEOUT','UND_ERR_BODY_TIMEOUT','UND_ERR_SOCKET','CERT_HAS_EXPIRED','CERT_NOT_YET_VALID','DEPTH_ZERO_SELF_SIGNED_CERT','SELF_SIGNED_CERT_IN_CHAIN','UNABLE_TO_VERIFY_LEAF_SIGNATURE','UNABLE_TO_GET_ISSUER_CERT','UNABLE_TO_GET_ISSUER_CERT_LOCALLY','ERR_TLS_CERT_ALTNAME_INVALID']);
const transportStatus=error=>{
 const c=error?.cause?.code??error?.code;
 return error?.name==='TimeoutError'?'TIMEOUT':TRANSPORT_CODES.has(c)?'NETWORK_ERROR':'UNKNOWN';
};
// Only the existing explicit collector retry chain may resolve mixed receipts.
// Original header/transport counts are retained verbatim. This evidence never
// includes the request URL, query, body, credentials, or exception object.
const ATTEMPT=Symbol.for('zgmini.communication.retry-attempt.v1');
const okStatus=s=>/^2[0-9]{2}$/.test(s)||s==='304';
const badStatus=s=>/^[45][0-9]{2}$/.test(s)||['NETWORK_ERROR','TIMEOUT'].includes(s);
const validStatus=s=>typeof s==='string'&&(/^[1-5][0-9]{2}$/.test(s)||['NETWORK_ERROR','TIMEOUT','UNKNOWN'].includes(s));
// Stable identity is derived exclusively from public selector values. Never
// hash a credential, arbitrary URL, arbitrary POST body, or request header.
export function logicalCommunicationIdentity(input,init){
 try{
  const u=new URL(input),method=String(init?.method??'GET').toUpperCase();
  let spec;
  if(u.origin==='https://api.census.gov'&&method==='GET'&&['/data/timeseries/eits/m3','/data/timeseries/eits/bfs'].includes(u.pathname)){
   const allow=new Set(['get','time','category_code','seasonally_adj','for','key']);
   if([...u.searchParams.keys()].some(k=>!allow.has(k)||u.searchParams.getAll(k).length!==1))return null;
   const year=u.searchParams.get('time'),category=u.searchParams.get('category_code'),get=u.searchParams.get('get'),season=u.searchParams.get('seasonally_adj'),geo=u.searchParams.get('for');
   if(!/^20\d{2}$/.test(year??'')||u.pathname.endsWith('/m3')&&!['MDM','MTM','NXA'].includes(category)||u.pathname.endsWith('/bfs')&&category!==null||
    get!==null&&!/^(?:data_type_code,time_slot_id,seasonally_adj,category_code,cell_value,error_data)$/.test(get)||season!==null&&season!=='yes'||geo!==null&&geo!=='us:*')return null;
   spec=[method,u.origin,u.pathname,year,category,get,season,geo];
  }else if(u.href==='https://api.bls.gov/publicAPI/v2/timeseries/data/'&&method==='POST'&&typeof init?.body==='string'){
   const body=JSON.parse(init.body);
   if(!body||Object.keys(body).some(k=>!['seriesid','startyear','endyear','registrationkey'].includes(k))||!Array.isArray(body.seriesid)||!body.seriesid.length||body.seriesid.length>100||!body.seriesid.every(x=>typeof x==='string'&&/^[A-Z0-9]{1,32}$/.test(x))||!/^20\d{2}$/.test(body.startyear)||!/^20\d{2}$/.test(body.endyear))return null;
   spec=[method,u.origin,u.pathname,[...new Set(body.seriesid)].sort(),body.startyear,body.endyear];
  }else return null;
  return createHash('sha256').update(JSON.stringify(spec)).digest('hex').slice(0,32);
 }catch{return null;}
}
export function effectiveCommunicationCounts(row){
 const original={requests:row.requests,statuses:{...row.statuses}};
 const proofs=row.retryChains;
 if(!Array.isArray(proofs)||!proofs.length||proofs.length>128)return original;
 const statuses={...original.statuses},remaining={...original.statuses};let requests=original.requests;
 for(const chain of proofs){
  if(!Array.isArray(chain)||chain.length<1||chain.length>2)return original;
  const terminals=[];
  for(const item of chain){
   if(!item||Object.keys(item).length!==2||!validStatus(item.status)||!['NOT_READ','OK','TIMEOUT','NETWORK_ERROR','UNKNOWN'].includes(item.body))return original;
   if((remaining[item.status]??0)<1)return original;
   remaining[item.status]--;statuses[item.status]--;requests--;
   const terminal=okStatus(item.status)?item.body==='OK'?item.status:item.body==='NOT_READ'?'UNKNOWN':item.body:item.status;
   terminals.push(terminal);
  }
  // Unknown end cannot overwrite a known earlier failure.
  const last=terminals.at(-1),terminal=last==='UNKNOWN'?terminals.filter(badStatus).at(-1)??last:last;
  statuses[terminal]=(statuses[terminal]??0)+1;requests++;
 }
 if(requests<1||Object.values(statuses).some(n=>!Number.isSafeInteger(n)||n<0)||Object.values(statuses).reduce((a,b)=>a+b,0)!==requests)return original;
 return {requests,statuses:Object.fromEntries(Object.entries(statuses).filter(([,n])=>n>0))};
}
export function observeCommunicationFetch(originalFetch,{now=Date.now}={}){
 const paths=Object.create(null),chains=new Map();
 const fetch=async(input,init)=>{
  const route=providerEndpointFingerprint(input,init);
  const marker=init?.[ATTEMPT];
  let networkInit=init,entry=null;
  if(marker){
   // Copy only when a private marker is present; never pass marker to network.
   networkInit={...init};delete networkInit[ATTEMPT];
   try{
    const url=typeof input==='string'?input:input instanceof URL?input.href:null;
    const method=String(init?.method??'GET').toUpperCase();
    const supported=route&&url&&(route.host==='api.census.gov'&&method==='GET'&&/^https:\/\/api\.census\.gov\/data\/timeseries\/eits\/(m3|bfs)\?/.test(url)||route.host==='api.bls.gov'&&method==='POST'&&url==='https://api.bls.gov/publicAPI/v2/timeseries/data/'&&typeof init.body==='string');
    if(supported&&marker.chain&&typeof marker.chain==='object'&&Number.isSafeInteger(marker.attempt)&&marker.attempt>=1&&marker.attempt<=2){
     let chain=chains.get(marker.chain);
     if(!chain&&chains.size<16000){chain={url,method,body:init.body,route,logicalId:logicalCommunicationIdentity(url,init),rows:[],invalid:false};chains.set(marker.chain,chain);}
     if(!chain)entry={marker,status:null,omitted:true};
     if(chain){
      if(chain.url!==url||chain.method!==method||chain.body!==init.body||chain.rows.length>=2||chain.rows.some(x=>x.marker.attempt===marker.attempt))chain.invalid=true;
      else{entry={marker,status:null};chain.rows.push(entry);}
     }
    }
   }catch{/* no evidence must not affect transport */}
  }
  const record=status=>{
   try{
    if(!route)return;
    const routes=paths[route.host]??(Object.keys(paths).length<128?(paths[route.host]=Object.create(null)):null);
    if(!routes)return;
    const row=routes[route.id]??(Object.keys(routes).length<PROVIDER_ENDPOINTS_PER_HOST_MAX?
     (routes[route.id]={requests:0,statuses:{},observedAt:0}):null);
    if(!row)return;
    const at=now();
    if(!Number.isSafeInteger(at)||at<1)return;
    row.observedAt=Math.max(row.observedAt,at);
    row.requests++;row.statuses[status]=(row.statuses[status]??0)+1;
    if(entry){entry.status=status;entry.at=at;if(entry.omitted)row.retryEvidenceIncomplete=true;}
   }catch{/* observation must not alter a request */}
  };
  try{
   const response=await originalFetch(input,networkInit);
   record(/^[1-5][0-9]{2}$/.test(String(response?.status))?String(response.status):'UNKNOWN');
   return response;
  }catch(error){record(transportStatus(error));throw error;}
 };
 const finalize=()=>{
  for(const routes of Object.values(paths))for(const row of Object.values(routes)){delete row.retryChains;delete row.logicalRequests;}
  for(const [marker,chain] of chains){
   const row=paths[chain.route.host]?.[chain.route.id];if(!row)continue;
   const ordered=chain.rows.slice().sort((a,b)=>a.marker.attempt-b.marker.attempt);
   const proof=ordered.filter(a=>validStatus(a.status)).map(a=>({status:a.status,body:a.marker.bodyStatus==='OK'?'OK':a.marker.bodyStatus==='ERROR'?transportStatus(a.marker.bodyError):'NOT_READ'}));
   const complete=!chain.invalid&&marker.finished===true&&marker.count===ordered.length&&ordered.length>=1&&ordered.length<=2&&ordered.every((a,i)=>a.marker.attempt===i+1&&validStatus(a.status));
   const add=p=>{const list=row.retryChains??(row.retryChains=[]);if(list.length<128)list.push(p);else row.retryEvidenceIncomplete=true;};
   if(complete){if(proof.length>1||!['OK','NOT_READ'].includes(proof[0].body))add(proof);}
   else{
    // A quota guard, cancellation, or missing later attempt cannot erase an
    // already observed body transport failure. No chain recovery is inferred.
    for(const item of proof)if(okStatus(item.status)&&!['OK','NOT_READ'].includes(item.body))add([item]);
    if(chain.invalid||ordered.some(a=>!validStatus(a.status)))row.retryEvidenceIncomplete=true;
   }
   if(chain.logicalId&&!chain.invalid&&proof.length&&proof.length===ordered.length&&ordered.every(a=>Number.isSafeInteger(a.at)&&a.at>0)){
    const list=row.logicalRequests??(row.logicalRequests=[]);
    if(list.length<128)list.push({id:chain.logicalId,at:Math.max(...ordered.map(a=>a.at)),complete,attempts:proof});else row.retryEvidenceIncomplete=true;
   }
  }
  return paths;
 };
 return {fetch,paths,finalize};
}
const validLogicalReceipt=x=>x&&Object.keys(x).length===4&&typeof x.id==='string'&&/^[a-f0-9]{32}$/.test(x.id)&&Number.isSafeInteger(x.at)&&x.at>0&&typeof x.complete==='boolean'&&Array.isArray(x.attempts)&&x.attempts.length>=1&&x.attempts.length<=2&&x.attempts.every(item=>item&&Object.keys(item).length===2&&validStatus(item.status)&&['NOT_READ','OK','TIMEOUT','NETWORK_ERROR','UNKNOWN'].includes(item.body));
export function logicalCommunicationReceipts(row){
 if(!Array.isArray(row.logicalRequests)||!row.logicalRequests.length||row.logicalRequests.length>128)return null;
 const remaining={...row.statuses},requests=[];
 for(const x of row.logicalRequests){
  if(!validLogicalReceipt(x)||x.at>row.observedAt)return null;
  const counts={};for(const a of x.attempts){if((remaining[a.status]??0)<1)return null;remaining[a.status]--;counts[a.status]=(counts[a.status]??0)+1;}
  const effective=effectiveCommunicationCounts({requests:x.attempts.length,statuses:counts,retryChains:x.complete?[x.attempts]:x.attempts.map(a=>[a])});
  const failures=Object.keys(effective.statuses).filter(s=>badStatus(s)&&effective.statuses[s]>0);
  const verdict=failures.length?'FAILED':x.complete&&Object.keys(effective.statuses).every(okStatus)?'OK':'UNKNOWN';
  requests.push({id:x.id,at:x.at,verdict,detail:failures.sort().join(', ')});
 }
 const statuses=Object.fromEntries(Object.entries(remaining).filter(([,n])=>n>0));
 return {requests,residual:{requests:Object.values(statuses).reduce((n,x)=>n+x,0),statuses}};
}
export function safeCommunicationPaths(value){
 const out={};
 for(const [host,routes] of Object.entries(value??{}).slice(0,128)){
  if(!HOST.test(host)||!routes||typeof routes!=='object'||Array.isArray(routes))continue;
  const safe={};
  for(const [id,row] of Object.entries(routes).slice(0,PROVIDER_ENDPOINTS_PER_HOST_MAX)){
   if(!/^[a-f0-9]{32}$/.test(id)||!Number.isSafeInteger(row?.requests)||row.requests<1||
      !Number.isSafeInteger(row.observedAt)||row.observedAt<1||!row.statuses||
      typeof row.statuses!=='object'||Array.isArray(row.statuses))continue;
   const entries=Object.entries(row.statuses);
   if(entries.some(([k,n])=>!(/^[1-5][0-9]{2}$/.test(k)||['NETWORK_ERROR','TIMEOUT','UNKNOWN'].includes(k))||!Number.isSafeInteger(n)||n<0)||
      entries.reduce((n,[,v])=>n+v,0)!==row.requests)continue;
   const clean={requests:row.requests,statuses:Object.fromEntries(entries),observedAt:row.observedAt};
   // Exact bounded reconstruction, never accept arbitrary supplied effective counts.
   if(Array.isArray(row.retryChains)&&row.retryChains.length<=128&&row.retryChains.every(chain=>Array.isArray(chain)&&chain.length>=1&&chain.length<=2&&chain.every(item=>item&&Object.keys(item).length===2&&validStatus(item.status)&&['NOT_READ','OK','TIMEOUT','NETWORK_ERROR','UNKNOWN'].includes(item.body)))){
    clean.retryChains=row.retryChains.map(chain=>chain.map(({status,body})=>({status,body})));
   }
   if(Array.isArray(row.logicalRequests)&&row.logicalRequests.length<=128&&row.logicalRequests.every(validLogicalReceipt)){
    clean.logicalRequests=row.logicalRequests.map(({id,at,complete,attempts})=>({id,at,complete,attempts:attempts.map(({status,body})=>({status,body}))}));
   }
   if(row.retryEvidenceIncomplete===true||row.logicalRequests!==undefined&&!clean.logicalRequests)clean.retryEvidenceIncomplete=true;
   safe[id]=clean;
  }
  if(Object.keys(safe).length)out[host]=safe;
 }
 return out;
}

export const PROVIDER_ENDPOINT_LOG='provider-endpoint-events.jsonl';
export const INDEPENDENT_COLLECTORS=new Set(['ALPACA_INCREMENTAL','SECTOR_PROVISIONAL']);
const HOST_SAFE=/^(?=.{4,180}$)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;
const CODE=/^[1-5][0-9]{2}$/;
const numeric=n=>Number.isSafeInteger(n)&&n>=0;

export function appendProviderEndpointEvent(base,report,{fileSystem=fs}={}){
 const at=typeof report.at==='string'&&Number.isFinite(Date.parse(report.at))?report.at:null;
 if(!at)throw Error('ENDPOINT_EVENT_TIME_INVALID');
 const endpoints={};
 for(const [host,routes] of Object.entries(report.endpointPaths??{}).slice(0,128)){
  if(!HOST_SAFE.test(host)||!routes||typeof routes!=='object'||Array.isArray(routes))continue;
  const safe={};
  for(const [id,row] of Object.entries(routes).slice(0,PROVIDER_ENDPOINTS_PER_HOST_MAX)){
   if(!/^[0-9a-f]{32}$/.test(id)||!numeric(row?.requests)||row.requests<1||
      !row.statuses||typeof row.statuses!=='object'||Array.isArray(row.statuses))continue;
   const statuses=Object.fromEntries(Object.entries(row.statuses).filter(([k,n])=>
    (CODE.test(k)||k==='NETWORK_ERROR'||k==='PROVIDER_QUOTA_GUARD')&&numeric(n)));
   if(Object.values(statuses).reduce((n,x)=>n+x,0)!==row.requests)continue;
   safe[id]={requests:row.requests,statuses};
  }
  if(Object.keys(safe).length)endpoints[host]=safe;
 }
 const omitted=numeric(report.endpointTrackingOmitted)?report.endpointTrackingOmitted:0;
 const collector=INDEPENDENT_COLLECTORS.has(report.collector)?report.collector:null;
 const communicationPaths=safeCommunicationPaths(report.communicationPaths);
 const record={at,...(collector?{collector}:{}),endpointPaths:endpoints,endpointTrackingOmitted:omitted,...(Object.keys(communicationPaths).length?{communicationPaths}:{})};
 fileSystem.appendFileSync(path.join(base,PROVIDER_ENDPOINT_LOG),JSON.stringify(record)+'\n');
 return {observedHosts:Object.keys(endpoints).length,omitted};
}

export function readProviderEndpointEvents(base,{fileSystem=fs}={}){
 const log=path.join(base,PROVIDER_ENDPOINT_LOG);
 let fd,statStart,statEnd,buffer,start=0;
 try{
  const a=fileSystem.lstatSync(base),b=fileSystem.lstatSync(log);
  if(!a.isDirectory()||a.isSymbolicLink()||!b.isFile()||b.isSymbolicLink()||!b.size)
   return {status:'LOG_UNAVAILABLE',lines:[],tailTruncated:false,rowsTruncated:false};
  fd=fileSystem.openSync(log,'r');statStart=fileSystem.fstatSync(fd);
  const size=Math.min(statStart.size,8*1024*1024);start=statStart.size-size;
  buffer=Buffer.alloc(size);let used=0;
  while(used<size){const n=fileSystem.readSync(fd,buffer,used,size-used,start+used);if(!n)throw Error('READ_INCOMPLETE');used+=n;}
  statEnd=fileSystem.fstatSync(fd);
  if(statStart.size!==statEnd.size||statStart.mtimeMs!==statEnd.mtimeMs)
   return {status:'LOG_CHANGED',lines:[],tailTruncated:false,rowsTruncated:false};
 }catch{return {status:'LOG_UNAVAILABLE',lines:[],tailTruncated:false,rowsTruncated:false};}
 finally{if(fd!==undefined)try{fileSystem.closeSync(fd);}catch{}}
 const tailTruncated=start>0;
 let lines=buffer.toString('utf8').split('\n');
 if(tailTruncated)lines.shift();
 lines.pop();
 const rowsTruncated=lines.length>16000;
 if(rowsTruncated)lines=lines.slice(-16000);
 return {status:'OBSERVED',lines,tailTruncated,rowsTruncated};
}

// Passive observer for independently executing collectors outside collect-local.
// The original fetch (including provider quota guards) always determines success
// and failure; the optional receipt must never change collector behavior.
export function observeIndependentProviderFetch(base,collector,originalFetch,{
 append=appendProviderEndpointEvent,now=Date.now
}={}){
 if(!INDEPENDENT_COLLECTORS.has(collector)||typeof originalFetch!=='function')
  throw Error('UNAPPROVED_INDEPENDENT_COLLECTOR');
 return async(input,init)=>{
  const identity=providerEndpointFingerprint(input,init);
  const record=status=>{
   if(!identity)return;
   try{
    append(base,{at:new Date(now()).toISOString(),collector,
     endpointPaths:{[identity.host]:{[identity.id]:{
      requests:1,statuses:{[String(status)]:1}
     }}},endpointTrackingOmitted:0});
   }catch{/* Telemetry must never interrupt approved raw collection. */}
  };
  try{
   const response=await originalFetch(input,init);
   record(response.status);
   return response;
  }catch(error){
   record(error?.code==='PROVIDER_QUOTA_GUARD'?'PROVIDER_QUOTA_GUARD':'NETWORK_ERROR');
   throw error;
  }
 };
}

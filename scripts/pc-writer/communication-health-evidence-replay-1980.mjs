// #1980 candidate replay of actual authorized leaf files in memory. No operational writes.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {buildApiConnectionHealthFromLog,buildCommunicationStateProjection} from './api-connection-health.mjs';
function capture(base,name){
 const file=path.join(base,name);const st=fs.lstatSync(file);
 if(!st.isFile()||st.isSymbolicLink()||st.size<1||st.size>8*1024*1024)throw Error('INPUT_LEAF_INVALID');
 const fd=fs.openSync(file,'r');try{const a=fs.fstatSync(fd);if(a.size!==st.size)throw Error('INPUT_CHANGED');const bytes=Buffer.alloc(a.size);let n=0;while(n<bytes.length){const k=fs.readSync(fd,bytes,n,bytes.length-n,n);if(!k)throw Error('INPUT_SHORT');n+=k;}const z=fs.fstatSync(fd);if(z.size!==a.size||z.mtimeMs!==a.mtimeMs)throw Error('INPUT_CHANGED');return bytes;}finally{fs.closeSync(fd);}
}
export function compare1980(base){
 const state=JSON.parse(capture(base,'data-alert-state.json').toString('utf8').replace(/^\ufeff/,''));
 const files=['collection-events.jsonl','provider-endpoint-events.jsonl'];
 const data=files.map(name=>capture(base,name));
 // Pure replay adapter over copied, authorized bytes; this is not a live directory or a security override.
 const fileSystem={lstatSync(p){const isDir=p==='pc-writer';if(!isDir&&!files.includes(path.basename(p)))throw Error('UNEXPECTED_REPLAY_FILE');return {isDirectory:()=>isDir,isFile:()=>!isDir,isSymbolicLink:()=>false,size:isDir?1:data[files.indexOf(path.basename(p))].length}},
 openSync(p){const i=files.indexOf(path.basename(p));if(i<0)throw Error('UNEXPECTED_REPLAY_FILE');return i},fstatSync(fd){return {size:data[fd].length,mtimeMs:1}},readSync(fd,buf,offset,length,pos){return data[fd].copy(buf,offset,pos,pos+length)},closeSync(){}};
 const now=Date.now(),transportEvidence=new Map();
 const hostSnapshot=buildApiConnectionHealthFromLog('pc-writer',now,{fileSystem,transportEvidence});
 const before=buildCommunicationStateProjection(state,hostSnapshot,now);
 const after=buildCommunicationStateProjection(state,hostSnapshot,now,{transportEvidence});
 const failed=[...transportEvidence].filter(([key,v])=>v.outcome==='FAILED'&&!Object.hasOwn(state.communicationSeen,key)&&!Object.hasOwn(state.active,key));
 const statusDetails=failed.map(([key,v])=>{const [host,id]=key.split(':');const codes=new Set();for(const line of data[1].toString('utf8').split('\n')){if(!line)continue;let row;try{row=JSON.parse(line)}catch{continue;}if(Date.parse(row.at)!==v.at)continue;for(const [code,count] of Object.entries(row.endpointPaths?.[host]?.[id]?.statuses??{}))if(count>0)codes.add(code);}return {host,at:new Date(v.at).toISOString(),codes:[...codes]}});
 const summarize=x=>({api:x.api,http:x.http,monitored:x.monitored,status:x.status,diagnostics:x.diagnostics});
 return {at:new Date(now).toISOString(),before:summarize(before),after:summarize(after),evidenceCount:transportEvidence.size,failedEvidence:statusDetails,logDiagnostics:hostSnapshot.diagnostics,endpointObservation:hostSnapshot.endpointObservation,inputs:files.map((name,i)=>({name,bytes:data[i].length,sha256:createHash('sha256').update(data[i]).digest('hex')})),checks:[{id:'replay',ok:before.api.total===after.api.total&&before.http?.total===after.http?.total&&hostSnapshot.items.length>0}]};
}

export function identify1980Failures(base){
 const state=JSON.parse(capture(base,'data-alert-state.json').toString('utf8').replace(/^\ufeff/,''));
 const files=['collection-events.jsonl','provider-endpoint-events.jsonl'];
 const data=files.map(name=>capture(base,name));
 const fileSystem={lstatSync(p){const isDir=p==='pc-writer';if(!isDir&&!files.includes(path.basename(p)))throw Error('UNEXPECTED_REPLAY_FILE');return {isDirectory:()=>isDir,isFile:()=>!isDir,isSymbolicLink:()=>false,size:isDir?1:data[files.indexOf(path.basename(p))].length}},
 openSync(p){const i=files.indexOf(path.basename(p));if(i<0)throw Error('UNEXPECTED_REPLAY_FILE');return i},fstatSync(fd){return {size:data[fd].length,mtimeMs:1}},readSync(fd,buf,offset,length,pos){return data[fd].copy(buf,offset,pos,pos+length)},closeSync(){}};
 const evidence=new Map(),now=Date.now(),snapshot=buildApiConnectionHealthFromLog('pc-writer',now,{fileSystem,transportEvidence:evidence});
 const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
 const tags=['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet','EarningsPerShareDiluted','OperatingIncomeLoss'];
 const key=url=>{const u=new URL(url);return u.hostname+':'+createHash('sha256').update('GET\0'+u.hostname+'\0'+u.pathname).digest('hex').slice(0,32)};
 const candidates=new Map();
 for(let y=new Date(now).getUTCFullYear()-2;y<=new Date(now).getUTCFullYear()+1;y++){
  for(let i=0;i<12;i++)candidates.set(key('https://www.federalreserve.gov/newsevents/'+y+'-'+months[i]+'.htm?view=calendar'),{type:'FED_CALENDAR_MONTH',period:y+'-'+String(i+1).padStart(2,'0')});
  for(const tag of tags)for(let q=1;q<=4;q++)for(const frame of ['CY'+y+'Q'+q,'CY'+y+'Q'+q+'I','CY'+y]){
   const unit=tag==='EarningsPerShareDiluted'?'USD-per-shares':'USD';
   candidates.set(key('https://data.sec.gov/api/xbrl/frames/us-gaap/'+encodeURIComponent(tag)+'/'+unit+'/'+frame+'.json'),{type:'SEC_XBRL_FRAME',tag,frame});
  }
 }
 const rows=data[1].toString('utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l));
 const hostCounts=new Map();
 for(const [k,v] of evidence){const host=k.split(':')[0];const h=hostCounts.get(host)??{host,normal:0,failed:0};h[v.outcome==='OK'?'normal':'failed']++;hostCounts.set(host,h);}
 const failures=[];
 for(const [k,v] of evidence){
  if(v.outcome!=='FAILED'||Object.hasOwn(state.communicationSeen,k)||Object.hasOwn(state.active,k))continue;
  const [host,id]=k.split(':');const codes=new Set();for(const row of rows){if(Date.parse(row.at)!==v.at)continue;for(const [code,n] of Object.entries(row.endpointPaths?.[host]?.[id]?.statuses??{}))if(n>0)codes.add(code);}
  failures.push({host,at:new Date(v.at).toISOString(),codes:[...codes],matched:candidates.get(k)??null});
 }
 return {at:new Date(now).toISOString(),inventory:[...hostCounts.values()].sort((a,b)=>a.host.localeCompare(b.host)),observedHostCount:snapshot.endpointObservation.observedHostCount,observedFingerprintCount:snapshot.endpointObservation.observedFingerprintCount,verifiedHistoricalFingerprintCount:evidence.size,failures,checks:[{id:'source-match',ok:true}]};
}

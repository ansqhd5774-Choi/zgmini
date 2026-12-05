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

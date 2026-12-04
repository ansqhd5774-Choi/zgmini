import fs from 'node:fs';
import path from 'node:path';
const cutoff=Date.parse('2026-12-04T06:20:00Z');
const code=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(x)?x:null;
const read=(base,name,jsonl=false)=>{try{const file=path.join(base,name);if(fs.statSync(file).size>64*1024*1024)return {state:'LIMIT',rows:[]};const raw=fs.readFileSync(file,'utf8');if(!jsonl)return {state:'READ',value:JSON.parse(raw.replace(/^\uFEFF/,''))};const rows=[];let malformed=0;for(const l of raw.split(/\r?\n/)){if(!l.trim())continue;try{rows.push(JSON.parse(l))}catch{malformed++}}return {state:malformed?'PARTIAL':'READ',rows}}catch(e){return {state:e.code==='ENOENT'?'MISSING':'UNREADABLE',rows:[]}}};
export function inspectInstalledAlertDiagnostics(base){
 const collection=read(base,'collection-events.jsonl',true),writer=read(base,'local-writer-last-run.json'),state=read(base,'data-alert-state.json'),config=read(base,'config.json');
 const recent=collection.rows.filter(x=>Date.parse(x.at)>=cutoff);
 const feeds=recent.flatMap(x=>(x.feeds??[]).map(f=>({at:x.at,key:code(f.key),status:code(f.status),reason:code(f.reason),targets:Array.isArray(f.targets)?f.targets.map(code).filter(Boolean):[]})));
 const w=writer.value??{},v=w.marketValidation;
 const postInstall=Date.parse(w.at)>=cutoff;
 const result={files:{collection:collection.state,writer:writer.state,state:state.state,config:config.state},cutoff:new Date(cutoff).toISOString(),collection:{recentCount:recent.length,latest:recent.at(-1)?.at??null,feedCount:feeds.length,failedFeeds:feeds.filter(f=>f.status==='FAILED').slice(-30)},writer:{at:w.at??null,source:code(w.source),currentSourceMatches:w.source===config.value?.source,installedSourceMatches:w.source==='79134db95a29445547e23980784f44d41ae7e3e8',postInstall,status:code(w.status),marketStatus:code(w.market?.status),diagnostic:v?{branch:code(v.branch),domainCount:v.domainCount,overallReady:v.overallReady,issues:(v.issues??[]).map(x=>({id:code(x.id),reason:code(x.reason)}))}:null,failures:(w.failures??[]).map(x=>({id:code(x.id),reason:code(x.reason)}))},alerts:Object.keys(state.value?.active??{}).map(code).filter(Boolean),checks:[1]};
 return result;
}

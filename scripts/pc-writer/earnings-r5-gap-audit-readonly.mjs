import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
const from='2025-12-01',to='2026-02-28';
const inRange=d=>typeof d==='string'&&d>=from&&d<=to;
const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100;
const dates=()=>Array.from({length:90},(_,i)=>new Date(Date.parse(from)+i*86400000).toISOString().slice(0,10));
function read(base,p){try{return {status:'PRESENT',data:JSON.parse(fs.readFileSync(path.join(base,p),'utf8'))};}catch(e){return {status:e.code==='ENOENT'?'MISSING':'UNREADABLE',data:null};}}
function points(t){return (Array.isArray(t)?t:[]).filter(p=>inRange(p.label??p.date)&&valid(p.value??p.score)).map(p=>({date:p.label??p.date,value:p.value??p.score}));}
export function inspectEarningsGap(base){
 const root='manual-input/e1-r5/',sec=root+'sec-guidance-r17/';
 const ledgers=['checkpoint.json','historical-backfill-r1.json','historical-backfill-r2.json','historical-backfill-r3.json'].map(file=>{const r=read(base,sec+file),entries=Object.values(r.data?.completed??{});return {file,status:r.status,total:entries.length,inRange:entries.filter(x=>inRange(x.filed)).map(x=>({cik:x.cik,filed:x.filed,accessionNumber:x.accessionNumber})),asOf:r.data?.asOf??null};});
 const cfo=['releases.json','production-history-r1.json'].map(file=>{const r=read(base,root+'cfo-survey-r1/'+file);return {file,status:r.status,rows:r.data?.rows??null,keys:Object.keys(r.data??{})};});
 const candidate=read(base,'local-earnings-e1-r5-production-candidate.json');
 const candidatePoints=points(candidate.data?.trend);
 const db=new DatabaseSync(path.join(base,'storage/core.sqlite'),{readOnly:true});
 try{
 const current=db.prepare("SELECT body FROM market_public_snapshots_v1 WHERE snapshot_key='current'").get();
 const domain=b=>JSON.parse(b).domains?.find(x=>x.id==='earnings');
 const currentPoints=current?points(domain(current.body)?.trend):[];
 const snapshots=db.prepare('SELECT snapshot_key,body FROM market_public_snapshots_v1 WHERE snapshot_key BETWEEN ? AND ? ORDER BY snapshot_key').all(from,to);
 const byDate=new Map(snapshots.map(r=>[r.snapshot_key,domain(r.body)]));
 const days=dates().map(date=>({date,candidate:candidatePoints.some(p=>p.date===date),published:currentPoints.some(p=>p.date===date),snapshot:byDate.has(date),snapshotScoreValid:valid(byDate.get(date)?.score)}));
 return {from,to,days,ledgers,cfo,candidate:{status:candidate.status,methodology:candidate.data?.methodologyVersion??null,points:candidatePoints},currentPoints,operationalWrites:0,providerCalls:0};
 }finally{db.close();}
}

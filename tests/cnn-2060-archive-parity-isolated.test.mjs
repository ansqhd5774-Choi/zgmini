import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
function index(rows){
 if(!Array.isArray(rows))throw Error('INVALID');
 const m=new Map();
 for(const r of rows){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(r?.snapshot_key??'')||m.has(r.snapshot_key)||typeof r.body!=='string'||!Number.isSafeInteger(r.stored_at)||r.stored_at<=0)throw Error('INVALID');
  const b=JSON.parse(r.body), seen=new Set();
  if(b?.version!=='CNN_OBSERVED_ARCHIVE_R1'||b.date!==r.snapshot_key||!Array.isArray(b.observations)||!b.observations.length||b.observations.length>1500||Object.keys(b).some(k=>!['version','date','observations'].includes(k)))throw Error('INVALID');
  for(const p of b.observations){
   if(typeof p?.observedAt!=='string'||!Number.isFinite(Date.parse(p.observedAt))||new Date(p.observedAt).toISOString()!==p.observedAt||p.observedAt.slice(0,10)!==r.snapshot_key||seen.has(p.observedAt)||typeof p.score!=='number'||!Number.isFinite(p.score)||p.score<0||p.score>100||Object.keys(p).some(k=>!['observedAt','score'].includes(k)))throw Error('INVALID');
   seen.add(p.observedAt);
  }
  m.set(r.snapshot_key,{stamp:r.stored_at,hash:hash(r.body)});
 }
 return m;
}
function compare(local,remote,stable){
 if(stable!==true)return {status:'UNKNOWN'};
 let a,b;try{a=index(local);b=index(remote)}catch{return {status:'INVALID'}}
 const counts={matched:0,backlog:0,newer:0,mismatch:0,remoteOnly:0};
 for(const [k,v] of a){const w=b.get(k);if(!w||w.stamp<v.stamp)counts.backlog++;else if(w.stamp>v.stamp)counts.newer++;else if(w.hash!==v.hash)counts.mismatch++;else counts.matched++;}
 for(const k of b.keys())if(!a.has(k))counts.remoteOnly++;
 return {status:!a.size?'PENDING':counts.mismatch?'MISMATCH':counts.newer?'RECONCILE_REQUIRED':counts.backlog?'BACKLOG':counts.remoteOnly?'REMOTE_ONLY':'PASS',counts};
}
const row=(day='2026-12-16',stamp=100,score=20)=>({snapshot_key:day,stored_at:stamp,body:JSON.stringify({version:'CNN_OBSERVED_ARCHIVE_R1',date:day,observations:[{observedAt:day+'T00:00:00.000Z',score}]})});
for(const [name,a,b,stable,expected] of [
 ['exact',[row()],[row()],true,'PASS'],
 ['missing',[row()],[],true,'BACKLOG'],
 ['older',[row()],[row(undefined,99)],true,'BACKLOG'],
 ['newer',[row()],[row(undefined,101)],true,'RECONCILE_REQUIRED'],
 ['same stamp different bytes',[row()],[row(undefined,100,21)],true,'MISMATCH'],
 ['remote only',[row()],[row(),row('2026-12-15')],true,'REMOTE_ONLY'],
 ['duplicate',[row(),row()],[row()],true,'INVALID'],
 ['invalid score',[row(undefined,100,101)],[row()],true,'INVALID'],
 ['drift',[row()],[row()],false,'UNKNOWN'],
 ['empty',[],[],true,'PENDING']
])test('2060 archive parity '+name,()=>assert.equal(compare(a,b,stable).status,expected));

 // Read-only adapter contract: two complete samples from each store.
 // No live adapter, credentials, writes or network calls in this fixture.
 const fingerprint=rows=>JSON.stringify([...index(rows)].sort(([a],[b])=>a.localeCompare(b)));
 async function inspect(readLocal,readRemote){
  try{
   const a=await readLocal(), b=await readRemote();
   const firstA=fingerprint(a),firstB=fingerprint(b);
   const a2=await readLocal(),b2=await readRemote();
   return compare(a2,b2,firstA===fingerprint(a2)&&firstB===fingerprint(b2));
  }catch{return {status:'UNKNOWN'};}
 }
 test('2060 stable read-only adapter',async()=>assert.equal((await inspect(async()=>[row()],async()=>[row()])).status,'PASS'));
 test('2060 local drift detected',async()=>{let n=0;assert.equal((await inspect(async()=>[row(undefined,100+n++)],async()=>[row()])).status,'UNKNOWN');});
 test('2060 remote drift detected',async()=>{let n=0;assert.equal((await inspect(async()=>[row()],async()=>[row(undefined,100+n++)])).status,'UNKNOWN');});
 test('2060 failed read is unknown',async()=>assert.equal((await inspect(async()=>{throw Error('unavailable')},async()=>[row()])).status,'UNKNOWN'));
 test('2060 reordered dates are stable',async()=>{let n=0;const rows=[row(),row('2026-12-15')];assert.equal((await inspect(async()=>n++?rows.slice().reverse():rows,async()=>rows)).status,'PASS');});

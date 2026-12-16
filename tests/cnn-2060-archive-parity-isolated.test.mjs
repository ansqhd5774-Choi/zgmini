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

 // Fixed observed-feed pagination contract; injected query only, no live connection.
 const PAGE_SQL="SELECT snapshot_key,body,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key='fear-greed-observed' AND snapshot_key>? ORDER BY snapshot_key LIMIT ?";
 async function readPages(query,{size=100,maxPages=100}={}){
  if(!Number.isSafeInteger(size)||size<1||size>100||!Number.isSafeInteger(maxPages)||maxPages<1||maxPages>100)throw Error('LIMIT');
  let cursor='';const all=[];
  for(let i=0;i<maxPages;i++){
   const rows=await query(PAGE_SQL,[cursor,size]);
   if(!Array.isArray(rows)||rows.length>size)throw Error('SHAPE');
   for(const r of rows){if(typeof r?.snapshot_key!=='string'||r.snapshot_key<=cursor)throw Error('ORDER');cursor=r.snapshot_key;all.push(r);}
   if(rows.length<size){index(all);return all;}
  }
  throw Error('INCOMPLETE');
 }
 test('2060 fixed pagination complete',async()=>{const rows=[row('2026-12-14'),row('2026-12-15'),row()];const out=await readPages(async(sql,[cursor,size])=>{assert.equal(sql,PAGE_SQL);return rows.filter(r=>r.snapshot_key>cursor).slice(0,size)},{size:2});assert.deepEqual(out,rows);});
 test('2060 pagination rejects duplicate cursor',async()=>assert.rejects(readPages(async()=>[row()],{size:1}),/ORDER/));
 test('2060 pagination rejects truncated scan',async()=>assert.rejects(readPages(async()=>[row()],{size:1,maxPages:1}),/INCOMPLETE/));
 test('2060 pagination rejects oversized page',async()=>assert.rejects(readPages(async()=>[row(),row()],{size:1}),/SHAPE/));
 test('2060 pagination exact boundary requires terminal page',async()=>{let n=0;assert.equal((await readPages(async()=>n++?[]:[row()],{size:1})).length,1);assert.equal(n,2);});

 // Integrate complete bounded scans with the two-sample comparison.
 const fixtureQuery=rows=>async(sql,[cursor,size])=>{assert.equal(sql,PAGE_SQL);return rows.filter(r=>r.snapshot_key>cursor).slice(0,size);};
 const inspectPages=(local,remote)=>inspect(()=>readPages(local,{size:2}),()=>readPages(remote,{size:2}));
 test('2060 integrated multipage exact',async()=>{const rows=[row('2026-12-14'),row('2026-12-15'),row()];assert.equal((await inspectPages(fixtureQuery(rows),fixtureQuery(rows))).status,'PASS');});
 test('2060 integrated missing middle date',async()=>{const rows=[row('2026-12-14'),row('2026-12-15'),row()];assert.equal((await inspectPages(fixtureQuery(rows),fixtureQuery([rows[0],rows[2]]))).status,'BACKLOG');});
 test('2060 integrated remote only date',async()=>assert.equal((await inspectPages(fixtureQuery([row()]),fixtureQuery([row('2026-12-15'),row()]))).status,'REMOTE_ONLY'));
 test('2060 integrated later page failure',async()=>{const rows=[row('2026-12-14'),row('2026-12-15'),row()];const q=fixtureQuery(rows);assert.equal((await inspectPages(q,async(sql,args)=>{if(args[0])throw Error('unavailable');return q(sql,args);})).status,'UNKNOWN');});
 test('2060 integrated second scan drift',async()=>{let scans=0;const q=async(sql,args)=>{if(!args[0])scans++;return fixtureQuery([row(undefined,scans===1?100:101)])(sql,args);};assert.equal((await inspectPages(fixtureQuery([row()]),q)).status,'UNKNOWN');});

 // Real SQLite engine, isolated temporary in-memory database only.
 test('2060 actual SQLite fixed SELECT and query-only guard',async()=>{
  const {DatabaseSync}=await import('node:sqlite');
  const db=new DatabaseSync(':memory:');
  try{
   db.exec("CREATE TABLE public_feed_snapshots_v1(kind TEXT,feed_key TEXT,snapshot_key TEXT,body TEXT,stored_at INTEGER,PRIMARY KEY(kind,feed_key,snapshot_key))");
   const rows=[row('2026-12-14'),row('2026-12-15'),row()];
   const insert=db.prepare("INSERT INTO public_feed_snapshots_v1 VALUES(?,?,?,?,?)");
   for(const r of rows)insert.run('output','fear-greed-observed',r.snapshot_key,r.body,r.stored_at);
   insert.run('output','other-feed','2026-12-13','{}',100);
   db.exec('PRAGMA query_only=ON');
   const query=async(sql,args)=>db.prepare(sql).all(...args);
   assert.equal((await inspectPages(query,fixtureQuery(rows))).status,'PASS');
   assert.throws(()=>db.exec('DELETE FROM public_feed_snapshots_v1'));
  }finally{db.close();}
 });

 // Adapter for the existing authenticated D1 client query response contract.
 // Client and database are injected by an approved caller; no credentials here.
 function d1ReadAdapter(client,core){
  return async(sql,args)=>{
   if(sql!==PAGE_SQL||!Array.isArray(args)||args.length!==2||typeof args[0]!=='string'||!Number.isSafeInteger(args[1])||args[1]<1||args[1]>100)throw Error('QUERY_DENIED');
   const response=await client.query(core,PAGE_SQL,args);
   if(!Array.isArray(response?.results))throw Error('D1_SHAPE');
   return response.results;
  };
 }
 test('2060 D1 client response adapter',async()=>{const rows=[row('2026-12-14'),row('2026-12-15'),row()];const q=fixtureQuery(rows);const adapter=d1ReadAdapter({query:async(core,sql,args)=>{assert.equal(core,'fixture');return {results:await q(sql,args)};}},'fixture');assert.equal((await inspectPages(q,adapter)).status,'PASS');});
 test('2060 D1 malformed response stays unknown',async()=>assert.equal((await inspectPages(fixtureQuery([row()]),d1ReadAdapter({query:async()=>({})},'fixture'))).status,'UNKNOWN'));
 test('2060 D1 adapter denies non-fixed SQL',async()=>{let calls=0;const adapter=d1ReadAdapter({query:async()=>{calls++;}},'fixture');await assert.rejects(adapter('DELETE FROM public_feed_snapshots_v1',['',1]),/QUERY_DENIED/);assert.equal(calls,0);});

 // Standalone verification entry contract. No operational registration.
 async function verifyArchive({localQuery,d1Client,core}){
  const result=await inspectPages(localQuery,d1ReadAdapter(d1Client,core));
  return {...result,evidenceScope:'OBSERVED_ARCHIVE_TWO_SAMPLE_NOT_ATOMIC',providerCalls:0,d1Writes:0,operationalWrites:0};
 }
 test('2060 standalone receipt excludes raw payload',async()=>{
  const rows=[row()],q=fixtureQuery(rows);
  const result=await verifyArchive({localQuery:q,d1Client:{query:async(_core,sql,args)=>({results:await q(sql,args)})},core:'fixture'});
  assert.equal(result.status,'PASS');assert.equal(result.counts.matched,1);
  assert.equal(result.d1Writes,0);assert.equal(result.operationalWrites,0);
  assert.equal(JSON.stringify(result).includes(rows[0].body),false);
 });
 test('2060 standalone unavailable client fails closed',async()=>{
  const result=await verifyArchive({localQuery:fixtureQuery([row()]),d1Client:{query:async()=>{throw Error('private failure');}},core:'fixture'});
  assert.equal(result.status,'UNKNOWN');assert.equal(JSON.stringify(result).includes('private failure'),false);
 });

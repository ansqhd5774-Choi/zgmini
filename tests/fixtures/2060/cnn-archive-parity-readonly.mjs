import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
function index(rows){
 if(!Array.isArray(rows))throw Error('INVALID');
 const m=new Map();
 for(const r of rows){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(r?.snapshot_key??'')||m.has(r.snapshot_key)||typeof r.body!=='string'||Buffer.byteLength(r.body,'utf8')>750000||!Number.isSafeInteger(r.stored_at)||r.stored_at<=0)throw Error('INVALID');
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

 const fingerprint=rows=>JSON.stringify([...index(rows)].sort(([a],[b])=>a.localeCompare(b)));
 async function inspect(readLocal,readRemote){
  try{
   const a=await readLocal(), b=await readRemote();
   const firstA=fingerprint(a),firstB=fingerprint(b);
   const a2=await readLocal(),b2=await readRemote();
   return compare(a2,b2,firstA===fingerprint(a2)&&firstB===fingerprint(b2));
  }catch{return {status:'UNKNOWN'};}
 }

 const PAGE_SQL="SELECT snapshot_key,body,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key='fear-greed-observed' AND snapshot_key>? ORDER BY snapshot_key LIMIT ?";
 async function readPages(query,{size=100,maxPages=100}={}){
  if(!Number.isSafeInteger(size)||size<1||size>100||!Number.isSafeInteger(maxPages)||maxPages<1||maxPages>100)throw Error('LIMIT');
  let cursor='',bytes=0;const all=[];
  for(let i=0;i<maxPages;i++){
   const rows=await query(PAGE_SQL,[cursor,size]);
   if(!Array.isArray(rows)||rows.length>size)throw Error('SHAPE');
   for(const r of rows){if(typeof r?.snapshot_key!=='string'||r.snapshot_key<=cursor)throw Error('ORDER');if(typeof r.body!=='string')throw Error('SHAPE');bytes+=Buffer.byteLength(r.body,'utf8');if(bytes>64*1024*1024)throw Error('BYTE_LIMIT');cursor=r.snapshot_key;all.push(r);}
   if(rows.length<size){index(all);return all;}
  }
  throw Error('INCOMPLETE');
 }

 function d1ReadAdapter(client,core){
  return async(sql,args)=>{
   if(sql===CAPACITY_SQL&&Array.isArray(args)&&args.length===0){const response=await client.query(core,CAPACITY_SQL,[]);if(!Array.isArray(response?.results))throw Error('D1_SHAPE');return response.results;}
   if(sql!==PAGE_SQL||!Array.isArray(args)||args.length!==2||typeof args[0]!=='string'||!Number.isSafeInteger(args[1])||args[1]<1||args[1]>100)throw Error('QUERY_DENIED');
   const response=await client.query(core,PAGE_SQL,args);
   if(!Array.isArray(response?.results))throw Error('D1_SHAPE');
   return response.results;
  };
 }

 async function verifyArchive({localQuery,d1Client,core}){
  const result=await inspectPages(localQuery,d1ReadAdapter(d1Client,core));
  return {...result,evidenceScope:'OBSERVED_ARCHIVE_TWO_SAMPLE_NOT_ATOMIC',providerCalls:0,d1Writes:0,operationalWrites:0};
 }

const inspectPages=(local,remote)=>inspect(()=>readPages(local,{size:5}),()=>readPages(remote,{size:5}));
export {index,compare,inspect,PAGE_SQL,readPages,d1ReadAdapter,verifyArchive};

 // Fixed aggregate preflight; no payload or credentials returned.
 export const CAPACITY_SQL="SELECT COUNT(*) AS row_count, COALESCE(SUM(length(CAST(body AS BLOB))),0) AS total_bytes, COALESCE(MAX(length(CAST(body AS BLOB))),0) AS max_bytes FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key='fear-greed-observed'";
 export async function inspectCapacity(query){
  try{
   const rows=await query(CAPACITY_SQL,[]);
   if(!Array.isArray(rows)||rows.length!==1)return {status:'UNKNOWN'};
   const {row_count,total_bytes,max_bytes}=rows[0];
   if(![row_count,total_bytes,max_bytes].every(v=>Number.isSafeInteger(v)&&v>=0)||max_bytes>total_bytes||(!row_count&&total_bytes))return {status:'UNKNOWN'};
   return {status:row_count>499||total_bytes>64*1024*1024||max_bytes>750000?'LIMIT_EXCEEDED':'WITHIN_LIMIT',rowCount:row_count,totalBytes:total_bytes,maxBytes:max_bytes};
  }catch{return {status:'UNKNOWN'};}
 }

export async function verifyArchiveWithPreflight({localQuery,d1Client,core}){
 const remote=d1ReadAdapter(d1Client,core);
 const [localCapacity,remoteCapacity]=await Promise.all([inspectCapacity(localQuery),inspectCapacity(remote)]);
 if(localCapacity.status!=='WITHIN_LIMIT'||remoteCapacity.status!=='WITHIN_LIMIT')return {status:[localCapacity,remoteCapacity].some(x=>x.status==='UNKNOWN')?'UNKNOWN':'LIMIT_EXCEEDED',localCapacity,remoteCapacity,evidenceScope:'CAPACITY_ONLY'};
 return {...await verifyArchive({localQuery,d1Client,core}),localCapacity,remoteCapacity};
}

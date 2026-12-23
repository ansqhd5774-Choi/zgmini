import fs from 'node:fs';
import path from 'node:path';
export function inspectMarketInputs(root) {
 const names=['local-collection-last-run.json','local-writer-last-run.json','local-cycle-last-run.json'];
 const out={};
 const allowed=/^(id|key|name|series|seriesId|sourceKey|status|reason|code|errorCode|count|rows|rowCount|missing|missingInputs|missingIndicators|observationDate|asOfDate|at|source|coreCycleId|collectionStatus|collectionExit|publicationExit)$/i;
 function walk(v,p='',depth=0){
  if(depth>12||v===null||typeof v!=='object')return [];
  const rows=[];
  if(!Array.isArray(v)){
   const record={};
   for(const [k,x] of Object.entries(v))if(allowed.test(k)&&(typeof x==='number'||typeof x==='boolean'||(typeof x==='string'&&x.length<=160&&/^[a-zA-Z0-9_:. /-]+$/.test(x))))record[k]=x;
   if(Object.keys(record).length)rows.push({path:p, ...record});
  }
  for(const [k,x] of Object.entries(v))if(x&&typeof x==='object'&&!/token|secret|credential|config|headers|url|password/i.test(k))rows.push(...walk(x,p+'/'+k,depth+1));
  return rows;
 }
 for(const name of names){
  const file=path.join(root,name);
  try{const b=fs.readFileSync(file);if(b.length>8000000)throw Error('SIZE_LIMIT');const v=JSON.parse(b.toString('utf8'));out[name]={status:'READ',records:walk(v).slice(0,2000)};}
  catch(e){out[name]={status:'UNAVAILABLE',code:e.code||'READ_FAILED'};}
 }
 return out;
}

import {DatabaseSync} from 'node:sqlite';
import {gunzipSync} from 'node:zlib';
export function inspectStoredMarketInputs(root){
 const db=new DatabaseSync(path.join(root,'storage','core.sqlite'),{readOnly:true});
 try{
 db.exec('PRAGMA query_only=ON');
 const row=db.prepare("SELECT batch_key,body,stored_at FROM market_input_batches_v1 WHERE batch_key LIKE 'macro:%' ORDER BY stored_at DESC LIMIT 1").get();
 if(!row)return {status:'MACRO_BATCH_MISSING'};
 const b=JSON.parse(row.body.startsWith('gzip:')?gunzipSync(Buffer.from(row.body.slice(5),'base64'),{maxOutputLength:32000000}).toString('utf8'):row.body);
 function stats(rows,fields=['value']){
 if(!Array.isArray(rows))return {status:'MISSING',count:0};
 const dates=rows.map(x=>x?.observationDate??x?.date).filter(x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)).sort();
 return {count:rows.length,first:dates[0]??null,last:dates.at(-1)??null,fields:Object.fromEntries(fields.map(k=>[k,{valid:rows.filter(x=>typeof x?.[k]==='number'&&Number.isFinite(x[k])).length,missing:rows.filter(x=>typeof x?.[k]!=='number'||!Number.isFinite(x[k])).length}]))};
 }
 const ids=['NFCICREDIT','DGS2','DGS5','DGS10','DGS30','WRESBAL','WTREGEN','RRPONTSYD','M2SL','SOFR','IORB','OBFR','WALCL','WLCFLPCL'];
 return {status:'READ',batchKey:row.batch_key,storedAt:row.stored_at,series:Object.fromEntries(ids.map(id=>[id,stats(b.series?.[id])])),cmdi:{...stats(b.external?.cmdiRows,['hy','ig','total']),fieldNames:Object.keys(b.external?.cmdiRows?.[0]??{})},externalKeys:Object.keys(b.external??{})};
 }finally{db.close();}
}

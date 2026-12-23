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

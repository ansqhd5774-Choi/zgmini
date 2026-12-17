import {createHash} from 'node:crypto';
export const TAXONOMY_KEYS=Object.freeze(['market-calendar:earnings-taxonomy-2026-11-public','market-calendar:earnings-taxonomy-sec-public']);
const digest=s=>createHash('sha256').update(s,'utf8').digest('hex');
export function compareTaxonomyRows(local,remote){
 if(!Array.isArray(local)||!Array.isArray(remote))throw Error('INVALID_ROWS');
 return TAXONOMY_KEYS.map(key=>{
 const a=local.filter(r=>r?.feed_key===key),b=remote.filter(r=>r?.feed_key===key);
 if(a.length!==1||b.length!==1)return {key,status:a.length>1||b.length>1?'AMBIGUOUS':'MISSING'};
 const x=a[0],y=b[0];
 if(![x,y].every(r=>typeof r.body==='string'&&Number.isSafeInteger(r.stored_at)&&r.stored_at>0))return {key,status:'INVALID'};
 return {key,status:x.body===y.body&&x.stored_at===y.stored_at?'MATCHED':'NOT_MATCHED',localSha256:digest(x.body),d1Sha256:digest(y.body),localStoredAt:x.stored_at,d1StoredAt:y.stored_at};
 });
}

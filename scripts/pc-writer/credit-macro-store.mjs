import {CREDIT_MACRO_SERIES,CREDIT_MACRO_GROUPS,CREDIT_MACRO_METHOD,creditMacroDate} from '../../lib/credit-macro-registry.mjs';
const encode=x=>JSON.stringify(x);
const KIND='credit-macro-private-v1';
const metaKeys=new Set([...Object.keys(CREDIT_MACRO_GROUPS),'__schedule__','__cmt_history__','__projection__','__quality__']);
const insert='INSERT INTO public_feed_snapshots_v1(kind,feed_key,snapshot_key,body,stored_at) VALUES(?,?,?,?,?) ON CONFLICT(kind,feed_key,snapshot_key) DO UPDATE SET body=excluded.body,stored_at=excluded.stored_at';
export async function creditMacroStore(db){
 // Reuse the existing PC table. This private kind is never an input/output feed
 // and is never enumerated by public publishers. Schema setup is not a runtime effect.
 await db.prepare('SELECT kind,feed_key,snapshot_key,body,stored_at FROM public_feed_snapshots_v1 LIMIT 0').all();
 const save=(key,date,body,now)=>db.prepare(insert).bind(KIND,key,date,encode(body),now);
 const metadata=(id,body,now)=>{if(!metaKeys.has(id)||!Number.isSafeInteger(now)||now<=0||encode(body).length>1800000)throw Error('CREDIT_MACRO_META_SCOPE_INVALID');return save('meta',id,body,now);};
 return {
  async meta(id){if(!metaKeys.has(id))throw Error('CREDIT_MACRO_META_SCOPE_INVALID');const r=await db.prepare('SELECT body FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key=? AND snapshot_key=?').bind(KIND,'meta',id).first();return r?JSON.parse(r.body):null;},
  async setMeta(id,value,now){await metadata(id,value,now).run();},
  async rows(){const rows=(await db.prepare('SELECT feed_key,snapshot_key,body FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key GLOB ? ORDER BY feed_key,snapshot_key').bind(KIND,'raw:*').all()).results;
   return rows.map(r=>{const seriesId=r.feed_key.slice(4),body=JSON.parse(r.body);if(!Object.hasOwn(CREDIT_MACRO_SERIES,seriesId)||!creditMacroDate(r.snapshot_key)||!creditMacroDate(body.sourceAsOfDate)||(body.value!==null&&!Number.isFinite(body.value)))throw Error('CREDIT_MACRO_STORED_ROW_INVALID');return {seriesId,observationDate:r.snapshot_key,value:body.value,sourceAsOfDate:body.sourceAsOfDate};});},
  async saveGroup(group,rows,meta,now,{updateMetadata=true}={}){
   if(!Object.hasOwn(CREDIT_MACRO_GROUPS,group)||!Array.isArray(rows)||!rows.length||rows.length>150000||!creditMacroDate(meta.sourceAsOfDate)||!Number.isSafeInteger(now)||now<=0||rows.some(r=>CREDIT_MACRO_SERIES[r.seriesId]?.group!==group||!creditMacroDate(r.observationDate)||(r.value!==null&&!Number.isFinite(r.value))))throw Error('CREDIT_MACRO_STORE_SCOPE_INVALID');
   const ids=Object.values(CREDIT_MACRO_SERIES).filter(s=>s.group===group).map(s=>s.id);
   const prior=(await db.prepare('SELECT feed_key,snapshot_key,body FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key IN ('+ids.map(()=>'?').join(',')+')').bind(KIND,...ids.map(id=>'raw:'+id)).all()).results;
   const previous=new Map(prior.map(r=>[r.feed_key.slice(4)+'/'+r.snapshot_key,JSON.parse(r.body).value]));let revisions=0;
   for(const r of rows){const key=r.seriesId+'/'+r.observationDate;if(previous.has(key)&&previous.get(key)!==r.value)revisions++;}
   const statements=rows.filter(r=>!previous.has(r.seriesId+'/'+r.observationDate)||previous.get(r.seriesId+'/'+r.observationDate)!==r.value).map(r=>save('raw:'+r.seriesId,r.observationDate,{value:r.value,sourceAsOfDate:meta.sourceAsOfDate},now));
   const dates=rows.filter(r=>r.value!==null).map(r=>r.observationDate).sort();
   const next={...meta,lastSuccessAt:new Date(now).toISOString(),lastAttemptAt:new Date(now).toISOString(),status:'READY',observationDate:dates.at(-1)??null,rows:rows.length,revisions};
   if(updateMetadata)statements.push(metadata(group,next,now));
   if(statements.length)await db.batch(statements);return next;
  },
  async saveDerived(metrics,methodology,now){
   if(methodology!==CREDIT_MACRO_METHOD||!Number.isSafeInteger(now)||now<=0||!Array.isArray(metrics)||metrics.length>20||metrics.some(m=>typeof m.id!=='string'||!/^[A-Z0-9_]{1,80}$/.test(m.id)||!Array.isArray(m.trend)||m.trend.some(p=>!creditMacroDate(p.date)||(p.value!==null&&!Number.isFinite(p.value)))))throw Error('CREDIT_MACRO_DERIVED_SCOPE_INVALID');
   const prior=(await db.prepare('SELECT feed_key,snapshot_key,body FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key GLOB ?').bind(KIND,'derived:*').all()).results;
   const previous=new Map(prior.map(r=>[r.feed_key.slice(8)+'/'+r.snapshot_key,JSON.parse(r.body)]));
   const statements=metrics.flatMap(m=>m.trend.filter(p=>{const old=previous.get(m.id+'/'+p.date);return !old||old.value!==p.value||old.methodologyVersion!==methodology;}).map(p=>save('derived:'+m.id,p.date,{value:p.value,methodologyVersion:methodology},now)));
   if(statements.length)await db.batch(statements);
  },
 };
}

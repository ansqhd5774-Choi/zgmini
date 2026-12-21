import {CREDIT_MACRO_SERIES,CREDIT_MACRO_GROUPS,creditMacroDate} from '../../lib/credit-macro-registry.mjs';
const encode=x=>JSON.stringify(x);
export async function creditMacroStore(db){
 await db.exec(`CREATE TABLE IF NOT EXISTS credit_macro_sources_meta(source_id TEXT PRIMARY KEY,body TEXT NOT NULL,updated_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS credit_macro_raw_observations(series_id TEXT NOT NULL,observation_date TEXT NOT NULL,value REAL,source_as_of_date TEXT NOT NULL,retrieved_at INTEGER NOT NULL,PRIMARY KEY(series_id,observation_date));
 CREATE TABLE IF NOT EXISTS credit_macro_derived_metrics(metric_id TEXT NOT NULL,observation_date TEXT NOT NULL,value REAL,methodology_version TEXT NOT NULL,calculated_at INTEGER NOT NULL,PRIMARY KEY(metric_id,observation_date));`);
 return {
  async meta(id){const r=await db.prepare('SELECT body FROM credit_macro_sources_meta WHERE source_id=?').bind(id).first();return r?JSON.parse(r.body):null;},
  async setMeta(id,value,now){await db.prepare('INSERT INTO credit_macro_sources_meta(source_id,body,updated_at) VALUES(?,?,?) ON CONFLICT(source_id) DO UPDATE SET body=excluded.body,updated_at=excluded.updated_at').bind(id,encode(value),now).run();},
  async rows(){return (await db.prepare('SELECT series_id AS seriesId,observation_date AS observationDate,value,source_as_of_date AS sourceAsOfDate FROM credit_macro_raw_observations ORDER BY series_id,observation_date').all()).results;},
  async saveGroup(group,rows,meta,now,{updateMetadata=true}={}){
   if(!Object.hasOwn(CREDIT_MACRO_GROUPS,group)||!Array.isArray(rows)||!rows.length||rows.length>150000||rows.some(r=>CREDIT_MACRO_SERIES[r.seriesId]?.group!==group||!creditMacroDate(r.observationDate)||(r.value!==null&&!Number.isFinite(r.value))))throw Error('CREDIT_MACRO_STORE_SCOPE_INVALID');
   const ids=Object.values(CREDIT_MACRO_SERIES).filter(s=>s.group===group).map(s=>s.id);
   const prior=(await db.prepare('SELECT series_id,observation_date,value FROM credit_macro_raw_observations WHERE series_id IN ('+ids.map(()=>'?').join(',')+')').bind(...ids).all()).results;
   const previous=new Map(prior.map(r=>[r.series_id+'/'+r.observation_date,r.value]));let revisions=0;
   for(const r of rows){const key=r.seriesId+'/'+r.observationDate;if(previous.has(key)&&previous.get(key)!==r.value)revisions++;}
   const statements=rows.map(r=>db.prepare('INSERT INTO credit_macro_raw_observations(series_id,observation_date,value,source_as_of_date,retrieved_at) VALUES(?,?,?,?,?) ON CONFLICT(series_id,observation_date) DO UPDATE SET value=excluded.value,source_as_of_date=excluded.source_as_of_date,retrieved_at=excluded.retrieved_at WHERE credit_macro_raw_observations.value IS NOT excluded.value').bind(r.seriesId,r.observationDate,r.value,meta.sourceAsOfDate,now));
   const dates=rows.filter(r=>r.value!==null).map(r=>r.observationDate).sort();
   const next={...meta,lastSuccessAt:new Date(now).toISOString(),lastAttemptAt:new Date(now).toISOString(),status:'READY',observationDate:dates.at(-1)??null,rows:rows.length,revisions};
   if(updateMetadata)statements.push(db.prepare('INSERT INTO credit_macro_sources_meta(source_id,body,updated_at) VALUES(?,?,?) ON CONFLICT(source_id) DO UPDATE SET body=excluded.body,updated_at=excluded.updated_at').bind(group,encode(next),now));
   await db.batch(statements);return next;
  },
  async saveDerived(metrics,methodology,now){
   const statements=metrics.flatMap(m=>m.trend.map(p=>db.prepare('INSERT INTO credit_macro_derived_metrics(metric_id,observation_date,value,methodology_version,calculated_at) VALUES(?,?,?,?,?) ON CONFLICT(metric_id,observation_date) DO UPDATE SET value=excluded.value,methodology_version=excluded.methodology_version,calculated_at=excluded.calculated_at WHERE credit_macro_derived_metrics.value IS NOT excluded.value OR credit_macro_derived_metrics.methodology_version<>excluded.methodology_version').bind(m.id,p.date,p.value,methodology,now)));
   if(statements.length)await db.batch(statements);
  },
 };
}

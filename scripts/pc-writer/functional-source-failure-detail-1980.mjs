import fs from 'node:fs';import path from 'node:path';import {DatabaseSync} from 'node:sqlite';
const safe=x=>typeof x==='string'&&/^[A-Z0-9_:-]{1,100}$/.test(x)?x:null;
export function inspectSourceFailureDetail(base){
 const m=JSON.parse(fs.readFileSync(path.join(base,'supply-r10','manifest.json'),'utf8'));const sf=m.find(x=>x.id==='sf-pce');
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});let nyfed=null,health=null;
 try{db.exec('PRAGMA query_only=ON');const q=db.prepare("SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key=? AND snapshot_key='current'");const c=q.get('release-calendar');if(c){const b=JSON.parse(c.body);const s=b.sources?.nyfed;nyfed={status:safe(s?.status),checkedAt:s?.checkedAt,attemptedAt:s?.attemptedAt,partial:s?.partial??null,storedAt:c.stored_at};}const h=q.get('api-connection-health');if(h){const b=JSON.parse(h.body);health={api:b.api,http:b.http,source:safe(b.source),observedAt:b.observedAt,storedAt:h.stored_at}}}finally{db.close()}
 return {observedAt:new Date().toISOString(),sf:{status:safe(sf?.status),error:safe(sf?.error)},nyfed,health,checks:[{id:'source-failure-detail',ok:true}]};}

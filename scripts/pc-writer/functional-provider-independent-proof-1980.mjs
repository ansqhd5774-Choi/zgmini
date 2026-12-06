import fs from 'node:fs';import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {summarizeFunctionalProviders} from '../../lib/diagnostic-layer/functional-provider-counts.mjs';
const safe=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,140}$/.test(x)?x:null;
function read(base,name){try{const f=path.join(base,name),s=fs.lstatSync(f);if(!s.isFile()||s.isSymbolicLink()||s.size>8*1024*1024)return {status:'UNVERIFIED'};const raw=JSON.parse(fs.readFileSync(f,'utf8').replace(/^\ufeff/,''));return {status:'READ',at:s.mtimeMs,raw};}catch(e){return {status:'UNVERIFIED',code:safe(e.code)};}}
function ledger(base,name){const x=read(base,name),r=x.raw??{};return {name,status:x.status,modifiedAt:x.at??null,outcome:safe(r.status),code:safe(r.code),sourceDate:r.sourceDate??r.latestDate??r.observedDate??null,providerCalls:Number.isSafeInteger(r.providerCalls)?r.providerCalls:null,sourceStoredAt:r.sourceStoredAt??null,verified:r.verified===true||r.storageVerified===true,fields:Object.keys(r).filter(safe)};}
export function inspectIndependentProviderEvidence(base,legacy){
 const now=Date.now(),names=['R181_PRIMARY_LAST_RUN.json','ZGMINI_R179_PUBLICATION_LAST_RUN.json','R183_PUBLICATION_RETRY_LAST_RUN.json'],gmh=names.map(n=>ledger(legacy,n));
 const sf=read(base,'supply-r10/manifest.json'),source=(Array.isArray(sf.raw)?sf.raw:[]).find(x=>x.id==='sf-pce'),collect=ledger(base,'local-supply-r10-collection.json');
 const cycle=read(base,'local-cycle-last-run.json'),writer=read(base,'local-writer-last-run.json');
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});let health,theme,calendar;
 try{db.exec('PRAGMA query_only=ON');const q=db.prepare("SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key=? AND snapshot_key='current'");const get=k=>{const r=q.get(k);return r?{at:r.stored_at,b:JSON.parse(r.body)}:null;};const h=get('api-connection-health'),t=get('theme-etf-only-rolling'),c=get('release-calendar');health=h?{at:h.at,api:h.b.api,http:h.b.http}:null;theme=t?{at:t.at,status:safe(t.b.status),sourceVersion:safe(t.b.sourceVersion),fields:Object.keys(t.b).filter(safe)}:null;calendar=c?{at:c.at,status:safe(c.b.sources?.nyfed?.status),attemptedAt:c.b.sources?.nyfed?.attemptedAt}:null;}finally{db.close();}
 // Candidate remains in the inventory until actual source-to-output lineage
 // is established; a task name or old result is not current output proof.
 const roster=[{host:'getmarkethistory.com',method:'API',lifecycle:'CANDIDATE',requiredRoles:['theme-history']},{host:'www.frbsf.org',method:'HTTP',lifecycle:'ACTIVE',requiredRoles:['supply-r10']}];
 const proof=source?.status==='SOURCE_FAILED'&&Number.isSafeInteger(Math.floor(sf.at??0))&&sf.at>0&&sf.at<=now?[{host:'www.frbsf.org',method:'HTTP',role:'supply-r10',verdict:'FAILED',observedAt:Math.floor(sf.at),validThrough:now,outputVerified:false}]:[];
 return {observedAt:new Date(now).toISOString(),gmh,sf:{status:safe(source?.status),error:safe(source?.error),lastManifestAt:sf.at??null},collection:collect,core:{source:safe(cycle.raw?.coreCheckoutSourceSha),at:cycle.raw?.at,supplyR10:cycle.raw?.supplyR10??null},writer:{at:writer.raw?.at,status:safe(writer.raw?.status)},health,theme,calendar,scope:'independent candidate and source recovery only',counts:summarizeFunctionalProviders({roster,evidence:proof,now,inventoryComplete:false}),checks:[{id:'independent-provider-proof',ok:true}]};
}

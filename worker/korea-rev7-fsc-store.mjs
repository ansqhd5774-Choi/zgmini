export const FSC_HISTORY_KIND='korea-rev7-fsc-private-v1';
import {isAdditiveFourMarketUpgrade} from './korea-four-market-calculation.mjs';
import {NATIONAL_VERSION,isNationalMarketUpgrade,nationalCapsFromSnapshot} from './korea-national-market.mjs';
export class Rev7FscStore {
 constructor(db,options={}){this.db=db;this.leaseMs=options.leaseMs??600000;this.active=false;this.now=options.now??Date.now;this.runId=null;}
 async acquireLease(id=crypto.randomUUID()){
  if(this.active)return false;
  const now=this.now();
  const r=await this.db.prepare("INSERT INTO public_feed_snapshots_v1(kind,feed_key,snapshot_key,body,stored_at) VALUES(?,?,?,?,?) ON CONFLICT(kind,feed_key,snapshot_key) DO UPDATE SET body=excluded.body,stored_at=excluded.stored_at WHERE stored_at<=?").bind(FSC_HISTORY_KIND,'meta','lease',id,now+this.leaseMs,now).run();
  this.active=r.meta.changes===1;if(this.active)this.runId=id;return this.active;
 }
 async renewLease(){const now=this.now();const r=await this.db.prepare("UPDATE public_feed_snapshots_v1 SET stored_at=? WHERE kind=? AND feed_key='meta' AND snapshot_key='lease' AND body=? AND stored_at>?").bind(now+this.leaseMs,FSC_HISTORY_KIND,this.runId,now).run();if(r.meta.changes!==1)throw Error('LEASE_LOST');}
 async releaseLease(){try{const r=await this.db.prepare("DELETE FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key='meta' AND snapshot_key='lease' AND body=?").bind(FSC_HISTORY_KIND,this.runId).run();return r.meta.changes===1;}finally{this.active=false;this.runId=null;}}
 async read(key,date){const r=await this.db.prepare('SELECT body FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key=? AND snapshot_key=?').bind(FSC_HISTORY_KIND,key,date).first();return r?JSON.parse(r.body):null;}
 guard(){return this.db.prepare("INSERT INTO public_feed_snapshots_v1(kind,feed_key,snapshot_key,body,stored_at) VALUES(?,?,?,CASE WHEN EXISTS(SELECT 1 FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key='meta' AND snapshot_key='lease' AND body=? AND stored_at>?) THEN ? ELSE NULL END,?) ON CONFLICT(kind,feed_key,snapshot_key) DO NOTHING").bind(FSC_HISTORY_KIND,'meta','lease',FSC_HISTORY_KIND,this.runId,this.now(),this.runId,this.now());}
 statement(key,date,body,upsert=false){return this.db.prepare('INSERT INTO public_feed_snapshots_v1(kind,feed_key,snapshot_key,body,stored_at) VALUES(?,?,?,?,?)'+(upsert?' ON CONFLICT(kind,feed_key,snapshot_key) DO UPDATE SET body=excluded.body,stored_at=excluded.stored_at':'')).bind(FSC_HISTORY_KIND,key,date,JSON.stringify(body),this.now());}
 async write(key,date,body){if(!this.active)throw Error('LEASE_REQUIRED');await this.renewLease();const statements=[this.guard(),this.statement(key,date,body)];if(key==='raw'&&body.status==='SUCCESS'){const caps=nationalCapsFromSnapshot(body);if(caps){const old=await this.read('national-cap',date);if(old&&JSON.stringify(old)!==JSON.stringify(caps))throw Error('NATIONAL_CAP_INPUT_CONFLICT');if(!old)statements.push(this.statement('national-cap',date,caps));}}if(key==='raw'){const p=await this.getBackfillProgress();statements.push(this.statement('meta','checkpoint',{oldestProcessedDate:p.oldestProcessedDate&&p.oldestProcessedDate<date?p.oldestProcessedDate:date,latestProcessedDate:p.latestProcessedDate&&p.latestProcessedDate>date?p.latestProcessedDate:date,successfulTradingDates:p.successfulTradingDates+(body.status==='SUCCESS'?1:0),status:'RUNNING',lastFailureCode:null},true));}await this.db.batch(statements);}
 async getDate(date){return this.read('raw',date);}
 async dates(){return (await this.db.prepare('SELECT snapshot_key AS date FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key=? ORDER BY snapshot_key').bind(FSC_HISTORY_KIND,'raw').all()).results.map(r=>r.date);}
 async saveDate(s){if(!s?.complete||!/^\d{8}$/.test(s.requestedDate)||!Number.isSafeInteger(s.fscRequestCount)||s.fscRequestCount<1||!['SUCCESS','NO_TRADING_OBSERVATION'].includes(s.status)||!Array.isArray(s.rows)||s.rows.some(r=>r.date!==s.requestedDate)||new Set(s.rows.map(r=>r.securityId)).size!==s.rows.length||(s.status==='SUCCESS'?s.series?.date!==s.requestedDate:s.rows.length!==0||s.series!==null))throw Error('INVALID_FSC_SNAPSHOT');await this.write('raw',s.requestedDate,s);}
 async saveKofiaHistory(values){
  if(!this.active)throw Error('LEASE_REQUIRED');
  const dates=[];
  for(const date of (await this.dates()).reverse()){const row=await this.getDate(date);if(row?.status==='SUCCESS')dates.push(date);if(dates.length===955)break;}
  const fields=['crdTrFingScrs','crdTrFingKosdaq','invrDpsgAmt','ucolMnyVsOppsTrdRlImpt'];
  const valid=row=>fields.every(f=>Number.isFinite(row?.[f])&&row[f]>=0);
  if(!dates.length)throw Error('KOFIA_NO_HISTORY');
  let added=0;
  for(const date of dates){
   if(valid(await this.getKofiaDate(date)))continue;
   const row=values.get(date);if(!valid(row))continue;
   await this.renewLease();await this.db.batch([this.guard(),this.statement('kofia',date,{date,...Object.fromEntries(fields.map(f=>[f,row[f]]))},true)]);
   const saved=await this.read('kofia',date);if(!fields.every(f=>saved?.[f]===row[f]))throw Error('KOFIA_WRITE_VERIFY');added++;
  }
  const missingDates=[];for(const date of dates)if(!valid(await this.getKofiaDate(date)))missingDates.push(date);
  return {status:missingDates.length?'INCOMPLETE':'PASS',tradingDates:dates.length,missing:missingDates.length,missingDates,stored:dates.length-missingDates.length,added};
 }
 async getKofiaDate(date){return (await this.read('kofia',date))??(await this.getDate(date))?.kofia??null;}
 async repairBokRates(aa,bbb){
  if(!this.active)throw Error('LEASE_REQUIRED');
  const changes=[];
  for(const date of await this.dates()){
   const s=await this.getDate(date);if(s.status!=='SUCCESS')continue;
   const old=s.series;
   if([old.aaMinus3Y,old.bbbMinus3Y,old.junkSpread].every(Number.isFinite))continue;
   const a=aa.get(date),b=bbb.get(date);
   if(!Number.isFinite(a)||!Number.isFinite(b))throw Error('BOK_REPAIR_COVERAGE');
   if((Number.isFinite(old.aaMinus3Y)&&old.aaMinus3Y!==a)||(Number.isFinite(old.bbbMinus3Y)&&old.bbbMinus3Y!==b))throw Error('BOK_REPAIR_CONFLICT');
   changes.push([date,{...s,series:{...old,aaMinus3Y:a,bbbMinus3Y:b,junkSpread:b-a}}]);
  }
  for(const [date,s] of changes){await this.renewLease();await this.db.batch([this.guard(),this.statement('raw',date,s,true)]);}
  return {repaired:changes.length};
 }
 async getBackfillProgress(){const p=await this.read('meta','checkpoint');if(p)return p;const dates=await this.dates();let successfulTradingDates=0;for(const d of dates){if((await this.getDate(d)).status==='SUCCESS')successfulTradingDates++;}return {oldestProcessedDate:dates[0]??null,latestProcessedDate:dates.at(-1)??null,successfulTradingDates,status:'IDLE'};}
 async claimHourlyBackfill(){if(!this.active)throw Error('LEASE_REQUIRED');await this.renewLease();const now=this.now();const prior=await this.read('meta','hourly-backfill');if(Number.isFinite(prior?.startedAt)&&now-prior.startedAt<3600000)return false;await this.db.batch([this.guard(),this.statement('meta','hourly-backfill',{startedAt:now},true)]);return true;}
 async markBackfillStatus(status,lastFailureCode=null){if(!this.active)throw Error('LEASE_REQUIRED');await this.renewLease();const p=await this.getBackfillProgress();await this.db.batch([this.guard(),this.statement('meta','checkpoint',{...p,status,lastFailureCode},true)]);}
 async getLatestCompleteDate(){const dates=await this.dates();for(const d of dates.reverse())if((await this.getDate(d)).status==='SUCCESS')return d;return null;}
 async getHistory(limit=955){const marketRows=[],dailySeries=[];let count=0;for(const d of (await this.dates()).reverse()){const s=await this.getDate(d);if(s.status!=='SUCCESS')continue;marketRows.push(...s.rows);dailySeries.push(s.series);if(++count>=limit)break;}marketRows.sort((a,b)=>a.date.localeCompare(b.date)||a.securityId.localeCompare(b.securityId));dailySeries.reverse();return {marketRows,dailySeries};}
 async saveSnapshot(result){
  const date=result.observationDate;if(!/^\d{8}$/.test(date??''))return false;
  const prior=await this.read('derived',date);
  if(result.methodologyVersion===NATIONAL_VERSION){
   const p=result.publicProjection;
   if(result.status!=='READY'||p?.methodologyVersion!==NATIONAL_VERSION||p.productionEligible!==true||p.composite?.score!==result.score||p.composite.observationDate!==date)return false;
   if(prior&&JSON.stringify(prior)===JSON.stringify(result))return false;
   if(prior&&!isNationalMarketUpgrade(prior,result))return false;
   if(!this.active)throw Error('LEASE_REQUIRED');
   const statements=[];
   if(prior){const archived=await this.read('derived-kospi-r7',date);if(archived&&JSON.stringify(archived)!==JSON.stringify(prior))throw Error('NATIONAL_PREVIOUS_SNAPSHOT_CONFLICT');if(!archived)statements.push(this.statement('derived-kospi-r7',date,prior));}
   await this.renewLease();await this.db.batch([this.guard(),...statements,this.statement('derived',date,result,true)]);
   if(JSON.stringify(await this.read('derived',date))!==JSON.stringify(result))throw Error('KOREA_SNAPSHOT_WRITE_VERIFY');
   return true;
  }
  if(!prior){await this.write('derived',date,result);return true;}
  const version='kr-fg-kofia-r7-1.0.0',p=result.publicProjection;
  const valid=n=>Number.isFinite(n)&&n>=0&&n<=100;
  if((prior.methodologyVersion!=='kr-fg-cnn-r7-1.0.0'&&!isAdditiveFourMarketUpgrade(prior,result))||result.methodologyVersion!==version||
   result.status!=='READY'||!valid(result.score)||p?.methodologyVersion!==version||
   p.productionEligible!==true||p.researchOnly!==false||p.composite?.status!=='READY'||
   p.composite.observationDate!==date||p.composite.score!==result.score||
   !['KOSPI','KOSDAQ'].every(m=>result.markets?.[m]?.methodologyVersion===version&&result.markets[m].status==='READY'&&result.markets[m].observationDate===date&&valid(result.markets[m].score)&&p.markets?.[m]?.score===result.markets[m].score))return false;
  if(!this.active)throw Error('LEASE_REQUIRED');
  await this.renewLease();
  await this.db.batch([this.guard(),this.statement('derived',date,result,true)]);
  const saved=await this.read('derived',date);
  if(JSON.stringify(saved)!==JSON.stringify(result))throw Error('KOREA_SNAPSHOT_WRITE_VERIFY');
  return true;
 }
 async getLatestSnapshot(){const r=await this.db.prepare('SELECT snapshot_key AS date,body FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key=? ORDER BY snapshot_key DESC LIMIT 1').bind(FSC_HISTORY_KIND,'derived').first();return r?{date:r.date,result:JSON.parse(r.body)}:null;}
}

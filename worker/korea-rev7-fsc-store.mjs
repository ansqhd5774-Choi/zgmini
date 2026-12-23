import {Rev7D1Store} from './korea-rev7-d1.mjs';
export const FSC_HISTORY_KIND='korea-rev7-fsc-private-v1';
export class Rev7FscStore {
 constructor(db,options={}){this.db=db;this.lease=new Rev7D1Store(db,options);this.active=false;this.status='IDLE';}
 async acquireLease(id){this.active=await this.lease.acquireLease(id);return this.active;}
 async renewLease(){return this.lease.renewLease();}
 async releaseLease(){try{return await this.lease.releaseLease();}finally{this.active=false;}}
 async read(key,date){const r=await this.db.prepare('SELECT body FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key=? AND snapshot_key=?').bind(FSC_HISTORY_KIND,key,date).first();return r?JSON.parse(r.body):null;}
 async write(key,date,body){if(!this.active)throw Error('LEASE_REQUIRED');await this.renewLease();await this.db.prepare('INSERT INTO public_feed_snapshots_v1(kind,feed_key,snapshot_key,body,stored_at) VALUES(?,?,?,?,?)').bind(FSC_HISTORY_KIND,key,date,JSON.stringify(body),Date.now()).run();}
 async getDate(date){return this.read('raw',date);}
 async dates(){return (await this.db.prepare('SELECT snapshot_key AS date FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key=? ORDER BY snapshot_key').bind(FSC_HISTORY_KIND,'raw').all()).results.map(r=>r.date);}
 async saveDate(s){if(!s?.complete||!/^\d{8}$/.test(s.requestedDate)||!Number.isSafeInteger(s.fscRequestCount)||s.fscRequestCount<1||!['SUCCESS','NO_TRADING_OBSERVATION'].includes(s.status)||!Array.isArray(s.rows)||s.rows.some(r=>r.date!==s.requestedDate)||new Set(s.rows.map(r=>r.securityId)).size!==s.rows.length||(s.status==='SUCCESS'?s.series?.date!==s.requestedDate:s.rows.length!==0||s.series!==null))throw Error('INVALID_FSC_SNAPSHOT');await this.write('raw',s.requestedDate,s);}
 async getBackfillProgress(){const dates=await this.dates();let successfulTradingDates=0;for(const d of dates){if((await this.getDate(d)).status==='SUCCESS')successfulTradingDates++;}return {oldestProcessedDate:dates[0]??null,latestProcessedDate:dates.at(-1)??null,successfulTradingDates,status:this.status};}
 async markBackfillStatus(status){this.status=status;}
 async getLatestCompleteDate(){const dates=await this.dates();for(const d of dates.reverse())if((await this.getDate(d)).status==='SUCCESS')return d;return null;}
 async getHistory(limit=1030){const marketRows=[],dailySeries=[];let count=0;for(const d of (await this.dates()).reverse()){const s=await this.getDate(d);if(s.status!=='SUCCESS')continue;marketRows.push(...s.rows);dailySeries.push(s.series);if(++count>=limit)break;}marketRows.sort((a,b)=>a.date.localeCompare(b.date)||a.securityId.localeCompare(b.securityId));dailySeries.reverse();return {marketRows,dailySeries};}
 async saveSnapshot(result){const date=result.observationDate;if(!/^\d{8}$/.test(date??'')||await this.read('derived',date))return false;await this.write('derived',date,result);return true;}
 async getLatestSnapshot(){const r=await this.db.prepare('SELECT snapshot_key AS date,body FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key=? ORDER BY snapshot_key DESC LIMIT 1').bind(FSC_HISTORY_KIND,'derived').first();return r?{date:r.date,result:JSON.parse(r.body)}:null;}
}

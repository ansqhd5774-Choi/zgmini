import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
export function inspectKofia(dbPath,receiptPath){
 const receipt=JSON.parse(fs.readFileSync(receiptPath,'utf8').replace(/^\uFEFF/,''));
 const db=new DatabaseSync(dbPath,{readOnly:true,timeout:1000});
 try{
 db.exec('PRAGMA query_only=ON; BEGIN');
 const kind='korea-rev7-fsc-private-v1';
 const dates=db.prepare("SELECT snapshot_key AS date FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key='raw' AND json_extract(body,'$.status')='SUCCESS' ORDER BY snapshot_key DESC LIMIT 955").all(kind).map(x=>x.date);
 const get=db.prepare('SELECT body FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key=? AND snapshot_key=?');
 const read=(key,date)=>{const row=get.get(kind,key,date);return row?JSON.parse(row.body):null;};
 const fields=['crdTrFingScrs','crdTrFingKosdaq','invrDpsgAmt','ucolMnyVsOppsTrdRlImpt'];
 const missingDates=dates.filter(date=>{const row=read('kofia',date)??read('raw',date)?.kofia;return !fields.every(f=>Number.isFinite(row?.[f])&&row[f]>=0);});
 const row=db.prepare("SELECT snapshot_key,body FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key='derived' ORDER BY snapshot_key DESC LIMIT 1").get(kind);
 const result=row?JSON.parse(row.body):null,p=result?.publicProjection;
 const project=m=>({score:Number.isFinite(m?.score)?m.score:null,status:m?.status??null,observationDate:m?.observationDate??null,methodologyVersion:m?.methodologyVersion??null});
 return {receipt:{sourceSha:receipt.coreCheckoutSourceSha,status:receipt.status,publicationExit:receipt.publicationExit,at:receipt.at},coverage:{tradingDates:dates.length,stored:dates.length-missingDates.length,missing:missingDates.length,missingDates,first:dates.at(-1),last:dates[0]},derived:{date:row?.snapshot_key??null,methodologyVersion:result?.methodologyVersion??null,KOSPI:project(result?.markets?.KOSPI),KOSDAQ:project(result?.markets?.KOSDAQ),productionEligible:p?.productionEligible??null,sourceAttribution:p?.composite?.sourceAttribution??null},operationalWrites:0,providerCalls:0,publicationAllowed:false};
 }finally{db.close();}
}

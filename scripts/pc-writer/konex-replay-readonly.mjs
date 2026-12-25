import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {FSC_HISTORY_KIND} from '../../worker/korea-rev7-fsc-store.mjs';
import {replayStoredKonex} from '../../worker/korea-rev7-konex-replay.mjs';
export async function replayLocalKonex(base){
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 try{
  db.exec('PRAGMA query_only=ON; BEGIN');
  const dates=db.prepare("SELECT snapshot_key AS date FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key='raw' ORDER BY snapshot_key");
  const read=db.prepare('SELECT body FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key=? AND snapshot_key=?');
  const get=(key,date)=>{const r=read.get(FSC_HISTORY_KIND,key,date);return r?JSON.parse(r.body):null;};
  const result=await replayStoredKonex({dates:async()=>dates.all(FSC_HISTORY_KIND).map(r=>r.date),getDate:async d=>get('raw',d),getKofiaDate:async d=>get('kofia',d)??get('raw',d)?.kofia??null});
  return {status:'PASS',operationalWrites:0,providerCalls:0,d1Writes:0,publicationAllowed:false,result:{...result,publicationAllowed:false}};
 }finally{db.close();}
}

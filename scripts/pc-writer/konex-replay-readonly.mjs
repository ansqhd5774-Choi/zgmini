import path from 'node:path';
import {validateKonexBackfill} from './konex-backfill-input.mjs';
import {DatabaseSync} from 'node:sqlite';
import {FSC_HISTORY_KIND} from '../../worker/korea-rev7-fsc-store.mjs';
import {replayStoredKonex} from '../../worker/korea-rev7-konex-replay.mjs';
export async function replayLocalKonex(base,backfillDirectory,{replay=replayStoredKonex}={}){
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 try{
  db.exec('PRAGMA query_only=ON; BEGIN');
  const dates=db.prepare("SELECT snapshot_key AS date FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key='raw' ORDER BY snapshot_key");
  const read=db.prepare('SELECT body FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key=? AND snapshot_key=?');
  const get=(key,date)=>{const r=read.get(FSC_HISTORY_KIND,key,date);return r?JSON.parse(r.body):null;};
  const allDates=dates.all(FSC_HISTORY_KIND).map(r=>r.date);
  const selected=backfillDirectory?allDates.filter(d=>d>='20230126'&&d<='20261223'&&get('raw',d)?.status==='SUCCESS'):allDates;
  const staged=backfillDirectory?validateKonexBackfill(backfillDirectory,selected):null;
  const result=await replay({dates:async()=>selected,getDate:async d=>{const raw=get('raw',d);return staged?{...raw,marketInputs:{...raw.marketInputs,KONEX:staged.inputs.get(d)}}:raw;},getKofiaDate:async d=>get('kofia',d)??get('raw',d)?.kofia??null});
  return {status:'PASS',operationalWrites:0,providerCalls:0,d1Writes:0,publicationAllowed:false,...(staged?{backfill:{manifestSha256:staged.manifestSha256,tradingDates:staged.tradingDates,totalRows:staged.totalRows,uniqueSecurities:staged.uniqueSecurities}}:{}),result:{...result,publicationAllowed:false}};
 }finally{db.close();}
}

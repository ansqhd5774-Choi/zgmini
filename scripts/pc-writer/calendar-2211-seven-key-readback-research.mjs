import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
const keys=['market-calendar:earnings-taxonomy-2026-11-public','market-calendar:earnings-taxonomy-sec-public','market-calendar:earnings-marketcap-r44-2026-11-public','market-calendar:earnings-er1-score-2026-11-public','market-calendar:earnings-er1-score-2026-12-public','market-calendar:earnings-dec2026-display-html','market-calendar:earnings-dec2026-er1-score-public'];
export function readCalendarKeys(dbPath){
 const db=new DatabaseSync(dbPath,{readOnly:true});
 try{
  db.exec('PRAGMA query_only=ON');
  const q=db.prepare("SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key=? AND snapshot_key='current'");
  return {rows:keys.map(key=>{const row=q.get(key);return {key,present:!!row,storedAt:row?.stored_at??null,bodySha256:row?createHash('sha256').update(row.body).digest('hex'):null};})};
 }finally{db.close();}
}

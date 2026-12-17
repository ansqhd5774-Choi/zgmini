import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
export function readFomcApril(dbPath){
 const db=new DatabaseSync(dbPath,{readOnly:true});
 try{
  db.exec('PRAGMA query_only=ON');
  const q=db.prepare("SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key=? AND snapshot_key='current'");
  const out=q.get('output','release-calendar');
  if(!out)throw Error('OUTPUT_NOT_FOUND');
  const raw=q.get('input','release-calendar:fed_calendar:2026-04');
  const attempt=q.get('input','release-calendar:fomc-month-attempt-r1:2026-04');
  const events=JSON.parse(out.body).events.filter(e=>e.id==='fomc'&&e.source==='fed_fomc'&&e.date==='2026-04-29');
  return {rawPresent:!!raw,rawStoredAt:raw?.stored_at??null,attemptStoredAt:attempt?.stored_at??null,outputStoredAt:out.stored_at,outputSha256:createHash('sha256').update(out.body).digest('hex'),eventCount:events.length,releaseAt:events[0]?.releaseAt??null};
 }finally{db.close();}
}

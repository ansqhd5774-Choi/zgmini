import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {localDatabase} from './local-db.mjs';
import {publicFeedStore} from '../../worker/public-feed-store.mjs';
import {generatePaidRotationActivity} from './sector-rotation-r2-activity-paid-readonly.mjs';
import {verifyRotationCandidatePersistence as run} from './sector-rotation-r2-activity-sqlite-verify.test-helper.mjs';
export async function verifyPaidPersistence(base){
 const throughDate='2026-12-15',now=Date.parse('2026-12-16T00:00:00Z');
 const result=await generatePaidRotationActivity(base,{throughDate});
 if(result.status!=='COMPLETE')return {status:'BLOCKED',diagnostic:result.diagnostic,operationalWrites:0,publicationAllowed:false};
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'rotation-verify-')),file=path.join(dir,'isolated.sqlite');
 const opts={file,base,throughDate,now,generate:async()=>result};
 try{
  if((await run(opts)).status!=='STAGED'||(await run({...opts,now:now+86400000})).status!=='UNCHANGED')throw Error('PERSISTENCE_REPLAY_FAILED');
  const db=localDatabase(file);
  try{
   const row=await publicFeedStore(db).readOutput('sector-rotation-index-r2-candidate');
   const count=await db.prepare('SELECT COUNT(*) AS n FROM public_feed_snapshots_v1').first('n');
   if(row?.storedAt!==now||JSON.stringify(row.body)!==JSON.stringify(result.payload)||count!==2||row.body.history.length!==713)throw Error('PERSISTENCE_READBACK_FAILED');
   return {status:'COMPLETE',checks:[{history:row.body.history.length,ready:row.body.history.filter(x=>x.status==='READY').length,rows:count,score:row.body.score}],operationalWrites:0,publicationAllowed:false};
  }finally{db.close()}
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}

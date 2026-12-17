import {localDatabase} from './local-db.mjs';
import {publicFeedStore} from '../../worker/public-feed-store.mjs';
import {runIsolatedRotationActivityCycle} from './sector-rotation-r2-activity-isolated-cycle.mjs';
// Caller supplies a disposable database, never the operational core.sqlite.
export async function verifyRotationCandidatePersistence({file,base,throughDate,now,generate}){
 const db=localDatabase(file);
 try{
  const store=publicFeedStore(db);
  await store.initialize();
  const result=await runIsolatedRotationActivityCycle({base,store,throughDate,now,generate});
  return result;
 }finally{db.close()}
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {localDatabase} from '../scripts/pc-writer/local-db.mjs';
import {publicFeedStore} from '../worker/public-feed-store.mjs';
import {Rev7FscStore,FSC_HISTORY_KIND} from '../worker/korea-rev7-fsc-store.mjs';
const migration=await readFile(new URL('../drizzle/0005_kfg_rev7_foundation.sql',import.meta.url),'utf8');
const sample=date=>({requestedDate:date,complete:true,status:'SUCCESS',rows:[{date,securityId:'1'}],series:{date},fscRequestCount:1});
test('FSC private transaction preserves checkpoint on failure, fences duplicate and concurrent writer',async()=>{
 const db=localDatabase(':memory:'),history=localDatabase(':memory:');
 try{
 await publicFeedStore(db).initialize();
 for(const sql of migration.split('--> statement-breakpoint'))if(sql.trim())await history.prepare(sql.trim()).run();
 const historySchema=(await history.prepare("SELECT name,sql FROM sqlite_master WHERE type='table'").all()).results;
 const schema=(await db.prepare("SELECT name,sql FROM sqlite_master WHERE type='table'").all()).results;
 await db.prepare('INSERT INTO public_feed_snapshots_v1 VALUES(?,?,?,?,?)').bind('legacy-private','raw','20260915','{"legacy":true}',1).run();
 const a=new Rev7FscStore(db),b=new Rev7FscStore(db);
 assert.equal(await a.acquireLease('a'),true);assert.equal(await b.acquireLease('b'),false);
 await a.saveDate(sample('20260915'));const before=await a.getBackfillProgress();
 await assert.rejects(a.saveDate(sample('20260915')));
 await db.exec("CREATE TRIGGER reject_fsc_checkpoint BEFORE UPDATE ON public_feed_snapshots_v1 WHEN NEW.kind='"+FSC_HISTORY_KIND+"' AND NEW.feed_key='meta' BEGIN SELECT RAISE(ABORT,'controlled failure'); END");
 await assert.rejects(a.saveDate(sample('20260914')),/controlled failure/);
 assert.equal(await a.getDate('20260914'),null);assert.deepEqual(await a.getBackfillProgress(),before);
 await a.releaseLease();assert.equal(await b.acquireLease('b'),true);
 assert.deepEqual(await b.getBackfillProgress(),before);assert.equal((await b.getHistory()).dailySeries.length,1);
 assert.equal((await db.prepare("SELECT body FROM public_feed_snapshots_v1 WHERE kind='legacy-private'").first()).body,'{"legacy":true}');
 assert.deepEqual((await db.prepare("SELECT name,sql FROM sqlite_master WHERE type='table'").all()).results,schema);
 await b.releaseLease();
 assert.deepEqual((await history.prepare("SELECT name,sql FROM sqlite_master WHERE type='table'").all()).results,historySchema);
 assert.equal((await history.prepare('SELECT COUNT(*) AS n FROM kfg_rev7_market_dates').first()).n,0);
 }finally{db.close();history.close();}
});

test('market calculation snapshot survives store reopen without replacing missing scores',async()=>{
 const db=localDatabase(':memory:');
 try{
 await publicFeedStore(db).initialize();
 const writer=new Rev7FscStore(db);await writer.acquireLease('market-writer');
 const result={observationDate:'20260915',score:55,markets:{KOSPI:{status:'READY',score:55,history:[{date:'20260915',composite:55}]},KOSDAQ:{status:'WARMUP',score:null,history:[{date:'20260915',composite:null}]}}};
 assert.equal(await writer.saveSnapshot(result),true);await writer.releaseLease();
 const reader=new Rev7FscStore(db);
 assert.deepEqual((await reader.getLatestSnapshot()).result,result);
 assert.equal(await reader.acquireLease('market-reader'),true);
 assert.equal(await reader.saveSnapshot({...result,score:99}),false);
 assert.deepEqual((await reader.getLatestSnapshot()).result,result);
 await reader.releaseLease();
 }finally{db.close();}
});

test('hourly reservation persists across store instances and blocks early retry',async()=>{
 const db=localDatabase(':memory:');let clock=10000000;
 try{await publicFeedStore(db).initialize();
 const a=new Rev7FscStore(db,{now:()=>clock});await a.acquireLease('a');assert.equal(await a.claimHourlyBackfill(),true);await a.releaseLease();
 const b=new Rev7FscStore(db,{now:()=>clock});clock+=3599999;await b.acquireLease('b');assert.equal(await b.claimHourlyBackfill(),false);await b.releaseLease();
 clock++;await b.acquireLease('c');assert.equal(await b.claimHourlyBackfill(),true);await b.releaseLease();
 }finally{db.close();}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {localDatabase} from '../scripts/pc-writer/local-db.mjs';
import {publicFeedStore} from '../worker/public-feed-store.mjs';
import {Rev7FscStore} from '../worker/korea-rev7-fsc-store.mjs';
import {buildFscProjection} from '../worker/projection-builders/koreaFearGreed.mjs';
import {calculateKoreaFsc} from '../scripts/pc-writer/korea.mjs';
import {projectionWriter,readProjectionResponse} from '../worker/projection-runtime-r52.mjs';
test('FSC SQLite calculation, saved result and public projection round trip',async()=>{
 const db=localDatabase(':memory:');
 try{
 await publicFeedStore(db).initialize();
 await db.prepare('CREATE TABLE IF NOT EXISTS market_public_snapshots_v1(snapshot_key TEXT PRIMARY KEY,body TEXT NOT NULL,stored_at INTEGER NOT NULL)').run();
 const store=new Rev7FscStore(db);assert.equal(await store.acquireLease('test'),true);
 for(let i=0;i<800;i++){
  const date=new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10).replaceAll('-','');
  const row=(id,n)=>({date,securityId:id,close:n,high:n+5,low:n-5,changeAmount:i%2?1:-1,shareVolume:1000+i});
  const rows=[row('A',100+i%20)];
  await store.saveDate({requestedDate:date,complete:true,status:'SUCCESS',fscRequestCount:8,kofia:{crdTrFingScrs:1000+i,crdTrFingKosdaq:500+i,invrDpsgAmt:2000+i,ucolMnyVsOppsTrdRlImpt:i%7},rows,series:{date,kospiClose:3000+i,vkospi200Close:20+i%7,putCallRatio:.7+i%5/10,ktbTotalReturn:15000+i,junkSpread:2+i%3/10},marketInputs:{KOSPI:{close:3000+i,rows},KOSDAQ:{close:800+i%50,rows:[row('B',200+i%30)],putCallRatio:1+i%7/10}}});
 }
 const result=await calculateKoreaFsc(store);assert.equal(result.status,'READY');result.publicProjection=buildFscProjection(result,'2026-03-12T00:00:00Z');assert.equal(result.publicProjection.productionEligible,true);const legacy={...result,methodologyVersion:'kr-fg-cnn-r7-1.0.0',publicProjection:{...result.publicProjection,productionEligible:false}};
 assert.equal(await store.saveSnapshot(legacy),true);
 assert.equal(await store.saveSnapshot({...result,publicProjection:{...result.publicProjection,productionEligible:false}}),false);
 assert.deepEqual((await store.getLatestSnapshot()).result,legacy);
 assert.equal(await store.saveSnapshot(result),true);
 assert.equal(await store.saveSnapshot(legacy),false);
 assert.equal(await store.saveSnapshot({...result,score:0}),false);
 assert.deepEqual((await store.getLatestSnapshot()).result,result);
 await store.releaseLease();
 const saved=(await new Rev7FscStore(db).getLatestSnapshot()).result;
 assert.deepEqual(saved.publicProjection,result.publicProjection);
 const now=Date.parse('2026-03-12T00:00:00Z');
 await projectionWriter(db).write('koreaFearGreed',saved.publicProjection,now,{sourceStoredAt:now,sourceVersion:'fsc-test'});
 const response=await readProjectionResponse(new Request('https://example.com/api/indicators/korea-funds'),db,'koreaFearGreed',{now});
 assert.equal(response.status,200);
 const body=await response.json();assert.equal(body.markets.KOSPI.score,result.markets.KOSPI.score);assert.equal(body.markets.KOSDAQ.score,result.markets.KOSDAQ.score);assert.equal('rows' in body.markets.KOSPI,false);
 }finally{db.close();}
});

test('KONEX private daily input survives existing SQLite round trip',async()=>{
 const db=localDatabase(':memory:');try{
 await publicFeedStore(db).initialize();
 const store=new Rev7FscStore(db);assert.equal(await store.acquireLease('konex-test'),true);
 const date='20261223',rows=[{date,securityId:'KX',close:100,high:100,low:100,changeAmount:0,shareVolume:0,marketCap:100000}];
 await store.saveDate({requestedDate:date,complete:true,status:'SUCCESS',fscRequestCount:6,rows:[],series:{date,kospiClose:3000},marketInputs:{KONEX:{rows,close:null,putCallRatio:null,researchOnly:true}}});
 const saved=await store.getDate(date);assert.deepEqual(saved.marketInputs.KONEX.rows,rows);
 const {calculateRev7Konex}=await import('../worker/korea-rev7-market-engine.mjs');
 assert.equal(calculateRev7Konex([saved]).score,null);await store.releaseLease();
 }finally{db.close();}
});

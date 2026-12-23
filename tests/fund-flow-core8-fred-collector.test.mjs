import test from 'node:test';
import assert from 'node:assert/strict';
import {collectCore8Fred,NEW_FRED_IDS} from '../scripts/pc-writer/fund-flow-core8-provider.mjs';
import {CORE8_BATCH} from '../scripts/pc-writer/fund-flow-core8-storage.mjs';
const now=Date.parse('2026-12-22T04:00:00Z');
function fixture(prior=null,fail=false){
 let batch=prior;const calls=[];let writes=0;
 const store={async readInput(key){if(key==='macro')return {body:{series:{WALCL:[{observationDate:'2026-12-16',value:123}]}}};assert.equal(key,CORE8_BATCH);return batch;},async writeInput(key,body,storedAt){assert.equal(key,CORE8_BATCH);writes++;batch={body,storedAt};}};
 const quotaFetch=async(url,options)=>{calls.push(new URL(url).searchParams.get('series_id'));assert.equal(options.redirect,'error');assert.ok(options.signal);return {ok:!(fail&&calls.length===2),status:503,json:async()=>({observations:[{date:'2026-12-16',value:'123'}]})};};
 return {options:{store,quotaFetch,fredApiKey:'fixture',now},calls,get writes(){return writes;},get batch(){return batch;}};
}
test('independent FRED collection writes both series once and skips duplicate',async()=>{
 const f=fixture();assert.equal((await collectCore8Fred(f.options)).status,'STORED');
 assert.deepEqual(f.calls,[...NEW_FRED_IDS]);assert.equal(f.writes,1);
 assert.deepEqual(Object.keys(f.batch.body.series),[...NEW_FRED_IDS]);
 assert.equal((await collectCore8Fred(f.options)).status,'SKIPPED_RECENT_BATCH');
 assert.equal(f.calls.length,2);assert.equal(f.writes,1);
});
test('second provider failure preserves last good batch',async()=>{
 const prior={storedAt:now-8*86400000,body:{series:{}}};const f=fixture(prior,true);
 await assert.rejects(collectCore8Fred(f.options),/CORE8_PROVIDER_HTTP_503/);
 assert.equal(f.writes,0);assert.equal(f.batch,prior);
});
test('missing key makes no requests or writes',async()=>{
 const f=fixture();assert.equal((await collectCore8Fred({...f.options,fredApiKey:null})).status,'SKIPPED_FRED_KEY_MISSING');
 assert.equal(f.calls.length,0);assert.equal(f.writes,0);
});

test('missing macro WALCL is collected and full history retained',async()=>{
 const f=fixture();
 const read=f.options.store.readInput;
 f.options.store.readInput=async key=>key==='macro'?null:read(key);
 const fetch=f.options.quotaFetch;
 f.options.quotaFetch=async(...args)=>{const response=await fetch(...args);return {...response,json:async()=>({observations:[{date:'2015-01-07',value:'100'},{date:'2026-12-16',value:'123'}]})};};
 assert.equal((await collectCore8Fred(f.options)).status,'STORED');
 assert.deepEqual(f.calls,[...NEW_FRED_IDS,'WALCL']);
 assert.equal(f.batch.body.series.WALCL.length,2);
 assert.equal(f.batch.body.series.WRMFNS[0].observationDate,'2015-01-07');
 assert.equal((await collectCore8Fred(f.options)).status,'SKIPPED_RECENT_BATCH');
 assert.equal(f.calls.length,3);
});

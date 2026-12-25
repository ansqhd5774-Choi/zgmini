import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {localDatabase} from '../scripts/pc-writer/local-db.mjs';
import {marketOperationalStore,storedMarketResponse,readStoredMarketInputs} from '../worker/market-operational-store.mjs';
import {COMMODITIES_FRED_IDS} from '../scripts/pc-writer/commodities-v11-collector.mjs';
import {COMMODITIES_BATCH,collectAndStoreCommodities} from '../scripts/pc-writer/commodities-v11-storage.mjs';
test('commodity private SQLite roundtrip, invalid write protection and public isolation',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'commodity-v11-')),file=join(dir,'core.sqlite');
 let db=localDatabase(file);
 try{
 const now=Date.parse('2026-12-25'),asOf='2026-12-25',secret=987654.321;
 let store=marketOperationalStore(db);
 const series=Object.fromEntries(COMMODITIES_FRED_IDS.map(id=>[id,[{date:'2026-11-01',value:1}]]));
 const coverage=Object.fromEntries(COMMODITIES_FRED_IDS.map(id=>[id,{validCount:1,windowReady:false,stale_flag:false}]));
 await collectAndStoreCommodities({store,now,collectFred:async()=>({source:'FRED',asOf,series,coverage,verifiedFreshCount:23}),readPrecious:async()=>({source:'MARKETPARQUET_PAID',priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',rawPublished:false,series:{P1:[{date:'2026-12-22',value:secret}],P2:[{date:'2026-12-22',value:2}]},coverage:{}})});
 db.close();db=localDatabase(file);store=marketOperationalStore(db);
 const saved=await store.readInput(COMMODITIES_BATCH);
 assert.equal(saved.body.precious.series.P1[0].value,secret);
 assert.equal(saved.storedAt,now);
 await assert.rejects(store.writeInput(COMMODITIES_BATCH,{...saved.body,fred:{...saved.body.fred,series:{}}},now),/INPUT_NOT_VALID/);
 assert.deepEqual(await store.readInput(COMMODITIES_BATCH),saved);
 assert.doesNotMatch(JSON.stringify(await readStoredMarketInputs(store,now)),/987654|commoditiesV11Private/);
 const response=await storedMarketResponse(new Request('https://fixture.invalid/api/market-score'),{store,now});
 assert.equal(response.status,503);
 assert.doesNotMatch(await response.text(),/987654|commoditiesV11Private|SPLIT_ADJUSTED_DAILY_CLOSE/);
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});

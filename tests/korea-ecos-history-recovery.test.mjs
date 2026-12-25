import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchRev7BokHistory,repairRev7BokHistory} from '../worker/korea-rev7-provider.mjs';
import {Rev7FscStore} from '../worker/korea-rev7-fsc-store.mjs';
const row=(TIME,DATA_VALUE='3.5')=>({TIME,DATA_VALUE});
const response=(rows,count=2)=>new Response(JSON.stringify({StatisticSearch:{list_total_count:count,row:rows}}));
const read=fetchImpl=>fetchRev7BokHistory('010300000','20230125','20230126',{key:'fixture',pageSize:1,fetchImpl});
test('ECOS history pagination',async()=>{
 let n=0;const result=await read(async()=>response([row(++n===1?'20230125':'20230126')]));
 assert.equal(n,2);assert.equal(result.size,2);
});
test('ECOS API error, incomplete page and duplicate fail closed',async()=>{
 await assert.rejects(read(async()=>new Response(JSON.stringify({RESULT:{CODE:'ERROR-602'}}))),/BOK_ERROR-602/);
 await assert.rejects(read(async()=>response([])),/BOK_PAGE_INCOMPLETE/);
 await assert.rejects(read(async()=>response([row('20230125')])),/BOK_ROW_CONTRACT/);
});
test('repair rejects conflicting existing values before writes',async()=>{
 const store=new Rev7FscStore({});store.active=true;
 store.dates=async()=>['20230125'];store.getDate=async()=>({status:'SUCCESS',series:{aaMinus3Y:3,bbbMinus3Y:null,junkSpread:null}});
 await assert.rejects(store.repairBokRates(new Map([['20230125',4]]),new Map([['20230125',8]])),/BOK_REPAIR_CONFLICT/);
});
test('repair releases lease on API failure without writing',async()=>{
 let released=false;const store={acquireLease:async()=>true,dates:async()=>['20230125'],getDate:async()=>({status:'SUCCESS',series:{}}),releaseLease:async()=>{released=true;},repairBokRates:async()=>assert.fail('unexpected write')};
 await assert.rejects(repairRev7BokHistory(store,{bokKey:'fixture',fetchImpl:async()=>new Response(JSON.stringify({RESULT:{CODE:'ERROR-602'}}))}),/BOK_ERROR-602/);
 assert.equal(released,true);
});

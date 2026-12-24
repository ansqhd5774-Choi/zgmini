import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchRev7KofiaHistory} from '../worker/korea-rev7-kofia.mjs';
const date='20261223';
const response=rows=>Response.json({response:{header:{resultCode:'00'},body:{totalCount:rows.length,pageNo:1,items:{item:rows}}}});
test('KOFIA exact date join and two approved operations only',async()=>{
 const calls=[];const data=await fetchRev7KofiaHistory(date,date,{fscKey:'dummy',fetchImpl:async u=>{calls.push(u.pathname);assert.equal(u.searchParams.get('endBasDt'),'20261224');return response([u.pathname.endsWith('getGrantingOfCreditBalanceInfo')?{basDt:date,crdTrFingScrs:'100',crdTrFingKosdaq:'50'}:{basDt:date,invrDpsgAmt:'200',ucolMnyVsOppsTrdRlImpt:'0'}]);}});
 assert.equal(calls.length,2);assert.deepEqual(data.get(date),{crdTrFingScrs:100,crdTrFingKosdaq:50,invrDpsgAmt:200,ucolMnyVsOppsTrdRlImpt:0});
});
test('missing capital date cannot be filled by credit alone',async()=>{const data=await fetchRev7KofiaHistory(date,date,{fscKey:'dummy',fetchImpl:async u=>response(u.pathname.endsWith('getGrantingOfCreditBalanceInfo')?[{basDt:date,crdTrFingScrs:100,crdTrFingKosdaq:50}]:[])});assert.equal(data.size,0);});

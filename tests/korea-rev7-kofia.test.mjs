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

import {backfillRev7Kofia} from '../worker/korea-rev7-kofia.mjs';
test('partial backfill resumes only missing sessions and preserves stored values',async()=>{
 const dates=['20261222','20261223'],saved=new Map(),calls=[];
 const store={acquireLease:async()=>true,releaseLease:async()=>{},renewLease:async()=>{},dates:async()=>dates.slice(),getDate:async()=>({status:'SUCCESS'}),getKofiaDate:async d=>saved.get(d),saveKofiaHistory:async values=>{for(const [d,v] of values)saved.set(d,v);return {stored:saved.size,missing:2-saved.size};}};
 let latest=false;
 const fetchImpl=async u=>{calls.push(u.searchParams.get('beginBasDt'));const credit=u.pathname.endsWith('getGrantingOfCreditBalanceInfo');return response(dates.filter(d=>d>=u.searchParams.get('beginBasDt')&&(latest||d===dates[0])).map(basDt=>credit?{basDt,crdTrFingScrs:100,crdTrFingKosdaq:50}:{basDt,invrDpsgAmt:200,ucolMnyVsOppsTrdRlImpt:0}));};
 assert.equal((await backfillRev7Kofia(store,{fscKey:'dummy',fetchImpl})).stored,1);
 latest=true;calls.length=0;
 assert.equal((await backfillRev7Kofia(store,{fscKey:'dummy',fetchImpl})).stored,2);
 assert.deepEqual(calls,['20261223','20261223']);
 calls.length=0;await backfillRev7Kofia(store,{fscKey:'dummy',fetchImpl});assert.equal(calls.length,0);
});

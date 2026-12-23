import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCore8Srf} from '../lib/market-score/fund-flow-core8-parsers.mjs';
const op=(id,time,amount)=>({operationId:id,operationDate:'2026-12-18',operationType:'Repo',operationMethod:'Full Allotment',term:'Overnight',auctionStatus:'Results',releaseTime:time,totalAmtSubmitted:amount,details:[{amtSubmitted:amount}]});
const a=op('RP 121826 1','08:15',1000000000),b=op('RP 121826 2','13:30',2000000);
const parse=(operations,options={})=>parseCore8Srf({repo:{operations}},'2026-12-22',{sourceUnit:'USD',expectedSessions:()=>['08:15','13:30'],...options});
test('daily SRF deduplicates operation and ignores collateral detail',()=>assert.deepEqual(parse([a,b,a]),[{observationDate:'2026-12-18',value:1.002,releaseDate:null}]));
test('missing session is not zero',()=>assert.throws(()=>parse([a]),/CORE8_EMPTY/));
test('conflicting duplicate and session are rejected',()=>{
 assert.throws(()=>parse([a,b,{...a,totalAmtSubmitted:0}]),/CORE8_SRF_CONFLICT/);
 assert.throws(()=>parse([a,b,{...a,operationId:'other'}]),/CORE8_SRF_SESSION_CONFLICT/);
});
test('unknown unit and missing amount fail closed',()=>{
 assert.throws(()=>parse([a,b],{sourceUnit:'USD_M'}),/CORE8_SRF_CONTEXT/);
 assert.throws(()=>parse([a,{...b,totalAmtSubmitted:null}]),/CORE8_SRF_POINT/);
});

test('historical Multiple Price results retain submitted USD amount',()=>{
 const historical=[a,b].map((r,i)=>({...r,operationDate:'2025-10-15',operationId:'RP 101525 '+i,operationMethod:'Multiple Price',totalAmtAccepted:0}));
 assert.deepEqual(parse(historical),[{observationDate:'2025-10-15',value:1.002,releaseDate:null}]);
});

test('mixed search results exclude reverse repo and non-overnight operations',()=>{
 assert.deepEqual(parse([a,b,{...a,operationType:'Reverse Repo'},{...b,term:'14-Day'}]),parse([a,b]));
});

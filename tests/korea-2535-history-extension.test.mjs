import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {collectKoreaHistoryExtension} from '../scripts/pc-writer/korea-2535-history-extension.mjs';
test('separate preparation resumes only missing dates without an hourly waiting gate',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kr-history-extension-')),calls=[];
 const fetchDate=async date=>{calls.push(date);return {scope:'EQUITIES_WARMUP_ONLY',requestedDate:date,status:'SUCCESS',complete:true,rows:[{date,securityId:'fixture'}],series:{date},fscRequestCount:1,bokRequestCount:0};};
 try{const a=await collectKoreaHistoryExtension({directory:dir,targetDates:3,maxDates:2,fetchDate});assert.equal(a.successfulTradingDates,2);assert.equal(a.operationalWrites,0);const b=await collectKoreaHistoryExtension({directory:dir,targetDates:3,maxDates:2,fetchDate});assert.equal(b.status,'COMPLETE');assert.equal(b.successfulTradingDates,3);assert.equal(new Set(calls).size,3);const c=await collectKoreaHistoryExtension({directory:dir,targetDates:3,fetchDate});assert.equal(c.providerRequests,0);assert.equal(calls.length,3);}
 finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('operating database cannot be selected as preparation storage',async()=>{await assert.rejects(collectKoreaHistoryExtension({directory:'E:/ZGmini/data/pc-writer'}),/OPERATING_STORE_DENIED/);});

test('missing KONEX numeric input never becomes a zero during preparation',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kr-warmup-invalid-'));try{const date='20230125',row=m=>({basDt:date,mrktCtg:m,isinCd:m,clpr:'100',hipr:'101',lopr:'99',vs:'1',trqu:'0',trPrc:'0',mrktTotAmt:'1000',lstgStCnt:'10'}),rows=[row('KOSPI'),row('KOSDAQ'),{...row('KONEX'),trPrc:null}];const r=await collectKoreaHistoryExtension({directory:dir,fscKey:'fixture',targetDates:1,fetchImpl:async()=>new Response(JSON.stringify({response:{header:{resultCode:'00'},body:{totalCount:3,pageNo:1,items:{item:rows}}}}))});assert.equal(r.status,'ERROR');assert.equal(r.code,'KOREA_WARMUP_KONEX_FIELDS');assert.equal(r.additionalSuccessfulDates,0);assert.equal(r.operationalWrites,0);}finally{fs.rmSync(dir,{recursive:true,force:true});}
});

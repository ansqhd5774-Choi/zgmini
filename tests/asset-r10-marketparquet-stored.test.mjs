import test from 'node:test';
import assert from 'node:assert/strict';
import {isMarketSession} from '../lib/market-score/breadth-b1-r3-calendar.mjs';
import {loadStoredMarketParquetR10Quality as load} from '../scripts/pc-writer/asset-r10-marketparquet-stored.mjs';

function fixture(){
 const dates=[];
 for(let d=new Date('2025-01-02T00:00:00Z');dates.length<200;d.setUTCDate(d.getUTCDate()+1)){
  const date=d.toISOString().slice(0,10);if(isMarketSession(date)&&date!=='2025-01-09')dates.push(date);
 }
 const members=['BRK.B','OLD',...Array.from({length:498},(_,i)=>'T'+i)];
 const asOfDate=dates.at(-1),pit={verifiedThrough:asOfDate,eligibleUniverses:[{tradeDate:asOfDate,members}]};
 const store={paidDates:()=>dates,readPaidDaily:(_b,_t,date)=>({receipt:{schema:'ZGMINI_MP_PAID_FILE_V1',plan:'full',assetType:'stock_daily',date,priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',sha256:'a'.repeat(64),projectionSha256:'b'.repeat(64)}}),
 readPaidProjection:(_b,_t,date)=>members.map(t=>({date,symbol:t==='BRK.B'?'BRK-B':t==='OLD'?'OLD-DELISTED':t,close:date===asOfDate?200:100}))};
 return {dates,members,asOfDate,pit,store};
}
test('verified paid projections resolve class and delisted aliases; no publication permission',async()=>{
 const f=fixture(),r=await load('fixture',f);
 assert.equal(r.verifiedSessions,200);assert.equal(r.rows[0].valid200,500);assert.equal(r.rows[0].participation,1);
 assert.equal(r.publicationAllowed,false);assert.equal(r.providerRequests,0);
});
test('missing whole session is not shortened or filled',async()=>{
 const f=fixture();const missing=f.dates[5];f.store.paidDates=()=>f.dates.filter(d=>d!==missing);
 const r=await load('fixture',f);assert.deepEqual(r.missingDates,[missing]);assert.equal(r.rows[0].participation,null);
});
test('failed receipt is not accepted as price input',async()=>{
 const f=fixture(),read=f.store.readPaidDaily;
 f.store.readPaidDaily=(b,t,d)=>{const x=read(b,t,d);if(d===f.dates[5])x.receipt.plan='free';return x;};
 const r=await load('fixture',f);assert.equal(r.failedDates.length,1);assert.equal(r.rows[0].valid200,0);
});
test('ambiguous aliases remain missing, never selected by preference',async()=>{
 const f=fixture(),read=f.store.readPaidProjection;
 f.store.readPaidProjection=(b,t,d)=>[...read(b,t,d),{date:d,symbol:'BRK.B',close:100}];
 const r=await load('fixture',f);assert.equal(r.ambiguousPairs,200);assert.deepEqual(r.rows[0].missing,['BRK.B']);assert.equal(r.rows[0].members,500);
});
test('missing PIT date is identified without reading prices',async()=>{
 const f=fixture();f.pit.eligibleUniverses.unshift({tradeDate:f.dates[197],members:f.members});
 const r=await load('fixture',f);assert.equal(r.status,'MP_R10_PIT_SESSION_GAP');assert.deepEqual(r.missingPitDates,[f.dates[198]]);
});

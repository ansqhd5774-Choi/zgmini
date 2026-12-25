import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateRev7Markets,replayStoredRev7Markets} from '../worker/korea-rev7-market-engine.mjs';
const fixtures=()=>{
 const out=[];
 for(let i=0;out.length<1030;i++){
  const d=new Date(Date.UTC(2022,0,3+i));if([0,6].includes(d.getUTCDay()))continue;
  const date=d.toISOString().slice(0,10).replaceAll('-',''),n=out.length;
  const shock=n>=850&&n<870?.75:1;
  const row=(id,p)=>({date,securityId:id,close:p,high:p+5,low:p-5,changeAmount:n%3?1:-1,shareVolume:1000+n});
  out.push({status:'SUCCESS',kofia:{crdTrFingScrs:1000+n,crdTrFingKosdaq:500+n,invrDpsgAmt:2000+n,ucolMnyVsOppsTrdRlImpt:n%7},series:{date,vkospi200Close:20+n%7+(shock<1?20:0),putCallRatio:.7+n%5/10,ktbTotalReturn:15000+n,junkSpread:2+n%3/10},marketInputs:{KOSPI:{close:(3000+n)*shock,rows:[row('A',100+n%20)]},KOSDAQ:{close:(800+n%50)*shock,rows:[row('B',200+n%30)],putCallRatio:1+n%7/10}}});
 }
 return out;
};
test('dual-market synthetic historical replay preserves point-in-time scores across stress and recovery',()=>{
 const data=fixtures(),full=calculateRev7Markets(data);
 for(const market of ['KOSPI','KOSDAQ']){
  assert.equal(full[market].status,'READY');
  const history=full[market].history;
  assert.ok(history.filter(p=>p.status==='READY').length>=270);
  for(const p of history.filter(p=>p.status==='READY'))assert.ok(Number.isFinite(p.composite)&&p.composite>=0&&p.composite<=100);
  for(const end of [850,860,870,900,1030]){
   const prefix=calculateRev7Markets(data.slice(0,end))[market];
   assert.deepEqual(prefix.history,history.slice(0,end));
  }
 }
});
test('historical replay rejects duplicate dates and isolates missing KOSDAQ PCR',()=>{
 const data=fixtures();
 assert.throws(()=>calculateRev7Markets([...data,data.at(-1)]),/DUPLICATE/);
 const baseline=calculateRev7Markets(data);
 data.at(-1).marketInputs.KOSDAQ.putCallRatio=null;
 const missing=calculateRev7Markets(data);
 assert.deepEqual(missing.KOSPI,baseline.KOSPI);
 assert.equal(missing.KOSDAQ.score,null);
 assert.equal(missing.KOSDAQ.history.at(-1).factors.putCall.raw,null);
 assert.deepEqual(missing.KOSDAQ.history.slice(0,-1),baseline.KOSDAQ.history.slice(0,-1));
});

const stored=data=>({dates:async()=>data.map(x=>x.series.date),getDate:async date=>data.find(x=>x.series.date===date),getKofiaDate:async date=>data.find(x=>x.series.date===date)?.kofia});
test('stored replay returns bounded counts without exposing raw rows',async()=>{
 const result=await replayStoredRev7Markets(stored(fixtures()));
 assert.equal(result.status,'PASS');assert.equal(result.storedTradingDates,955);assert.equal(result.prefixChecks,6);
 assert.ok(result.markets.KOSDAQ.ready>=201);assert.equal(result.markets.KOSPI.invalid,0);
 assert.equal(JSON.stringify(result).includes('securityId'),false);
});
test('stored replay rejects duplicates, missing latest PCR and insufficient history',async()=>{
 const data=fixtures();
 assert.equal((await replayStoredRev7Markets(stored(data.slice(0,100)))).status,'HISTORY_NOT_READY');
 assert.equal((await replayStoredRev7Markets(stored([...data,data.at(-1)]))).duplicateDates,1);
 data.at(-1).marketInputs.KOSDAQ.putCallRatio=null;
 const result=await replayStoredRev7Markets(stored(data));
 assert.equal(result.status,'FAIL');assert.equal(result.markets.KOSPI.latestStatus,'READY');assert.notEqual(result.markets.KOSDAQ.latestStatus,'READY');
});

test('KOFIA preserves six factors and fails closed on missing latest leverage',()=>{const data=fixtures(),old=calculateRev7Markets(data),next=calculateRev7Markets(data,{kofia:true});for(const m of ['KOSPI','KOSDAQ']){assert.equal(next[m].status,'READY');for(const id of ['momentum','strength','breadth','putCall','volatility','safeHaven'])assert.deepEqual(next[m].history.map(x=>x.factors[id]),old[m].history.map(x=>x.factors[id]));assert.ok(Number.isFinite(next[m].history.at(-1).factors.junkBond.score));}delete data.at(-1).kofia;assert.equal(calculateRev7Markets(data,{kofia:true}).KOSPI.history.at(-1).composite,null);});

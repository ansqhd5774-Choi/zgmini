import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../scripts/pc-writer/run-local.mjs',import.meta.url),'utf8');
const start=source.indexOf("await attemptOutput(report,'korea-calculation',async()=>{");
const end=source.indexOf(' for(const id of Object.keys(PUBLIC_PROJECTION_KEYS))',start);
assert.ok(start>=0&&end>start);
const run=new Function('report','Rev7FscStore','core','calculateKoreaFsc','attemptOutput','return (async()=>{'+source.slice(start,end)+'})()');
async function scenario({count=5,status='PAUSED',failure=null,replay='HISTORY_NOT_READY',invalid=0,duplicate=0,replayCount=count,calculationError=true}={}){
 const report={koreaBacktest:{status:replay,storedTradingDates:replayCount,invalidDates:invalid,duplicateDates:duplicate},failures:[]};
 let calls=0,releases=0,saved=null;
 class Store{
  async getBackfillProgress(){return {successfulTradingDates:count,status,lastFailureCode:failure};}
  async getLatestCompleteDate(){return '20261223';}
  async getLatestSnapshot(){return saved;}
  async acquireLease(){return true;}
  async releaseLease(){releases++;}
  async saveSnapshot(result){saved={date:result.observationDate,result};return true;}
 }
 await run(report,Store,{},async()=>{calls++;if(calculationError)throw Error('KOREA_SCORE_NOT_READY');return {observationDate:'20261223'};},async(r,id,fn)=>{try{await fn();}catch(e){r.failures.push({id,reason:e.message});}});
 return {report,calls,releases};
}
test('verified warmup is nonblocking and does not calculate',async()=>{
 const r=await scenario();assert.equal(r.report.korea.status,'HISTORY_NOT_READY');assert.equal(r.calls,0);assert.deepEqual(r.report.failures,[]);
});
test('actual failures are not suppressed',async()=>{
 for(const options of [{status:'ERROR'},{failure:'PROVIDER_FAILURE'},{invalid:1},{duplicate:1},{replay:'FAIL'},{replayCount:4},{count:1030,replay:'PASS'}]){
  const r=await scenario(options);assert.equal(r.calls,1);assert.equal(r.releases,1);assert.equal(r.report.failures[0].reason,'KOREA_SCORE_NOT_READY');
 }
});
test('ready history still calculates and stores',async()=>{
 const r=await scenario({count:1030,replay:'PASS',calculationError:false});assert.equal(r.calls,1);assert.equal(r.report.korea.status,'LOCAL_STORED');assert.deepEqual(r.report.failures,[]);
});

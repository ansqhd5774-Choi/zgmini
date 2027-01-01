import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {er1MonthlyPublicKey} from '../lib/market-calendar-er1-month-key.mjs';
import {savedER1MonthDays,futureER1Months,refreshSavedER1MonthlyOutputs} from
  '../scripts/pc-writer/market-calendar-er1-auto-output.mjs';

const row=(symbol,estimate)=>({symbol,name:symbol+' Inc',eps:null,
 revenue:null,epsEstimate:estimate,revenueEstimate:null});

function savedMonth(month,storedAt,{missing=[],invalidDay=null,lateDay=null}={}){
 const inputs=new Map();
 for(const day of savedER1MonthDays(month)){
  if(missing.includes(day))continue;
  const n=Number(day.slice(-2));
  const pre=n>=10&&n<=13?[row(['NEG','ZERO','POS','HIGH'][n-10],[-2,0,1,5][n-10])]:
   n===14?[row('MISSING',null)]:[];
  const body={date:invalidDay===day?'2026-01-01':day,
   pre,after:[],notSupplied:[]};
  inputs.set('release-calendar:earnings-api:'+day,{storedAt:lateDay===day?
   Date.parse('2027-01-01T00:30:00Z'):Date.parse(storedAt),
   body:{requestedDate:day,text:JSON.stringify(body)}});
 }
 return inputs;
}

function fakeStore(inputs){
 const outputs=new Map();let writes=0;
 return {outputs,get writes(){return writes;},
  readInput:async key=>inputs.get(key)??null,
  readOutput:async key=>outputs.get(key)??null,
  writeOutput:async(key,body,now)=>{writes++;outputs.set(key,{body,storedAt:now});}};
}

function splitNovemberArchive(inputs,pcHome,{missingPrivate=null}={}){
 const folder=path.join(pcHome,'er1-input','nov30-forward-days');
 fs.mkdirSync(folder,{recursive:true});
 for(let n=17;n<=30;n++){
  const day=`2026-11-${String(n).padStart(2,'0')}`;
  const input=inputs.get('release-calendar:earnings-api:'+day);
  inputs.delete('release-calendar:earnings-api:'+day);
  if(day===missingPrivate)continue;
  fs.writeFileSync(path.join(folder,day+'.json'),JSON.stringify({
   storedAt:new Date(input.storedAt).toISOString(),
   body:JSON.parse(input.body.text),
  }));
 }
 return folder;
}

async function at(iso,action){
 mock.timers.enable({apis:['Date'],now:new Date(iso)});
 try{return await action(Date.now());}
 finally{mock.timers.reset();}
}

test('monthly future cohort dates are dynamically correct for 28/29/30/31 days',()=>{
 assert.equal(savedER1MonthDays('2027-02').length,28);
 assert.equal(savedER1MonthDays('2028-02').length,29);
 assert.equal(savedER1MonthDays('2027-06').length,30);
 assert.equal(savedER1MonthDays('2027-01').length,31);
 assert.throws(()=>savedER1MonthDays('2027-13'),/ER1_AUTO_MONTH_INVALID/);
 assert.deepEqual(futureER1Months(Date.parse('2027-01-01T14:00:00Z')),
  ['2027-01']);
 assert.ok(futureER1Months(Date.parse('2026-12-31T15:00:00Z'))
  .includes('2027-01'));
});

// Owner retirement supersedes the historical vendor publication contract.
const cases=[
 ['complete January','2027-01','2026-12-31T18:00:00Z',{}],
 ['complete November','2026-11','2026-10-31T18:00:00Z',{}],
 ['November archive','2026-11','2026-11-06T18:00:00Z',{}],
 ['missing archive','2026-11','2026-11-06T18:00:00Z',{}],
 ['December','2026-12','2026-11-30T18:00:00Z',{}],
 ['missing day','2027-01','2026-12-31T18:00:00Z',{missing:['2027-01-31']}],
 ['June','2027-06','2027-05-31T18:00:00Z',{}],
 ['previous score','2027-01','2026-12-31T18:00:00Z',{missing:['2027-01-29']}],
 ['invalid date','2027-01','2026-12-31T18:00:00Z',{invalidDay:'2027-01-16'}],
 ['invalid metric','2027-01','2026-12-31T18:00:00Z',{}],
 ['write failure','2027-01','2026-12-31T18:00:00Z',{}],
 ['late UTC','2027-01','2026-12-31T18:00:00Z',{lateDay:'2027-01-31'}],
 ['UTC boundary','2027-01','2027-01-01T03:00:00Z',{}],
 ['future timestamp','2027-01','2027-01-01T04:00:01Z',{}]
];
for(const [name,month,storedAt,options] of cases)test('retired ER1: '+name+' cannot read or publish vendor data',async()=>{
 const pcHome=fs.mkdtempSync(path.join(os.tmpdir(),'zgmini-retired-er1-'));
 const inputs=savedMonth(month,storedAt,options);
 const store=fakeStore(inputs);
 const key=er1MonthlyPublicKey(month);
 store.outputs.set(key,{body:{status:'EXISTING'},storedAt:1});
 const forbidden=()=>{throw Error('RETIRED_DEPENDENCY_ACCESSED');};
 try{
  if(name==='November archive'||name==='missing archive')splitNovemberArchive(inputs,pcHome,{missingPrivate:name==='missing archive'?'2026-11-30':null});
  if(name==='invalid metric'){const row=inputs.get('release-calendar:earnings-api:2027-01-10');row.body.text='invalid private metric';}
  const before=JSON.stringify([...inputs]),outputs=JSON.stringify([...store.outputs]);
  const files=fs.readdirSync(pcHome,{recursive:true}).sort();
  const previousFetch=globalThis.fetch;globalThis.fetch=forbidden;
  try{
   const result=await refreshSavedER1MonthlyOutputs({store:new Proxy(store,{get:forbidden}),now:Date.parse(month+'-01T14:00:00Z'),pcHome});
   assert.deepEqual(result,{status:'SKIPPED_PROVIDER_RETIRED',months:[],providerRequests:0});
  }finally{globalThis.fetch=previousFetch;}
  assert.equal(JSON.stringify([...inputs]),before);
  assert.equal(JSON.stringify([...store.outputs]),outputs);
  assert.equal(store.writes,0);
  assert.deepEqual(fs.readdirSync(pcHome,{recursive:true}).sort(),files);
 }finally{fs.rmSync(pcHome,{recursive:true,force:true});}
});

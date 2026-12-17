import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../scripts/pc-writer/release-calendar.mjs',import.meta.url),'utf8');
const helper=source.slice(source.indexOf('async function saveFomcPrivateDiagnostic('),source.indexOf('async function collectMissingFomcMonths('));
const classifier=source.slice(source.indexOf('function censusDiagnosticCode('),source.indexOf('async function saveCensusPrivateDiagnostic('));
const save=vm.runInNewContext(helper+classifier+';saveFomcPrivateDiagnostic',{TypeError});
for(const [stage,message,code] of [
 ['FETCH','CALENDAR_HTTP_503','HTTP_503'],
 ['ATTEMPT_READBACK','FOMC_MONTH_ATTEMPT_READBACK_FAILED','FOMC_MONTH_ATTEMPT_READBACK_FAILED'],
 ['INPUT_READBACK','FOMC_MONTH_INPUT_READBACK_FAILED','FOMC_MONTH_INPUT_READBACK_FAILED'],
 ['RESPONSE','CALENDAR_TOO_LARGE_OR_EMPTY','CALENDAR_TOO_LARGE_OR_EMPTY'],
 ['PARSE','FED_MONTH_EVENTS_EMPTY','FED_MONTH_EVENTS_EMPTY'],
 ['INPUT_READBACK','FED_MONTH_STORED_EVENTS_EMPTY','FED_MONTH_STORED_EVENTS_EMPTY'],
 ['INPUT_WRITE','sensitive synthetic message','INPUT_WRITE_FAILED'],
 ['PLAN','unexpected','PLAN_FAILED']
]) test(stage+' '+code,async()=>{
 const calls=[];
 await save({writeInput:async(...args)=>calls.push(args)},'release-calendar','2026-04',123,stage,new Error(message));
 assert.equal(calls.length,1);
 assert.equal(calls[0][0],'release-calendar:fomc-month-diagnostic-r1:2026-04');
 assert.equal(calls[0][1].code,code);
 assert.equal(calls[0][1].stage,stage);
 assert.equal(calls[0][2],123);
 assert.deepEqual(Object.keys(calls[0][1]).sort(),['code','month','stage','version']);
});
test('diagnostic write failure is nonblocking',async()=>{
 await assert.doesNotReject(()=>save({writeInput:async()=>{throw Error('storage');}},'release-calendar','2026-04',123,'FETCH',Error('failure')));
});
test('timeout is classified',async()=>{
 let record;
 await save({writeInput:async(k,v)=>{record=v;}},'release-calendar','2026-04',123,'FETCH',Object.assign(Error('timeout'),{name:'TimeoutError'}));
 assert.equal(record.code,'REQUEST_TIMEOUT_OR_ABORT');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectMarketScore,parseMarketScoreResponse,REGIME_LABELS} from '../lib/market-score/market-regime-2525-production-contract.mjs';

function validResponse(){
 const points=Array.from({length:11},(_,index)=>{
  const date=new Date(Date.UTC(2026,0,index+1)).toISOString().slice(0,10);
  return {date,leading:35+index,lagging:60-index,q1:25+index,q3:75-index};
 });
 return {
  status:'SUCCESS',
  asOfDate:points.at(-1).date,
  overall:{status:'READY',score:50,trend:[{label:points.at(-2).date,value:48},{label:points.at(-1).date,value:50}]},
  marketRegime:{status:'READY',current:{date:points.at(-1).date,displayState:10,provisional:false},points}
 };
}

test('accepts a ready market regime API response and returns its public summary',()=>{
 const result=inspectMarketScore(validResponse());
 assert.deepEqual(result,{ok:true,errors:[],diagnostics:{
  apiStatus:'SUCCESS',asOfDate:'2026-01-11',overallStatus:'READY',trendCount:2,
  regimeStatus:'READY',currentDate:'2026-01-11',displayState:10,provisional:false,pointCount:11
 },summary:{
  asOfDate:'2026-01-11',displayState:10,provisional:false,pointCount:11,trendCount:2
 }});
 assert.equal(REGIME_LABELS.length,16);
});

test('reads the complete payload from JSON and progressive NDJSON responses',()=>{
 const body=validResponse();
 assert.deepEqual(parseMarketScoreResponse(JSON.stringify(body),'application/json'),body);
 assert.deepEqual(parseMarketScoreResponse([
  JSON.stringify({type:'snapshot',body}),
  JSON.stringify({type:'complete',body})
 ].join('\n'),'application/x-ndjson'),body);
 assert.throws(()=>parseMarketScoreResponse('{"type":"snapshot"}','application/x-ndjson'),
  {message:'MARKET_STREAM_INCOMPLETE'});
});

test('rejects mismatched current dates, out-of-range states, and incomplete history',()=>{
 const body=validResponse();
 body.marketRegime.current.date='2026-01-10';
 body.marketRegime.current.displayState=17;
 body.marketRegime.points=body.marketRegime.points.slice(1);
 const result=inspectMarketScore(body);
 assert.equal(result.ok,false);
 assert(result.errors.includes('REGIME_CURRENT_DATE_MISMATCH'));
 assert(result.errors.includes('REGIME_DISPLAY_STATE_INVALID'));
 assert(result.errors.includes('REGIME_HISTORY_TOO_SHORT'));
 assert.equal(result.summary,null);
});

test('reports only contract status fields when Production regime data is absent',()=>{
 const body=validResponse();
 delete body.marketRegime;
 const result=inspectMarketScore(body);
 assert.equal(result.ok,false);
 assert.deepEqual(result.diagnostics,{
  apiStatus:'SUCCESS',asOfDate:'2026-01-11',overallStatus:'READY',trendCount:2,
  regimeStatus:null,currentDate:null,displayState:null,provisional:null,pointCount:0
 });
});

test('rejects unsorted dates',()=>{
 const body=validResponse();
 [body.marketRegime.points[0],body.marketRegime.points[1]]=
  [body.marketRegime.points[1],body.marketRegime.points[0]];
 const result=inspectMarketScore(body);
 assert(result.errors.includes('REGIME_HISTORY_DATE_ORDER_INVALID'));
});

test('rejects invalid quantile scores',()=>{
 const body=validResponse();
 body.marketRegime.points[2].q1=101;
 const result=inspectMarketScore(body);
 assert(result.errors.includes('REGIME_HISTORY_SCORE_INVALID'));
});

test('accepts legacy, actual, reference and null historical state metadata',()=>{
 const body=validResponse();
 Object.assign(body.marketRegime.points[0],{displayState:null,provisional:false,sourceMode:'ACTUAL'});
 Object.assign(body.marketRegime.points[1],{displayState:1,provisional:true,sourceMode:'REFERENCE_NOT_PIT'});
 Object.assign(body.marketRegime.points[2],{displayState:16,provisional:false,sourceMode:'ACTUAL'});
 assert.equal(inspectMarketScore(body).ok,true);
});
test('rejects invalid historical metadata independently',()=>{
 for(const [key,value,error] of [
 ['displayState',0,'REGIME_HISTORY_DISPLAY_STATE_INVALID'],
 ['displayState',17,'REGIME_HISTORY_DISPLAY_STATE_INVALID'],
 ['displayState',1.5,'REGIME_HISTORY_DISPLAY_STATE_INVALID'],
 ['provisional','false','REGIME_HISTORY_PROVISIONAL_INVALID'],
 ['sourceMode','UNKNOWN','REGIME_HISTORY_SOURCE_MODE_INVALID']]){
  const body=validResponse();body.marketRegime.points[0][key]=value;
  assert(inspectMarketScore(body).errors.includes(error));
 }
});

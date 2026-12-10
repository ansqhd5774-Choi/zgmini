import test from 'node:test';
import assert from 'node:assert/strict';
import {creditAnchoredHistory} from '../worker/projection-builders/credit-risk-stored-history.mjs';
import {sliceProjectionMacro,PROJECTION_MACRO_SERIES} from '../worker/projection-input-manifest-r60.mjs';
const date='2026-12-08',asOf='2026-12-10';
const raw={id:'nfciCredit',observationDate:date,value:0,score:39};
const bond={id:'bondVolatility',observationDate:date,value:null,score:31};
const rows=[{observationDate:'2026-10-01',value:-.1,score:50},{observationDate:'2026-11-01',value:.1,score:40},{observationDate:date,value:0,score:31}];
test('raw anchor retains zero, previous actual observation and excludes future rows',()=>{
 const result=creditAnchoredHistory(raw,[...rows,{observationDate:'2026-12-09',value:10}],asOf);
 assert.equal(result.historyStatus,'READY');assert.equal(result.historyKind,'RAW');
 assert.equal(result.previousValue,.1);assert.equal(result.trend.at(-1).value,0);
 assert.equal(result.trend.length,3);assert.equal(raw.score,39);
});
test('aggregate score uses score rather than raw values; original raw remains null',()=>{
 const result=creditAnchoredHistory(bond,rows,asOf,'SCORE');
 assert.equal(result.historyStatus,'READY');assert.equal(result.historyKind,'SCORE');
 assert.deepEqual(result.trend.map(r=>r.value),[50,40,31]);
 assert.equal(bond.value,null);assert.equal(bond.score,31);
});
test('empty, mismatched or missing anchor fails closed',()=>{
 assert.equal(creditAnchoredHistory(raw,[],asOf).historyStatus,'NOT_CONNECTED');
 for(const r of [rows.slice(0,2),rows.map(x=>({...x,value:2})),[{observationDate:date,value:null}]]){
  const x=creditAnchoredHistory(raw,r,asOf);assert.equal(x.historyStatus,'SOURCE_MISMATCH');assert.deepEqual(x.trend,[]);
 }
});
test('conflicting duplicates rejected, identical duplicates collapse',()=>{
 assert.equal(creditAnchoredHistory(raw,[...rows,{observationDate:date,value:1}],asOf).historyStatus,'SOURCE_MISMATCH');
 assert.equal(creditAnchoredHistory(raw,[...rows,rows[2]],asOf).trend.length,3);
});
test('out-of-range score or future current observation cannot be published as history',()=>{
 assert.equal(creditAnchoredHistory(bond,[...rows,{observationDate:'2026-09-01',score:101}],asOf,'SCORE').historyStatus,'SOURCE_MISMATCH');
 assert.equal(creditAnchoredHistory({...raw,observationDate:'2026-12-11'},rows,asOf).historyStatus,'SOURCE_MISMATCH');
});
test('existing credit slice includes stored NFCI without affecting other projection lists',()=>{
 const body={series:{DGS2:rows,NFCICREDIT:rows,UNRATE:rows},seriesStoredAt:{DGS2:1,NFCICREDIT:2,UNRATE:3}};
 const s=sliceProjectionMacro('creditRisk',body);
 assert.deepEqual(Object.keys(s.series),['DGS2','NFCICREDIT']);
 assert.deepEqual(s.seriesStoredAt,{DGS2:1,NFCICREDIT:2});
 assert.equal(Object.hasOwn(sliceProjectionMacro('creditRisk',{series:{DGS2:rows}}).series,'NFCICREDIT'),false);
 assert.equal(PROJECTION_MACRO_SERIES.liquidityCrisis.includes('NFCICREDIT'),false);
});

import {requiresCreditR2DisplayRefresh} from '../scripts/pc-writer/credit-r2-refresh.mjs';
test('old display envelope refreshes once; explicit unavailable history does not cause repeat refresh',()=>{
 const row=id=>({id,previousValue:null,previousObservationDate:null,trend:[]});
 const p={status:'READY',methodologyVersion:'CREDIT_RISK_DIAGNOSTIC_R1',core:['hyCmdi','igCmdi','totalCmdi','bondVolatility'].map(row),supplementals:['nfciCredit','bond2y','bond5y','bond10y','bond30y'].map(row),scoreComparisons:{week:null,month:null,threeMonth:null,sixMonth:null,year:null}};
 assert.equal(requiresCreditR2DisplayRefresh({payload:p}),true);
 for(const status of ['READY','NOT_CONNECTED','SOURCE_MISMATCH']){
  Object.assign(p.core[3],{historyKind:'SCORE',historyStatus:status});
  Object.assign(p.supplementals[0],{historyKind:'RAW',historyStatus:status});
  assert.equal(requiresCreditR2DisplayRefresh({payload:p}),false);
 }
});

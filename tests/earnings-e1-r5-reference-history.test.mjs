import test from 'node:test';
import assert from 'node:assert/strict';
import {E1_R5_SCORE_KEYS} from '../lib/market-score/earnings-e1-r5.mjs';
import {buildEarningsReferenceHistory,verifyEarningsReferenceHistory,mergeEarningsReferenceDisplay,EARNINGS_REFERENCE_MODE} from '../lib/market-score/earnings-e1-r5-reference-history.mjs';
const asOf='2026-12-11',sourceFingerprint='a'.repeat(64);
const context={asOf,sourceFingerprint};
const point=(date='2025-12-11',score=70)=>({date,score,status:'READY',components:Object.fromEntries(E1_R5_SCORE_KEYS.map(k=>[k,score])),missing:[],comparableCount:16,cfoDate:'2025-12-01',beaPeriod:'2025-09-30',ulcPeriod:'2025-09-30'});
const build=(points=[point()])=>buildEarningsReferenceHistory({...context,points});
test('reference contract preserves exact weighted score and provenance',()=>{
 const doc=build();assert.ok(doc);assert.equal(doc.mode,EARNINGS_REFERENCE_MODE);assert.deepEqual(verifyEarningsReferenceHistory(doc,context),doc);
});
test('reject invalid source lineage, current date, invalid calendar date and future observation',()=>{
 const doc=build();assert.equal(verifyEarningsReferenceHistory(doc,{...context,sourceFingerprint:'b'.repeat(64)}),null);
 assert.equal(verifyEarningsReferenceHistory({...doc,mode:'PIT'},context),null);
 for(const p of [point(asOf),point('2027-01-01'),point('2026-02-30'),{...point(),cfoDate:'2025-12-12'},{...point(),beaPeriod:'2025-12-31'},{...point(),ulcPeriod:'2025-12-31'}])assert.equal(build([p]),null);
});
test('reject missing and corrupted scores or components',()=>{
 const p=point();const {S13,...incomplete}=p.components;
 for(const bad of [{...p,status:'PARTIAL'},{...p,missing:['S13']},{...p,score:71},{...p,score:NaN},{...p,score:101},{...p,components:incomplete},{...p,components:{...p.components,S13:null}},{...p,comparableCount:0}])assert.equal(build([bad]),null);
});
test('reject conflicting reference dates; identical duplicates collapse',()=>{
 assert.equal(build([point(),point('2025-12-11',71)]),null);
 assert.equal(build([point(),point()]).points.length,1);
});
test('verified actual wins on same date; no interpolation',()=>{
 const reference=build([point(),point('2026-09-11',73)]);
 const actual=[{date:'2026-09-11',score:74},{date:asOf,score:75}];
 const rows=mergeEarningsReferenceDisplay({...context,reference,actual});
 assert.deepEqual(rows,[{date:'2025-12-11',score:70,kind:EARNINGS_REFERENCE_MODE},{date:'2026-09-11',score:74,kind:'VERIFIED_ACTUAL'},{date:asOf,score:75,kind:'VERIFIED_ACTUAL'}]);
});
test('reject actual conflicts, missing current, future dates and malformed source',()=>{
 const reference=build();
 for(const actual of [[],[{date:asOf,score:75},{date:asOf,score:76}],[{date:asOf,score:75},{date:'2026-12-12',score:75}],[{date:asOf,score:null}]])assert.equal(mergeEarningsReferenceDisplay({...context,reference,actual}),null);
 assert.equal(mergeEarningsReferenceDisplay({...context,reference:null,actual:[{date:asOf,score:75}]}),null);
});
test('reference contract rejects empty and oversized input',()=>{assert.equal(build([]),null);assert.equal(build(Array(401).fill(point())),null);});

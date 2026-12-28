import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {replayGuidanceSampleR3} from '../lib/market-score/earnings-e1-r5-guidance-replay-r3.mjs';
const asOf='2026-12-27T23:59:59.000Z';
function fixture(text='Guidance FY2027 GAAP EPS (USD/SHARE): 0 to 2'){
 const sample=[{cik:'0000000001',accession:'0000000001-26-000001'}];
 const doc={...sample[0],form:'8-K',document:'ex99.htm',sourceHash:createHash('sha256').update(text).digest('hex'),text,acceptedAt:'2026-12-27T12:00:00.000Z'};
 const expected={periodKey:'FY2027',metric:'EPS',basis:'GAAP',unit:'USD/SHARE',kind:'RANGE',low:0,high:2,evidence:{start:0,end:text.length,text}};
 return {sample,documents:[doc],references:[{...sample[0],document:doc.document,sourceHash:doc.sourceHash,reviewer:'synthetic-test-reference',reviewedAt:asOf,independentReview:true,expected:[expected]}],
  filingInventories:[{...sample[0],complete:true,documents:[{document:doc.document,sourceHash:doc.sourceHash}]}],asOf,expectedCount:1};
}
test('synthetic independent reference scores exact range including zero, without activation',()=>{
 const r=replayGuidanceSampleR3(fixture());assert.equal(r.status,'PASS');assert.equal(r.m5Complete,true);
 assert.deepEqual(r.metrics,{truePositive:1,falsePositive:0,falseNegative:0,precision:1,recall:1});
 assert.equal(r.productionActivation,false);assert.equal(r.operationalWrites,0);assert.equal(r.providerCalls,0);
});
test('candidate list without originals or labels cannot become 100% accuracy',()=>{
 const f=fixture();const r=replayGuidanceSampleR3({...f,documents:[],references:[],filingInventories:[]});
 assert.equal(r.metrics,null);assert.equal(r.scoredDocuments,0);assert.equal(r.m5Complete,false);
 assert.equal(r.unresolved[0].reason,'REVIEWED_DOCUMENTS_MISSING');
});
test('incomplete filing inventory or unverified reference cannot pass',()=>{
 let f=fixture();assert.equal(replayGuidanceSampleR3({...f,filingInventories:[]}).m5Complete,false);
 f.references[0].independentReview=false;let r=replayGuidanceSampleR3(f);assert.equal(r.metrics,null);assert.equal(r.unresolved[0].reason,'INDEPENDENT_REFERENCE_UNVERIFIED');
 f=fixture();f.references[0].expected[0].evidence.text='made up';assert.equal(replayGuidanceSampleR3(f).metrics,null);
 f=fixture();f.references[0].sourceHash='a'.repeat(64);assert.equal(replayGuidanceSampleR3(f).metrics,null);
});
test('wrong actual values produce false positive and false negative, not silent exclusion',()=>{
 const f=fixture();f.references[0].expected[0].high=3;
 const r=replayGuidanceSampleR3(f);assert.deepEqual(r.metrics,{truePositive:0,falsePositive:1,falseNegative:1,precision:0,recall:0});assert.equal(r.m5Complete,false);
});
test('corrupt original and future filings are rejected and never credited as correct',()=>{
 let f=fixture();f.documents[0].text+=' altered';let r=replayGuidanceSampleR3(f);assert.equal(r.metrics,null);assert.ok(r.unresolved.some(x=>x.reason==='SOURCE_HASH_MISMATCH'));
 f=fixture();f.documents[0].acceptedAt='2026-12-28T00:00:00.000Z';r=replayGuidanceSampleR3(f);
 assert.equal(r.extractedRecords,0);assert.equal(r.m5Complete,false);assert.ok(r.unresolved.some(x=>x.reason==='PIT_FUTURE'));assert.equal(r.pitViolations,0);
});
test('duplicate, missing, or out-of-sample inputs cannot inflate coverage',()=>{
 const f=fixture();assert.throws(()=>replayGuidanceSampleR3({...f,expectedCount:168}),/SAMPLE_INVALID/);
 assert.throws(()=>replayGuidanceSampleR3({...f,documents:[...f.documents,...f.documents]}),/DUPLICATE_DOCUMENT/);
 assert.throws(()=>replayGuidanceSampleR3({...f,documents:[{...f.documents[0],cik:'0000000002'}]}),/OUT_OF_SAMPLE/);
 const expanded={...f,sample:[...f.sample,{cik:'0000000002',accession:'0000000002-26-000001'}],expectedCount:2};
 assert.equal(replayGuidanceSampleR3(expanded).m5Complete,false);
 assert.throws(()=>replayGuidanceSampleR3({...f,asOf:'2026-02-30T00:00:00.000Z'}),/SAMPLE_INVALID/);
});
test('same-key repeats are measured after actual timeline deduplication, not rejected merely for appearing twice',()=>{
 const f=fixture();f.documents.push({...f.documents[0],document:'duplicate.txt'});
 f.references.push({...f.references[0],document:'duplicate.txt'});
 f.filingInventories[0].documents.push({document:'duplicate.txt',sourceHash:f.documents[0].sourceHash});
 const r=replayGuidanceSampleR3(f);assert.equal(r.duplicateRecords,1);assert.equal(r.comparisonSummary.duplicatesRemoved,1);
 assert.equal(r.duplicateWeightedComparisons,0);assert.equal(r.m5Complete,true);
});
test('independently labeled nonnumeric text is reported without inventing a zero-unresolved gate',()=>{
 const f=fixture(),text='The company announces its results.';
 const doc={...f.documents[0],document:'other.txt',text,sourceHash:createHash('sha256').update(text).digest('hex')};
 f.documents.push(doc);f.references.push({...f.references[0],document:doc.document,sourceHash:doc.sourceHash,expected:[]});
 f.filingInventories[0].documents.push({document:doc.document,sourceHash:doc.sourceHash});
 const r=replayGuidanceSampleR3(f);assert.equal(r.m5Complete,true);assert.equal(r.metrics.recall,1);
 assert.ok(r.unresolved.some(x=>x.reason==='EXPLICIT_CONTEXT_UNRESOLVED'));
});

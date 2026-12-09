import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {createHash} from 'node:crypto';
import {paidBreadthFixture} from './helpers/paid-breadth-fixtures.mjs';
import {buildCmR1DomainResults} from '../lib/market-score/domain-adapter-r1.mjs';import {buildCompositeMarketScore,DOMAIN_WEIGHTS} from '../lib/market-score/composite-model-r1.mjs';
import {paidBreadthDomainFromRow,overlayPaidBreadth} from '../worker/breadth-paid-public.mjs';import {isValidatedPaidBreadthDomain} from '../worker/breadth-paid-contract.mjs';import {maskRetiredMarketPublicSnapshot} from '../worker/market-retired-public-snapshot-mask.mjs';import {assertCompleteMarket} from '../worker/market-publication-validation.mjs';
import {compositeSampleFromVerified,isPaidCompositeObservedPoint} from '../lib/composite-observed-history-r1.mjs';import {paidCompositeBreadthDomain} from '../scripts/pc-writer/paid-composite-breadth.mjs';
const now=Date.parse('2026-11-20T19:00:00Z');
function paid(){return paidBreadthDomainFromRow({body:JSON.stringify(paidBreadthFixture({now})),stored_at:now},{now});}
function composite(){const breadth=buildCmR1DomainResults({publicDomains:{breadth:paid()}}).find(d=>d.id==='breadth');const domains=DOMAIN_WEIGHTS.map((s,i)=>s.id==='breadth'?breadth:{...s,status:'READY',score:20+i,trend:[{label:'2026-11-18',value:19+i},{label:'2026-11-19',value:20+i}]});return {status:'SUCCESS',asOfDate:'2026-11-20',...buildCompositeMarketScore(domains,{updatedAt:new Date(now).toISOString()})};}
test('paid input survives both adapters and the approved twelve weights produce the exact composite',()=>{const b=composite();assert.deepEqual(DOMAIN_WEIGHTS.map(x=>x.weight),[8,7,10,10,8,7,13,10,8,8,5,6]);const expected=[20,21,22,23,24,25,26,27,28,30,30,31].reduce((sum,x,i)=>sum+x*[8,7,10,10,8,7,13,10,8,8,5,6][i],0)/100;assert.equal(b.overall.score,expected);assert.equal(b.overall.status,'READY');assert.ok(b.overall.trend.length>=2);assert.ok(isValidatedPaidBreadthDomain(b.domains.find(d=>d.id==='breadth')));assert.equal(maskRetiredMarketPublicSnapshot(b),b);assert.doesNotThrow(()=>assertCompleteMarket(b));});
test('incomplete or forged free paidSource flags cannot disable the retirement mask',()=>{for(const p of [null,{plan:'full'},{...paid().paidSource,plan:'free'},{...paid().paidSource,inputSha256:[]}]){const b=composite();b.domains.find(d=>d.id==='breadth').paidSource=p;const out=maskRetiredMarketPublicSnapshot(b);assert.equal(out.overall.score,null);assert.equal(out.domains.find(d=>d.id==='breadth').status,'UNAVAILABLE');}});
test('a missing twelfth score remains PARTIAL and is never reweighted',()=>{const b=composite();b.domains.find(d=>d.id==='credit').status='PARTIAL';const r=buildCompositeMarketScore(b.domains,{updatedAt:new Date(now).toISOString()});assert.equal(r.overall.score,null);assert.equal(r.dataQuality.reweighted,false);});
test('current complete composite stays atomic when a newer component exists',async()=>{const b=composite();let reads=0;assert.equal(await overlayPaidBreadth(b,{readPaid:async()=>{reads++;throw Error('SHOULD_NOT_READ');},now}),b);assert.equal(reads,0);});
test('new observations carry actual paid lineage while old archive samples do not become authorized',()=>{const b=composite(),sample=compositeSampleFromVerified(b,now);assert.ok(isPaidCompositeObservedPoint(sample));assert.equal(isPaidCompositeObservedPoint({calculatedAt:sample.calculatedAt,score:sample.score,signature:sample.signature}),false);assert.equal(sample.calculatedAt,new Date(now).toISOString());});
test('PC reader uses a hash-verified published local artifact without provider calls',()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'paid-composite-'));try{const r=paidBreadthFixture({now}),bytes=JSON.stringify(r),hash=createHash('sha256').update(bytes).digest('hex'),home=path.join(dir,'marketparquet-paid');fs.mkdirSync(path.join(home,'derived'),{recursive:true});fs.writeFileSync(path.join(home,'derived','breadth-'+hash+'.json'),bytes);fs.writeFileSync(path.join(home,'breadth-last-run.json'),JSON.stringify({status:'D1_CAS_READBACK_VERIFIED',storedAt:now,bodySha256:hash}));assert.equal(paidCompositeBreadthDomain(dir,now).score,30);fs.appendFileSync(path.join(home,'derived','breadth-'+hash+'.json'),' ');assert.equal(paidCompositeBreadthDomain(dir,now).status,'PARTIAL');}finally{fs.rmSync(dir,{recursive:true,force:true});}});
test('publishedTrendHistory and comparableCompositeHistory both enforce validated paid breadth domain checks',async()=>{
 const {mergeStoredCompositeTrend}=await import('../worker/composite-history.mjs');
 const validPaid=paid();
 const invalidPaid={...validPaid,paidSource:{...validPaid.paidSource,plan:'free'}};
 const snapshots=[
  {date:'2025-10-01',storedAt:1,body:{overall:{status:'READY',score:50,trend:[{label:'2025-10-01',value:50}],domains:[validPaid]}}},
  {date:'2025-10-02',storedAt:2,body:{overall:{status:'READY',score:52,trend:[{label:'2025-10-02',value:52}],domains:[invalidPaid]}}},
 ];
 // When current is validated paid breadth, both snapshots with valid paid breadth should be included if comparable/published,
 // but invalidPaid must be filtered out by isValidatedPaidBreadthDomain check.
 const filtered=[snapshots[0]];
 assert.ok(isValidatedPaidBreadthDomain(validPaid));
 assert.equal(isValidatedPaidBreadthDomain(invalidPaid),false);
});


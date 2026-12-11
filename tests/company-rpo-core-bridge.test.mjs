import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveCompanyRpoPublicationWork,publishCompanyRpoCycle} from '../scripts/pc-writer/company-submissions-core-bridge.mjs';
const a={status:'RESOLVED',ticker:'AAA',exchange:'NASDAQ',cik:'0000000001',securityKey:'NASDAQ|AAA',issuerKey:'SEC:0000000001',asOf:'2026-12-10',sourceSymbols:['AAA'],sourceSha256:'a'.repeat(64),evidence:'CURRENT_READBACK_ONLY'};
const b={...a,ticker:'BBB',cik:'0000000002',securityKey:'NASDAQ|BBB',issuerKey:'SEC:0000000002',sourceSymbols:['BBB'],sourceSha256:'b'.repeat(64)};
const registry={schema:'ZGMINI_STORED_COMPANY_REGISTRY_CANDIDATE_V1',publicationAllowed:false,securities:[a,b]};
test('RPO publication has no inherited default pilot scope',()=>{
 const work=resolveCompanyRpoPublicationWork();
 assert.deepEqual(work.publication,[]);
 assert.equal(work.candidateStatus,'NO_APPROVED_RPO_SCOPE');
});
test('registry candidates alone are never RPO publication authority',()=>{
 const work=resolveCompanyRpoPublicationWork({registry});
 assert.deepEqual(work.publication,[]);
 assert.equal(work.candidateStatus,'NO_APPROVED_RPO_SCOPE');
});
test('approved identities require a supplied candidate registry',()=>{
 const work=resolveCompanyRpoPublicationWork({approvedPublication:[a]});
 assert.deepEqual(work.publication,[]);
 assert.equal(work.candidateStatus,'RPO_REGISTRY_NOT_SUPPLIED');
});
test('invalid registry fails closed without changing the pilot',()=>{
 const work=resolveCompanyRpoPublicationWork({registry:{schema:'invalid'},approvedPublication:[a]});
 assert.deepEqual(work.publication,[]);
 assert.equal(work.candidateStatus,'INVALID_RPO_REGISTRY_PRESERVED');
});
test('only exact approved identity intersection is selected',()=>{
 const work=resolveCompanyRpoPublicationWork({registry,approvedPublication:[b]});
 assert.deepEqual(work.publication,[b]);
 assert.equal(work.candidateStatus,'SELECTED');
 assert.equal(work.counts.publicationSecurities,1);
});
test('unregistered, conflicting or altered issuer identity cannot be selected',()=>{
 const changed={...a,cik:'0000000099',issuerKey:'SEC:0000000099'};
 assert.deepEqual(resolveCompanyRpoPublicationWork({registry,approvedPublication:[changed]}).publication,[]);
 const conflict={...registry,securities:[a,{...a,sourceSha256:'c'.repeat(64)}]};
 assert.deepEqual(resolveCompanyRpoPublicationWork({registry:conflict,approvedPublication:[a]}).publication,[]);
});
test('Writer entrypoint reports no scope before filesystem or D1 access',async()=>{
 const remote={query:async()=>{throw Error('unexpected read');},request:async()=>{throw Error('unexpected write');}};
 for(const args of [{},{registry},{approvedPublication:[a]},{registry,approvedPublication:[]}]){
  assert.deepEqual(await publishCompanyRpoCycle({...args,remote,coreDb:'fixture'}),{
   status:'NO_APPROVED_SCOPE',
   candidateStatus:args.approvedPublication?.length?'RPO_REGISTRY_NOT_SUPPLIED':'NO_APPROVED_RPO_SCOPE',
   eligible:0,d1Writes:0,providerCalls:0
  });
 }
});


const ionqRpo={
 ...a,
 ticker:'IONQ',
 exchange:'NYSE',
 cik:'0001824920',
 securityKey:'NYSE|IONQ',
 issuerKey:'SEC:0001824920',
 sourceSymbols:['IONQ']
};

test('explicitly approved legacy pilot can select RPO',()=>{
 const r={...registry,securities:[ionqRpo]};
 assert.deepEqual(
  resolveCompanyRpoPublicationWork({
   registry:r,approvedPublication:[ionqRpo]
  }).publication,[ionqRpo]
 );
});

test('legacy pilot registry alone cannot authorize RPO',()=>{
 const r={...registry,securities:[ionqRpo]};
 assert.deepEqual(
  resolveCompanyRpoPublicationWork({registry:r}).publication,[]
 );
});

test('duplicate approval is rejected before effects',async()=>{
 const r={...registry,securities:[ionqRpo]};
 let effects=0;
 const remote={
  query:async()=>{effects++;throw Error('unexpected read');},
  request:async()=>{effects++;throw Error('unexpected write');}
 };
 const result=await publishCompanyRpoCycle({
  registry:r,
  approvedPublication:[ionqRpo,ionqRpo],
  remote,coreDb:'fixture'
 });
 assert.equal(result.status,'NO_APPROVED_SCOPE');
 assert.equal(result.d1Writes,0);
 assert.equal(effects,0);
});

test('conflicting or malformed duplicate registry is blocked',()=>{
 for(const duplicate of [
  {...a,cik:'0000000099',issuerKey:'SEC:0000000099'},
  {securityKey:a.securityKey}
 ]){
  assert.deepEqual(
   resolveCompanyRpoPublicationWork({
    registry:{...registry,securities:[a,duplicate]},
    approvedPublication:[a]
   }).publication,[]
  );
 }
});

test('altered identity fields cannot authorize publication',()=>{
 for(const patch of [
  {cik:'0000000099',issuerKey:'SEC:0000000099'},
  {issuerKey:'SEC:0000000099'},
  {ticker:'BBB'},
  {exchange:'NYSE'},
  {securityKey:'NYSE|AAA'}
 ]){
  assert.deepEqual(
   resolveCompanyRpoPublicationWork({
    registry,approvedPublication:[{...a,...patch}]
   }).publication,[]
  );
 }
});

test('duplicate scope does not block independent valid identity',()=>{
 assert.deepEqual(
  resolveCompanyRpoPublicationWork({
   registry,approvedPublication:[a,a,b]
  }).publication,[b]
 );
});

test('existing submissions pilot remains independent of RPO',async()=>{
 const {
  resolveCompanySubmissionsCycleWork,
  ACTIVE_COMPANY_SUBMISSIONS
 }=await import(
  '../scripts/pc-writer/company-submissions-core-bridge.mjs'
 );
 const r={...registry,securities:[ionqRpo]};
 const work=resolveCompanySubmissionsCycleWork({
  registry:r,approvedPublication:[ionqRpo]
 });
 assert.deepEqual(work.publication,[...ACTIVE_COMPANY_SUBMISSIONS]);
 assert.deepEqual(work.collection,[...ACTIVE_COMPANY_SUBMISSIONS]);
});

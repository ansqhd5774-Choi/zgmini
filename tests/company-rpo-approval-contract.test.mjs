import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

import {
  RPO_APPROVAL_SCHEMA,
  validateCompanyRpoApprovalContract as validate
} from '../scripts/pc-writer/company-rpo-approval-contract.mjs';

const sha = 'a'.repeat(40);

function identity(ticker='TEST',cik='0000000001') {
  return {
    status:'RESOLVED',
    ticker,cik,exchange:'NASDAQ',
    securityKey:`NASDAQ|${ticker}`,
    issuerKey:`SEC:${cik}`,
    asOf:'2026-12-11',
    sourceSymbols:[ticker]
  };
}

function fixture(rows=[identity()],changes={}) {
  const manifest = {
    schema:RPO_APPROVAL_SCHEMA,
    scope:'COMPANY_RPO_STORED_PUBLICATION',
    sourceSha:sha,
    approvedPublication:rows,
    ...changes
  };

  const manifestBytes = Buffer.from(
    JSON.stringify(manifest),'utf8'
  );

  return {
    config:{
      companyRpoPublication:true,
      companyRpoApprovedPublication:rows
    },
    manifestBytes,
    expectedManifestSha256:createHash('sha256')
      .update(manifestBytes).digest('hex'),
    runningSourceSha:sha
  };
}

function check(input,status,count=0) {
  const result=validate(input);
  assert.equal(result.status,status);
  assert.equal(result.matchedScope.length,count);
  assert.equal(result.publicationAllowed,false);
}

test('01 missing configuration disables',()=>{
  check({},'DISABLED');
});

test('02 disabled configuration stays disabled',()=>{
  check({
    ...fixture(),
    config:{companyRpoPublication:false}
  },'DISABLED');
});

test('03 manifest missing',()=>{
  check({
    ...fixture(),manifestBytes:null
  },'MANIFEST_REQUIRED');
});

test('04 manifest hash mismatch',()=>{
  check({
    ...fixture(),expectedManifestSha256:'b'.repeat(64)
  },'MANIFEST_HASH_MISMATCH');
});

test('05 wrong running source',()=>{
  check({
    ...fixture(),runningSourceSha:'b'.repeat(40)
  },'SOURCE_MISMATCH');
});

test('06 wrong schema',()=>{
  check(fixture([identity()],{
    schema:'WRONG'
  }),'INVALID_MANIFEST');
});

test('07 wrong scope',()=>{
  check(fixture([identity()],{
    scope:'UNRELATED'
  }),'INVALID_MANIFEST');
});

test('08 extra manifest fields rejected',()=>{
  check(fixture([identity()],{
    allowOtherChanges:true
  }),'INVALID_MANIFEST');
});

test('09 duplicate manifest identity rejected',()=>{
  check(fixture([identity()],{
    approvedPublication:[identity(),identity()]
  }),'INVALID_MANIFEST_SCOPE');
});

test('10 extra configured identity rejected',()=>{
  const f=fixture();
  f.config.companyRpoApprovedPublication=[
    identity(),identity('OTHER','0000000002')
  ];
  check(f,'SCOPE_MISMATCH');
});

test('11 missing configured identity rejected',()=>{
  const f=fixture([
    identity(),identity('OTHER','0000000002')
  ]);
  f.config.companyRpoApprovedPublication=[identity()];
  check(f,'SCOPE_MISMATCH');
});

test('12 changed issuer rejected',()=>{
  const f=fixture();
  f.config.companyRpoApprovedPublication=[
    identity('TEST','0000000002')
  ];
  check(f,'SCOPE_MISMATCH');
});

test('13 valid scope is not operational authority',()=>{
  check(fixture(),'CONTRACT_MATCHED',1);
});

test('14 valid multiple identities',()=>{
  check(fixture([
    identity(),identity('OTHER','0000000002')
  ]),'CONTRACT_MATCHED',2);
});

test('15 order-independent scope comparison',()=>{
  const f=fixture([
    identity(),identity('OTHER','0000000002')
  ]);
  f.config.companyRpoApprovedPublication.reverse();
  check(f,'CONTRACT_MATCHED',2);
});

test('16 no implicit IONQ authority',()=>{
  const f=fixture();
  f.config.companyRpoApprovedPublication=[
    identity('IONQ','0001824920')
  ];
  const result=validate(f);
  assert.notEqual(result.status,'CONTRACT_MATCHED');
  assert.equal(result.publicationAllowed,false);
});

test('17 self-generated matching hash grants no authority',()=>{
  const f=fixture();
  const result=validate(f);
  assert.equal(result.status,'CONTRACT_MATCHED');
  assert.equal(result.publicationAllowed,false);
});

test('18 malformed JSON rejected',()=>{
  const f=fixture();
  f.manifestBytes=Buffer.from('{');
  f.expectedManifestSha256=createHash('sha256')
    .update(f.manifestBytes).digest('hex');
  check(f,'INVALID_MANIFEST');
});
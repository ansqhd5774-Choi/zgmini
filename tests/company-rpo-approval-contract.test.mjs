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

function withRaw(raw) {
  const f = fixture();

  f.manifestBytes = Buffer.isBuffer(raw)
    ? raw
    : Buffer.from(raw,'utf8');

  f.expectedManifestSha256 = createHash('sha256')
    .update(f.manifestBytes).digest('hex');

  return f;
}

test('19 duplicate root key rejected',()=>{
  const raw = fixture().manifestBytes.toString();

  check(withRaw(
    '{"scope":"UNRELATED",'+raw.slice(1)
  ),'INVALID_MANIFEST');
});

test('20 duplicate nested identity key rejected',()=>{
  const raw = fixture().manifestBytes.toString();

  check(withRaw(raw.replace(
    '"ticker":"TEST"',
    '"ticker":"OTHER","ticker":"TEST"'
  )),'INVALID_MANIFEST');
});

test('21 escaped duplicate key rejected',()=>{
  const raw = fixture().manifestBytes.toString();

  check(withRaw(raw.replace(
    '"ticker":"TEST"',
    '"\\u0074icker":"OTHER","ticker":"TEST"'
  )),'INVALID_MANIFEST');
});

test('22 duplicate identical values rejected',()=>{
  const raw = fixture().manifestBytes.toString();

  check(withRaw(raw.replace(
    '"ticker":"TEST"',
    '"ticker":"TEST","ticker":"TEST"'
  )),'INVALID_MANIFEST');
});

test('23 invalid UTF8 rejected',()=>{
  check(withRaw(
    Buffer.from([0x7b,0xc0,0xaf,0x7d])
  ),'INVALID_MANIFEST');
});

test('24 BOM rejected',()=>{
  const raw = Buffer.concat([
    Buffer.from([0xef,0xbb,0xbf]),
    fixture().manifestBytes
  ]);

  check(withRaw(raw),'INVALID_MANIFEST');
});

test('25 excessive nesting rejected',()=>{
  const raw = fixture().manifestBytes.toString();

  const nested =
    '['.repeat(70)+'0'+']'.repeat(70);

  check(withRaw(raw.replace(
    '"ticker":"TEST"',
    '"extra":'+nested+',"ticker":"TEST"'
  )),'INVALID_MANIFEST');
});

test('26 separate objects may share field names',()=>{
  check(fixture([
    identity(),
    identity('OTHER','0000000002')
  ]),'CONTRACT_MATCHED',2);
});

test('27 JSON whitespace accepted',()=>{
  const raw = JSON.stringify(
    JSON.parse(fixture().manifestBytes.toString()),
    null,2
  );

  check(withRaw(raw),'CONTRACT_MATCHED',1);
});

test('28 escaped string punctuation accepted',()=>{
  const row = identity();

  row.sourceSymbols = [
    'TEST',
    'quote"comma,brace}slash\\'
  ];

  check(fixture([row]),'CONTRACT_MATCHED',1);
});

test('29 trailing JSON content rejected',()=>{
  const raw = fixture().manifestBytes.toString();

  check(withRaw(raw+'{}'),'INVALID_MANIFEST');
});

test('30 duplicate key in nested extra object rejected',()=>{
  const raw = fixture().manifestBytes.toString();

  check(withRaw(raw.replace(
    '"ticker":"TEST"',
    '"extra":{"a":1,"a":2},"ticker":"TEST"'
  )),'INVALID_MANIFEST');
});

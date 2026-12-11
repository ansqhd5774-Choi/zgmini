import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveCompanyRpoConfig as resolve
} from '../scripts/pc-writer/company-rpo-config.mjs';

function identity(ticker='TEST',cik='0000000001') {
  return {
    status:'RESOLVED',
    ticker,
    cik,
    exchange:'NASDAQ',
    securityKey:`NASDAQ|${ticker}`,
    issuerKey:`SEC:${cik}`,
    asOf:'2026-12-11',
    sourceSymbols:[ticker]
  };
}

const config = approvals => ({
  companyRpoPublication:true,
  companyRpoApprovedPublication:approvals
});

function empty(value,status) {
  assert.deepEqual(resolve(value),{
    status,
    approvedPublication:[]
  });
}

test('missing configuration',()=>{
  empty(undefined,'DISABLED');
  empty(null,'DISABLED');
});

test('missing activation field',()=>{
  empty({},'DISABLED');
});

test('explicit false',()=>{
  empty({
    companyRpoPublication:false,
    companyRpoApprovedPublication:[identity()]
  },'DISABLED');
});

test('invalid activation type',()=>{
  for(const value of ['true',1,null,[],{}]){
    empty({
      companyRpoPublication:value
    },'INVALID_CONFIG');
  }
});

test('missing approval array',()=>{
  empty({
    companyRpoPublication:true
  },'INVALID_CONFIG');
});

test('empty approval array',()=>{
  empty(config([]),'NO_APPROVED_SCOPE');
});

test('invalid identity',()=>{
  empty(config([{}]),'INVALID_CONFIG');
  empty(config([null]),'INVALID_CONFIG');
  empty(config([{
    ...identity(),asOf:'2026-02-30'
  }]),'INVALID_CONFIG');
  empty(config([{
    ...identity(),sourceSymbols:[]
  }]),'INVALID_CONFIG');
});

test('duplicate security key',()=>{
  empty(config([
    identity(),identity()
  ]),'INVALID_CONFIG');
});

test('valid multiple identities',()=>{
  const approvals=[
    identity('TEST','0000000001'),
    identity('OTHER','0000000002')
  ];

  assert.deepEqual(resolve(config(approvals)),{
    status:'CONFIGURED_SCOPE',
    approvedPublication:approvals
  });
});

test('mixed valid and invalid identities',()=>{
  empty(config([
    identity(),{}
  ]),'INVALID_CONFIG');
});

test('input immutability',()=>{
  const item=identity();
  Object.freeze(item.sourceSymbols);
  Object.freeze(item);

  const input=Object.freeze(
    config(Object.freeze([item]))
  );

  const output=resolve(input);

  assert.equal(output.status,'CONFIGURED_SCOPE');
  assert.notEqual(output.approvedPublication[0],item);
  assert.notEqual(
    output.approvedPublication[0].sourceSymbols,
    item.sourceSymbols
  );
  assert.deepEqual(output.approvedPublication,[item]);
});

test('no implicit IONQ approval',()=>{
  empty(config([]),'NO_APPROVED_SCOPE');
  empty({
    companyRpoPublication:true,
    registry:{
      securities:[{ticker:'IONQ'}]
    }
  },'INVALID_CONFIG');
});

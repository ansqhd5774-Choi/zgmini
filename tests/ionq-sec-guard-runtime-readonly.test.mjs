import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectIonqSecGuardRuntimeReport} from '../scripts/research/ionq-sec-guard-runtime-readonly.mjs';

const report=secGuardRuntime=>({lane:'core',at:'2026-12-08T10:00:00.000Z',secGuardRuntime});
test('projects only bounded Core SEC guard status and no secret values',()=>{
 const x=inspectIonqSecGuardRuntimeReport(report({flagState:'FALSE',rootState:'UNSET',enabled:false,rootStatus:'NOT_CHECKED',ledgerStatus:'NOT_CHECKED'}));
 assert.deepEqual(x,{status:'OBSERVED',code:'SEC_GUARD_RUNTIME_CONTEXT_OBSERVED',observedAt:'2026-12-08T10:00:00.000Z',flagState:'FALSE',rootState:'UNSET',enabled:false,rootStatus:'NOT_CHECKED',ledgerStatus:'NOT_CHECKED',providerCalls:0,operationalWrites:0,publicationAllowed:false});
 assert.doesNotMatch(JSON.stringify(x),/path|rootValue|secret|token/i);
});
test('reports a valid enabled context without exposing its path or ledger bytes',()=>{
 const x=inspectIonqSecGuardRuntimeReport(report({flagState:'TRUE',rootState:'ABSOLUTE_SET',enabled:true,rootStatus:'EXISTS_VERIFIED',ledgerStatus:'VALID'}));
 assert.equal(x.status,'OBSERVED');assert.equal(x.enabled,true);assert.equal(x.ledgerStatus,'VALID');
});
test('rejects malformed or non-Core report inputs',()=>{
 assert.equal(inspectIonqSecGuardRuntimeReport('{').code,'SEC_GUARD_REPORT_INVALID');
 assert.equal(inspectIonqSecGuardRuntimeReport({lane:'korea',at:'2026-12-08T10:00:00.000Z',secGuardRuntime:{}}).status,'UNVERIFIED');
 assert.equal(inspectIonqSecGuardRuntimeReport(report({flagState:'TRUE',rootState:'UNSET',enabled:true,rootStatus:'EXISTS_VERIFIED',ledgerStatus:'VALID'})).status,'UNVERIFIED');
});

// Read-only projection of the sanitized SEC guard context in the Core cycle report.
// Accepts only a bounded object/string and returns enum states; never paths or values.
const FLAGS=new Set(['UNSET','TRUE','FALSE','INVALID']);
const ROOTS=new Set(['UNSET','ABSOLUTE_SET','INVALID']);
const ROOT_STATUS=new Set(['NOT_CHECKED','MISSING','UNVERIFIED','UNSAFE','EXISTS_VERIFIED']);
const LEDGER_STATUS=new Set(['NOT_CHECKED','MISSING','UNVERIFIED','UNSAFE','INVALID','VALID']);
const dayTime=value=>typeof value==='string'&&Number.isFinite(Date.parse(value))?value:null;

export function inspectIonqSecGuardRuntimeReport(input){
 let report;
 try{report=typeof input==='string'?JSON.parse(input):input;}catch{return {status:'UNVERIFIED',code:'SEC_GUARD_REPORT_INVALID',providerCalls:0,operationalWrites:0};}
 const x=report?.secGuardRuntime;
 if(report?.lane!=='core'||!dayTime(report?.at)||!x||typeof x!=='object'||
  !FLAGS.has(x.flagState)||!ROOTS.has(x.rootState)||typeof x.enabled!=='boolean'||
  !ROOT_STATUS.has(x.rootStatus)||!LEDGER_STATUS.has(x.ledgerStatus)||
  x.enabled!==(x.flagState==='TRUE')||
  x.flagState!=='TRUE'&&(x.rootStatus!=='NOT_CHECKED'||x.ledgerStatus!=='NOT_CHECKED')||
  x.flagState==='TRUE'&&x.rootState!=='ABSOLUTE_SET'&&x.rootStatus!=='NOT_CHECKED')
  return {status:'UNVERIFIED',code:'SEC_GUARD_REPORT_INVALID',providerCalls:0,operationalWrites:0};
 return {status:'OBSERVED',code:'SEC_GUARD_RUNTIME_CONTEXT_OBSERVED',
  observedAt:report.at,flagState:x.flagState,rootState:x.rootState,enabled:x.enabled,
  rootStatus:x.rootStatus,ledgerStatus:x.ledgerStatus,
  providerCalls:0,operationalWrites:0,publicationAllowed:false};
}

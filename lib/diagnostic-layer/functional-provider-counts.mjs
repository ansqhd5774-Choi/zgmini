// #1980 candidate: function evidence, not a transport-success counter.
// A provider/method pair is one source. A mixed provider contributes once
// to each method. Required roles must have current verified output evidence.
// The caller must attest roster completeness separately; no hard-coded denominator.
const validId=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9._:-]{0,179}$/.test(x);
const validTime=(x,now)=>Number.isSafeInteger(x)&&x>0&&x<=now;
const methods=new Set(['API','HTTP']);
const verdicts=new Set(['NORMAL','FAILED','PARTIAL','UNKNOWN']);
const key=(host,method)=>host+'|'+method;
export function summarizeFunctionalProviders({roster,evidence=[],now=Date.now(),inventoryComplete=false}={}){
 if(!Array.isArray(roster)||!Array.isArray(evidence)||!Number.isSafeInteger(now)||now<=0||typeof inventoryComplete!=='boolean')throw Error('FUNCTIONAL_INVENTORY_INVALID');
 const entries=new Map(),proofs=new Map();
 for(const row of roster){
  if(!validId(row?.host)||!methods.has(row.method)||!Array.isArray(row.requiredRoles)||!row.requiredRoles.length||row.requiredRoles.some(x=>!validId(x))||new Set(row.requiredRoles).size!==row.requiredRoles.length)throw Error('FUNCTIONAL_ROSTER_INVALID');
  const id=key(row.host,row.method);if(entries.has(id))throw Error('FUNCTIONAL_ROSTER_DUPLICATE');
  if(!['ACTIVE','CANDIDATE','RETIRED'].includes(row.lifecycle))throw Error('FUNCTIONAL_LIFECYCLE_INVALID');
  if(row.lifecycle==='RETIRED'&&(!['UNRECOVERABLE','OWNER_POLICY','REPLACED'].includes(row.retirementReason)||row.retirementVerified!==true||!validTime(row.retiredAt,now)))throw Error('FUNCTIONAL_RETIREMENT_UNVERIFIED');
  entries.set(id,row);
 }
 for(const e of evidence){
  const id=key(e?.host,e?.method),row=entries.get(id);
  if(!row||!row.requiredRoles.includes(e.role)||!verdicts.has(e.verdict)||!validTime(e.observedAt,now)||!Number.isSafeInteger(e.validThrough)||e.validThrough<e.observedAt)throw Error('FUNCTIONAL_EVIDENCE_INVALID');
  const k=id+'|'+e.role,previous=proofs.get(k);
  if(previous&&previous.observedAt===e.observedAt&&(previous.verdict!==e.verdict||previous.validThrough!==e.validThrough||previous.outputVerified!==e.outputVerified))throw Error('FUNCTIONAL_EVIDENCE_CONFLICT');
  if(!previous||e.observedAt>previous.observedAt)proofs.set(k,e);
 }
 const rows=[...entries.values()].map(row=>{
  if(row.lifecycle!=='ACTIVE')return {...row,state:row.lifecycle};
  const states=row.requiredRoles.map(role=>{
   const e=proofs.get(key(row.host,row.method)+'|'+role);
   if(!e||e.validThrough<now)return 'UNKNOWN';
   if(e.verdict==='NORMAL'&&e.outputVerified!==true)return 'UNKNOWN';
   return e.verdict;
  });
  // Failure is limited to this provider/method. Another role's success cannot
  // mask a missing required output; unverified freshness is not an outage.
  const state=states.every(x=>x==='NORMAL')?'NORMAL':
   states.includes('PARTIAL')||(states.includes('NORMAL')&&states.includes('FAILED'))?'PARTIAL':
   states.includes('FAILED')?'FAILED':'UNKNOWN';
  return {...row,state};
 });
 const summarize=method=>{
  const r=rows.filter(x=>x.method===method),active=r.filter(x=>x.lifecycle==='ACTIVE');
  const count=state=>active.filter(x=>x.state===state).length;
  return {discovered:r.length,candidates:r.filter(x=>x.lifecycle==='CANDIDATE').length,
   deletedUnrecoverable:r.filter(x=>x.lifecycle==='RETIRED'&&x.retirementReason==='UNRECOVERABLE').length,
   retiredOther:r.filter(x=>x.lifecycle==='RETIRED'&&x.retirementReason!=='UNRECOVERABLE').length,
   total:active.length,normal:count('NORMAL'),failed:count('FAILED'),partial:count('PARTIAL'),unknown:count('UNKNOWN')};
 };
 const api=summarize('API'),http=summarize('HTTP');
 const complete=inventoryComplete&&api.candidates===0&&http.candidates===0;
 // The existing public schema has no PARTIAL field. Never fold PARTIAL into
 // FAILED (which users may interpret as a transport outage) or UNKNOWN.
 // Keep the internal counts separate and suppress publication until the
 // existing UI/API contract can represent PARTIAL without ambiguity.
 const hasPartial=api.partial>0||http.partial>0;
 const line=x=>({normal:x.normal,failed:x.failed,unknown:x.unknown,total:x.total});
 const publicCounts=complete&&!hasPartial&&api.total>0&&http.total>0?
  {api:line(api),http:line(http)}:null;
 const publicCountsSuppressedReason=!complete?'INVENTORY_INCOMPLETE':
  hasPartial?'PARTIAL_NOT_REPRESENTABLE_IN_CURRENT_PUBLIC_SCHEMA':null;
 const active=rows.filter(x=>x.lifecycle==='ACTIVE');
 const hosts=new Set(active.map(x=>x.host));
 const mixedHosts=[...hosts].filter(host=>new Set(active.filter(x=>x.host===host).map(x=>x.method)).size===2).length;
 const functionalCounts={api:{...line(api),partial:api.partial},http:{...line(http),partial:http.partial}};
 return {inventoryComplete:complete,api,http,rows,publicCounts,publicCountsSuppressedReason,functionalCounts,scope:{activeUniqueHosts:hosts.size,mixedHosts,activeMethodPairs:active.length,provisional:!complete}};
}

// D110: authenticated retained results -> bounded candidate -> in-memory CAS.
// No operational D1 or file writes. The independent research runner binds the
// two exact prior result receipts; this export does not authorize publication.
import {buildIonqDisclosureCandidate} from './ionq-technical-disclosure.mjs';
import {planTechnicalSnapshot,simulateTechnicalCas,runFixtures} from './ionq-technical-publication-plan.mjs';
export function verifyIonqTechnicalIntegration(candidate,audit){
 const now=Date.parse('2026-12-06T06:00:00Z');
 const preview=buildIonqDisclosureCandidate(candidate,audit);
 const plan=planTechnicalSnapshot(preview,null,now);
 const unrelated=[{key:'public:company:ionq:filing:v1',body:'fixture-filing',storedAt:1},{key:'public:company:ionq:history:v1',body:'fixture-history',storedAt:2}];
 const inserted=simulateTechnicalCas(unrelated,plan);
 const row=inserted.rows?.find(r=>r.key===plan.key);
 let encoded=null;try{encoded=JSON.parse(row?.body??'null')}catch{}
 const expected=['schema','ticker','asOf','momentum','movingAverageAlignment','returnDirection20','returnDirection60','returnDirection120','returnDirection250'];
 const pairs=[
  ['retained-candidate',preview.status==='CANDIDATE'&&preview.publicationAllowed===false],
  ['exact-session-date',encoded?.asOf===candidate?.through&&encoded?.ticker==='IONQ'],
  ['allowlist',!!encoded&&Object.keys(encoded).length===expected.length&&expected.every(k=>Object.hasOwn(encoded,k)&&typeof encoded[k]==='string')],
  ['bounded-dry-insert',plan.status==='DRY_RUN_INSERT'&&plan.d1Writes===0&&plan.publicationAllowed===false&&inserted.status==='SIMULATED_INSERT'],
  ['unrelated-unchanged',JSON.stringify(inserted.rows?.slice(0,2))===JSON.stringify(unrelated)&&unrelated.length===2],
  ['same-date-idempotent',!!row&&planTechnicalSnapshot(preview,row,now+1).status==='UNCHANGED'],
  ['duplicate-cas-protected',simulateTechnicalCas(inserted.rows,plan).status==='CAS_CONFLICT_PRESERVED'],
  ['invalid-audit-rejected',buildIonqDisclosureCandidate(candidate,{...audit,matched:8}).status==='INVALID']
 ];
 const fixtures=runFixtures().map(([id,ok])=>({id,verified:ok?1:null}));
 const integration=pairs.map(([id,ok])=>({id,verified:ok?1:null}));
 const passed=[...fixtures,...integration].every(x=>x.verified===1);
 return {status:passed?'CANDIDATE':'INVALID',fixtures,integration,asOf:encoded?.asOf??null,bodyBytes:row?.body?.length??0,publicationAllowed:false,providerCalls:0,operationalWrites:0};
}

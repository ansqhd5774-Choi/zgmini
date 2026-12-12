import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {summarizeFunctionalProviders} from '../../lib/diagnostic-layer/functional-provider-counts.mjs';

const safeTime=x=>Number.isSafeInteger(x)&&x>0?x:null;
const counts=x=>x?Object.fromEntries(['normal','failed','partial','unknown','total'].map(k=>[k,x[k]??null])):null;

function roleState(row,evidence,role,now){
 const matches=evidence.filter(x=>x.host===row.host&&x.method===row.method&&x.role===role)
  .sort((a,b)=>b.observedAt-a.observedAt);
 const e=matches[0]??null;
 if(!e||!safeTime(e.observedAt)||e.observedAt>now||!Number.isSafeInteger(e.validThrough)||e.validThrough<now)
  return {role,state:'UNKNOWN',evidence:e?{verdict:e.verdict,observedAt:e.observedAt,validThrough:e.validThrough,outputVerified:e.outputVerified}:null};
 const state=e.verdict==='NORMAL'&&e.outputVerified!==true?'UNKNOWN':e.verdict;
 return {role,state,evidence:{verdict:e.verdict,observedAt:e.observedAt,validThrough:e.validThrough,outputVerified:e.outputVerified}};
}

export function inspectCurrentFunctionalHealth(base){
 const home=path.basename(base)==='pc-writer'?base:path.join(base,'pc-writer');
 const file=path.join(home,'storage','core.sqlite');
 const st=fs.lstatSync(file);
 if(!st.isFile()||st.isSymbolicLink())throw Error('CORE_DB_NOT_REGULAR_FILE');
 const db=new DatabaseSync(file,{readOnly:true});
 try{
  db.exec('PRAGMA query_only=ON');
  const get=(kind,key)=>{
   const row=db.prepare('SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key=? AND snapshot_key=?')
    .get(kind,key,'current');
   return row?{body:JSON.parse(row.body),storedAt:row.stored_at}:null;
  };
  const input=get('input','functional-provider-evidence-v1');
  const functional=get('output','functional-connection-health-v1');
  const health=get('output','api-connection-health');
  const now=Date.now();
  if(!input?.body||!Array.isArray(input.body.roster)||!Array.isArray(input.body.evidence))
   return {status:'NO_CURRENT_FUNCTIONAL_INPUT',observedAt:new Date(now).toISOString(),databaseReadOnly:true};
  const source=input.body;
  const computed=summarizeFunctionalProviders({
   roster:source.roster,evidence:source.evidence,now,
   inventoryComplete:source.inventoryComplete===true
  });
  const active= computed.rows.filter(x=>x.lifecycle==='ACTIVE');
  const nonNormal=active.filter(x=>x.state!=='NORMAL').map(row=>({
   host:row.host,method:row.method,state:row.state,requiredRoles:row.requiredRoles,
   roleEvidence:row.requiredRoles.map(role=>roleState(row,source.evidence,role,now))
  }));
  const inputAt=safeTime(input.storedAt),functionalAt=safeTime(functional?.storedAt),healthAt=safeTime(health?.storedAt);
  const functionalBody=functional?.body??null,healthFunctional=health?.body?.functional??null;
  const sameFunctional=!!functionalBody&&!!healthFunctional&&
   JSON.stringify(functionalBody)===JSON.stringify(healthFunctional);
  const sameSnapshotTime=!!inputAt&&inputAt===functionalAt&&functionalAt===healthAt&&
   source.observedAt===functionalBody?.observedAt&&functionalBody?.observedAt===health?.body?.observedAt;
  return {
   schema:'ZGMINI_FUNCTIONAL_HEALTH_READONLY_V1',
   status:'READ_COMPLETE',
   observedAt:new Date(now).toISOString(),
   databaseReadOnly:true,
   snapshots:{
    input:{present:!!input,storedAt:inputAt,observedAt:source.observedAt??null,
     inventoryComplete:source.inventoryComplete===true,publicationEligible:source.publicationEligible===true,
     taskScopeVerified:source.scope?.taskScopeVerified===true,
     unknownHosts:Array.isArray(source.scope?.unknownHosts)?source.scope.unknownHosts:[]},
    functionalOutput:{present:!!functional,storedAt:functionalAt,observedAt:functionalBody?.observedAt??null,
     value:counts(functionalBody?.http)?{api:counts(functionalBody.api),http:counts(functionalBody.http)}:null},
    apiHealthOutput:{present:!!health,storedAt:healthAt,observedAt:health?.body?.observedAt??null,
     projectionFunctional:healthFunctional?{api:counts(healthFunctional.api),http:counts(healthFunctional.http)}:null}
   },
   consistency:{inputFunctionalHealthSameStoredAt:sameSnapshotTime,
    functionalOutputMatchesApiHealth:sameFunctional,
    computedMatchesFunctionalOutput:!!functionalBody&&
     JSON.stringify({api:counts(computed.functionalCounts.api),http:counts(computed.functionalCounts.http)})===
     JSON.stringify({api:counts(functionalBody.api),http:counts(functionalBody.http)})},
   computed:{
    inventoryComplete:computed.inventoryComplete,
    activeMethodPairs:computed.scope.activeMethodPairs,
    api:counts(computed.api),http:counts(computed.http),
    publicCountsAvailable:computed.publicCounts!==null,
    publicCountsSuppressedReason:computed.publicCountsSuppressedReason
   },
   metricLines:[
    {method:'API',...counts(computed.api)},
    {method:'HTTP',...counts(computed.http)}
   ],
   nonNormalPairs:nonNormal
  };
 }finally{db.close();}
}

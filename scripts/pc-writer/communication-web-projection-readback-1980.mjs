// Read-only verification of the candidate on saved PC evidence; no publication.
import fs from 'node:fs';
import path from 'node:path';
import {buildCommunicationStateProjection,readCommunicationState} from './api-connection-health.mjs';
import {summarizeApiConnectionHealth,publicApiConnectionSummary} from '../../worker/api-connection-health.mjs';
export function inspectWebCommunicationProjection(base,{roster,rosterObservedAt}={}){
 const now=Date.now(),state=readCommunicationState(base);
 const snapshot=buildCommunicationStateProjection(state,{items:roster},now);
 const publicResult=publicApiConnectionSummary(summarizeApiConnectionHealth(snapshot,now));
 const s=fs.lstatSync(path.join(base,'data-alert-state.json'));
 return {source:snapshot.source,rosterObservedAt,rosterSource:'REUSED_5710_HISTORICAL_ROSTER',stateModifiedAt:new Date(s.mtimeMs).toISOString(),snapshot,
 publicResult,pcActiveCount:Object.keys(state.active).length,pcSeenCount:Object.keys(state.communicationSeen).length,
 checks:[{id:'projection',apiCount:publicResult.api?.total??0,httpCount:publicResult.http?.total??0}]};
}

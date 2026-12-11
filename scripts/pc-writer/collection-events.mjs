import fs from 'node:fs';import path from 'node:path';
import {safeMacroDiagnostic} from '../../worker/macro-result-contract-r61.mjs';
import {DIAGNOSTIC_FRED_SERIES} from '../../lib/diagnostic-layer/input-registry.mjs';
import {safeFeedFailureTargets} from '../../worker/public-feed-input-safety.mjs';
import {coreCycleIdFromEnv} from './core-cycle-id.mjs';
import {safeCollectionFailure} from '../../worker/collection-failure-diagnostic.mjs';
import {safeResourceAssessment} from '../../lib/collection-resource-assessment.mjs';
const code=value=>typeof value==='string'&&/^[A-Za-z0-9_.:-]{1,120}$/.test(value)?value:null;
const safeProviders=input=>Object.fromEntries(Object.entries(input??{}).filter(([host])=>/^[a-z0-9.-]{1,200}$/.test(host)).map(([host,v])=>[host,{requests:Number.isSafeInteger(v.requests)?v.requests:null,statuses:Object.fromEntries(Object.entries(v.statuses??{}).filter(([status,n])=>(/^[1-5][0-9]{2}$/.test(status)||['NETWORK_ERROR','PROVIDER_QUOTA_GUARD'].includes(status))&&Number.isSafeInteger(n)&&n>=0))}]));
export function validMarketJobProviders(value){
 return value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.entries(value).every(([host,row])=>
  /^[a-z0-9.-]{1,200}$/.test(host)&&Number.isSafeInteger(row?.requests)&&row.requests>0&&
  row.statuses!==null&&typeof row.statuses==='object'&&!Array.isArray(row.statuses)&&
  Object.entries(row.statuses).every(([status,n])=>(/^[1-5][0-9]{2}$/.test(status)||['NETWORK_ERROR','PROVIDER_QUOTA_GUARD'].includes(status))&&Number.isSafeInteger(n)&&n>0)&&
  Object.values(row.statuses).reduce((sum,n)=>sum+n,0)===row.requests);
}
export function marketJobProviderDelta(before,after){
 const result={};
 for(const [host,current] of Object.entries(after)){
  const previous=before[host]??{requests:0,statuses:{}};
  const requests=current.requests-previous.requests;
  if(!Number.isSafeInteger(requests)||requests<0)return null;
  const statuses={};let valid=true;
  for(const key of new Set([...Object.keys(current.statuses),...Object.keys(previous.statuses)])){
   const delta=(current.statuses[key]??0)-(previous.statuses[key]??0);
   if(!Number.isSafeInteger(delta)||delta<0){valid=false;break;}
   if(delta)statuses[key]=delta;
  }
  if(!valid||Object.values(statuses).reduce((sum,n)=>sum+n,0)!==requests)return null;
  if(requests>0)result[host]={requests,statuses};
 }
 return Object.keys(before).every(host=>Object.hasOwn(after,host))&&validMarketJobProviders(result)?result:null;
}
export function appendCollectionEvent(base,report){
 const at=typeof report.at==='string'&&Number.isFinite(Date.parse(report.at))?report.at:null;
 const providers=safeProviders(report.providers);
 const coreCycleId=coreCycleIdFromEnv({ZGMINI_CORE_CYCLE_ID:report.coreCycleId});
 const jobEvidence=Object.hasOwn(report,'jobStartedAt')?{
  jobStartedAt:Number.isSafeInteger(report.jobStartedAt)&&report.jobStartedAt>0&&report.jobStartedAt<=Date.parse(at)?report.jobStartedAt:null,
  jobProviders:validMarketJobProviders(report.jobProviders)?safeProviders(report.jobProviders):null
 }:{};
 const wiki=report.sourceDiagnostic;
 const sourceDiagnostic=safeMacroDiagnostic(report.sourceDiagnostic)??(report.sourceDiagnostic?.provider==='BLS'?{provider:'BLS',httpStatus:Number.isInteger(report.sourceDiagnostic.httpStatus)?report.sourceDiagnostic.httpStatus:null,attempts:[1,2].includes(report.sourceDiagnostic.attempts)?report.sourceDiagnostic.attempts:null}:null)??(report.job==='earnings'&&wiki?.provider==='WIKIPEDIA'&&wiki.stage==='UNIVERSE_REQUEST'&&Number.isInteger(wiki.httpStatus)&&wiki.httpStatus>=100&&wiki.httpStatus<=599?{provider:'WIKIPEDIA',stage:'UNIVERSE_REQUEST',httpStatus:wiki.httpStatus}:null);
 const feeds=(report.feeds??[]).filter(x=>['fear-greed','market-data','core-pce'].includes(x.key)).map(x=>({key:x.key,status:code(x.status),...(x.status==='FAILED'&&['PROVIDER_UNAVAILABLE','INVALID_OUTPUT','OBSERVATION_REGRESSION','FEED_REQUIRED_INPUT_MISSING','FEED_REQUIRED_OUTPUT_MISSING','INPUT_READBACK_FAILED','OFFICIAL_API_FAILED','PCE_HISTORY_MISSING','MISSING_SECRET','UNCLASSIFIED_FEED_FAILURE'].includes(x.reason)?{reason:x.reason}:{}) ,...(x.status==='FAILED'&&safeFeedFailureTargets(x.key,x.targets).length?{targets:safeFeedFailureTargets(x.key,x.targets)}:{})}));
 const assessments=Array.isArray(report.resourceAssessments)?report.resourceAssessments.slice(0,2).map(safeResourceAssessment).filter(Boolean):[];
 const d=report.failureDiagnostic;
 const failureDiagnostic=d?{...safeCollectionFailure({name:d.name,code:d.code}),location:typeof d.location?.module==='string'&&/^(worker|lib|scripts\/pc-writer)\/[A-Za-z0-9_./-]+\.(mjs|js|ts)$/.test(d.location.module)&&!d.location.module.includes('..')&&Number.isInteger(d.location.line)&&Number.isInteger(d.location.column)?{module:d.location.module,line:d.location.line,column:d.location.column}:null}:null;
 fs.appendFileSync(path.join(base,'collection-events.jsonl'),JSON.stringify({at,lane:code(report.lane),...(coreCycleId?{coreCycleId}:{}),job:code(report.job),...jobEvidence,status:code(report.status),reason:code(report.reason),phase:code(report.phase),sourceStatus:code(report.sourceStatus),sourceDiagnostic,...(failureDiagnostic?{failureDiagnostic}:{}),providers,feeds,...(assessments.length?{resourceAssessments:assessments}:{})})+'\n');
}
export function appendProviderFailure(base,input,{phase,httpStatus=null,error=null,now=Date.now()}={}){
 const url=new URL(typeof input==='string'||input instanceof URL?input:input.url),raw=error?.cause?.code??error?.code;
 const networkCode=error?.name==='TimeoutError'?'TIMEOUT':error?.name==='AbortError'?'ABORTED':typeof raw==='string'&&/^[A-Z0-9_]{1,64}$/.test(raw)?raw:null;
 const series=url.hostname==='api.stlouisfed.org'?url.searchParams.get('series_id'):null;
 fs.appendFileSync(path.join(base,'provider-request-failures.jsonl'),JSON.stringify({at:new Date(now).toISOString(),host:url.hostname,...(url.hostname==='api.census.gov'?{dataset:['/data/timeseries/eits/m3','/data/timeseries/eits/bfs'].includes(url.pathname)?url.pathname.split('/').at(-1):null,category:['MTM','MDM','NXA'].includes(url.searchParams.get('category_code'))?url.searchParams.get('category_code'):null}:{}),seriesId:Object.hasOwn(DIAGNOSTIC_FRED_SERIES,series??'')?series:null,phase:['HTTP','FETCH'].includes(phase)?phase:'UNKNOWN',httpStatus:Number.isInteger(httpStatus)?httpStatus:null,networkCode})+'\n');
}

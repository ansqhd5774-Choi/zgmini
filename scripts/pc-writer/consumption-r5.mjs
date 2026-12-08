import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {loadLocalProviders} from './local-env.mjs';
import {localDatabase} from './local-db.mjs';
import {marketOperationalStore} from '../../worker/market-operational-store.mjs';
import {marketOperationalStore as readonlyMarketStore} from '../../worker/candidate-market-operational-store.mjs';
import {hash} from './d1.mjs';
import {calculateConsumptionR65} from '../../lib/market-score/consumption-r65.mjs';

const categories=[4,5,6,7,9,10,11,12,15,16,17,18,19,20,21,22];
const isNumber=x=>typeof x==='number'&&Number.isFinite(x);
const R5_DAY_MS=86400000;
const R5_STAGE_VERSION='CONSUMPTION_R5_STAGE_V1';
const fredGroups=[['employmentRatio','EMRATIO'],['privateEmployment','USPRIV'],['weeklyEarnings','CES0500000011'],['cpi','CPIAUCSL'],['consumerDebtService','CDSP'],['consumerDelinquency','DRCLACBS']];
const groupIds=['release','pce','income',...fredGroups.map(([key])=>key)];
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const fresh=(at,now)=>Number.isSafeInteger(at)&&now>=at&&now-at<R5_DAY_MS;
const stageKey=id=>'consumption-r5-stage-'+id;
// Preserve actual batch storage time separately from the oldest source acquisition.
function reusableBatch(row,now){
 if(!fresh(row?.storedAt,now))return false;
 const evidence=row.body?.collectionEvidence;
 if(evidence===undefined)return true; // existing accepted/pending format
 return evidence?.version===R5_STAGE_VERSION&&Object.keys(evidence.acquiredAt??{}).length===groupIds.length&&
 groupIds.every(id=>fresh(evidence.acquiredAt[id],now)&&evidence.acquiredAt[id]<=row.storedAt);
}
const reasons=new Set(['R5_PROVIDER_HTTP','R5_FRED_SCHEMA','R5_BEA_SCHEMA','R5_BEA_DATE','R5_BEA_VALUE_OR_RELEASE','R5_FRED_RELEASE_MISSING','R5_FRED_VALUE','R5_STAGE_INPUT_INVALID','R5_READBACK','R5_INPUT_INCOMPLETE','R5_PROVIDER_CONFIGURATION_MISSING','R5_COLLECTION_FAILED']);
const safeReason=e=>reasons.has(e?.message)?e.message:'R5_COLLECTION_FAILED';
function normalizeRelease(rows){
 if(!Array.isArray(rows)||!rows.length)throw Error('R5_FRED_SCHEMA');
 return rows.map(x=>{if(!date(x?.date)||!date(x?.realtime_start)||x.realtime_start<x.date)throw Error('R5_FRED_RELEASE_MISSING');return {date:x.date,realtime_start:x.realtime_start};});
}
function normalizeBea(rows,lines){
 if(!Array.isArray(rows))throw Error('R5_BEA_SCHEMA');
 const selected=rows.filter(x=>lines.includes(+x.LineNumber)).map(x=>{
  const month=/^(\d{4})M(\d{2})$/.exec(x.TimePeriod??'');
  if(!month||!date(month[1]+'-'+month[2]+'-01'))throw Error('R5_BEA_DATE');
  if(typeof x.DataValue!=='string'&&typeof x.DataValue!=='number')throw Error('R5_BEA_VALUE_OR_RELEASE');
  if(String(x.DataValue).trim()===''||!Number.isFinite(Number(String(x.DataValue).replaceAll(',',''))))throw Error('R5_BEA_VALUE_OR_RELEASE');
  return {LineNumber:x.LineNumber,TimePeriod:x.TimePeriod,DataValue:x.DataValue,LineDescription:x.LineDescription};
 });
 if(lines.some(line=>!selected.some(x=>+x.LineNumber===line)))throw Error('R5_BEA_SCHEMA');
 return selected;
}
function normalizeFred(current,initial){
 const dates=new Map(normalizeRelease(initial).map(x=>[x.date,x.realtime_start]));
 if(!Array.isArray(current)||!current.length)throw Error('R5_FRED_SCHEMA');
 const series=current.map(x=>{
  if(!date(x?.date)||!dates.has(x.date))throw Error('R5_FRED_RELEASE_MISSING');
  const value=x.value==='.'?null:Number(x.value);
  if(x.value==null||String(x.value).trim()===''||(value!==null&&!Number.isFinite(value)))throw Error('R5_FRED_VALUE');
  return {observationDate:x.date,availableDate:dates.get(x.date),value};
 });
 if(!series.some(x=>isNumber(x.value)))throw Error('R5_FRED_SCHEMA');
 return series;
}
function storedPartial(result,providerRequests,resumed=false){
 return {status:'PARTIAL',reason:'R5_INPUT_INCOMPLETE',missingFactors:result.missingFactors,providerRequests,...(resumed?{resumed:true}:{})};
}
function validStage(id,row,now){
 const x=row?.body;
 if(!x||x.version!==R5_STAGE_VERSION||x.group!==id||!fresh(x.acquiredAt,now)||row.storedAt!==x.acquiredAt||
  !Array.isArray(x.payload)||!x.payload.length||x.payloadSha256!==hash(x.payload))return false;
 try{
  if(id==='release')return hash(normalizeRelease(x.payload))===x.payloadSha256;
  if(id==='pce'||id==='income')return hash(normalizeBea(x.payload,id==='pce'?[1,2,13,...categories]:[37,35,40]))===x.payloadSha256;
  return x.payload.some(x=>isNumber(x.value))&&x.payload.every(x=>date(x.observationDate)&&date(x.availableDate)&&x.availableDate>=x.observationDate&&(x.value===null||isNumber(x.value)));
 }catch{return false}
}

// Select at most one ordinary Core slot for a newer, valid, READY saved batch.
 // No provider fetch, mutation, timestamp renewal or lease acquisition here.
export async function overdueConsumptionPromotionJob(db,now,{store:providedStore}={}){
 try{
  const state=await db.prepare("SELECT finished_at,lease_until FROM market_collection_jobs_v1 WHERE job='consumption'").first();
  if(Number(state?.lease_until??0)>now)return null;
  const store=providedStore??readonlyMarketStore(db);
  const accepted=await store.readInput('consumption-r5');
  const pending=await store.readInput('consumption-r5-pending');
  if(!reusableBatch(pending,now)||pending.storedAt<=(accepted?.storedAt??0)||
   pending.storedAt<=Number(state?.finished_at??0))return null;
  const {sourceVersion,...payload}=pending.body;
  if(sourceVersion!=='CONSUMPTION_R5:'+hash(payload))return null;
  const result=calculateConsumptionR65(pending.body,{asOfDate:new Date(now).toISOString().slice(0,10)});
  return result.status==='READY'?'consumption':null;
 }catch{return null;}
}

export async function collectConsumptionR5({db,fetchImpl=globalThis.fetch,now=Date.now(),providers,store:providedStore,clock=Date.now,storedOnly=false}={}){
 const store=providedStore??marketOperationalStore(db),previous=await store.readInput('consumption-r5');
 const pending=await store.readInput('consumption-r5-pending');
 // Reuse the most recent eligible saved batch without refreshing its clock.
 if(reusableBatch(previous,now)&&(!reusableBatch(pending,now)||previous.storedAt>=pending.storedAt)){
  const result=calculateConsumptionR65(previous.body,{asOfDate:new Date(now).toISOString().slice(0,10)});
  if(result.status==='READY')return {status:'COMPLETE',providerRequests:0};
  return storedPartial(result,0,true);
 }
 if(reusableBatch(pending,now)){
  const result=calculateConsumptionR65(pending.body,{asOfDate:new Date(now).toISOString().slice(0,10)});
  const {sourceVersion:pendingVersion,...pendingPayload}=pending.body;
  if(pendingVersion!=='CONSUMPTION_R5:'+hash(pendingPayload))return {status:'FAILED',reason:'R5_STAGE_INPUT_INVALID',providerRequests:0};
  if(result.status==='READY'){
   await store.writeInput('consumption-r5',pending.body,pending.storedAt);
   const accepted=await store.readInput('consumption-r5');
   if(accepted?.storedAt!==pending.storedAt||hash(accepted?.body)!==hash(pending.body))throw Error('R5_READBACK');
   return {status:'COMPLETE',providerRequests:0,resumed:true,score:result.score,observationDate:result.updatedAt,trendPoints:result.trend.length};
  }
  // A fresh, integrity-checked staged batch was already collected and stored.
  // Do not renew its timestamp, repeat assembly, or imply provider failure.
  const {sourceVersion,...payload}=pending.body;
  if(result.status==='PARTIAL'&&payload.collectionEvidence?.version===R5_STAGE_VERSION
    &&sourceVersion==='CONSUMPTION_R5:'+hash(payload))return storedPartial(result,0,true);
 }
 // A promotion-only slot must never fall through into a provider refresh.
 if(storedOnly)return {status:'SKIPPED',reason:'R5_INPUT_INCOMPLETE',providerRequests:0};
 const env=providers??loadLocalProviders(process.env.ZGMINI_PC_HOME??path.join(os.homedir(),'.zgmini','pc-writer'));
 if(!env.FRED_API_KEY||!env.BEA_API_KEY)return {status:'FAILED',reason:'R5_PROVIDER_CONFIGURATION_MISSING',providerRequests:0};
 let requests=0;
 const json=async(url)=>{requests++;const r=await fetchImpl(url,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('R5_PROVIDER_HTTP');return r.json();};
 const fred=async(id,initial=false)=>{
  const url=new URL('https://api.stlouisfed.org/fred/series/observations');
  const params={series_id:id,api_key:env.FRED_API_KEY,file_type:'json',observation_start:'2013-01-01'};
  if(initial)Object.assign(params,{realtime_start:'1776-07-04',realtime_end:'9999-12-31',output_type:'4'});
  for(const [key,value]of Object.entries(params))url.searchParams.set(key,value);
  const body=await json(url);if(!Array.isArray(body.observations))throw Error('R5_FRED_SCHEMA');return body.observations;
 };
 const bea=async(dataset,table)=>{
  const url=new URL('https://apps.bea.gov/api/data');
  const years=Array.from({length:new Date(now).getUTCFullYear()-2013+1},(_,i)=>String(2013+i)).join(',');
  for(const [key,value]of Object.entries({UserID:env.BEA_API_KEY,method:'GetData',datasetname:dataset,TableName:table,Frequency:'M',Year:years,ResultFormat:'JSON'}))url.searchParams.set(key,value);
  const data=(await json(url)).BEAAPI?.Results?.Data;if(!Array.isArray(data))throw Error('R5_BEA_SCHEMA');return data;
 };
 try{
  // Each group is independently acquired; the existing quota wrapper and 15-request
  // maximum remain. Storage/readback failures are shared failures, not provider failures.
  const groups=new Map(),failures=[];
  const collectGroup=async(id,load)=>{
   const saved=await store.readInput(stageKey(id));
   if(validStage(id,saved,now)){groups.set(id,saved.body);return}
   let payload;
   try{payload=await load()}catch(error){failures.push({id,reason:safeReason(error)});return}
   const acquiredAt=clock();
   if(!Number.isSafeInteger(acquiredAt)||acquiredAt<now||acquiredAt-now>=R5_DAY_MS)throw Error('R5_STAGE_INPUT_INVALID');
   const body={version:R5_STAGE_VERSION,group:id,acquiredAt,payloadSha256:hash(payload),payload};
   await store.writeInput(stageKey(id),body,acquiredAt);
   const check=await store.readInput(stageKey(id));
   if(!validStage(id,check,acquiredAt)||hash(check.body)!==hash(body))throw Error('R5_READBACK');
   groups.set(id,check.body);
  };
  await collectGroup('release',async()=>normalizeRelease(await fred('PCEC96',true)));
  await collectGroup('pce',async()=>normalizeBea(await bea('NIUnderlyingDetail','U20306'),[1,2,13,...categories]));
  await collectGroup('income',async()=>normalizeBea(await bea('NIPA','T20600'),[37,35,40]));
  for(const [key,id] of fredGroups)await collectGroup(key,async()=>normalizeFred(await fred(id),await fred(id,true)));
  if(groupIds.some(id=>!groups.has(id)))return {status:'FAILED',reason:failures[0]?.reason??'R5_STAGE_INPUT_INVALID',failedGroups:failures,readyGroups:groups.size,providerRequests:requests};
  const assembledAt=clock();
  if(!Number.isSafeInteger(assembledAt)||assembledAt<now||groupIds.some(id=>!fresh(groups.get(id).acquiredAt,assembledAt)))return {status:'FAILED',reason:'R5_STAGE_INPUT_INVALID',providerRequests:requests};
  const releases=groups.get('release').payload,releaseMap=new Map(releases.map(x=>[x.date,x.realtime_start]));
  const pce=groups.get('pce').payload,income=groups.get('income').payload;
  const series={},sourceSeries={};
  const convert=(rows,line)=>rows.filter(x=>+x.LineNumber===line).map(x=>{
   const match=/^(\d{4})M(\d{2})$/.exec(x.TimePeriod);if(!match)throw Error('R5_BEA_DATE');
   const observationDate=`${match[1]}-${match[2]}-01`,availableDate=releaseMap.get(observationDate);
   const value=Number(String(x.DataValue).replaceAll(',',''));
   if(!availableDate||!Number.isFinite(value))throw Error('R5_BEA_VALUE_OR_RELEASE');
   return {observationDate,availableDate,value};
  });
  series.realPce=convert(pce,1);series.realGoods=convert(pce,2);series.realServices=convert(pce,13);
  series.realIncome=convert(income,37);series.savingRate=convert(income,35);
  series.population=convert(income,40);
  for(const line of categories)series[`pceCategory${line}`]=convert(pce,line);
  const merge=(a,b,fn)=>{
   const map=new Map(b.map(x=>[x.observationDate,x]));
   return a.map(x=>{const y=map.get(x.observationDate);return {observationDate:x.observationDate,availableDate:y?[x.availableDate,y.availableDate].sort().at(-1):x.availableDate,value:y&&isNumber(x.value)&&isNumber(y.value)?fn(x.value,y.value):null};});
  };
  series.realPcePerCapita=merge(series.realPce,series.population,(a,b)=>b>0?a/b*1e6:null);
  for(const [key,id] of fredGroups){series[key]=groups.get(key).payload;sourceSeries[key]=id;}
  series.realPayroll=merge(merge(series.privateEmployment,series.weeklyEarnings,(a,b)=>a*b),series.cpi,(a,b)=>b>0?a/b*100:null);
  const body={series,categoryIds:categories.map(x=>`pceCategory${x}`),categoryLabels:Object.fromEntries(categories.map(line=>[`pceCategory${line}`,pce.find(x=>+x.LineNumber===line)?.LineDescription])),sourceSeries,historyMode:'CURRENT_VINTAGE_ONLY',lookAheadSafe:false,releaseDateMethod:'ALFRED_INITIAL_RELEASE; BEA_PIO_CALENDAR',sources:{pce3:'BEA U20306 line 1',pce12:'BEA U20306 line 1',perCapita:'BEA U20306 line 1 / T20600 line 40',income3:'BEA T20600 line 37',income12:'BEA T20600 line 37',employment:'BLS / FRED EMRATIO',payroll:'BLS USPRIV × CES0500000011 / CPIAUCSL',saving:'BEA T20600 line 35',debt:'Federal Reserve / FRED CDSP',delinquency:'Federal Reserve / FRED DRCLACBS',diffusion:'BEA U20306 16 non-overlapping categories',goods:'BEA U20306 line 2',services:'BEA U20306 line 13'}};
  body.collectionEvidence={version:R5_STAGE_VERSION,acquiredAt:Object.fromEntries(groupIds.map(id=>[id,groups.get(id).acquiredAt]))};
  body.sourceVersion='CONSUMPTION_R5:'+hash(body);
  await store.writeInput('consumption-r5-pending',body,assembledAt);
  const pendingCheck=await store.readInput('consumption-r5-pending');if(pendingCheck?.storedAt!==assembledAt||hash(pendingCheck?.body)!==hash(body))throw Error('R5_READBACK');
  const result=calculateConsumptionR65(pendingCheck.body,{asOfDate:new Date(now).toISOString().slice(0,10)});
  if(result.status!=='READY')return storedPartial(result,requests);
  await store.writeInput('consumption-r5',pendingCheck.body,assembledAt);
  const check=await store.readInput('consumption-r5');if(check?.storedAt!==assembledAt||hash(check?.body)!==hash(body))throw Error('R5_READBACK');
  return {status:'COMPLETE',providerRequests:requests,observationDate:result.updatedAt,score:result.score,trendPoints:result.trend.length,areas:result.areas};
 }catch(error){return {status:'FAILED',reason:safeReason(error),providerRequests:requests};}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const base=process.env.ZGMINI_PC_HOME??path.join(os.homedir(),'.zgmini','pc-writer');
 const db=localDatabase(path.join(base,'storage','core.sqlite'));
 try{const result=await collectConsumptionR5({db});console.log(JSON.stringify(result));if(result.status!=='COMPLETE')process.exitCode=1;}finally{db.close();}
}

// Research only; exact extracted calculator from production blob 3455fef41403076c521d980973978125afd3c778.
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {GROWTH_R2_FEATURE_IDS,GROWTH_R2_METHOD,GROWTH_R2_WEIGHTS} from '../../lib/market-score/growth-r2-contract.mjs';
import {GROWTH_R2_SEED_ROWS} from '../../lib/market-score/growth-r2-seed-r1.mjs';
const finite=v=>typeof v==="number"&&Number.isFinite(v);
const clamp=v=>Math.max(0,Math.min(100,v));
function addMonths(iso,n){const d=new Date(iso);if(Number.isNaN(d.getTime()))return null;const y=d.getUTCFullYear(),m=d.getUTCMonth()+n;return new Date(Date.UTC(y+Math.floor(m/12),((m%12)+12)%12,d.getUTCDate(),23,59,59,999)).toISOString();}
function latestHistory(rows,id,asOf){const by=new Map();for(const r of rows){if(r.candidateId!==id||r.pitEligible!==true||r.availableAt>asOf||!finite(r.harmonizedValue))continue;const p=by.get(r.observationDate);if(!p||r.availableAt>p.availableAt)by.set(r.observationDate,r);}return [...by.values()].sort((a,b)=>a.observationDate.localeCompare(b.observationDate));}
function percentile(rows){const out=[];const h=[];for(const r of rows){const x=r.harmonizedValue;h.push(x);if(h.length<GROWTH_R2_METHOD.minHistory)continue;const less=h.filter(v=>v<x).length,eq=h.filter(v=>v===x).length;out.push({...r,featureScore:clamp(100*(less+0.5*(eq-1))/(h.length-1)),validHistory:h.length});}return out;}
async function hashIdentity(v){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(v)));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("");}

function evaluateStoredGrowthAt(rows,asOf){
  const factors={},missingFactors=[],staleFactors=[],identity=[],cutoff=`${asOf}T23:59:59.999Z`;
  for(const id of GROWTH_R2_FEATURE_IDS){
    const scored=percentile(latestHistory(rows,id,cutoff)),r=scored.at(-1);
    if(!r){missingFactors.push(id);continue;}
    const deadline=addMonths(r.availableAt,2);
    if(!deadline||cutoff>deadline){staleFactors.push(id);continue;}
    factors[id]={score:r.featureScore,observationDate:r.observationDate,availableAt:r.availableAt,validHistory:r.validHistory};
    identity.push([id,r.observationDate,r.availableAt,r.harmonizedValue,r.sourceHash]);
  }
  const coverage=Object.keys(factors).length;
  if(missingFactors.length||staleFactors.length||coverage!==24)return {status:"NOT_READY",score:null,coverage,missingFactors,staleFactors,factors,identity};
  let score=0;for(const id of GROWTH_R2_FEATURE_IDS)score+=factors[id].score*GROWTH_R2_WEIGHTS[id];
  return {status:"READY",score:clamp(score),coverage,missingFactors:[],staleFactors:[],factors,identity};
}
function oneYearMonths(asOf){const d=new Date(`${asOf}T00:00:00Z`);if(Number.isNaN(d.getTime()))return [];const out=[];for(let n=12;n>=0;n--)out.push(new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()-n,1)).toISOString().slice(0,10));return out;}
function buildStoredGrowthTrend(chartRows,asOf,currentScore){
  const out=[];
  for(const label of oneYearMonths(asOf)){
    const synthetic=chartRows.filter(r=>r.observationDate<=label).map(r=>({...r,pitEligible:true,availableAt:`${asOf}T12:00:00.000Z`}));
    const r=evaluateStoredGrowthAt([...GROWTH_R2_SEED_ROWS,...synthetic],asOf);
    if(r.status==="READY"&&finite(r.score))out.push({label,value:r.score});
  }
  if(finite(currentScore)){const month=asOf.slice(0,7),i=out.findIndex(x=>x.label.slice(0,7)===month);if(i>=0)out.splice(i,1,{label:asOf,value:currentScore});else out.push({label:asOf,value:currentScore});}
  return out.sort((a,b)=>a.label.localeCompare(b.label)).slice(-13);
}


export async function replayGrowthHistory(root){
 const db=new DatabaseSync(path.join(root,'storage','core.sqlite'),{readOnly:true});
 try{
 db.exec('BEGIN');
 const raw=db.prepare("SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key='current'").get(),body=JSON.parse(raw.body),asOf=body.asOfDate,d=body.domains.find(x=>x.id==='growth');
 const map=x=>({candidateId:x.candidate_id,observationDate:x.observation_date,availableAt:x.available_at,pitEligible:x.pit_eligible===1,harmonizedValue:x.harmonized_value,sourceHash:x.source_hash,retrievedAt:x.retrieved_at,recordHash:x.record_hash});
 const cols="candidate_id,observation_date,available_at,pit_eligible,harmonized_value,source_hash,retrieved_at,record_hash";
 const forward=db.prepare("SELECT "+cols+" FROM growth_r2_feature_history_v1 WHERE pit_eligible=1 AND substr(available_at,1,10)<=? ORDER BY candidate_id,observation_date,available_at").all(asOf).map(map);
 const chart=db.prepare("SELECT "+cols+" FROM growth_r2_feature_history_v1 WHERE pit_eligible=0 AND feature_revision='GROWTH_R2_CHART_HISTORY_R1' ORDER BY candidate_id,observation_date,available_at").all().map(map);
 const current=evaluateStoredGrowthAt(forward,asOf);
 const legacy=buildStoredGrowthTrend(chart,asOf,current.score);
 const latest=new Map(),conflicts=new Set();
 for(const r of chart){const k=r.candidateId+'|'+r.observationDate,p=latest.get(k);if(!p||r.availableAt>p.availableAt){latest.set(k,r);conflicts.delete(k);}else if(r.availableAt===p.availableAt&&r.harmonizedValue!==p.harmonizedValue)conflicts.add(k);}
 const currentVintage=[...latest.entries()].filter(([k])=>!conflicts.has(k)).map(([,r])=>r);
 const newest=buildStoredGrowthTrend(currentVintage,asOf,current.score);
 const seedAndRecent=new Map();
 for(const r of [...GROWTH_R2_SEED_ROWS,...currentVintage,...forward]){const k=r.candidateId+'|'+r.observationDate,p=seedAndRecent.get(k);if(!p||r.availableAt>p.availableAt)seedAndRecent.set(k,r);}
 // Observation-period reference only; no official release dates inferred.
 // Research scenario uses existing percentile and weights, not a PIT or release-date backcast.
 const merged=[...seedAndRecent.values()];
 const start=new Date(asOf+'T00:00:00Z');start.setUTCFullYear(start.getUTCFullYear()-1);
 const points=[];let previousMonth='',value=null;
 for(let t=start.getTime();t<Date.parse(asOf);t+=86400000){const date=new Date(t).toISOString().slice(0,10),month=date.slice(0,7);if(month!==previousMonth){previousMonth=month;const p=evaluateStoredGrowthAt(merged.filter(r=>r.observationDate<=date).map(r=>({...r,pitEligible:true,availableAt:asOf+'T12:00:00.000Z'})),asOf);value=p.score;}points.push({date,value});}
 const actual=[];
 for(const x of db.prepare("SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key>=? AND snapshot_key<=? ORDER BY snapshot_key").all(start.toISOString().slice(0,10),asOf)){const b=JSON.parse(x.body),g=b.domains?.find(y=>y.id==='growth');if(b.asOfDate!==x.snapshot_key||new Date(x.stored_at).toISOString().slice(0,10)!==x.snapshot_key||g?.methodologyVersion!==d.methodologyVersion||g?.status!=='READY'||!Number.isFinite(g.score)||g.indicators?.length!==24)continue;const weight=g.indicators.reduce((sum,f)=>sum+f.score*GROWTH_R2_WEIGHTS[f.id],0);if(Math.abs(weight-g.score)>1e-6)continue;actual.push({date:x.snapshot_key,value:g.score});}
 const display=new Map(points.map(p=>[p.date,p.value]));for(const p of actual)display.set(p.date,p.value);display.set(asOf,current.score);
 const comparison={};for(const [key,months,days] of [['week',0,7],['month',1,0],['threeMonth',3,0],['sixMonth',6,0],['year',12,0]]){const dt=new Date(asOf+'T00:00:00Z');if(days)dt.setUTCDate(dt.getUTCDate()-days);else{const y=dt.getUTCFullYear(),m=dt.getUTCMonth()-months,n=dt.getUTCDate();dt.setUTCDate(1);dt.setUTCFullYear(y,m,Math.min(n,new Date(Date.UTC(y,m+1,0)).getUTCDate()));}const date=dt.toISOString().slice(0,10),base=display.get(date);comparison[key]={date,base:base??null,delta:Number.isFinite(base)?Math.round((current.score-base)*10)/10:null,actual:actual.some(p=>p.date===date)};}
 const changed=legacy.map((p,i)=>({date:p.label,old:p.value,new:newest.find(x=>x.label===p.label)?.value??null})).filter(p=>p.old!==p.new);
 return {asOf,current:{status:current.status,coverage:current.coverage,score:current.score,savedScore:d.score,scoreMatches:current.score===d.score,identity:await hashIdentity(current.identity),factorMismatch:d.indicators.filter(f=>current.factors[f.id]?.score!==f.score).map(f=>f.id)},legacy:{points:legacy,matches:JSON.stringify(legacy)===JSON.stringify(d.trend)},latestVintage:{changed,unresolvedSameTimestampConflicts:conflicts.size},researchObservationPeriod:{mode:'CURRENT_VINTAGE_OBSERVATION_PERIOD_NOT_PIT',days:points.length,ready:points.filter(p=>Number.isFinite(p.value)).length,actualDays:actual.length,displayDays:display.size,comparison,changes:points.filter((p,i)=>i===0||p.value!==points[i-1].value)},checks:[1],operationalWrites:0,providerCalls:0,d1Writes:0};
 }finally{db.close();}
}

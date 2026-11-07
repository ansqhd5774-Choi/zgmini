import {createHash} from 'node:crypto';
import {calculateConsumptionBackcast} from '../lib/market-score/consumption-r65-backcast.mjs';
import {verifiedConsumptionGapDisplay} from '../lib/economic-consumption-stored-display-r4.mjs';
import {marketOperationalStore} from './candidate-market-operational-store.mjs';
import {calculateConsumptionR5,CONSUMPTION_R5} from '../lib/market-score/consumption-r5.mjs';
import {calculateConsumptionR65,CONSUMPTION_R65} from '../lib/market-score/consumption-r65.mjs';

const SCORED_IDS=Object.freeze(['pce3','pce12','perCapita','income3','income12','employment','payroll','saving','debt','delinquency','diffusion','goods','services']);
const DIAGNOSTIC_IDS=Object.freeze(['gap','acceleration']);
const INPUT_RELEASE_REFS=Object.freeze({
 pce3:[['realPce',0],['realPce',3]],pce12:[['realPce',0],['realPce',12]],
 perCapita:[['realPcePerCapita',0],['realPcePerCapita',12]],
 income3:[['realIncome',0],['realIncome',3]],income12:[['realIncome',0],['realIncome',12]],
 employment:[['employmentRatio',0],['employmentRatio',12]],
 payroll:[['realPayroll',0],['realPayroll',12]],saving:[['savingRate',0]],
 debt:[['consumerDebtService',0]],delinquency:[['consumerDelinquency',0]],
 goods:[['realGoods',0],['realGoods',12]],services:[['realServices',0],['realServices',12]],
 gap:[['realPce',0],['realPce',3],['realIncome',0],['realIncome',3]],
 acceleration:[['realPce',0],['realPce',3],['realPce',6]],
});
const validScore=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100;
const monthIndex=d=>typeof d==='string'&&/^\d{4}-(0[1-9]|1[0-2])-01$/.test(d)
 ? Number(d.slice(0,4))*12+Number(d.slice(5,7))-1:null;
const monthFromIndex=i=>`${Math.floor(i/12)}-${String(i%12+1).padStart(2,'0')}-01`;
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)
 &&Number.isFinite(Date.parse(d+'T00:00:00Z'))
 &&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;

// This is the latest required SOURCE observation's release eligibility, not
// the score's publication timestamp, a forecast, or a historical PIT proof.
// All dates come from the same saved R5 input and are verified against asOf.
function actualAvailableAt(input,indicator,asOf){
 if(indicator?.status!=='READY'||monthIndex(indicator?.observationDate)===null)return null;
 const base=monthIndex(indicator.observationDate);
 const refs=indicator.id==='diffusion'
  ?(Array.isArray(input?.categoryIds)&&input.categoryIds.length>0
      &&new Set(input.categoryIds).size===input.categoryIds.length
      ?input.categoryIds.flatMap(id=>[[id,0],[id,3]]):null)
  :Array.isArray(indicator.comparisonLags)&&indicator.comparisonLags.length>0&&
    INPUT_RELEASE_REFS[indicator.id]?.length===2&&
    INPUT_RELEASE_REFS[indicator.id][0][0]===INPUT_RELEASE_REFS[indicator.id][1][0]
   ?[INPUT_RELEASE_REFS[indicator.id][0],...indicator.comparisonLags.map(lag=>[INPUT_RELEASE_REFS[indicator.id][0][0],lag])]
   :INPUT_RELEASE_REFS[indicator.id];
 if(!Array.isArray(refs)||!refs.length||!validDay(asOf))return null;
 const releases=[];
 for(const [seriesId,lag] of refs){
  const month=monthFromIndex(base-lag);
  const found=Array.isArray(input?.series?.[seriesId])
   ?input.series[seriesId].filter(row=>row?.observationDate===month):[];
  if(found.length!==1||!validDay(found[0].availableDate)
     ||found[0].availableDate>asOf
     ||typeof found[0].value!=='number'||!Number.isFinite(found[0].value))return null;
  releases.push(found[0].availableDate);
 }
 return releases.sort().at(-1)??null;
}

// Project only already-calculated monthly factor scores. No source bulk rows,
// raw ratios, percentile reference distributions or unscored diagnostic values.
export function projectConsumptionR5Public(result,input){
 const {rows:privateRows,currentEvaluation,...domain}=result??{};
 const original=Array.isArray(domain.indicators)?domain.indicators:[];
 const disabled=()=>({...domain,indicators:original.map(item=>({...item,trend:[]}))});
 if(![CONSUMPTION_R5,CONSUMPTION_R65].includes(domain.methodologyVersion)||domain.status!=='READY'
  ||!validScore(domain.score)||monthIndex(domain.updatedAt)===null
  ||!validDay(domain.asOfDate)||domain.updatedAt>domain.asOfDate
  ||original.length!==15||!SCORED_IDS.every((id,i)=>original[i]?.id===id)
  ||!DIAGNOSTIC_IDS.every((id,i)=>original[13+i]?.id===id)
  ||!Array.isArray(privateRows)||!privateRows.length)return disabled();
 const currentMonth=monthIndex(domain.updatedAt);
 const months=new Set();
 const saved=[];
 for(const row of privateRows){
  const idx=monthIndex(row?.date);
  if(idx===null||idx>currentMonth||row.date>domain.asOfDate||months.has(idx)
   ||!Array.isArray(row?.indicators)||row.indicators.length!==13
   ||!SCORED_IDS.every((id,i)=>row.indicators[i]?.id===id))return disabled();
  months.add(idx);
  if(idx>=currentMonth-12)saved.push({...row,monthIndex:idx});
 }
 saved.sort((a,b)=>a.monthIndex-b.monthIndex);
 const latest=currentEvaluation??saved.at(-1);
 if(!latest||latest.date!==domain.updatedAt||!validScore(latest.score)
   ||Math.abs(latest.score-domain.score)>1e-7)return disabled();
 const projected=original.map((factor,i)=>{
  const releaseCadence=['debt','delinquency'].includes(factor.id)?'분기':'월간';
  const availableAt=actualAvailableAt(input,factor,domain.asOfDate);
  if(i>=13)return {...factor,trend:[],releaseCadence,availableAt};
  const current=latest.indicators[i];
  if(factor.status!=='READY'||!validScore(factor.score)
    ||current.status!=='READY'||!validScore(current.score)
    ||Math.abs(current.score-factor.score)>1e-7)
   return {...factor,trend:[],releaseCadence,availableAt};
  let previous=null,previousMissing=false,invalid=false;
  const trend=saved.map(row=>{
   const point=row.indicators[i];
   if(point.status==='READY'&&!validScore(point.score))invalid=true;
   const value=point.status==='READY'&&validScore(point.score)?point.score:null;
   const breakBefore=previous!==null&&(row.monthIndex!==previous+1||previousMissing);
   previous=row.monthIndex;
   previousMissing=value===null;
   return {label:row.date,value,status:value===null?'PARTIAL':'READY',
    ...(breakBefore?{breakBefore:true}:{})};
  });
  return {...factor,trend:invalid?[]:trend,releaseCadence,availableAt};
 });
 return {...domain,indicators:projected};
}


// The official October 2025 CPS/CPI publication gap is structural, not a
// provider outage. This classification never supplies a replacement value.
export const R5_OFFICIAL_GAP='R5_OFFICIAL_2025_10_YOY_GAP';
function officialGapCalculation(pending,asOf){
 try{
  const now=Date.parse(asOf+'T23:59:59Z');
  if(!validDay(asOf)||!Number.isFinite(pending?.storedAt)||pending.storedAt>now||
    now-pending.storedAt>7*86400000)return false;
  const input=pending.body;
  const result=calculateConsumptionR5(input,{asOfDate:asOf,allowOfficialPriorGapRenorm:false});
  if(result.status!=='PARTIAL'||result.score!==null||result.updatedAt!=='2026-10-01'||
    result.missingFactors.length!==2||result.missingFactors[0]!=='employment'||result.missingFactors[1]!=='payroll')return false;
  const find=(id,date)=>{const rows=input?.series?.[id]?.filter(row=>row.observationDate===date)??[];return rows.length===1&&validDay(rows[0].availableDate)&&rows[0].availableDate<=asOf?rows[0]:null;};
  const present=(id,date)=>{const row=find(id,date);return !!row&&typeof row.value==='number'&&Number.isFinite(row.value);};
  const missing=(id,date)=>{const row=find(id,date);return !!row&&row.value===null;};
  if(!['employmentRatio','realPayroll','privateEmployment','weeklyEarnings','cpi'].every(id=>present(id,'2026-10-01')))return false;
  if(!['privateEmployment','weeklyEarnings'].every(id=>present(id,'2025-10-01')))return false;
  if(!['employmentRatio','realPayroll','cpi'].every(id=>missing(id,'2025-10-01')))return false;
  const factors=result.indicators.filter(row=>['employment','payroll'].includes(row.id));
  return factors.length===2&&factors.every(row=>row.status==='PARTIAL'&&row.score===null&&row.value===null&&row.referenceExpected===120&&row.referenceCount>=108)?result:null;
 }catch{return false;}
}

export function hasOfficialConsumptionGap(pending,asOf){return Boolean(officialGapCalculation(pending,asOf));}
export function projectOfficialConsumptionGapDisplay(pending,asOf,accepted=null){
 const result=officialGapCalculation(pending,asOf);
 return result?projectGapCalculation(pending,asOf,result,accepted):null;
}
// Retain acquisition clocks; never promote pending data or renew timestamps.
function projectGapCalculation(pending,asOf,result,accepted=null){
 try{
  const {sourceVersion,...input}=pending.body;
  const groups=['release','pce','income','employmentRatio','privateEmployment','weeklyEarnings','cpi','consumerDebtService','consumerDelinquency'];
  const evidence=input.collectionEvidence,cutoff=Date.parse(asOf+'T23:59:59Z');
  if(evidence?.version!=='CONSUMPTION_R5_STAGE_V1'||Object.keys(evidence.acquiredAt??{}).length!==groups.length||
   !groups.every(id=>Number.isSafeInteger(evidence.acquiredAt[id])&&evidence.acquiredAt[id]<=pending.storedAt&&
    pending.storedAt-evidence.acquiredAt[id]<86400000&&cutoff-evidence.acquiredAt[id]<=7*86400000)||
   sourceVersion!=='CONSUMPTION_R5:'+createHash('sha256').update(JSON.stringify(input)).digest('hex'))return null;
  const x={version:'CONSUMPTION_R5_GAP_DISPLAY_V1',asOfDate:asOf,observationDate:result.updatedAt,
   sourceStoredAt:pending.storedAt,historyMode:'CURRENT_VINTAGE_ONLY',lookAheadSafe:false,
   factors:result.indicators.slice(0,13).map(f=>({id:f.id,score:f.score,status:f.status,observationDate:f.observationDate,availableAt:actualAvailableAt(input,f,asOf)})),
   trend:result.trend.map(({date,value,status})=>({date,value,status}))};
  // The prior accepted score is distinct from the current-vintage historical curve.
  // Reuse its original evaluation date; never turn it into a current aggregate.
  if(accepted&&Number.isSafeInteger(accepted.storedAt)&&accepted.storedAt<=pending.storedAt){
   try{
    const {sourceVersion:acceptedVersion,...acceptedPayload}=accepted.body;
    const evaluatedAsOf=new Date(accepted.storedAt).toISOString().slice(0,10);
    const prior=acceptedVersion==='CONSUMPTION_R5:'+createHash('sha256').update(JSON.stringify(acceptedPayload)).digest('hex')
      ?calculateConsumptionR5(accepted.body,{asOfDate:evaluatedAsOf}):null;
    if(prior?.status==='READY'&&prior.updatedAt==='2026-09-01'&&validScore(prior.score)&&
     prior.missingFactors.length===0&&cutoff-Date.parse(prior.updatedAt)<=120*86400000)
     x.lastAccepted={date:prior.updatedAt,score:prior.score,sourceStoredAt:accepted.storedAt,evaluatedAsOf};
   }catch{/* optional prior score unavailable; keep the verified gap display */}
  }
  // A preceding real observation bounds the missing first month. Calculate
  // using the same pending vintage and actual previous PCE release cutoff.
  if(x.lastAccepted){
   try{
    const latest=x.trend.findLast(p=>p.status==='READY'&&validScore(p.value));
    const release=input.series?.realPce?.filter(p=>p.observationDate===latest?.date)??[];
    if(latest?.date==='2026-09-01'&&release.length===1&&validDay(release[0].availableDate)&&release[0].availableDate<=asOf){
     const previous=calculateConsumptionR5(pending.body,{asOfDate:release[0].availableDate});
     const first=previous.trend[0],overlap=previous.trend.slice(1);
     if(previous.updatedAt===latest.date&&first?.date==='2025-09-01'&&first.status==='READY'&&validScore(first.value)&&
      overlap.length===12&&x.trend.length===13&&overlap.every((p,i)=>{
       const q=x.trend[i];return p.date===q.date&&p.status===q.status&&(p.value===null?q.value===null:validScore(p.value)&&validScore(q.value)&&Math.abs(p.value-q.value)<1e-7);
      }))x.boundary={date:first.date,value:first.value,status:first.status};
    }
   }catch{/* no unbounded line extension */}
  }
  return verifiedConsumptionGapDisplay({id:'consumption',methodologyVersion:CONSUMPTION_R5,status:'PARTIAL',score:null,
   asOfDate:asOf,updatedAt:null,freshness:null,trend:[],indicators:[],missingFactors:['R5_COLLECTION_STALE',R5_OFFICIAL_GAP],
   consumptionDisplay:x},asOf)?x:null;
 }catch{return null;}
}

export async function loadStoredConsumptionR5(db,{asOf}={}){
 const unavailable=reason=>({status:'PARTIAL',score:null,trend:[],indicators:[],updatedAt:null,methodologyVersion:CONSUMPTION_R5,missingFactors:[reason]});
 if(!db)return unavailable('R5_STORAGE_MISSING');
 try{
  const input=await marketOperationalStore(db).readInput('consumption-r5');
  if(!input)return unavailable('R5_INPUT_PENDING');
  const now=Date.parse(asOf+'T23:59:59Z');
  if(!Number.isFinite(now)||input.storedAt>now)return unavailable('R5_COLLECTION_STALE');
  if(now-input.storedAt>7*86400000){
   const stale=unavailable('R5_COLLECTION_STALE');
   // Only inspect pending input on the existing stale branch. Never promote it.
   let pending;try{pending=await marketOperationalStore(db).readInput('consumption-r5-pending');}catch{return stale;}
   const gap=officialGapCalculation(pending,asOf);
   if(!gap)return stale;
   const consumptionDisplay=projectGapCalculation(pending,asOf,gap,input);
   return {...stale,missingFactors:['R5_COLLECTION_STALE',R5_OFFICIAL_GAP],...(consumptionDisplay?{consumptionDisplay}:{})};
  }
  const result=calculateConsumptionR65(input.body,{asOfDate:asOf});
  if(result.updatedAt&&now-Date.parse(result.updatedAt)>120*86400000)return unavailable('R5_OBSERVATION_STALE');
  const domain=projectConsumptionR5Public(result,input.body);
  // A private partial score is not a publicly accepted READY score.
  if(result.status!=='READY')return {...domain,score:null,freshness:'STORED_MONTHLY_R65',sourceStoredAt:input.storedAt,sourceVersion:input.body.sourceVersion};
  if(domain.indicators.slice(0,13).some(row=>!row.availableAt))return unavailable('R5_STORAGE_INVALID');
  let consumptionBackcast=null;
  try{
   const {sourceVersion,...payload}=input.body;
   if(sourceVersion==='CONSUMPTION_R5:'+createHash('sha256').update(JSON.stringify(payload)).digest('hex'))
    consumptionBackcast=calculateConsumptionBackcast(input.body,{asOf,sourceStoredAt:input.storedAt,currentScore:domain.score});
  }catch{/* optional chart reconstruction must not block current READY */}
  return {...domain,freshness:'STORED_MONTHLY_R65',sourceStoredAt:input.storedAt,sourceVersion:input.body.sourceVersion,...(consumptionBackcast?{consumptionBackcast}:{})};
 }catch{return unavailable('R5_STORAGE_INVALID');}
}

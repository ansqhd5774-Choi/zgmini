// #2223: optional current-vintage reconstruction, never actual stored daily history.
import {calculateConsumptionR65,CONSUMPTION_R65} from './consumption-r65.mjs';
export const CONSUMPTION_BACKCAST_MODE='CURRENT_VINTAGE_RELEASE_DATE_NOT_PIT';
export const CONSUMPTION_BACKCAST_POLICY='CONSUMPTION_R65_DAILY_BACKCAST_V1';
const DAY=86400000;
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const validScore=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100;
export function consumptionBackcastStart(asOf){
 if(!validDay(asOf))return null;
 const d=new Date(asOf+'T00:00:00Z'),y=d.getUTCFullYear()-1,m=d.getUTCMonth();
 return new Date(Date.UTC(y,m,Math.min(d.getUTCDate(),new Date(Date.UTC(y,m+1,0)).getUTCDate()))).toISOString().slice(0,10);
}
// The unchanged R65 calculator filters release dates. Clip observation dates
// as well, and never infer the vintage of a revised historical observation.
export function calculateConsumptionBackcast(input,{asOf,sourceStoredAt,currentScore}={}){
 const start=consumptionBackcastStart(asOf);
 if(!start||!Number.isSafeInteger(sourceStoredAt)||sourceStoredAt<0||sourceStoredAt>Date.parse(asOf+'T23:59:59.999Z')||!validScore(currentScore)||!input?.series)return null;
 const releaseDays=new Set();
 for(const rows of Object.values(input.series)){
  if(!Array.isArray(rows))return null;
  for(const row of rows){
   if(!validDay(row?.observationDate)||!validDay(row?.availableDate)||row.availableDate<row.observationDate)return null;
   releaseDays.add(row.availableDate);
  }
 }
 const evaluate=date=>{
  const clipped={...input,series:Object.fromEntries(Object.entries(input.series).map(([id,rows])=>[id,rows.filter(r=>r.observationDate<=date&&r.availableDate<=date)]))};
  const result=calculateConsumptionR65(clipped,{asOfDate:date});
  return result.status==='READY'&&result.coverageWeight===100&&result.missingFactors.length===0&&validScore(result.score)?result.score:null;
 };
 // Require the same accepted input and the same current calculation.
 if(evaluate(asOf)!==currentScore)return null;
 const points=[];let value=null;
 for(let t=Date.parse(start);t<Date.parse(asOf);t+=DAY){
  const date=new Date(t).toISOString().slice(0,10);
  // Eligible input changes only on a release day; same inputs give same score.
  if(t===Date.parse(start)||releaseDays.has(date))value=evaluate(date);
  points.push({date,value,status:value===null?'PARTIAL':'READY'});
 }
 return {historyMode:CONSUMPTION_BACKCAST_MODE,policy:CONSUMPTION_BACKCAST_POLICY,lookAheadSafe:false,methodologyVersion:CONSUMPTION_R65,asOfDate:asOf,sourceStoredAt,points};
}

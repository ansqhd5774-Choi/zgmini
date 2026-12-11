// #2237: inspect persisted publication only; no network, replay or mutation.
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {verifiedGrowthBackcast,verifiedGrowthActualHistory,verifiedEconomicGrowthScore,growthHistoryStart} from '../../lib/economic-growth-stored-display-r4.mjs';
import {readyEconomicCalendarDisplayWindow} from '../../lib/economic-ready-calendar-display-r1.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
export function inspectStoredGrowthPublication(root){
 const db=new DatabaseSync(path.join(root,'storage','core.sqlite'),{readOnly:true});
 try{
  db.exec('BEGIN');
  const get=db.prepare("SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?");
  const row=get.get('current');
  if(!row)return {status:'CURRENT_MISSING',checks:[1],operationalWrites:0,providerCalls:0,d1Writes:0};
  const summarize=r=>{
   if(!r)return null;
   const body=JSON.parse(r.body),asOf=body.asOfDate,d=body.domains?.find(x=>x.id==='growth');
   if(!d)return {asOf,storedAt:r.stored_at,domainMissing:true};
   const back=verifiedGrowthBackcast(d,asOf),actual=verifiedGrowthActualHistory(d,asOf);
   const view=readyEconomicCalendarDisplayWindow(d,asOf,asOf,'1Y');
   const ready=back?.points.filter(x=>x.status==='READY')??[];
   const mismatches=(actual??[]).filter(p=>view?.points.find(x=>x.date===p.date)?.score!==p.score);
   const expectedDays=(Date.parse(asOf)-Date.parse(growthHistoryStart(asOf)))/86400000;
   const checks={score:verifiedEconomicGrowthScore(d,asOf)===d.score&&Number.isFinite(d.score),coverage:d.indicators?.length===24,reference:!!back&&back.points.length===expectedDays,actual:!!actual&&mismatches.length===0,display:!!view?.reconstructed&&view.points.length===expectedDays+1,periods:Object.values(view?.periods??{}).length===5&&Object.values(view?.periods??{}).every(Number.isFinite)};
   return {asOf,storedAt:r.stored_at,bodySha256:sha(r.body),score:d.score,methodology:d.methodologyVersion,status:d.status,coverage:d.indicators?.length??0,inputSnapshotId:d.inputSnapshotId??null,backcastPresent:!!d.growthBackcast,backcastVerified:!!back,backcastSha256:back?sha(JSON.stringify(back)):null,referenceDays:back?.points.length??0,readyDays:ready.length,uniqueReferenceScores:new Set(ready.map(x=>x.value)).size,actualPresent:!!d.growthActualHistory,actualDays:actual?.length??0,actualSha256:actual?sha(JSON.stringify(actual)):null,displayDays:view?.points.length??0,periods:view?.periods??null,actualPeriods:view?.actualPeriods??null,actualMismatches:mismatches.map(x=>x.date),checks,failed:Object.keys(checks).filter(k=>!checks[k])};
  };
  const current=summarize(row),daily=summarize(get.get(current.asOf));
  return {current,daily,currentDayBodyMatch:!!daily&&current.bodySha256===daily.bodySha256,status:current.failed?.length===0&&daily?.failed?.length===0&&current.bodySha256===daily.bodySha256?'VERIFIED':'NOT_VERIFIED',checks:[1],operationalWrites:0,providerCalls:0,d1Writes:0};
 }finally{db.close();}
}

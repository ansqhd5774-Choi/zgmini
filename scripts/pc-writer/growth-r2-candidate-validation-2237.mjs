// #2237 actual SQLite read-only candidate regression.
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {evaluateStoredGrowthAt,hashIdentity} from '../../lib/market-score/growth-r2-evaluation-r1.mjs';
import {calculateGrowthReference,selectGrowthReferenceRows,growthReferenceStart} from '../../lib/market-score/growth-r2-reference-history-r1.mjs';
import {verifiedGrowthBackcast,verifiedGrowthActualHistory,verifiedEconomicGrowthScore} from '../../lib/economic-growth-stored-display-r4.mjs';
import {attachGrowthDailyHistory} from '../../worker/growth-r2-daily-history.mjs';
import {calendarScoreDisplayWindow} from '../../lib/calendar-score-display-window-r1.mjs';
import {readyEconomicCalendarDisplayWindow} from '../../lib/economic-ready-calendar-display-r1.mjs';
export async function validateGrowthCandidate(root){
 const db=new DatabaseSync(path.join(root,'storage','core.sqlite'),{readOnly:true});
 try{
 db.exec('BEGIN');
 const raw=db.prepare("SELECT body FROM market_public_snapshots_v1 WHERE snapshot_key='current'").get(),body=JSON.parse(raw.body),asOf=body.asOfDate,d=body.domains.find(x=>x.id==='growth');
 const before=JSON.stringify({score:d.score,trend:d.trend,indicators:d.indicators,overall:body.overall});
 const map=x=>({candidateId:x.candidate_id,observationDate:x.observation_date,availableAt:x.available_at,pitEligible:x.pit_eligible===1,harmonizedValue:x.harmonized_value,sourceHash:x.source_hash,retrievedAt:x.retrieved_at,recordHash:x.record_hash});
 const cols="candidate_id,observation_date,available_at,pit_eligible,harmonized_value,source_hash,retrieved_at,record_hash";
 const rows=db.prepare("SELECT "+cols+" FROM growth_r2_feature_history_v1 WHERE pit_eligible=1 AND substr(available_at,1,10)<=? ORDER BY candidate_id,observation_date,available_at").all(asOf).map(map);
 const chart=db.prepare("SELECT "+cols+" FROM growth_r2_feature_history_v1 WHERE pit_eligible=0 AND feature_revision='GROWTH_R2_CHART_HISTORY_R1' ORDER BY candidate_id,observation_date,available_at").all().map(map);
 const current=evaluateStoredGrowthAt(rows,asOf);
 d.inputSnapshotId=await hashIdentity(current.identity);
 const b=calculateGrowthReference(rows,chart,{asOf,currentScore:d.score,inputSnapshotId:d.inputSnapshotId});
 d.growthBackcast=b;
 const history=db.prepare("SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key>=? AND snapshot_key<=? ORDER BY snapshot_key").all(growthReferenceStart(asOf),asOf).map(x=>({date:x.snapshot_key,body:JSON.parse(x.body),storedAt:x.stored_at}));
 attachGrowthDailyHistory(body,history);
 const back=verifiedGrowthBackcast(d,asOf),actual=verifiedGrowthActualHistory(d,asOf),view=readyEconomicCalendarDisplayWindow(d,asOf,asOf,'1Y'),selection=selectGrowthReferenceRows(rows,chart,asOf);
 const reordered=calculateGrowthReference([...rows].reverse(),[...chart].reverse(),{asOf,currentScore:d.score,inputSnapshotId:d.inputSnapshotId});
 const originalUnchanged=before===JSON.stringify({score:d.score,trend:d.trend,indicators:d.indicators,overall:body.overall});
 const actualMismatches=(actual??[]).filter(p=>view?.points.find(x=>x.date===p.date)?.score!==p.score);
 const directMismatches=[];if(back&&selection)for(const p of back.points){const direct=evaluateStoredGrowthAt(selection.filter(r=>r.observationDate<=p.date).map(r=>({...r,pitEligible:true,availableAt:asOf+'T12:00:00.000Z'})),asOf);if(direct.score!==p.value)directMismatches.push(p.date);}
 const checks={
 current:current.score===d.score&&current.coverage===24&&verifiedEconomicGrowthScore(d,asOf)===d.score&&d.indicators.every(f=>current.factors[f.id]?.score===f.score),
 immutable:originalUnchanged,
 reference:!!back,
 deterministic:!!b&&JSON.stringify(b)===JSON.stringify(reordered),
 actualPriority:!!actual&&actualMismatches.length===0,
 directParity:!!back&&directMismatches.length===0,
 display:!!view?.reconstructed&&view.points.length===back?.points.length+1,
 year:Number.isFinite(view?.periods?.year),
 rejectBadIdentity:verifiedGrowthBackcast({...d,growthBackcast:{...b,inputSnapshotId:'0'.repeat(64)}},asOf)===null,
 rejectBadActual:verifiedGrowthActualHistory({...d,growthActualHistory:{...d.growthActualHistory,points:[{date:asOf,value:d.score+1}]}},asOf)===null
 };
 return {asOf,score:d.score,currentScore:current.score,coverage:current.coverage,selectedRows:selection?.length??null,referenceDays:back?.points.length??0,readyDays:back?.points.filter(p=>p.status==='READY').length??0,actualDays:actual?.length??0,displayDays:view?.points.length??0,periods:view?.periods??null,actualPeriods:view?.actualPeriods??null,directMismatches,actualMismatches,checks,failed:Object.keys(checks).filter(k=>!checks[k]),operationalWrites:0,providerCalls:0,d1Writes:0};
 }finally{db.close();}
}

// #2237 read-only full G16 coverage audit, no source fetch or operational writes.
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {GROWTH_R2_FEATURE_IDS,GROWTH_R2_WEIGHTS} from '../../lib/market-score/growth-r2-contract.mjs';
import {verifiedEconomicGrowthScore,verifiedEconomicGrowthChart} from '../../lib/economic-growth-stored-display-r4.mjs';
import {readyEconomicCalendarDisplayWindow} from '../../lib/economic-ready-calendar-display-r1.mjs';
import {buildStoredGrowthR2Domain} from '../../lib/market-score/growth-r2-worker-domain-r1.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
export async function auditGrowthStoredHistory(root){
 const db=new DatabaseSync(path.join(root,'storage','core.sqlite'),{readOnly:true});
 try{
 db.exec('BEGIN');
 const tables=new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(x=>x.name));
 const result={tables:[...tables].filter(x=>x.startsWith('growth_r2_')),checks:[1],operationalWrites:0,providerCalls:0,d1Writes:0};
 const snap=db.prepare("SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key='current'").get();
 const body=JSON.parse(snap.body),asOf=body.asOfDate,d=body.domains.find(x=>x.id==='growth');
 const view=readyEconomicCalendarDisplayWindow(d,asOf,asOf);
 result.current={asOf,storedAt:snap.stored_at,bodySha256:hash(snap.body),score:d.score,status:d.status,methodology:d.methodologyVersion,verified:verifiedEconomicGrowthScore(d,asOf),trend:d.trend,displayPoints:view?.points,periods:view?.periods,indicators:d.indicators.map(x=>({id:x.id,source:x.source,observationDate:x.observationDate,availableAt:x.availableAt,score:x.score,status:x.status}))};
 const start=new Date(asOf+'T00:00:00Z');start.setUTCFullYear(start.getUTCFullYear()-1);
 const min=start.toISOString().slice(0,10);
 const snapshots=db.prepare("SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key>=? AND snapshot_key<=? ORDER BY snapshot_key").all(min,asOf);
 result.actualHistory=snapshots.map(x=>{const b=JSON.parse(x.body),g=b.domains?.find(y=>y.id==='growth');return {date:x.snapshot_key,storedAt:x.stored_at,asOf:b.asOfDate,score:verifiedEconomicGrowthScore(g,b.asOfDate),methodology:g?.methodologyVersion,sameDay:b.asOfDate===x.snapshot_key&&new Date(x.stored_at).toISOString().slice(0,10)===x.snapshot_key};});
 result.job=db.prepare("SELECT status,finished_at,lease_until FROM market_collection_jobs_v1 WHERE job='growth'").get()??null;
 if(!tables.has('growth_r2_feature_history_v1'))return {...result,historyStatus:'TABLE_MISSING'};
 const rows=db.prepare("SELECT candidate_id,observation_date,available_at,release_date,pit_eligible,provider,harmonized_value,source_hash,feature_revision,retrieved_at,record_hash FROM growth_r2_feature_history_v1 ORDER BY candidate_id,observation_date,available_at,record_hash").all();
 const map=x=>({candidateId:x.candidate_id,observationDate:x.observation_date,availableAt:x.available_at,releaseDate:x.release_date,pitEligible:x.pit_eligible===1,provider:x.provider,harmonizedValue:x.harmonized_value,sourceHash:x.source_hash,featureRevision:x.feature_revision,retrievedAt:x.retrieved_at,recordHash:x.record_hash});
 const data=rows.map(map),chart=data.filter(x=>!x.pitEligible&&x.featureRevision==='GROWTH_R2_CHART_HISTORY_R1'),forward=data.filter(x=>x.pitEligible&&x.availableAt.slice(0,10)<=asOf);
 result.coverage=GROWTH_R2_FEATURE_IDS.map(id=>{const h=forward.filter(x=>x.candidateId===id),c=chart.filter(x=>x.candidateId===id),last=h.at(-1);return {id,weight:GROWTH_R2_WEIGHTS[id],historyRows:h.length,historyMonths:new Set(h.map(x=>x.observationDate)).size,firstHistory:h[0]?.observationDate,lastHistory:last?.observationDate,lastAvailableAt:last?.availableAt,lastReleaseDate:last?.releaseDate,lastRetrievedAt:last?.retrievedAt,chartRows:c.length,chartMonths:new Set(c.map(x=>x.observationDate)).size,firstChart:c[0]?.observationDate,lastChart:c.at(-1)?.observationDate,chartReleaseEqualsRetrieval:c.filter(x=>x.releaseDate===x.retrievedAt?.slice(0,10)).length,chartAvailabilityEqualsRetrieval:c.filter(x=>x.availableAt===x.retrievedAt).length,forwardReleaseEqualsRetrieval:h.filter(x=>x.releaseDate===x.retrievedAt?.slice(0,10)).length,forwardFutureObservation:h.filter(x=>x.observationDate>x.availableAt.slice(0,10)).length,chartRevisionConflicts:[...new Set(c.map(x=>x.observationDate))].filter(day=>new Set(c.filter(x=>x.observationDate===day).map(x=>x.harmonizedValue)).size>1)};});
 result.totalRows=rows.length;result.chartRows=chart.length;result.forwardRows=forward.length;
 const replay=await buildStoredGrowthR2Domain(forward,{asOf,trendRows:chart});
 result.replay={status:replay.status,score:replay.score,coverage:replay.coverage,missingFactors:replay.missingFactors,staleFactors:replay.staleFactors,scoreMatches:Math.abs(replay.score-d.score)<1e-9,trend:replay.trend,trendMatches:JSON.stringify(replay.trend)===JSON.stringify(d.trend)};
 if(tables.has('growth_r2_provider_snapshots_v1'))result.providerEvidence=db.prepare("SELECT provider_group,COUNT(*) AS count,MIN(retrieved_at) AS first,MAX(retrieved_at) AS last FROM growth_r2_provider_snapshots_v1 GROUP BY provider_group ORDER BY provider_group").all();
 return result;
 }finally{db.close();}
}

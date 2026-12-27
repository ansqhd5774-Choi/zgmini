import {Rev7D1Store} from './korea-rev7-d1.mjs';
import {calculateRev7,REV7_VERSION} from './korea-rev7-engine.mjs';
import {KONEX_PROFILE_VERSION} from './korea-konex-profile.mjs';
import {NATIONAL_VERSION} from './korea-national-market.mjs';

const finite=x=>typeof x==='number'&&Number.isFinite(x);

export function buildHistoricalSnapshotRecords(result,calculatedAt=new Date().toISOString()){
  if(![REV7_VERSION,'kr-fg-kofia-r7-1.0.0'].includes(result?.methodologyVersion))throw Error('REV7_VERSION_MISMATCH');
  return (result.history??[]).filter(point=>finite(point?.composite)).map(point=>({
    date:point.date,
    methodologyVersion:result.methodologyVersion,
    factorsJson:JSON.stringify(point.factors),
    compositeJson:JSON.stringify({
      id:result.id,score:point.composite,status:point.status,
      observationDate:point.date,weights:result.weights,
    }),
    historyMode:result.historyMode,
    pointInTimeVerified:result.pointInTimeVerified?1:0,
    sourceObservedAt:point.date,
    calculatedAt,
  }));
}

export async function populateHistoricalSnapshots(env,context={}){
  if(!env?.DB?.prepare||!env?.DB?.batch)throw Error('INVALID_D1_CONFIGURATION');
  const store=context.store??new Rev7D1Store(env.DB);
  const calculate=context.calculate??calculateRev7;
  const progress=await store.getBackfillProgress();
  if(progress?.status!=='COMPLETE'||Number(progress?.successfulTradingDates)<1030)
    throw Error('REV7_BACKFILL_NOT_COMPLETE');

  const history=await store.getHistory(1030);
  const result=calculate(history);
  const latest=await store.getLatestSnapshot();
  if(!latest||latest.methodologyVersion!==REV7_VERSION||latest.date!==result.observationDate||
     !finite(latest?.composite?.score)||!finite(result.score)||
     Math.abs(latest.composite.score-result.score)>1e-9)
    throw Error('REV7_LATEST_SNAPSHOT_MISMATCH');

  const records=buildHistoricalSnapshotRecords(result,context.calculatedAt??new Date().toISOString());
  let inserted=0,attempted=0;
  for(let offset=0;offset<records.length;offset+=40){
    const chunk=records.slice(offset,offset+40);
    const statements=chunk.map(row=>env.DB.prepare(`INSERT OR IGNORE INTO kfg_rev7_snapshots
      (date,methodology_version,factors_json,composite_json,history_mode,point_in_time_verified,source_observed_at,calculated_at)
      VALUES (?,?,?,?,?,?,?,?)`).bind(
        row.date,row.methodologyVersion,row.factorsJson,row.compositeJson,row.historyMode,
        row.pointInTimeVerified,row.sourceObservedAt,row.calculatedAt
      ));
    const results=await env.DB.batch(statements);
    attempted+=chunk.length;
    inserted+=results.reduce((sum,item)=>sum+Number(item?.meta?.changes??0),0);
  }
  const countRow=await env.DB.prepare(`SELECT COUNT(*) AS count,MIN(date) AS oldest,MAX(date) AS latest
    FROM kfg_rev7_snapshots WHERE methodology_version=?`).bind(REV7_VERSION).first();
  return {
    methodologyVersion:REV7_VERSION,status:'COMPLETE',
    readyDates:records.length,attempted,inserted,
    persistedCount:Number(countRow?.count??0),oldest:countRow?.oldest??null,latest:countRow?.latest??null,
    providerRequests:0,krxRequests:0,bokRequests:0,
    researchOnly:true,productionEligible:false,
  };
}

/** Pure display projection. Caller must retain existing publication authorization. */
export function buildMarketDisplayProjection(result){
 if(![REV7_VERSION,'kr-fg-kofia-r7-1.0.0',NATIONAL_VERSION].includes(result?.methodologyVersion))throw Error('REV7_VERSION_MISMATCH');
 const markets={};
 const valid=x=>finite(x)&&x>=0&&x<=100;
 for(const market of ['KOSPI','KOSDAQ',...(result.markets?.KONEX?['KONEX']:[])]){
  const source=result.markets?.[market];
  const cutoff=result.methodologyVersion===NATIONAL_VERSION?source?.observationDate:result.observationDate;
  const history=(source?.history??[]).filter(p=>/^\d{8}$/.test(p.date)&&p.date<=cutoff).slice(-270).map(p=>({date:p.date,score:p.status==='READY'&&valid(p.composite)?p.composite:null}));
  const latest=history.at(-1);
  const ready=source?.status==='READY'&&latest?.date===cutoff&&valid(latest.score)&&latest.score===source.score;
  const konexEligible=market==='KONEX'&&ready&&source.methodologyVersion===KONEX_PROFILE_VERSION&&source.productionEligible===true&&source.minimumWeightCoverage===.5&&source.liquidityMethod==='TRADED_VALUE_TO_MARKET_CAP'&&history.filter(p=>valid(p.score)).length>=250;
  const displayReady=ready&&(market!=='KONEX'||konexEligible);
  markets[market]={market,status:displayReady?'READY':'UNAVAILABLE',score:displayReady?latest.score:null,observationDate:displayReady?latest.date:null,changePoints:displayReady&&finite(source.changePoints)?source.changePoints:null,history:market==='KONEX'&&!konexEligible?[]:history,methodologyVersion:source?.methodologyVersion??null,...(market==='KONEX'?{coverage:source.coverage,sourceAttribution:source.sourceAttribution}:{}),researchOnly:!konexEligible,productionEligible:konexEligible};
 }
 return markets;
}

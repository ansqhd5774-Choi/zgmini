import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {readGrowthR2VerifiedBfsForwardMonth} from '../../lib/market-score/growth-r2-bfs-forward-proof.mjs';
import {readGrowthR2ChartHistory,normalizeGrowthR2StoreRow} from '../../lib/market-score/growth-r2-d1-store-r1.mjs';
import {GROWTH_R2_FEATURE_IDS} from '../../lib/market-score/growth-r2-contract.mjs';

export async function inspectCensusGrowthHistoryProof(base){
 const home=path.basename(base)==='pc-writer'?base:path.join(base,'pc-writer');
 const file=path.join(home,'storage','core.sqlite');
 const st=fs.lstatSync(file);
 if(!st.isFile()||st.isSymbolicLink())throw Error('CORE_DB_NOT_REGULAR_FILE');
 const db=new DatabaseSync(file,{readOnly:true});
 try{
  db.exec('PRAGMA query_only=ON');
  const readonly={
   prepare(sql){const statement=db.prepare(sql);return {
    async all(...values){return {results:statement.all(...values)}},
    async first(...values){return statement.get(...values)??null},
    bind(...values){return {
     async all(){return {results:statement.all(...values)}},
     async first(){return statement.get(...values)??null},
     async run(){throw Error('READ_ONLY_SQL_MUTATION_BLOCKED')}
    }}
   }}
  };
  const now=Date.now(),asOf=new Date(now).toISOString().slice(0,10);
  const forward=await readGrowthR2VerifiedBfsForwardMonth(readonly,{asOf});
  const allChart=await readGrowthR2ChartHistory(readonly,{initializeSchema:false});
  const chart=allChart.filter(r=>['G060','G061','G062'].includes(r.candidateId)&&r.provider==='Census BFS Monthly CSV');
  const growthJobRow=db.prepare("SELECT job,finished_at,status FROM market_collection_jobs_v1 WHERE job='growth'").get()??null;
  const growthJob=growthJobRow?{job:growthJobRow.job,finishedAt:growthJobRow.finished_at,status:growthJobRow.status}:null;
  const target=new Date(Date.UTC(Number(asOf.slice(0,4)),Number(asOf.slice(5,7))-1-2,1)).toISOString().slice(0,10);
  const requiredStart=new Date(Date.UTC(Number(asOf.slice(0,4)),Number(asOf.slice(5,7))-1-15,1)).toISOString().slice(0,10);
  const coverage=GROWTH_R2_FEATURE_IDS.map(id=>{
   const rows=allChart.filter(r=>r.candidateId===id);
   return {id,rowCount:rows.length,earliest:rows.reduce((v,r)=>!v||r.observationDate<v?r.observationDate:v,null),
    latest:rows.reduce((v,r)=>!v||r.observationDate>v?r.observationDate:v,null)};
  });
  const missingFeatureIds=coverage.filter(x=>(x.latest??'')<target||(x.earliest??'9999-12-31')>requiredStart).map(x=>x.id);
  const ids=['G060','G061','G062'];
  const perId=[];
  for(const id of ids){
   const rows=chart.filter(r=>r.candidateId===id);
   const sorted=[...rows].sort((a,b)=>a.observationDate.localeCompare(b.observationDate));
   let invalidRecordHashes=0,invalidSourceHashes=0;
   for(const row of rows){
    const {recordHash,...rest}=row;
    try{const normalized=await normalizeGrowthR2StoreRow(rest);if(normalized.recordHash!==recordHash)invalidRecordHashes++;}
    catch{invalidRecordHashes++;}
    if(!/^[a-f0-9]{64}$/.test(row.sourceHash??''))invalidSourceHashes++;
   }
   perId.push({
    id,rowCount:rows.length,firstMonth:sorted[0]?.observationDate??null,
    latestMonth:sorted.at(-1)?.observationDate??null,
    hasForwardMonth:!!forward.latestMonth&&rows.some(r=>r.observationDate===forward.latestMonth),
    allRecordHashesValid:invalidRecordHashes===0,invalidRecordHashes,
    allSourceHashesValid:invalidSourceHashes===0,invalidSourceHashes
   });
  }
  const sufficientRows=perId.every(x=>x.rowCount>=16);
  const forwardMonthAligned=perId.every(x=>x.hasForwardMonth);
  const hashesValid=perId.every(x=>x.allRecordHashesValid&&x.allSourceHashesValid);
  const forwardVerified=forward.status==='VERIFIED_STORED_FORWARD';
  return {
   schema:'ZGMINI_CENSUS_GROWTH_HISTORY_READONLY_V1',
   status:'READ_COMPLETE',databaseReadOnly:true,providerRequests:0,
   observedAt:new Date(now).toISOString(),asOf,
   forwardProof:{status:forward.status,latestMonth:forward.latestMonth??null},
   chart:{provider:'Census BFS Monthly CSV',candidateIds:ids,totalRows:chart.length,perId},
   allGrowthChartCoverage:{requiredFeatureCount:GROWTH_R2_FEATURE_IDS.length,target,requiredStart,coverage,missingFeatureIds},
   growthJob,
   workerBranch:{
    wouldUseBfsSingleGetPath:missingFeatureIds.length===0&&forward.status==='VERIFIED_STORED_FORWARD'&&perId.some(x=>(x.latestMonth??'')<forward.latestMonth),
    wouldUseFullGrowthChartCollector:missingFeatureIds.length>0
   },
   proofConditions:{
    forwardMonthVerified:forwardVerified,
    atLeast16RowsEach:sufficientRows,
    latestForwardMonthPresentInEachSeries:forwardMonthAligned,
    allSourceHashesValid:hashesValid,
    allRecordHashesValid:hashesValid,
    wouldAddFunctionalGrowthHistoryRole:forwardVerified&&sufficientRows&&forwardMonthAligned&&hashesValid
   }
  };
 }finally{db.close();}
}

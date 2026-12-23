// #2490 M4: saved-input validation only. No network, writes or publication.
// These are current-vintage reconstructions, not point-in-time backtests.
import {scoreTicCore8} from '../../lib/market-score/fund-flow-core8-tic.mjs';
import {buildCore8} from '../../lib/market-score/fund-flow-core8-r1.mjs';
import {validMarketInput} from '../../worker/market-input-validation.mjs';

const dateOk=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)
 &&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const factorIds=['C6_TIC_TOTAL_FLOW','C7_TIC_MFH'];
export function evaluateCore8TicStressWindows(batch,{throughDate}={}){
 if(!dateOk(throughDate)||!validMarketInput('fundFlowCore8Tic',batch))throw Error('CORE8_TIC_BACKTEST_CONTEXT');
 const windows=[
  ['COVID_2020','2020-01-01','2020-06-30'],
  ['TIGHTENING_2022','2022-01-01','2022-12-31'],
  ['SVB_2023','2023-01-01','2023-06-30'],
  ['QT_END_2025_2026','2025-12-01',throughDate],
 ];
 const reports=windows.map(([id,start,end])=>{
  end=end>throughDate?throughDate:end;
  const evaluations=[];
  for(let t=Date.parse(start);t<=Date.parse(end);){
   const month=new Date(t),next=Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,1);
   const asOf=new Date(Math.min(next-86400000,Date.parse(end))).toISOString().slice(0,10);
   const inputs=scoreTicCore8(batch,{asOf});
   const core=buildCore8(inputs,{asOf,mode:'core'}),phase1=buildCore8(inputs,{asOf,mode:'phase1'});
   const rows=factorIds.map(id=>core.rows[id]);
   const ready=rows.every(r=>Number.isFinite(r.score)&&r.raw_value!==null&&r.unit==='USD_M'&&r.observation_date<=asOf);
   let sourceAmountsMatch=false;
   if(ready){
    const lookup=(id,date)=>batch.series[id].find(r=>r.observationDate===date)?.value;
    sourceAmountsMatch=rows[0].raw_value===lookup('FORLTEQTYPOS99996',rows[0].observation_date)
     &&rows[1].raw_value===lookup('FORTREASPOS99990',rows[1].observation_date)+lookup('FORTREASPOS99991',rows[1].observation_date);
   }
   const weightSum=rows.reduce((sum,r)=>sum+r.weight_effective,0);
   evaluations.push({ready,sourceAmountsMatch,weightSumValid:weightSum===0||Math.abs(weightSum-1)<1e-12,
    phase1Excluded:factorIds.every(id=>phase1.rows[id].weight_effective===0),
    stale:rows.filter(r=>r.is_stale).length,asOf});
   t=next;
  }
  const verified=evaluations.length>0&&evaluations.every(p=>p.ready&&p.sourceAmountsMatch&&p.weightSumValid&&p.phase1Excluded);
  return {id,start,end,status:verified?'TIC_COMPONENTS_VERIFIED':'INPUTS_INSUFFICIENT',
   evaluations:evaluations.length,verifiedEvaluations:evaluations.filter(p=>p.ready&&p.sourceAmountsMatch).length,
   firstAsOf:evaluations[0]?.asOf??null,lastAsOf:evaluations.at(-1)?.asOf??null,
   sourceAmountsMatch:evaluations.length>0&&evaluations.every(p=>p.sourceAmountsMatch),
   ticOnlyWeightsValid:evaluations.every(p=>p.weightSumValid),phase1TicExcluded:evaluations.every(p=>p.phase1Excluded),
   staleComponentEvaluations:evaluations.reduce((sum,p)=>sum+p.stale,0)};
 });
 return {status:reports.every(r=>r.status==='TIC_COMPONENTS_VERIFIED')?'TIC_COMPONENTS_VERIFIED':'PARTIAL',
  scope:'TIC_COMPONENTS_ONLY',historyMode:'CURRENT_VINTAGE_NOT_PIT',methodologyVersion:batch.method,
  throughDate,unit:batch.unit,reports,fullCore8BacktestComplete:false,publicationAllowed:false,
  remainingFactors:['C1_NET_LIQ','C2_RETAIL_MMF','C3_BANK_DEPOSITS','C4_FUND_NET_FLOW','C5_INDEX_NONINDEX_OUTFLOW','C8_SHORT_FUNDING'],
  releaseDatesVerified:false};
}

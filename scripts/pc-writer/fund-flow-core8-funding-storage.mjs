import {scoreTicCore8} from '../../lib/market-score/fund-flow-core8-tic.mjs';
import {scoreSecCore8,scoreSecUsdCore8} from '../../lib/market-score/fund-flow-core8-sec-score.mjs';
import {inspectCore8SavedInputs} from './fund-flow-core8-storage.mjs';
import {buildSavedLiquidityCore8} from '../../lib/market-score/fund-flow-core8-r1.mjs';
import {parseCore8Sofr,parseCore8Srf,parseCore8Ofr} from '../../lib/market-score/fund-flow-core8-parsers.mjs';
import {deriveSofrPressure,buildFundingCore8,scoreCore8Funding} from '../../lib/market-score/fund-flow-core8-funding.mjs';
export const SEC_CORE8_APPROVED_WEIGHTS=Object.freeze({C4_FUND_NET_FLOW:Object.freeze([0.5,0.5]),C5_INDEX_NONINDEX_OUTFLOW:Object.freeze([0.5,0.5])});
export const FUNDING_BATCH='fundFlowCore8Funding';
export const FUNDING_IDS=Object.freeze(['SOFR','SRF','REPO-DVP_OV_LE30-P','REPO-DVP_OV_G30-P']);
// OFR retired LE30 after 2025-08-13; both replacement legs are required.
export function spliceOfrTenors(legacy,b27,b830){
 const cutoff='2025-08-13';
 const other=new Map(b830.map(r=>[r.observationDate,r.value]));
 const joined=b27.filter(r=>r.observationDate>cutoff&&Number.isFinite(other.get(r.observationDate))).map(r=>({observationDate:r.observationDate,value:r.value+other.get(r.observationDate)}));
 if(!joined.length||joined.some(r=>!Number.isFinite(r.value)||r.value<0))throw Error('CORE8_OFR_SPLIT_MISSING');
 return [...legacy.filter(r=>r.observationDate<=cutoff),...joined].sort((a,b)=>a.observationDate.localeCompare(b.observationDate));
}
export async function saveFundingBatch(store,payloads,{now,expectedSessions}){
 const asOf=new Date(now).toISOString().slice(0,10);
 const series={SOFR:parseCore8Sofr(payloads.SOFR,asOf),SRF:parseCore8Srf(payloads.SRF,asOf,{sourceUnit:'USD',expectedSessions})};
 for(const id of FUNDING_IDS.slice(2))series[id]=parseCore8Ofr(payloads[id],asOf);
 const previous=await store.readInput(FUNDING_BATCH);
 if(payloads['REPO-DVP_OV_B27-P']!==undefined||payloads['REPO-DVP_OV_B830-P']!==undefined){
  const b27=parseCore8Ofr(payloads['REPO-DVP_OV_B27-P'],asOf),b830=parseCore8Ofr(payloads['REPO-DVP_OV_B830-P'],asOf);
  series[FUNDING_IDS[2]]=spliceOfrTenors(series[FUNDING_IDS[2]],b27,b830);
  series['REPO-DVP_OV_B27-P']=b27;series['REPO-DVP_OV_B830-P']=b830;
 }
 for(const id of FUNDING_IDS){
  const last=previous?.body?.series?.[id]?.at(-1)?.observationDate;
  if(last&&series[id].at(-1).observationDate<last)throw Error('CORE8_FUNDING_REGRESSION');
 }
 await store.writeInput(FUNDING_BATCH,{method:'FUND_FLOW_CORE8_R1',series},now);
 return {status:'STORED'};
}
async function readFundingComponents(store,options){
 const batch=await store.readInput(FUNDING_BATCH);
 const macro=await store.readInput('macro');
 const s=batch?.body?.series??{};
 const components={...deriveSofrPressure(s.SOFR,macro?.body?.series?.IORB,{asOf:options.asOf.slice(0,10)}),srf:s.SRF,ofrLe30:s[FUNDING_IDS[2]],ofrG30:s[FUNDING_IDS[3]]};
 return components;
}

export async function readFundingScore(store,inputs,options){
 return buildFundingCore8(inputs,await readFundingComponents(store,options),options);
}
// Only the verified official workbook family and complete normalized ratio rows qualify.
export function restoreSecRatioMetadata(summary,rows){
 if(summary?.status!=='READY_CURRENT_VINTAGE_RAW'||summary.unit!=null)return summary;
 if(!/^https:\/\/www\.sec\.gov\/files\/im-investment-registered-fund-statistics-xlsx-202606\.xlsx$/.test(summary.sourceUrl??''))return summary;
 if(!Array.isArray(rows)||rows.length!==87||new Set(rows.map(r=>r.observationDate)).size!==87||!rows.every(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.observationDate)&&[r.allNetRatio,r.indexNetRatio,r.nonIndexNetRatio,r.allOutflowRatio,r.value].every(Number.isFinite)&&r.value===r.allNetRatio))return summary;
 return {...summary,unit:'PERCENT_OF_LAGGED_NET_ASSETS'};
}
export async function readSavedCore8Score(store,options){
 const saved=await inspectCore8SavedInputs(store);
 const funding=scoreCore8Funding(await readFundingComponents(store,options),options);
 // Stored SEC rows already use the ratio field names expected by secCore8Components.
 // Prefer verified USD amounts; otherwise retain Table 3.2 with its original ratio unit.
 const summary=restoreSecRatioMetadata(saved.secSummary,saved.secRows);
 const sec=summary?.status==='READY_CURRENT_VINTAGE_RAW'&&summary.unit==='PERCENT_OF_LAGGED_NET_ASSETS'
  ?scoreSecCore8(saved.secRows,{weights:SEC_CORE8_APPROVED_WEIGHTS,asOf:options.asOf.slice(0,10),sourceUrl:summary.sourceUrl??null,releaseDate:summary.sourceReleaseDate??null}):{};
 const usd=await store.readInput('fundFlowCore8SecUsd');
 const c4=scoreSecUsdCore8(usd?.body,{asOf:options.asOf.slice(0,10)});
 const tic=await store.readInput('fundFlowCore8Tic');
 const ticInputs=scoreTicCore8(tic?.body,{asOf:options.asOf.slice(0,10)});
 return buildSavedLiquidityCore8(saved.series,{...options,inputs:{...ticInputs,C4_FUND_NET_FLOW:c4.raw_value!=null?c4:(sec.C4_FUND_NET_FLOW??{}),C5_INDEX_NONINDEX_OUTFLOW:sec.C5_INDEX_NONINDEX_OUTFLOW??{},C8_SHORT_FUNDING:funding}});
}

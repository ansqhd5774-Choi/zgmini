import {scoreTicCore8} from '../../lib/market-score/fund-flow-core8-tic.mjs';
import {scoreSecCore8,scoreSecUsdCore8} from '../../lib/market-score/fund-flow-core8-sec-score.mjs';
import {inspectCore8SavedInputs} from './fund-flow-core8-storage.mjs';
import {buildSavedLiquidityCore8} from '../../lib/market-score/fund-flow-core8-r1.mjs';
import {parseCore8Sofr,parseCore8Srf,parseCore8Ofr} from '../../lib/market-score/fund-flow-core8-parsers.mjs';
import {deriveSofrPressure,buildFundingCore8,scoreCore8Funding} from '../../lib/market-score/fund-flow-core8-funding.mjs';
export const FUNDING_BATCH='fundFlowCore8Funding';
export const FUNDING_IDS=Object.freeze(['SOFR','SRF','REPO-DVP_OV_LE30-P','REPO-DVP_OV_G30-P']);
export async function saveFundingBatch(store,payloads,{now,expectedSessions}){
 const asOf=new Date(now).toISOString().slice(0,10);
 const series={SOFR:parseCore8Sofr(payloads.SOFR,asOf),SRF:parseCore8Srf(payloads.SRF,asOf,{sourceUnit:'USD',expectedSessions})};
 for(const id of FUNDING_IDS.slice(2))series[id]=parseCore8Ofr(payloads[id],asOf);
 const previous=await store.readInput(FUNDING_BATCH);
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
export async function readSavedCore8Score(store,options){
 const saved=await inspectCore8SavedInputs(store);
 const funding=scoreCore8Funding(await readFundingComponents(store,options),options);
 // Stored SEC rows already use the ratio field names expected by secCore8Components.
 // Prefer verified USD amounts; otherwise retain Table 3.2 with its original ratio unit.
 const summary=saved.secSummary;
 const sec=summary?.status==='READY_CURRENT_VINTAGE_RAW'&&summary.unit==='PERCENT_OF_LAGGED_NET_ASSETS'
  ?scoreSecCore8(saved.secRows,{asOf:options.asOf.slice(0,10),sourceUrl:summary.sourceUrl??null,releaseDate:summary.sourceReleaseDate??null}):{};
 const usd=await store.readInput('fundFlowCore8SecUsd');
 const c4=scoreSecUsdCore8(usd?.body,{asOf:options.asOf.slice(0,10)});
 const tic=await store.readInput('fundFlowCore8Tic');
 const ticInputs=scoreTicCore8(tic?.body,{asOf:options.asOf.slice(0,10)});
 return buildSavedLiquidityCore8(saved.series,{...options,inputs:{...ticInputs,C4_FUND_NET_FLOW:c4.raw_value!=null?c4:(sec.C4_FUND_NET_FLOW??{}),C5_INDEX_NONINDEX_OUTFLOW:sec.C5_INDEX_NONINDEX_OUTFLOW??{},C8_SHORT_FUNDING:funding}});
}

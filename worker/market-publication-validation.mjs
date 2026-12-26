import {buildCompositeMarketScoreV2} from '../lib/market-score/composite-model-v2.mjs';
import {DOMAIN_WEIGHTS,COMPOSITE_MODEL_VERSION} from '../lib/market-score/composite-model-r1.mjs';
import {MARKETPARQUET_REMOVED_CODE} from '../lib/marketparquet-retirement.mjs';
import {maskRetiredMarketPublicSnapshot} from './market-retired-public-snapshot-mask.mjs';
import {verifiedEconomicInflationScore,verifiedEconomicInflationChart} from '../lib/economic-inflation-stored-display-r4.mjs';

import {verifiedConsumptionGapDisplay,verifiedEconomicConsumptionScore} from '../lib/economic-consumption-stored-display-r4.mjs';

const score=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100;
const emptyList=value=>Array.isArray(value)&&value.length===0;
const exactList=(value,wanted)=>Array.isArray(value)&&
 value.length===wanted.length&&value.every((item,index)=>item===wanted[index]);
const retiredBreadthFields=new Set(['id','name','weight','score','status','state',
 'interpretation','trend','indicators','freshness','updatedAt','methodologyVersion',
 'asOfDate','observationDate','missingFactors']);

// Do not require the retired breadth provider to return a score before updating
// independently validated domains. This is *not* a general partial-publish gate:
// a single extra incomplete domain, a stale provider score, or a reweighted
// composite still fails the same publication assertion.
export function isRetiredBreadthPartialMarket(body){
 if(body?.status!=='SUCCESS'||body?.modelVersion!==COMPOSITE_MODEL_VERSION||
  !/^\d{4}-\d{2}-\d{2}$/.test(body?.asOfDate??''))return false;
 if(body.overall?.status!=='PARTIAL'||body.overall.score!==null||
  body.overall.state!==MARKETPARQUET_REMOVED_CODE||!emptyList(body.overall.trend))return false;
 const domains=body.domains;
 if(!Array.isArray(domains)||domains.length!==DOMAIN_WEIGHTS.length)return false;
 for(const spec of DOMAIN_WEIGHTS){
  const matches=domains.filter(domain=>domain?.id===spec.id&&domain.weight===spec.weight);
  if(matches.length!==1)return false;
  const domain=matches[0];
  if(spec.id==='breadth'){
   if(domain.status!=='UNAVAILABLE'||domain.score!==null||
    domain.state!==MARKETPARQUET_REMOVED_CODE||
    !emptyList(domain.indicators)||!emptyList(domain.trend)||!emptyList(domain.missingFactors)||
    domain.methodologyVersion!==null||domain.asOfDate!==null||domain.observationDate!==null||
    Object.keys(domain).some(key=>!retiredBreadthFields.has(key)))return false;
  }else if(domain.status!=='READY'||!score(domain.score))return false;
 }
 const quality=body.dataQuality;
 if(quality?.totalDomains!==DOMAIN_WEIGHTS.length||
  quality.readyDomains!==DOMAIN_WEIGHTS.length-1||
  quality.coverageWeight!==DOMAIN_WEIGHTS.filter(spec=>spec.id!=='breadth')
   .reduce((sum,spec)=>sum+spec.weight,0)||
  quality.overallComputable!==false||quality.reweighted!==false||
  !exactList(quality.missingDomains,['breadth'])||!emptyList(quality.partialDomains))return false;
 // The reader's existing rights mask must not have to redact or discard
 // anything in this already-publication-safe payload.
 return maskRetiredMarketPublicSnapshot(body)===body;
}

// Reuse the existing 11/12 publication pattern for this independently
// established structural gap only. All 12 weights and the numeric composite
// acceptance branch remain unchanged. No new database key or write path.
export function isOfficialConsumptionGapPartialMarket(body){
 if(body?.status!=='SUCCESS'||body.modelVersion!==COMPOSITE_MODEL_VERSION||
   !/^\d{4}-\d{2}-\d{2}$/.test(body.asOfDate??'')||
   body.overall?.status!=='PARTIAL'||body.overall.score!==null||
   body.overall.state!==null||!emptyList(body.overall.trend))return false;
 if(!Array.isArray(body.domains)||body.domains.length!==DOMAIN_WEIGHTS.length)return false;
 for(const spec of DOMAIN_WEIGHTS){
  const matches=body.domains.filter(d=>d?.id===spec.id&&d.weight===spec.weight);
  if(matches.length!==1)return false;
  const d=matches[0];
  if(spec.id==='consumption'){
   if(d.status!=='PARTIAL'||d.score!==null||d.state!==null||d.methodologyVersion!=='CONSUMPTION_R5'||
      d.updatedAt!==null||d.freshness!==null||d.asOfDate!==body.asOfDate||
      !emptyList(d.indicators)||!emptyList(d.trend)||
      !exactList(d.missingFactors,['R5_COLLECTION_STALE','R5_OFFICIAL_2025_10_YOY_GAP'])||
      (Object.hasOwn(d,'consumptionDisplay')&&!verifiedConsumptionGapDisplay(d,body.asOfDate)))return false;
  }else if(d.status!=='READY'||!score(d.score))return false;
 }
 const inflation=body.domains.find(d=>d.id==='inflation');
 if(inflation.methodologyVersion!=='CM_INFLATION_30_V2'||inflation.asOfDate!==body.asOfDate||
   verifiedEconomicInflationScore(inflation,body.asOfDate)!==inflation.score||
   !verifiedEconomicInflationChart(inflation,body.asOfDate,inflation.score).length)return false;
 const quality=body.dataQuality;
 if(quality?.totalDomains!==12||quality.readyDomains!==11||
    quality.coverageWeight!==DOMAIN_WEIGHTS.filter(d=>d.id!=='consumption').reduce((s,d)=>s+d.weight,0)||
    quality.overallComputable!==false||quality.reweighted!==false||
    !emptyList(quality.missingDomains)||!exactList(quality.partialDomains,['consumption']))return false;
 return maskRetiredMarketPublicSnapshot(body)===body;
}

// Diagnostic metadata is derived only from fixed contract identifiers, never score values.
function marketValidationFailure(code,branch,body){
 const domains=Array.isArray(body?.domains)?body.domains:[];
 const issues=DOMAIN_WEIGHTS.flatMap(spec=>{
  const matches=domains.filter(x=>x?.id===spec.id);
  if(matches.length!==1)return [{id:spec.id,reason:matches.length?'DUPLICATE_DOMAIN':'DOMAIN_MISSING'}];
  const domain=matches[0];
  return domain.status!=='READY'?[{id:spec.id,reason:'NOT_READY'}]:!score(domain.score)?[{id:spec.id,reason:'INVALID_SCORE'}]:[];
 });
 const error=Error(code);
 error.marketValidation={branch,domainCount:domains.length,overallReady:body?.overall?.status==='READY'&&score(body.overall.score),issues};
 throw error;
}
export function assertCompleteMarket(body){
 if(body?.status!=='SUCCESS'||!Array.isArray(body.domains)||
  body.domains.length!==DOMAIN_WEIGHTS.length)marketValidationFailure('MARKET_REQUIRED_SCORE_MISSING','ENVELOPE',body);
 const full=body.overall?.status==='READY'&&score(body.overall.score)&&
  DOMAIN_WEIGHTS.every(spec=>body.domains.filter(x=>
   x?.id===spec.id&&x.status==='READY'&&score(x.score)).length===1);
 const consumption=body.domains.find(x=>x?.id==='consumption');
 if(consumption?.methodologyVersion==='CONSUMPTION_R65'&&consumption.status==='READY'&&verifiedEconomicConsumptionScore(consumption,body.asOfDate)!==consumption.score)marketValidationFailure('MARKET_REQUIRED_SCORE_MISSING','CONSUMPTION_R65_INVALID',body);
 if(body.modelVersion==='CM-V2'){
  const v=buildCompositeMarketScoreV2(body.domains,{updatedAt:body.updatedAt});
  const same=(a,b)=>a===b||(score(a)&&score(b)&&Math.abs(a-b)<1e-9);
  if(!DOMAIN_WEIGHTS.every(spec=>body.domains.filter(d=>d?.id===spec.id&&d.weight===spec.weight).length===1)||
     !score(v.overall.score)||body.overall?.status!=='READY'||
     !same(v.overall.score,body.overall.score)||!same(v.lead.score,body.lead?.score)||!same(v.lag.score,body.lag?.score)||
     !Array.isArray(body.overall.trend)||!body.overall.trend.some(p=>score(p?.value))||
     maskRetiredMarketPublicSnapshot(body)!==body)
    marketValidationFailure('MARKET_REQUIRED_SCORE_MISSING','CM_V2_CONTRACT',body);
  return;
 }
 if(full){
  if(!Array.isArray(body.overall.trend)||
   !body.overall.trend.some(p=>score(p?.value??p?.score)))marketValidationFailure('MARKET_REQUIRED_TREND_MISSING','TREND',body);
  if(maskRetiredMarketPublicSnapshot(body)!==body)marketValidationFailure('MARKET_REQUIRED_SCORE_MISSING','RIGHTS_MASK',body);
  return;
 }
 if(isRetiredBreadthPartialMarket(body))return;
 if(isOfficialConsumptionGapPartialMarket(body))return;
 marketValidationFailure('MARKET_REQUIRED_SCORE_MISSING','FULL_AND_RETIRED_PARTIAL_REJECTED',body);
}

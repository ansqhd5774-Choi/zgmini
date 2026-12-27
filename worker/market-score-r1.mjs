import {createProgressiveComputationCache} from './market-score-computation-cache.mjs';
import {verifiedGrowthBackcast} from '../lib/economic-growth-stored-display-r4.mjs';
import {verifiedInflationBackcast} from '../lib/economic-inflation-stored-display-r4.mjs';
import {buildCompositeMarketScoreV2} from "../lib/market-score/composite-model-v2.mjs";
import {MARKETPARQUET_REMOVED_CODE} from "../lib/marketparquet-retirement.mjs";
import {buildLegacyMarketInflationDomain} from "../lib/market-score/inflation-legacy-public-domain.mjs";
import {buildCmR1DomainResults} from "../lib/market-score/domain-adapter-r1.mjs";
import {buildConsumptionC1} from "../lib/market-score/public-domain-producers-r1.mjs";
import {buildCommoditiesV11PublicDomain} from "../lib/market-score/commodities-v11-public-domain.mjs";
import {marketOperationalStore} from "./market-operational-store.mjs";
import {loadStoredConsumptionR5} from "./consumption-r5-reader.mjs";
import {verifiedConsumptionBackcast,verifiedConsumptionGapDisplay} from '../lib/economic-consumption-stored-display-r4.mjs';
import {loadEmploymentR54CandidateFromStored,EMPLOYMENT_R54_METHOD} from "../lib/market-score/employment-r54-candidate.mjs";
import {
  buildDollarFxR54,
  buildFundFlowR54,
} from "../lib/diagnostic-layer/open-resolution-r53-components.mjs";
import {buildRateR3} from "../lib/market-score/rate-r3.mjs";
import {buildCreditR2} from "../lib/market-score/credit-r2.mjs";
import {loadStoredInflationR2Domain} from "./inflation-r2-reader.mjs";
import {INFLATION_R2_METHOD_REVISION} from "../lib/diagnostic-layer/inflation-r2-stored.mjs";
import {readBreadthB1R5StoredPublicDomainR1,buildBreadthB1R5UnavailablePublicDomain} from "../lib/market-score/breadth-b1-r5-worker-domain.mjs";
import {
  INFLATION_SCORING_SERIES,
  loadStoredInflationSeries,
  buildStoredInflationScoringSeries,
} from "./inflation-history-reader.mjs";

import {buildLiquidityActivePublicDomainR1,selectLiquidityPublicDomainR1} from "../lib/market-score/liquidity-active-public-domain-r1.mjs";
import {loadLiquidityActiveHistory} from "./liquidity-active-history-reader.mjs";
import {loadStoredGrowthR2PublicDomainR1} from "../lib/market-score/growth-r2-worker-domain-r1.mjs";
const finite=value=>typeof value==="number"&&Number.isFinite(value);
const validDate=value=>typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value);

function safeJson(body,status=200){
  return Response.json(body,{
    status,
    headers:{
      "cache-control":status===200?"public, max-age=300, must-revalidate":"no-store",
      "x-content-type-options":"nosniff",
    },
  });
}

function diagnostics8(snapshot){
  return Object.fromEntries(
    Object.entries(snapshot?.diagnostics??{}).map(([id,value])=>[
      id,
      {
        status:value?.status??"UNAVAILABLE",
        score:finite(value?.score)?value.score:null,
        missingFactors:Array.isArray(value?.missing)?value.missing:[],
      },
    ]),
  );
}

export function projectInflationMethodologyVersion(compositeDomains=[],sourceDomains=[]){
  const inflation=sourceDomains.find(domain=>domain?.id==="inflation");
  const methodologyVersion=inflation?.methodologyVersion??null;
  const backcast=verifiedInflationBackcast(inflation,inflation?.asOfDate);
  return (Array.isArray(compositeDomains)?compositeDomains:[]).map(domain=>
    domain?.id==="inflation"
      ? {...domain,methodologyVersion,...(['CM_INFLATION_30_V1','CM_INFLATION_30_V2'].includes(methodologyVersion)?{asOfDate:inflation.asOfDate??null}:{}),...(backcast?{inflationBackcast:backcast}:{})}
      : domain
  );
}

function inflationR2Partial(reason="INFLATION_R2_STORAGE_PENDING"){
  return {status:"PARTIAL",score:null,missingFactors:[reason],indicators:[],trend:[],freshness:"STORED_INITIAL_RELEASE_HISTORY_ONLY",updatedAt:null,methodologyVersion:INFLATION_R2_METHOD_REVISION,interpretation:"Inflation R2: stored PIT history only; live fallback forbidden"};
}

function employmentR54Partial(reason="EMPLOYMENT_R54_STORAGE_PENDING",asOf=null){
  return {status:"PARTIAL",score:null,missingFactors:[reason],indicators:[],trend:[],freshness:"STORED_ONLY",updatedAt:null,methodologyVersion:EMPLOYMENT_R54_METHOD,interpretation:"Employment R54 candidate: stored data only; missing factors are not reweighted",asOfDate:asOf};
}

export function createMarketScoreR1Handler({
  env,
  fetchImpl=globalThis.fetch,
  collectInputs,
  inflation30Domain=null,
  orchestrate,
  now=()=>new Date(),
  collectBreadthDomain=readBreadthB1R5StoredPublicDomainR1,

  loadCommoditiesDomain=async(db,{asOf})=>buildCommoditiesV11PublicDomain({batch:db?(await marketOperationalStore(db).readInput('commoditiesV11Private'))?.body:null,asOfDate:asOf}),
  loadConsumptionDomain=loadStoredConsumptionR5,
  loadInflationDomain=loadStoredInflationR2Domain,
  loadLiquidityHistory=loadLiquidityActiveHistory,
  loadGrowthDomain=loadStoredGrowthR2PublicDomainR1,
  loadEmploymentDomain=loadEmploymentR54CandidateFromStored,
}={}){
  if(typeof collectInputs!=="function")throw new Error("COLLECT_INPUTS_REQUIRED");
  if(typeof orchestrate!=="function")throw new Error("ORCHESTRATE_REQUIRED");

  return async (request,onProgress)=>{
    if(request.method!=="GET")return safeJson({status:"FAILED",reason:"METHOD_NOT_ALLOWED"},405);

    const instant=now();
    const asOf=instant instanceof Date&&!Number.isNaN(instant.valueOf())
      ? instant.toISOString().slice(0,10)
      : null;
    if(!validDate(asOf))return safeJson({status:"FAILED",reason:"INVALID_SERVER_TIME"},500);

    const compute=createProgressiveComputationCache();
    let progressTimer;
    const state={collected:{series:{},external:{}},storedInflation:{series:{}},inflationR2Domain:inflationR2Partial(),employmentR54Domain:employmentR54Partial("EMPLOYMENT_R54_PENDING",asOf),breadthDomain:null,consumptionDomain:null,liquidityHistory:[],growthDomain:null,commoditiesDomain:null};
    const emit=()=>{
      if(typeof onProgress!=='function')return;
      try { onProgress(composeMarketSnapshot({...state,inflation30Domain,orchestrate,asOf,instant,compute})); } catch { /* Pending inputs are not a request failure. */ }
    };
    const update=(key,value)=>{
      state[key]=value;
      if(typeof onProgress==='function'&&!progressTimer)progressTimer=setTimeout(()=>{progressTimer=null;emit();},50);
      return value;
    };
    try{
      const [collectionState,storageState,inflationR2State,breadthState,consumptionState,growthState,liquidityHistoryState,commoditiesState]=await Promise.allSettled([
        collectInputs({env,asOf,fetchImpl,onProgress:value=>update('collected',value)}).then(value=>update('collected',value)),
        loadStoredInflationSeries(env?.DB,{asOf}).then(value=>update('storedInflation',value)),
        Promise.resolve().then(()=>loadInflationDomain(env?.DB,{asOf})).then(value=>update('inflationR2Domain',value)),
        Promise.resolve().then(()=>collectBreadthDomain({
          env,
          asOf,
          fetchImpl,
          runtimeOptions:{now:()=>instant},
        })).then(value=>update('breadthDomain',value)),
        Promise.resolve().then(()=>loadConsumptionDomain(env?.DB,{asOf})).then(value=>update('consumptionDomain',value)),
        Promise.resolve().then(()=>loadGrowthDomain(env?.DB,{asOf})).then(value=>update('growthDomain',value)),
        Promise.resolve().then(()=>loadLiquidityHistory(env?.DB,{asOf})).then(value=>update("liquidityHistory",value)),
        Promise.resolve().then(()=>loadCommoditiesDomain(env?.DB,{asOf})).then(value=>update("commoditiesDomain",value)),
      ]);
      const collected=collectionState.status==="fulfilled"
        ? collectionState.value
        : {series:{},external:{},rateR2:{series:{}}};
      const employmentR54Domain=await Promise.resolve().then(()=>loadEmploymentDomain(env?.DB,{
        unemploymentRows:collected?.series?.UNRATE??[],
        payrollLevelRows:collected?.series?.PAYEMS??[],
        asOfDate:asOf,
      })).catch(()=>employmentR54Partial("EMPLOYMENT_R54_STORAGE_READ_FAILED",asOf));
      update("employmentR54Domain",employmentR54Domain);
      const storedInflation=storageState.status==="fulfilled"
        ? storageState.value
        : {
            status:"STORAGE_READ_FAILED",
            source:"STORED_HISTORY_ONLY",
            asOf,
            series:{},
            snapshots:{},
            missing:[...INFLATION_SCORING_SERIES],
            issues:["STORAGE_READ_FAILED"],
          };
      const inflationR2Domain=inflationR2State.status==="fulfilled"
        ? inflationR2State.value
        : inflationR2Partial("INFLATION_R2_STORAGE_READ_FAILED");
      const breadthDomain=breadthState.status==="fulfilled"
        ? breadthState.value
        : buildBreadthB1R5UnavailablePublicDomain("B1_R5_RUNTIME_UNAVAILABLE",asOf,instant.toISOString());
      const consumptionDomain=consumptionState.status==="fulfilled"
        ? consumptionState.value
        : {status:"PARTIAL",score:null,missingFactors:["CONSUMPTION_R5_STORAGE_READ_FAILED"],indicators:[],trend:[],freshness:"STORED_MONTHLY_R65",updatedAt:null,methodologyVersion:"CONSUMPTION_R65",interpretation:"Consumption R6.5: stored data only; live fallback forbidden"};
      const growthDomain=growthState.status==="fulfilled"
        ? growthState.value
        : {status:"NOT_READY",score:null,coverage:0,requiredCoverage:24,missingFactors:["GROWTH_R2_STORAGE_READ_FAILED"],staleFactors:[],methodologyVersion:"GROWTH_R2_G16_CANDIDATE_R1"};

      clearTimeout(progressTimer);
      const liquidityHistory=liquidityHistoryState.status==="fulfilled"&&Array.isArray(liquidityHistoryState.value)
        ? liquidityHistoryState.value
        : [];
      const body=composeMarketSnapshot({inflation30Domain,liquidityHistory,collected,storedInflation,inflationR2Domain,employmentR54Domain,breadthDomain,consumptionDomain,growthDomain,commoditiesDomain:commoditiesState.status==="fulfilled"?commoditiesState.value:null,orchestrate,asOf,instant,compute});
      if(collectionState.status==='rejected'&&!body.domains.some(domain=>domain.status==='READY'))throw collectionState.reason;
      return safeJson(body);
    }catch(error){
      clearTimeout(progressTimer);
      emit();
      return safeJson({
        status:"FAILED",
        reason:error?.status??"MARKET_SCORE_UNAVAILABLE",
        overall:{score:null,status:"UNAVAILABLE",state:null,trend:[]},
        domains:[],
        updatedAt:null,
        dataQuality:{overallComputable:false,reweighted:false},
      },503);
    }
  };
}

function composeMarketSnapshot({inflation30Domain,liquidityHistory,collected,storedInflation,inflationR2Domain,employmentR54Domain,breadthDomain,consumptionDomain,growthDomain,commoditiesDomain,orchestrate,asOf,instant,compute}) {
      const scoringSeries=buildStoredInflationScoringSeries(
        collected?.series??{},
        storedInflation,
      );
      const scoringExternal={...(collected?.external??{})};
      delete scoringExternal.inflationExpectationsRows;
      const storedEarnings=scoringExternal?.publicDomainScores?.earnings;
      const riskEvidence=scoringExternal?.earningsRiskEvidence?.status==="READY"
        ?scoringExternal.earningsRiskEvidence:null;
      // Independent stored 4-factor scorer (PC only) takes precedence over
      // leftover legacy compatibility fields in the E1-R5 economic domain.
      scoringExternal.earningsScores=riskEvidence?Object.fromEntries(
        riskEvidence.factors.map(row=>[row.id,row.score])
      ):storedEarnings?.status==="READY"?{
        epsGrowth:finite(storedEarnings?.components?.epsGrowth?.score)?storedEarnings.components.epsGrowth.score:null,
        margin:finite(storedEarnings?.components?.margin?.score)?storedEarnings.components.margin.score:null,
        revenueGrowth:finite(storedEarnings?.components?.revenueGrowth?.score)?storedEarnings.components.revenueGrowth.score:null,
        earningsGrowthBreadth:finite(storedEarnings?.components?.earningsGrowthBreadth?.score)?storedEarnings.components.earningsGrowthBreadth.score:null,
      }:null;

      const diagnostic=orchestrate({
        asOfDate:asOf,
        baseOverall:null,
        compute,
        series:scoringSeries,
        external:scoringExternal,
      });

      const diagnostics=diagnostic?.snapshot?.diagnostics??{};
      const employment=employmentR54Domain??employmentR54Partial("EMPLOYMENT_R54_PENDING",asOf);
      const rateSeries=collected?.rateR2?.series??{};
      const rate=compute(buildRateR3,{
        sourceKinds:collected?.rateR2?.sourceKinds??{},
        effrRows:rateSeries.EFFR??[],
        policyLowerRows:rateSeries.DFEDTARL??[],
        policyUpperRows:rateSeries.DFEDTARU??[],
        twoYearRows:rateSeries.DGS2??[],
        realTenYearRows:rateSeries.DFII10??[],
        threeMonthRows:rateSeries.DGS3MO??[],
        tenYearRows:rateSeries.DGS10??[],
        asOfDate:asOf,
      });
      const credit=compute(buildCreditR2,{
        compute,
        cmdi:collected?.external?.cmdiRows??[],
        nfciCredit:collected?.series?.NFCICREDIT??[],
        y2:collected?.series?.DGS2??[],
        y5:collected?.series?.DGS5??[],
        y10:collected?.series?.DGS10??[],
        y30:collected?.series?.DGS30??[],
        asOfDate:asOf,
      });
      const fundFlow=compute(buildFundFlowR54,
        collected?.external?.registeredFundFlowRows??[],
        {asOfDate:asOf},
      );
      // Keep the SEC file release date separate from its final observation month.
      // Use only the date saved with this fundFlows input; never use GET or publish time.
      const storedSecReleaseDate=collected?.providerSummary?.secFundFlows?.sourceReleaseDate;
      const secSourceReleaseDate=typeof storedSecReleaseDate==='string'&&storedSecReleaseDate<=asOf
        ?storedSecReleaseDate:null;
      const dollarFx=compute(buildDollarFxR54,
        collected?.series?.DTWEXBGS??[],
        {asOfDate:asOf},
      );

      const liquidityDomain=buildLiquidityActivePublicDomainR1({
        diagnostic,
        storedTrend:liquidityHistory,
        asOfDate:asOf,
      });

      const approvedPublicDomains={
        ...(collected?.external?.publicDomainScores??{}),
        inflation:inflation30Domain??buildLegacyMarketInflationDomain(diagnostic,asOf),
        consumption:consumptionDomain,
        growth:growthDomain,
        commodities:commoditiesDomain??buildCommoditiesV11PublicDomain({asOfDate:asOf}),
        // B1-R5 stored four-factor breadth score is authoritative for the public breadth slot.
        // Any legacy external.publicDomainScores.breadth value is intentionally overridden.
        breadth:breadthDomain,
      };
      approvedPublicDomains.liquidity=selectLiquidityPublicDomainR1(approvedPublicDomains.liquidity,liquidityDomain);


      const domains=buildCmR1DomainResults({
        diagnostics,
        employment,
        rates:rate,
        credit,
        fundFlows:fundFlow?.status==='READY'?{...fundFlow,sourceReleaseDate:secSourceReleaseDate}:fundFlow,
        dollarFx,
        publicDomains:approvedPublicDomains,
      });
      const growthR2CompositeBase=buildCompositeMarketScoreV2(domains,{updatedAt:instant.toISOString()});
      const composite=growthDomain?.status==="READY"
        ? {...growthR2CompositeBase,domains:growthR2CompositeBase.domains.map(domain=>domain?.id==="growth"
          ? {...domain,methodologyVersion:growthDomain?.methodologyVersion??"GROWTH_R2_G16_CANDIDATE_R1"}
          : domain)}
        : growthR2CompositeBase;
      const rightsRetiredBreadth=breadthDomain?.state===MARKETPARQUET_REMOVED_CODE;
      const publicCompositeDomains=projectInflationMethodologyVersion(composite.domains,domains).map(domain=>domain.id==='breadth'&&rightsRetiredBreadth
        ? {...domain,status:'UNAVAILABLE',score:null,state:MARKETPARQUET_REMOVED_CODE,trend:[],indicators:[],missingFactors:[],methodologyVersion:null,observationDate:null,asOfDate:null}
        : domain.id==='consumption'
          ? (()=>{const d={...domain,methodologyVersion:consumptionDomain?.methodologyVersion??'CONSUMPTION_R65',asOfDate:asOf,historyMode:'CURRENT_VINTAGE_ONLY',lookAheadSafe:false,...(consumptionDomain?.methodologyVersion==='CONSUMPTION_R65'?{coverageWeight:consumptionDomain.coverageWeight,alternativeWeight:consumptionDomain.alternativeWeight}:{})};
             const consumptionDisplay=verifiedConsumptionGapDisplay({...d,consumptionDisplay:consumptionDomain?.consumptionDisplay},asOf);
             const consumptionBackcast=verifiedConsumptionBackcast({...d,consumptionBackcast:consumptionDomain?.consumptionBackcast},asOf);
             return {...d,...(consumptionDisplay?{consumptionDisplay}:{}),...(consumptionBackcast?{consumptionBackcast}:{})};})()
          : domain.id==='growth'&&growthDomain?.growthBackcast
            ? (()=>{const d={...domain,inputSnapshotId:growthDomain.inputSnapshotId};
               const growthBackcast=verifiedGrowthBackcast({...d,growthBackcast:growthDomain.growthBackcast},asOf);
               return growthBackcast?{...d,growthBackcast}:domain;})()
            : domain.id==='commodities'&&commoditiesDomain
              ? {...domain,methodologyVersion:commoditiesDomain.methodologyVersion,overheat:commoditiesDomain.overheat??null,sectors:commoditiesDomain.sectors,indicators:commoditiesDomain.indicators,trend:commoditiesDomain.trend,historyMode:commoditiesDomain.historyMode,lookAheadSafe:false}
              : domain);

      const publicResult={
        status:"SUCCESS",
        modelVersion:composite.modelVersion,
        asOfDate:asOf,
        overall:rightsRetiredBreadth?{...composite.overall,state:MARKETPARQUET_REMOVED_CODE,trend:[]}:composite.overall,
        lead:composite.lead,
        lag:composite.lag,
        domains:publicCompositeDomains,
        diagnostics8:diagnostics8(diagnostic?.snapshot),
        updatedAt:composite.updatedAt,
        dataQuality:{
          ...composite.dataQuality,
          historyMode:diagnostic?.historyMode??"CURRENT_VINTAGE_ONLY",
          lookAheadSafe:diagnostic?.lookAheadSafe??false,
          limitations:diagnostic?.limitations??{},
        },
      };
      // Eight-risk earnings diagnostic: preserve the original four scorer inputs
      // separately from the thirteen-factor E1-R5 economic domain. The input
      // components are legacy E1-R4 compatibility scores; never assign E1-R5's
      // evaluation date to these individual observations.
      const risk=publicResult.diagnostics8.earningsRecessionDefense;
      if(risk&&risk.status==="READY"){
        const ids=["epsGrowth","margin","revenueGrowth","earningsGrowthBreadth"];
        const inputs=scoringExternal?.earningsScores??{};
        risk.methodologyVersion="EARNINGS_RECESSION_DIAGNOSTIC_R1";
        // R3 FIX1 source replay verified the latest 2026-06-30
        // four-factor score as 84.6875; this runtime check prevents a later
        // mismatched source period from silently labeling stale inputs.
        const validEvidence=riskEvidence?.methodologyVersion==="E1-R4"&&
          ids.every(id=>finite(inputs[id])&&inputs[id]>=0&&inputs[id]<=100)&&
          finite(riskEvidence?.score)&&Math.abs(riskEvidence.score-risk.score)<1e-7;
        risk.riskFactorsSource=validEvidence?"E1_R4_STORED_PC_REPLAY":"E1_R4_LEGACY_COMPATIBILITY";
        risk.riskFactors=ids.map(id=>{
          const value=inputs[id];
          return {id,status:finite(value)&&value>=0&&value<=100?"READY":"PARTIAL",
            score:finite(value)&&value>=0&&value<=100?value:null,
            observationDate:validEvidence?riskEvidence.financialPeriodEnd:null};
        });
        if(validEvidence){
          risk.financialPeriodEnd=riskEvidence.financialPeriodEnd;
          risk.sourceStoredAt=riskEvidence.sourceStoredAt??null;
          risk.historyMode="CURRENT_VINTAGE_NOT_PIT";
          risk.riskHistoryKind=riskEvidence.historyKind;
          risk.riskTrend=riskEvidence.periodTrend;
        }
      }
      return publicResult;

}

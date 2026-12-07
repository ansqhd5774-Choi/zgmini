"use client";
import Link from "next/link";
import {useMemo} from "react";
import {useStoredIndex} from "../../components/use-stored-index";
import {useChartCalendarDay} from "../../hooks/use-chart-calendar-day";
import {earningsInfoStatus} from "../../lib/earnings-info-projection-status-r1.mjs";
import {liquidityStoredScoreComparisons} from "../../worker/projection-builders/liquidity-stored-history.mjs";
import {MarketCardHeader} from "../market-card-header";
import {MarketScoreOrb} from "../market-score-orb";
import {MarketTrendFrame} from "../market-trend-frame";
import {MarketFearGreedChart,type MarketFearGreedChartPoint,type MarketFearGreedChartValidPoint} from "../market-fear-greed-chart";
import {ContentHelp} from "../content-help";
import {EarningsFavoriteButton,EarningsFavoriteHeaderIcon} from "./earnings-favorite-button";
import {EARNINGS_RISK_HISTORY_KIND} from "../../lib/market-score/earnings-recession-history-r1.mjs";
import {earningsRiskCalendarDisplayWindow} from "../../lib/earnings-risk-calendar-display-r1.mjs";
import {readBeaStoredS6,type BeaIndicator} from "./earnings-bea-s6-source";
import {earningsCostRetrievalDay,earningsCostDisplayStatus,earningsCostSparkGeometry,earningsCostPublicationKst} from "./earnings-cost-observation-display-r1.mjs";
import {buildEarningsCostIndicatorView} from "./earnings-cost-indicator-list.mjs";
import "./earnings-indicator-r2.css";
import "./earnings-inflation-layout.css";

// The score and its four risk factors use only the eight-risk diagnostic contract.
// The BEA observation is a read-only supplemental source, never a score input.
type RiskFactor={id:string;score:number|null;status:string;observationDate?:string|null};
type RiskPoint={date:string;score:number};
type RiskPayload={
 status:string;score:number|null;asOfDate?:string|null;methodologyVersion?:string|null;
 riskFactors?:RiskFactor[];riskFactorsMethodologyVersion?:string|null;
 riskFactorsSource?:string|null;
 riskTrend?:RiskPoint[];riskHistoryKind?:string|null;
 riskFinancialPeriodEnd?:string|null;riskHistoryMode?:string|null;
};
type RiskRawFactor={id:string;value:number;previousValue:number|null;unit:string};
type RiskRawPoint={periodEnd:string;values:Record<string,number>};
type RiskFourRawPayload={
 schemaVersion:string;status:string;source:string;sourceVersion:string;
 methodologyVersion:string;historyMode:string;financialPeriodEnd:string;
 diagnosticScore:number;scoreFactors:Array<{id:string;score:number}>;
 factors:RiskRawFactor[];history:RiskRawPoint[];
 freshness?:{status:string;reason:string|null};
};
const ids=["epsGrowth","margin","revenueGrowth","earningsGrowthBreadth"] as const;
const labels:Record<string,{name:string;description:string;direction:string}>={
 epsGrowth:{name:"EPS 성장률",description:"기업의 주당이익 성장 강도",direction:"높을수록 방어력 양호"},
 margin:{name:"영업이익률",description:"기업의 영업 수익성",direction:"높을수록 방어력 양호"},
 revenueGrowth:{name:"매출 성장률",description:"매출 확대와 수요의 강도",direction:"높을수록 방어력 양호"},
 earningsGrowthBreadth:{name:"이익 성장 기업 비율",description:"이익 개선이 여러 기업으로 확산되는 정도",direction:"높을수록 방어력 양호"},
};
const validScore=(value:unknown):value is number=>typeof value==="number"&&Number.isFinite(value)&&value>=0&&value<=100;
const validDate=(value:unknown):value is string=>typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&
 !Number.isNaN(Date.parse(value+"T00:00:00Z"))&&new Date(value+"T00:00:00Z").toISOString().slice(0,10)===value;
const dateLabel=(value:unknown)=>validDate(value)?value.replaceAll("-",". ")+".":"—";
const stage=(score:number|null)=>score===null?"데이터 준비 중":score>=75?"매우 양호":score>=60?"양호":score>=45?"중립":score>=25?"실적 주의":"실적 침체 위험";
const tone=(score:number|null)=>score===null?"#94a3b8":score>=60?"#45d99f":score>=45?"#94a3b8":"#ff7076";


type CostHistoryPoint={period:string;value:number|null};
type CostRow={
 indicatorId:string;value:number|null;unit:"PERCENT"|"INDEX";status:string;
 observationPeriod:string;previousPeriod:string|null;previousValue:number|null;change:number|null;
 frequency:"MONTHLY"|"QUARTERLY";history:CostHistoryPoint[];
 freshness?:{status:string;reason:string|null};seriesId:string;sourceURL:string;
 retrievedAt?:string|null;
};
type CostPayload={
 schemaVersion:string;status:string;historicalMode:string;rows:CostRow[];
};
type BeaUnitPoint={date:string;value:number};
type BeaUnitPayload={
 schemaVersion:string;status:string;historyMode:string;
 sourceStoredAt?:number;publishedAt?:string;
 freshness?:{status:string;reason:string|null};
 indicator?:{
  id:string;unit:string;seriesId:string;sourceURL:string;transport:string;
  observationPeriodEnd:string;previousPeriodEnd:string;
  value:number;previousValue:number;change:number;history:BeaUnitPoint[];
 };
};
type QfrPoint={period:string;value:number};
type QfrPayload={
 schemaVersion:string;status:string;historicalMode:string;observedThrough:string;
 freshness?:{status:string;reason:string|null};
 rows?:Array<{
  indicatorId:string;status:string;unit:string;adjustment:string;changeUnit:string;
  observationPeriod:string;previousPeriod:string;value:number;previousValue:number;
  change:number;history:QfrPoint[];
 }>;
};
type BeaMfgHistoryPoint={period:string;periodEnd:string;profitsBillionsUsdAnnualRate:number};
type BeaMfgPayload={
 schemaVersion:string;status:string;historicalMode:string;
 freshness?:{status:string;reason:string|null};
 indicator?:{
  id:string;seriesId:string;source:string;unit:string;adjustment:string;
  profitsDefinition:string;value:number;observationPeriod:string;
  observationPeriodEnd:string;yearAgoPeriod:string;yearAgoPeriodEnd:string;
  currentProfitsBillionsUsdAnnualRate:number;yearAgoProfitsBillionsUsdAnnualRate:number;
  history:BeaMfgHistoryPoint[];
 };
};
const MFG_SCHEMA="earnings-bea-manufacturing-profits-r1-v1";
const MFG_SERIES="N400RC1Q027SBEA";
const finiteCost=(value:unknown):value is number=>typeof value==="number"&&Number.isFinite(value);
const riskRawUsable=(raw:RiskFourRawPayload|null|undefined,risk:RiskPayload|null|undefined)=>Boolean(
 raw?.schemaVersion==="earnings-recession-risk-four-raw-r1-v1"&&raw.status==="READY"&&
 raw.source==="PC_STORED_SEC_EDGAR_E1_R4"&&raw.methodologyVersion==="E1-R4"&&
 raw.historyMode==="CURRENT_VINTAGE_NOT_PIT"&&raw.freshness?.status==="FRESH"&&
 risk?.status==="READY"&&risk.riskFactorsSource==="E1_R4_STORED_PC_REPLAY"&&
 risk.riskHistoryMode==="CURRENT_VINTAGE_NOT_PIT"&&
 raw.financialPeriodEnd===risk.riskFinancialPeriodEnd&&quarterEnd(raw.financialPeriodEnd)&&
 validScore(risk.score)&&validScore(raw.diagnosticScore)&&
 Math.abs(raw.diagnosticScore-risk.score)<1e-7&&
 Array.isArray(raw.factors)&&raw.factors.length===4&&
 Array.isArray(raw.scoreFactors)&&raw.scoreFactors.length===4&&
 ids.every((id,index)=>raw.factors[index]?.id===id&&raw.factors[index].unit==="PERCENT"&&
  finiteCost(raw.factors[index].value)&&
  (raw.factors[index].previousValue===null||finiteCost(raw.factors[index].previousValue))&&
  raw.scoreFactors[index]?.id===id&&validScore(raw.scoreFactors[index].score)&&
  risk.riskFactors?.some(row=>row.id===id&&row.status==="READY"&&
   validScore(row.score)&&Math.abs(row.score-raw.scoreFactors[index].score)<1e-7))&&
 Array.isArray(raw.history)&&raw.history.length>=1&&raw.history.length<=5&&
 raw.history.at(-1)?.periodEnd===raw.financialPeriodEnd&&
 raw.history.every((row,index)=>quarterEnd(row.periodEnd)&&
  (index===0||raw.history[index-1].periodEnd<row.periodEnd)&&
  ids.every(id=>finiteCost(row.values?.[id])))
);
const riskRawFormat=(value:number|null|undefined)=>finiteCost(value)?
 (value>0?"+":"")+value.toLocaleString("ko-KR",{minimumFractionDigits:2,maximumFractionDigits:2})+"%":"—";
const costFormat=(value:number|null|undefined,unit:"PERCENT"|"INDEX")=>
 finiteCost(value)?value.toLocaleString("ko-KR",{minimumFractionDigits:2,maximumFractionDigits:2})+(unit==="PERCENT"?"%":""):"—";
const costChange=(value:number|null|undefined,unit:"PERCENT"|"INDEX")=>
 finiteCost(value)?(value>0?"+":"")+value.toFixed(2)+(unit==="PERCENT"?"%p":"p"):"—";
const costUsable=(row:CostRow|undefined)=>Boolean(row&&row.status==="READY"&&row.freshness?.status==="FRESH"&&finiteCost(row.value));
const unitUsable=(payload:BeaUnitPayload|null|undefined)=>Boolean(
 payload?.schemaVersion==="earnings-bea-unit-profit-r1-v1"&&payload.status==="READY"&&
 payload.historyMode==="CURRENT_VINTAGE_SOURCE_PERIOD_END"&&payload.freshness?.status==="FRESH"&&
 payload.indicator?.id==="bea_nonfinancial_unit_profit"&&
 payload.indicator.unit==="USD_PER_REAL_GVA_UNIT"&&
 quarterEnd(payload.indicator.observationPeriodEnd)&&quarterEnd(payload.indicator.previousPeriodEnd)&&
 finiteCost(payload.indicator.value)&&finiteCost(payload.indicator.previousValue)&&
 finiteCost(payload.indicator.change)&&Array.isArray(payload.indicator.history)&&
 payload.indicator.history.length===5&&payload.indicator.history.every(point=>
  quarterEnd(point.date)&&finiteCost(point.value))
);
const unitFormat=(value:number|null|undefined)=>finiteCost(value)?"$"+value.toFixed(3):"—";
const unitChange=(value:number|null|undefined)=>finiteCost(value)?(value>0?"+":"")+value.toFixed(3)+"달러":"—";
const qfrUsable=(payload:QfrPayload|null|undefined)=>Boolean(
 payload?.schemaVersion==="earnings-companion-c-qfr-r1-v1"&&payload.status==="READY"&&
 payload.historicalMode==="CURRENT_RETRIEVAL_NOT_PIT"&&payload.freshness?.status==="FRESH"&&
 payload.rows?.length===1&&payload.rows[0].indicatorId==="census_qfr_manufacturing_after_tax_margin_nsa"&&
 payload.rows[0].status==="READY"&&payload.rows[0].unit==="PERCENT"&&
 payload.rows[0].adjustment==="NSA"&&payload.rows[0].changeUnit==="PERCENTAGE_POINTS"&&
 payload.rows[0].observationPeriod===payload.observedThrough&&
 finiteCost(payload.rows[0].value)&&finiteCost(payload.rows[0].previousValue)&&
 finiteCost(payload.rows[0].change)&&Array.isArray(payload.rows[0].history)&&
 payload.rows[0].history.length===5&&payload.rows[0].history.every(point=>
  /^\d{4}-Q[1-4]$/.test(point.period)&&finiteCost(point.value))
);
const mfgProfitFormat=(value:number|null|undefined)=>finiteCost(value)?
 value.toLocaleString("ko-KR",{minimumFractionDigits:2,maximumFractionDigits:2})+" 십억 달러":"—";
const mfgYoYFormat=(value:number|null|undefined)=>finiteCost(value)?
 (value>0?"+":"")+value.toFixed(2)+"%":"—";
const mfgUsable=(payload:BeaMfgPayload|null|undefined)=>Boolean(
 payload?.schemaVersion===MFG_SCHEMA&&payload.status==="READY"&&
 payload.historicalMode==="CURRENT_VINTAGE_NOT_PIT"&&payload.freshness?.status==="FRESH"&&
 payload.indicator?.id==="bea_manufacturing_corporate_profits_yoy"&&
 payload.indicator.seriesId===MFG_SERIES&&payload.indicator.unit==="PERCENT_YOY"&&
 payload.indicator.adjustment==="SAAR"&&
 payload.indicator.profitsDefinition==="WITH_INVENTORY_VALUATION_ADJUSTMENT"&&
 quarterEnd(payload.indicator.observationPeriodEnd)&&quarterEnd(payload.indicator.yearAgoPeriodEnd)&&
 finiteCost(payload.indicator.value)&&finiteCost(payload.indicator.currentProfitsBillionsUsdAnnualRate)&&
 finiteCost(payload.indicator.yearAgoProfitsBillionsUsdAnnualRate)&&
 payload.indicator.yearAgoProfitsBillionsUsdAnnualRate>0&&
 Math.abs(payload.indicator.value-(payload.indicator.currentProfitsBillionsUsdAnnualRate/payload.indicator.yearAgoProfitsBillionsUsdAnnualRate-1)*100)<1e-8&&
 Array.isArray(payload.indicator.history)&&payload.indicator.history.length===5&&
 payload.indicator.history.every(point=>quarterEnd(point.periodEnd)&&finiteCost(point.profitsBillionsUsdAnnualRate))&&
 payload.indicator.history[0].periodEnd===payload.indicator.yearAgoPeriodEnd&&
 payload.indicator.history[4].periodEnd===payload.indicator.observationPeriodEnd
);
const BEA_SOURCE="BEA NIPA A051RC";
const quarterEnd=(value:unknown):value is string=>{
 if(!validDate(value))return false;
 const date=new Date(value+"T00:00:00Z");
 return [2,5,8,11].includes(date.getUTCMonth())&&
  value===new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).toISOString().slice(0,10);
};
const beaUsable=(row:BeaIndicator|undefined)=>Boolean(
 row?.id==="S6"&&row.status==="READY"&&row.source===BEA_SOURCE&&row.unit==="%"&&
 row.historyKind==="CURRENT_VINTAGE_SOURCE_PERIOD_END"&&
 finiteCost(row.value)&&finiteCost(row.previousValue)&&
 quarterEnd(row.sourcePeriodEnd)&&quarterEnd(row.previousPeriodEnd)&&
 row.previousPeriodEnd!<row.sourcePeriodEnd&&
 Array.isArray(row.sourceHistory1Y)&&row.sourceHistory1Y.length>=2&&
 row.sourceHistory1Y.length<=8&&row.sourceHistory1Y.every((point,index,all)=>
  point&&quarterEnd(point.date)&&finiteCost(point.value)&&
  (index===0||all[index-1].date<point.date))&&
 row.sourceHistory1Y.at(-1)?.date===row.sourcePeriodEnd&&
 Math.abs(row.sourceHistory1Y.at(-1)!.value-row.value!)<1e-8
);

// Cost-series points are raw BLS observations, never inputs to the E1 risk score.
function CostSpark({history,label="저장된 비용 압력 관측치 추이. 결측 구간은 연결하지 않음"}:
 {history:Array<{value:number|null}>;label?:string}){
 const geometry=earningsCostSparkGeometry(history);
 if(!geometry)return <span className="earnings-r2-cost-chart-empty">이력 부족</span>;
 return <svg className="earnings-r2-cost-spark" viewBox="0 0 120 36" role="img"
  aria-label={label}>
  <path d={geometry.path} fill="none" stroke="#73c9d9" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
  {geometry.marker&&<circle cx={geometry.marker.cx} cy={geometry.marker.cy} r="2.5" fill="#b0eef3"/>}
 </svg>;
}
export default function EarningsRiskOnlyPanel(){
 const {payload,loading,error}=useStoredIndex<RiskPayload>("/api/earnings-recession-detail");
 const {payload:riskRawPayload}=useStoredIndex<RiskFourRawPayload>("/api/earnings-recession-risk-four-raw");
 const riskRawReady=riskRawUsable(riskRawPayload,payload);
 const rawFactors=new Map<string,RiskRawFactor>(riskRawReady?riskRawPayload!.factors.map(row=>[row.id,row]):[]);
 const {payload:costPayload,loading:costLoading,error:costError,publishedAt:costPublishedAt}=
  useStoredIndex<CostPayload>("/api/earnings-recession-indicators");
  const {payload:unitPayload,loading:unitLoading,error:unitError}=
   useStoredIndex<BeaUnitPayload>("/api/earnings-recession-bea-unit-profit",null,true,true);
  const {payload:qfrPayload,loading:qfrLoading,error:qfrError}=
   useStoredIndex<QfrPayload>("/api/earnings-recession-census-qfr-margin",null,true,true);
  const unitReady=unitUsable(unitPayload);
  const unitRow=unitReady?unitPayload?.indicator:null;
 const unitPcSavedKst=unitReady&&Number.isSafeInteger(unitPayload?.sourceStoredAt)&&
  (unitPayload?.sourceStoredAt??0)>0?
  earningsCostPublicationKst(new Date(unitPayload!.sourceStoredAt!).toISOString()):"—";
 const unitD1PublishedKst=unitReady?earningsCostPublicationKst(unitPayload?.publishedAt):"—";
  const unitNativeBea=unitRow?.transport==="BEA_API_JSON"&&unitRow?.seriesId==="A463RD"&&
   unitRow?.sourceURL==="https://apps.bea.gov/api/data";
  const unitSourceUrl=unitNativeBea?"https://apps.bea.gov/api/data":
   "https://fred.stlouisfed.org/series/A463RD3Q052SBEA";
  const unitSourceLabel=unitNativeBea?"BEA 공식 API 원자료":"BEA·FRED 원자료";
  const unitStatus=earningsInfoStatus({loading:unitLoading,ready:unitReady,error:unitError,hasPayload:unitPayload!==null});
  const qfrReady=qfrUsable(qfrPayload);
  const qfrRow=qfrReady?qfrPayload?.rows?.[0]:null;
  const qfrStatus=earningsInfoStatus({loading:qfrLoading,ready:qfrReady,error:qfrError,hasPayload:qfrPayload!==null});
  const {payload:mfgPayload}=useStoredIndex<BeaMfgPayload>("/api/earnings-recession-bea-manufacturing-profit");
  const mfgReady=mfgUsable(mfgPayload);
  const mfgRow=mfgReady?mfgPayload?.indicator:null;
  const mfgHistory=mfgRow?.history.map(point=>({value:point.profitsBillionsUsdAnnualRate}))??[];
 // Reuse the stored-API indicator adapter for desktop and mobile. Before D1
 // publishes the service pair, the existing five indicators remain unchanged.
 const costView=buildEarningsCostIndicatorView(costPayload);
 const costValid=costView.valid;
 const costIndicators=costView.indicators;
 const costRows=new Map<string,CostRow>(
  costView.rows.filter((row:CostRow)=>costIndicators.some(meta=>meta.id===row.indicatorId))
   .map((row:CostRow)=>[row.indicatorId,row])
 );
 const costReady=costIndicators.filter(meta=>costUsable(costRows.get(meta.id))).length;
 const costStatus=costLoading?"연결 확인 중":costValid?
  "원자료 "+costReady+"/"+costIndicators.length+"개 연결":
  costError?"원자료 조회 실패":"원자료 준비 중";
 // Reuse the already-stored BEA S6 source history. Its symmetric YoY
 // change is not conventional YoY growth and never enters the risk score.
 const beaIndicator=readBeaStoredS6(payload);
 const beaReady=beaUsable(beaIndicator);
 const beaDelta=beaReady?beaIndicator!.value!-beaIndicator!.previousValue!:null;
 const beaHistory=beaReady?beaIndicator!.sourceHistory1Y??[]:[];
 const beaNext=beaReady&&validDate(beaIndicator?.nextReleaseDate)?beaIndicator!.nextReleaseDate:null;
 const score=payload?.status==="READY"&&validScore(payload?.score)?payload.score:null;
 const allowedFactors=payload?.riskFactorsMethodologyVersion===payload?.methodologyVersion&&score!==null;
 const factors=new Map((allowedFactors&&Array.isArray(payload?.riskFactors)?payload.riskFactors:[])
   .filter(x=>ids.includes(x?.id as typeof ids[number])&&x?.status==="READY"&&validScore(x?.score))
   .map(x=>[x.id,x]));
 const fiscalReconstruction=payload?.riskHistoryKind==="E1_R4_STORED_PERIOD_CURRENT_VINTAGE_NOT_PIT"&&
   payload?.riskHistoryMode==="CURRENT_VINTAGE_NOT_PIT"&&validDate(payload?.riskFinancialPeriodEnd);
 const trend=useMemo(()=>{
  if(!fiscalReconstruction&&payload?.riskHistoryKind!==EARNINGS_RISK_HISTORY_KIND)return [];
  if(score===null||!validDate(payload?.asOfDate))return [];
  const rows=(Array.isArray(payload?.riskTrend)?payload.riskTrend:[]).filter(x=>validDate(x?.date)&&validScore(x?.score))
    .sort((a,b)=>a.date.localeCompare(b.date));
  const last=rows.at(-1);
  const ending=fiscalReconstruction?payload.riskFinancialPeriodEnd:payload.asOfDate;
  if(!last||last.date!==ending||Math.abs(last.score-score)>1e-8)return [];
  if(!fiscalReconstruction)return rows.map(x=>({date:x.date,score:x.score} satisfies MarketFearGreedChartPoint));
  // The mature fiscal quarter anchors the displayed year. Null quarters are
  // slots, not synthetic estimates, and must never enter a published score.
  const end=new Date(ending+"T00:00:00Z");
  if(![2,5,8,11].includes(end.getUTCMonth()))return [];
  const present=new Map(rows.map(row=>[row.date,row.score]));
  return Array.from({length:5},(_,index)=>{
   const date=new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth()+1-3*(4-index),0)).toISOString().slice(0,10);
   return {date,score:present.get(date)??null} satisfies MarketFearGreedChartPoint;
  });
 },[payload,score,fiscalReconstruction]);
 const gapGuides=useMemo(()=>{
  if(!fiscalReconstruction)return [];
  const guides:Array<{from:MarketFearGreedChartValidPoint;to:MarketFearGreedChartValidPoint}>=[];
  for(let i=1;i<trend.length-1;i++){
   if(trend[i].score!==null)continue;
   const left=trend[i-1];let rightIndex=i+1;
   while(rightIndex<trend.length&&trend[rightIndex].score===null)rightIndex++;
   const right=trend[rightIndex];
   if(left&&right&&validScore(left.score)&&validScore(right.score)){
    guides.push({from:{date:left.date,score:left.score},to:{date:right.date,score:right.score}});
   }
   i=rightIndex;
  }
  return guides;
 },[trend,fiscalReconstruction]);
 const calendarDay=useChartCalendarDay();
 const calendarWindow=useMemo(()=>earningsRiskCalendarDisplayWindow(
  payload,calendarDay??payload?.asOfDate??null,trend,"1Y",Boolean(error)
 ),[payload,calendarDay,trend,error]);
 const displayTrend:MarketFearGreedChartPoint[]=calendarWindow?.points??trend;
 const deltas=useMemo(()=>fiscalReconstruction
  ?{week:null,month:null,threeMonth:null,sixMonth:null,year:null}
  :liquidityStoredScoreComparisons(
    trend.map(x=>({label:x.date,value:x.score})),payload?.asOfDate??"",score
  ),[trend,payload?.asOfDate,score,fiscalReconstruction]);
 const comparisons=[{label:"1주",value:deltas.week??null},{label:"1개월",value:deltas.month??null},
  {label:"3개월",value:deltas.threeMonth??null},{label:"6개월",value:deltas.sixMonth??null},{label:"1년",value:deltas.year??null}];
 const last=displayTrend.findLast(point=>validScore(point.score));
 const latestPoint:MarketFearGreedChartValidPoint|null=last?{date:last.date,score:last.score as number}:null;
 const axisTicks=[...new Map(displayTrend.map(x=>[x.date.slice(0,7),x.date])).values()];
 const axisLabels=new Map(displayTrend.map(x=>[x.date,x.date.slice(2,7).replace("-","/")]));
 return <>
  <section className="cnn-reference-panel fg-card fg-shared-shell earnings-recession-target-card"
    data-chart-tail-state={calendarWindow?.tailState??"NOT_PROJECTED"} data-testid="earnings-risk-only-hero" data-score-tone={score===null?"neutral":score>=60?"positive":score>=45?"neutral":"negative"}
    data-market-state={loading?"loading":score===null?"unavailable":"ready"} aria-busy={loading}>
   <div className="fg-header-slot"><MarketCardHeader flag="/flags/us.svg" eyebrow="ZGMINI EARNINGS RECESSION" title="미국 실적 침체" description="실적 침체 위험 방어 진단" dateLabel="진단 평가일" date={dateLabel(payload?.asOfDate)} source=""/></div>
   <div className="fg-content-slot">
    <div className="fg-score-slot"><MarketScoreOrb score={loading||score===null?"—":score.toFixed(1)} state={loading?"확인 중":stage(score)} variant="hero" comparisonItems={comparisons} comparisonAriaLabel="실적 침체 방어 진단 검증된 이력 기준 기간별 비교"/></div>
    <MarketTrendFrame className="fg-analysis-slot"><div className="fg-chart-slot">
     <span className="earnings-r2-chart-identity">{fiscalReconstruction?"실적 침체 방어 · 최신 유효 결산 분기 기준 1년 (사후 재구성)":"실적 침체 방어 진단 추이"}{gapGuides.length>0?" · 점선은 결측 연결":""}</span>
     <div className="fg-renderer"><MarketFearGreedChart data={displayTrend} gapGuides={gapGuides} axisTicks={axisTicks} axisLabels={axisLabels}
       latestPoint={latestPoint} timeAxis={calendarWindow?.timeAxis} retentionSegments={calendarWindow?.retentionSegments as import("../market-fear-greed-chart").MarketRetentionSegment[]|undefined} calendarAxisInspection={Boolean(calendarWindow)} showExtrema={displayTrend.filter(point=>validScore(point.score)).length>=3} instanceKey="earnings-risk-diagnostic"
       gradientId="earnings-risk-only-fill" color={tone(score)} formatTooltipLabel={dateLabel}
       emptyLabel={loading?"확인 중":"저장된 동일 산식의 과거 점수 미확보"}/></div>
    </div></MarketTrendFrame>
   </div>
   <div className="fg-footer-slot"><div className="cnn-panel-note"><span>실적 침체 진단</span><strong>{score===null?"점수 —":score.toFixed(1)+"점"} · {fiscalReconstruction
 ?`저장 분기 ${trend.filter(point=>validScore(point.score)).length}개 · 사후 재구성(PIT 아님)`
 :trend.length>=2?"검증된 위험 진단 이력":"동일 산식 이력 확인 필요"}</strong></div></div>
  </section>
  <section className="inflation-explainer" aria-labelledby="earnings-risk-explanation">
   <p className="cnn-eyebrow">WHAT IS AN EARNINGS RECESSION?</p>
   <h1 id="earnings-risk-explanation">실적 침체란?</h1>
   <p>미국 기업의 EPS·매출·영업이익률·이익 개선 기업의 확산 정도를 통해 실적 침체에 대한 방어력을 평가합니다. 점수가 높을수록 방어력이 양호하며, 침체 발생 확률은 아닙니다.</p>
   <div className="inflation-direction-strip"><span><b>침체 방향</b>기업 이익·매출·수익성·개선 폭 약화</span><span><b>안정 방향</b>이익·매출 증가 · 수익성 유지 · 개선 확산</span></div>
  </section>
  <section className="inflation-indicator-section earnings-r2-indicators" aria-labelledby="earnings-risk-factor-title">
   <header><div><p className="cnn-eyebrow">EARNINGS RECESSION RISK FACTORS</p>
    <h2 id="earnings-risk-factor-title">실적 침체 분석 지표</h2></div>
     <p>기존 4개는 {riskRawReady?"저장된 SEC 재무 원자료 수치와 기존 진단 점수를 구분해 표시합니다.":"기존 실적 침체 방어 진단 점수를 표시합니다."} 추가 {costIndicators.length}개는 BLS 비용 압력 원자료, {mfgReady?"3개":"2개"}는 BEA 기업이익 원자료입니다. 추가 원자료와 Census QFR 제조업 세후이익률은 진단 점수에 합산하지 않습니다. <span className="earnings-r2-cost-status" role="status">SEC 원자료 {riskRawReady?"4/4 연결":"게시 확인 대기"} · {costStatus} · BEA 기업이익 {beaReady?"연결 완료":"자료 확인 대기"} · BEA 단위이익 {unitStatus} · Census QFR {qfrStatus}</span> <span className="earnings-r2-published-at">BLS 게시 {costValid?earningsCostPublicationKst(costPublishedAt):"—"}</span></p>
   </header>
   <div className="inflation-table-wrap earnings-r2-table-wrap"><table className="inflation-indicator-table earnings-r2-table">
    <colgroup><col className="earnings-col-favorite"/><col className="earnings-col-name"/><col className="earnings-col-content"/><col className="earnings-col-criterion"/><col className="earnings-col-prior"/><col className="earnings-col-current"/><col className="earnings-col-release"/><col className="earnings-col-judgement"/><col className="earnings-col-spark"/><col className="earnings-col-help"/></colgroup>
    <thead><tr><th><EarningsFavoriteHeaderIcon/><span className="sr-only">즐겨찾기</span></th><th>지표</th><th>내용</th><th>기준</th><th>이전</th><th>현재</th><th>발표</th><th>판단</th><th>미니차트(1Y)</th><th>ⓘ</th></tr></thead>
    <tbody>{ids.map(id=>{const factor=factors.get(id),meta=labels[id],value=factor?.score??null;
     const raw=rawFactors.get(id),rawHistory=riskRawReady?riskRawPayload!.history.map(point=>({value:point.values[id]})):[];
     return <tr key={id} data-source={raw?"sec-stored-r4-raw":"sec-stored-r4-score"}>
     <td><EarningsFavoriteButton id={id} label={meta.name}/></td><th scope="row">{meta.name}</th>
     <td>{meta.description}</td><td>{meta.direction}<small>{raw?"SEC 재무 원자료":"진단 점수"}</small></td>
     <td>{raw?riskRawFormat(raw.previousValue):"—"}</td>
     <td>{raw?<><strong>{riskRawFormat(raw.value)}</strong><small>진단 {validScore(value)?value.toFixed(1)+"점":"—"}</small></>
       :validScore(value)?value.toFixed(1)+"점 (진단)":"—"}</td>
     <td>—<small>결산 {dateLabel(factor?.observationDate)}</small></td>
     <td>{value===null?"확인 대기":value>=60?"긍정":value>=45?"중립":"부정"}</td>
     <td>{raw?<CostSpark history={rawHistory} label={meta.name+" 저장된 SEC 결산 원자료 추이"}/>:"—"}</td>
     <td><ContentHelp label={meta.name+" 도움말"}><p>{meta.description}. 실제 SEC EDGAR XBRL 기업 재무자료에서 산출한 기업 집합의 {id==="earningsGrowthBreadth"?"EPS 증가 기업 비율":"중앙값"}입니다. 단위는 %이며, 표시된 진단 점수는 과거 분포에서 정규화한 별도 값입니다.</p><p>현재 확보된 개정 자료의 결산 분기 기준 사후 재구성 결과(PIT 아님)입니다. 이전 분기 값이 확인되지 않으면 —로 표시합니다. 기업별 원자료는 공개하지 않습니다.</p><a href="https://www.sec.gov/search-filings/edgar-application-programming-interfaces" target="_blank" rel="noopener noreferrer">SEC EDGAR 원자료 안내</a></ContentHelp></td>
    </tr>})}
    {costIndicators.map(meta=>{const row=costRows.get(meta.id),ok=costUsable(row);return <tr key={meta.id} className="earnings-r2-cost-row">
     <td><EarningsFavoriteButton id={meta.id} label={meta.name}/></td>
     <th scope="row">{meta.name}</th>
     <td>{meta.description}</td>
     <td>비용 압력 참고<small>점수 미반영</small></td>
     <td className="earnings-r2-prior">{ok&&row?costFormat(row.previousValue,row.unit):"—"}</td>
     <td className="earnings-r2-value"><strong>{ok&&row?costFormat(row.value,row.unit):"—"}</strong>
      <small>변동 {ok&&row?costChange(row.change,row.unit):"—"}</small></td>
     <td className="earnings-r2-release"><strong>—</strong>
      <small>관측 {row?.observationPeriod??"—"} · 수집 {earningsCostRetrievalDay(row?.retrievedAt)}</small></td>
     <td>{earningsCostDisplayStatus(row,ok)}</td>
     <td className="earnings-r2-spark">{ok&&row?<CostSpark history={row.history} label={meta.name+" 저장된 BLS 관측 추이, 결측 구간은 연결하지 않음"}/>:"—"}</td>
     <td><ContentHelp label={meta.name+" 도움말"}><p>{meta.description}. BLS 관측값이며 실적 침체 방어 점수에는 합산하지 않습니다. 수집 시점 기준 자료로, 발표일이 확인되지 않으면 —로 표시합니다.</p>
      <a href={"https://data.bls.gov/timeseries/"+meta.series} target="_blank" rel="noopener noreferrer">BLS 원자료</a></ContentHelp></td>
    </tr>})}
    <tr className="earnings-r2-cost-row" data-source="bea-s6">
     <td><EarningsFavoriteButton id="bea_corporate_profits_symmetric_yoy" label="미국 전체 기업이익 변화율"/></td>
     <th scope="row">미국 전체 기업이익 변화율</th>
     <td>미국 전체 기업이익의 전년 동기 대비 대칭 변화율</td>
     <td>BEA 기업이익 참고<small>점수 미반영</small></td>
     <td className="earnings-r2-prior">{beaReady?costFormat(beaIndicator?.previousValue,"PERCENT"):"—"}</td>
     <td className="earnings-r2-value"><strong>{beaReady?costFormat(beaIndicator?.value,"PERCENT"):"—"}</strong>
      <small>직전 분기 대비 {beaReady?costChange(beaDelta,"PERCENT"):"—"}</small></td>
     <td className="earnings-r2-release"><strong>{beaNext?"분기":"—"}</strong>
      <small>{beaNext?"다음 "+beaNext:"관측 "+(beaIndicator?.sourcePeriodEnd??"—")}</small></td>
     <td>{beaReady?"참고":"확인 대기"}</td>
     <td className="earnings-r2-spark">{beaReady?<CostSpark history={beaHistory} label="BEA 기업이익의 저장된 분기별 대칭 변화율 추이"/>:"—"}</td>
     <td><ContentHelp label="미국 전체 기업이익 변화율 도움말">
      <p>BEA의 재고평가·자본소모 조정 후 기업이익을 전년 동기와 비교한 대칭 변화율입니다. 일반적인 전년 대비 성장률과 계산 방식이 다릅니다. 직전 분기 대비 변동은 두 대칭 변화율의 차이(%p)입니다.</p>
      <p>저장 당시 자료의 분기 관측값이며 발표 당시 확정 자료(PIT)는 아닙니다. 실적 침체 방어 진단 점수에는 합산하지 않습니다.</p>
      <a href="https://www.bea.gov/data/income-saving/corporate-profits" target="_blank" rel="noopener noreferrer">BEA 원자료</a>
     </ContentHelp></td>
     </tr>
     <tr className="earnings-r2-cost-row" data-source="bea-unit-profit">
      <td><EarningsFavoriteButton id="bea_nonfinancial_unit_profit" label="비금융기업 단위이익"/></td>
      <th scope="row">비금융기업 단위이익</th>
      <td>미국 비금융기업의 실질 부가가치 한 단위당 이익</td>
      <td>BEA 수익성 참고<small>점수 미반영</small></td>
      <td className="earnings-r2-prior">{unitReady?unitFormat(unitRow?.previousValue):"—"}</td>
      <td className="earnings-r2-value"><strong>{unitReady?unitFormat(unitRow?.value):"—"}</strong>
       <small>직전 분기 대비 {unitReady?unitChange(unitRow?.change):"—"}</small></td>
      <td className="earnings-r2-release"><strong>{unitReady?"분기":"—"}</strong>
       <small>관측 {unitReady?unitRow?.observationPeriodEnd:"—"}</small></td>
      <td>{unitReady?"참고":"확인 대기"}</td>
      <td className="earnings-r2-spark">{unitReady&&unitRow?<CostSpark history={unitRow.history} label="BEA 비금융기업 단위이익의 최근 5개 분기 관측 추이"/>:"—"}</td>
      <td><ContentHelp label="비금융기업 단위이익 도움말">
       <p>BEA NIPA 표 1.15의 비금융기업 단위이익(A463RD)입니다. 실질 총부가가치 한 단위당 이익을 달러로 표시합니다. 이익률(%)이나 전년 대비 성장률이 아닙니다.</p>
       <p>최근 저장한 원자료의 개정분을 보여주며 발표 당시 확정 자료(PIT)는 아닙니다. 실적 침체 방어 점수에도 합산하지 않습니다.</p>
       {unitReady&&<p>PC 원자료 저장: {unitPcSavedKst} · D1 공개 게시: {unitD1PublishedKst}. 관측 분기와는 다른 시각입니다.</p>}
       <a href={unitSourceUrl} target="_blank" rel="noopener noreferrer">{unitSourceLabel}</a>
      </ContentHelp></td>
     </tr>
     <tr className="earnings-r2-cost-row" data-source="census-qfr-margin">
      <td><EarningsFavoriteButton id="census_qfr_manufacturing_after_tax_margin_nsa" label="미국 제조업 세후이익률"/></td>
      <th scope="row">미국 제조업 세후이익률</th>
      <td>제조업 세후이익 ÷ 순매출액 · 계절조정 전(NSA)</td>
      <td>Census QFR 참고<small>점수 미반영</small></td>
      <td className="earnings-r2-prior">{qfrReady?costFormat(qfrRow?.previousValue,"PERCENT"):"—"}</td>
      <td className="earnings-r2-value"><strong>{qfrReady?costFormat(qfrRow?.value,"PERCENT"):"—"}</strong>
       <small>직전 분기 대비 {qfrReady?costChange(qfrRow?.change,"PERCENT"):"—"}</small></td>
      <td className="earnings-r2-release"><strong>—</strong>
       <small>관측 {qfrReady?qfrRow?.observationPeriod:"—"}</small></td>
      <td>{qfrReady?"참고":"확인 대기"}</td>
      <td className="earnings-r2-spark">{qfrReady&&qfrRow?<CostSpark history={qfrRow.history} label="미국 제조업 세후이익률 최근 5개 분기 관측 추이"/>:"—"}</td>
      <td><ContentHelp label="미국 제조업 세후이익률 도움말">
       <p>미국 Census QFR 제조업의 세후이익을 순매출액으로 나눈 비율(%)입니다. 직전 분기 대비 차이는 퍼센트포인트(%p)입니다. 계절조정 전(NSA)이며 진단 점수에는 합산하지 않습니다.</p>
       <p>수집 시점 기준 개정 자료로 발표 당시 원본(PIT)은 아닙니다. 공식 발표일은 확인되지 않아 표시하지 않습니다.</p>
       <a href="https://www.census.gov/econ_getzippedfile/?programCode=QFR" target="_blank" rel="noopener noreferrer">Census QFR 원자료</a>
      </ContentHelp></td>
     </tr>
     {mfgReady&&mfgRow&&<tr className="earnings-r2-cost-row" data-source="bea-manufacturing-profit">
      <td><EarningsFavoriteButton id="bea_manufacturing_corporate_profits_yoy" label="미국 제조업 기업이익 증가율"/></td>
      <th scope="row">미국 제조업 기업이익 증가율</th>
      <td>미국 제조업(국내 비금융)의 재고평가 조정 기업이익 전년 대비 증가율</td>
      <td>BEA 제조업 참고<small>점수 미반영</small></td>
      <td className="earnings-r2-prior">{mfgProfitFormat(mfgRow.yearAgoProfitsBillionsUsdAnnualRate)}</td>
      <td className="earnings-r2-value"><strong>{mfgProfitFormat(mfgRow.currentProfitsBillionsUsdAnnualRate)}</strong>
       <small>전년 동기 대비 {mfgYoYFormat(mfgRow.value)}</small></td>
      <td className="earnings-r2-release"><strong>분기</strong>
       <small>관측 {mfgRow.observationPeriodEnd}</small></td>
      <td>참고</td>
      <td className="earnings-r2-spark"><CostSpark history={mfgHistory} label="BEA 제조업 기업이익 최근 5개 분기 금액 추이"/></td>
      <td><ContentHelp label="미국 제조업 기업이익 증가율 도움말">
       <p>BEA NIPA 표 6.16D의 미국 국내 비금융 제조업 기업이익(N400RC)입니다. 재고평가 조정이 적용된 분기 자료의 계절조정 연율(SAAR), 단위는 십억 달러입니다.</p>
       <p>전년 동기 대비 일반 증가율이며 대칭 변화율·영업이익률이 아닙니다. 현행 개정자료(발표 당시 확정 빈티지 아님)이고 실적 침체 진단 점수에는 반영하지 않습니다.</p>
       <a href="https://fred.stlouisfed.org/series/N400RC1Q027SBEA" target="_blank" rel="noopener noreferrer">BEA·FRED 원자료</a>
      </ContentHelp></td>
     </tr>}</tbody>
   </table></div>
   <div className="earnings-r2-mobile-list">{ids.map(id=>{const factor=factors.get(id),meta=labels[id],value=factor?.score??null;
    const raw=rawFactors.get(id),rawHistory=riskRawReady?riskRawPayload!.history.map(point=>({value:point.values[id]})):[];
    return <article className="earnings-r2-mobile-card" key={id} data-source={raw?"sec-stored-r4-raw":"sec-stored-r4-score"}>
     <div className="earnings-r2-mobile-head"><div className="earnings-r2-mobile-title"><EarningsFavoriteButton id={id} label={meta.name}/><div><strong>{meta.name}</strong><small>{raw?"SEC 실적 원자료 · 진단 점수 분리":"진단 구성지표"}</small></div></div>
      <ContentHelp label={meta.name+" 도움말"}><p>SEC EDGAR에서 수집한 기업 재무자료의 집계 수치입니다. 값(%)과 진단 점수(0~100점)는 다릅니다. 기존 결산 분기는 개정된 자료로 사후 재구성한 값이며 발표 당시 확정 빈티지는 아닙니다.</p><a href="https://www.sec.gov/search-filings/edgar-application-programming-interfaces" target="_blank" rel="noopener noreferrer">SEC EDGAR 원자료 안내</a></ContentHelp></div>
     <p className="earnings-r2-mobile-content">{meta.description}</p>
     <div className="earnings-r2-mobile-metrics"><div><span>이전</span><strong>{raw?riskRawFormat(raw.previousValue):"—"}</strong></div>
      <div><span>{raw?"현재 원자료":"현재 점수"}</span><strong>{raw?riskRawFormat(raw.value):validScore(value)?value.toFixed(1)+"점":"—"}</strong>
       {raw&&<small>진단 {validScore(value)?value.toFixed(1)+"점":"—"}</small>}</div>
      <div><span>결산 분기</span><strong>{dateLabel(factor?.observationDate)}</strong></div></div>
     {raw&&<div className="earnings-r2-mobile-spark"><span>실제 관측 이력</span><CostSpark history={rawHistory} label={meta.name+" 저장된 SEC 결산 원자료 추이"}/></div>}
    </article>})}
    {costIndicators.map(meta=>{const row=costRows.get(meta.id),ok=costUsable(row);return <article className="earnings-r2-mobile-card earnings-r2-cost-mobile-card" key={meta.id}>
     <div className="earnings-r2-mobile-head"><div className="earnings-r2-mobile-title">
      <EarningsFavoriteButton id={meta.id} label={meta.name}/><div>
       <strong>{meta.name}</strong><small>비용 압력 참고 · 점수 미반영 · {earningsCostDisplayStatus(row,ok)}</small>
      </div></div><ContentHelp label={meta.name+" 도움말"}><p>{meta.description}. BLS 관측값으로 실적 침체 방어 점수에 합산하지 않습니다.</p>
       <a href={"https://data.bls.gov/timeseries/"+meta.series} target="_blank" rel="noopener noreferrer">BLS 원자료</a>
      </ContentHelp></div>
     <p className="earnings-r2-mobile-content">{meta.description}</p>
     <div className="earnings-r2-mobile-metrics">
      <div><span>이전</span><strong>{ok&&row?costFormat(row.previousValue,row.unit):"—"}</strong></div>
      <div><span>현재</span><strong>{ok&&row?costFormat(row.value,row.unit):"—"}</strong>
       <small>변동 {ok&&row?costChange(row.change,row.unit):"—"}</small></div>
      <div><span>관측 기간</span><strong>{row?.observationPeriod??"—"}</strong>
       <small>{row?.frequency==="MONTHLY"?"월간":row?.frequency==="QUARTERLY"?"분기":""} · 수집 {earningsCostRetrievalDay(row?.retrievedAt)}</small></div>
     </div>
     <div className="earnings-r2-mobile-spark">
      <span>최근 이력</span>{ok&&row?<CostSpark history={row.history} label={meta.name+" 저장된 BLS 관측 추이, 결측 구간은 연결하지 않음"}/>:<span className="earnings-r2-cost-chart-empty">이력 확인 필요</span>}
     </div>
    </article>})}
    <article className="earnings-r2-mobile-card earnings-r2-cost-mobile-card" data-source="bea-s6">
     <div className="earnings-r2-mobile-head"><div className="earnings-r2-mobile-title">
      <EarningsFavoriteButton id="bea_corporate_profits_symmetric_yoy" label="미국 전체 기업이익 변화율"/><div>
       <strong>미국 전체 기업이익 변화율</strong><small>BEA · 대칭 변화율 · 점수 미반영</small>
      </div></div><ContentHelp label="미국 전체 기업이익 변화율 도움말">
       <p>BEA 기업이익의 전년 동기 대비 대칭 변화율입니다. 일반 전년비 성장률과 계산식이 다르며 진단 점수에는 포함하지 않습니다. 직전 분기와의 차이는 %p로 표시합니다.</p>
       <a href="https://www.bea.gov/data/income-saving/corporate-profits" target="_blank" rel="noopener noreferrer">BEA 원자료</a>
      </ContentHelp></div>
     <p className="earnings-r2-mobile-content">미국 전체 기업이익의 전년 동기 대비 변화</p>
     <div className="earnings-r2-mobile-metrics">
      <div><span>이전 분기</span><strong>{beaReady?costFormat(beaIndicator?.previousValue,"PERCENT"):"—"}</strong></div>
      <div><span>현재</span><strong>{beaReady?costFormat(beaIndicator?.value,"PERCENT"):"—"}</strong>
       <small>변동 {beaReady?costChange(beaDelta,"PERCENT"):"—"}</small></div>
      <div><span>관측 분기</span><strong>{beaReady?beaIndicator?.sourcePeriodEnd:"—"}</strong>
       <small>{beaNext?"다음 발표 "+beaNext:"분기 원자료"}</small></div>
     </div>
     <div className="earnings-r2-mobile-spark">
      <span>최근 이력</span>{beaReady?<CostSpark history={beaHistory} label="BEA 기업이익의 저장된 분기별 대칭 변화율 추이"/>:<span className="earnings-r2-cost-chart-empty">이력 확인 필요</span>}
     </div>
     </article>
     <article className="earnings-r2-mobile-card earnings-r2-cost-mobile-card" data-source="bea-unit-profit">
      <div className="earnings-r2-mobile-head"><div className="earnings-r2-mobile-title">
       <EarningsFavoriteButton id="bea_nonfinancial_unit_profit" label="비금융기업 단위이익"/><div>
        <strong>비금융기업 단위이익</strong><small>BEA · 실질 부가가치 한 단위당 달러 · 점수 미반영</small>
       </div></div><ContentHelp label="비금융기업 단위이익 도움말">
        <p>실질 부가가치 한 단위당 비금융기업 이익입니다. 비율(%) 또는 기업의 통상적인 이익률이 아니며 진단 점수에 포함하지 않습니다. 저장 당시 개정분입니다.</p>
        {unitReady&&<p>PC 원자료 저장: {unitPcSavedKst} · D1 공개 게시: {unitD1PublishedKst}. 관측 분기와는 다른 시각입니다.</p>}
        <a href={unitSourceUrl} target="_blank" rel="noopener noreferrer">{unitSourceLabel}</a>
       </ContentHelp></div>
      <p className="earnings-r2-mobile-content">미국 비금융기업의 실질 부가가치 한 단위당 이익</p>
      <div className="earnings-r2-mobile-metrics">
       <div><span>이전 분기</span><strong>{unitReady?unitFormat(unitRow?.previousValue):"—"}</strong></div>
       <div><span>현재</span><strong>{unitReady?unitFormat(unitRow?.value):"—"}</strong>
        <small>변동 {unitReady?unitChange(unitRow?.change):"—"}</small></div>
       <div><span>관측 분기</span><strong>{unitReady?unitRow?.observationPeriodEnd:"—"}</strong>
        <small>{unitReady?"분기 원자료":"자료 확인 대기"}</small></div>
      </div>
      <div className="earnings-r2-mobile-spark">
       <span>최근 이력</span>{unitReady&&unitRow?<CostSpark history={unitRow.history} label="BEA 비금융기업 단위이익 최근 5개 분기 추이"/>:<span className="earnings-r2-cost-chart-empty">이력 확인 필요</span>}
      </div>
     </article>
     <article className="earnings-r2-mobile-card earnings-r2-cost-mobile-card" data-source="census-qfr-margin">
      <div className="earnings-r2-mobile-head"><div className="earnings-r2-mobile-title">
       <EarningsFavoriteButton id="census_qfr_manufacturing_after_tax_margin_nsa" label="미국 제조업 세후이익률"/><div>
        <strong>미국 제조업 세후이익률</strong><small>Census QFR · 계절조정 전(NSA) · 점수 미반영</small>
       </div></div><ContentHelp label="미국 제조업 세후이익률 도움말">
        <p>제조업 세후이익을 순매출액으로 나눈 비율(%)입니다. 분기 대비 차이는 %p이며 저장 당시 개정분으로 발표 당시 원본(PIT)은 아닙니다. 진단 점수에는 합산하지 않습니다.</p>
        <a href="https://www.census.gov/econ_getzippedfile/?programCode=QFR" target="_blank" rel="noopener noreferrer">Census QFR 원자료</a>
       </ContentHelp></div>
      <p className="earnings-r2-mobile-content">미국 제조업의 세후이익 ÷ 순매출액</p>
      <div className="earnings-r2-mobile-metrics">
       <div><span>이전 분기</span><strong>{qfrReady?costFormat(qfrRow?.previousValue,"PERCENT"):"—"}</strong></div>
       <div><span>현재</span><strong>{qfrReady?costFormat(qfrRow?.value,"PERCENT"):"—"}</strong>
        <small>변동 {qfrReady?costChange(qfrRow?.change,"PERCENT"):"—"}</small></div>
       <div><span>관측 분기</span><strong>{qfrReady?qfrRow?.observationPeriod:"—"}</strong>
        <small>{qfrReady?"분기 원자료":"자료 확인 대기"}</small></div>
      </div>
      <div className="earnings-r2-mobile-spark">
       <span>최근 이력</span>{qfrReady&&qfrRow?<CostSpark history={qfrRow.history} label="미국 제조업 세후이익률 최근 5개 분기 추이"/>:<span className="earnings-r2-cost-chart-empty">이력 확인 필요</span>}
      </div>
     </article>
     {mfgReady&&mfgRow&&<article className="earnings-r2-mobile-card earnings-r2-cost-mobile-card" data-source="bea-manufacturing-profit">
      <div className="earnings-r2-mobile-head"><div className="earnings-r2-mobile-title">
       <EarningsFavoriteButton id="bea_manufacturing_corporate_profits_yoy" label="미국 제조업 기업이익 증가율"/><div>
        <strong>미국 제조업 기업이익 증가율</strong><small>BEA · 전년비 · 점수 미반영</small>
       </div></div><ContentHelp label="미국 제조업 기업이익 증가율 도움말">
        <p>재고평가 조정된 미국 국내 비금융 제조업 기업이익의 일반 전년비 증가율입니다. 금액은 십억 달러, 계절조정 연율(SAAR)입니다. 현행 개정자료이며 진단 점수에 합산하지 않습니다.</p>
        <a href="https://fred.stlouisfed.org/series/N400RC1Q027SBEA" target="_blank" rel="noopener noreferrer">BEA·FRED 원자료</a>
       </ContentHelp></div>
      <p className="earnings-r2-mobile-content">미국 제조업의 전년 같은 분기 대비 기업이익 증가율</p>
      <div className="earnings-r2-mobile-metrics">
       <div><span>전년 동기</span><strong>{mfgProfitFormat(mfgRow.yearAgoProfitsBillionsUsdAnnualRate)}</strong></div>
       <div><span>현재</span><strong>{mfgProfitFormat(mfgRow.currentProfitsBillionsUsdAnnualRate)}</strong>
        <small>전년비 {mfgYoYFormat(mfgRow.value)}</small></div>
       <div><span>관측 분기</span><strong>{mfgRow.observationPeriodEnd}</strong><small>분기 · SAAR</small></div>
      </div>
      <div className="earnings-r2-mobile-spark">
       <span>최근 이력</span><CostSpark history={mfgHistory} label="BEA 제조업 기업이익 최근 5개 분기 금액 추이"/>
      </div>
     </article>}</div>
    <p className="earnings-r2-cost-footnote">BLS 저장 관측값은 수집 당시의 자료로, 잠정 추정치나 위험 점수가 아닙니다. 같은 시계열의 상승률과 지수를 각각 표시한 항목은 별도의 독립 근거로 계산하지 않습니다. BEA 기업이익 변화율은 일반 전년비 성장률과 다른 대칭 변화율이며, BEA 비금융기업 단위이익은 달러/실질 부가가치 단위로 표시합니다. Census QFR 제조업 세후이익률은 계절조정 전 비율(%)이며 전 분기 대비 차이는 %p입니다. 모두 저장 당시 개정분이며 진단 점수에는 반영하지 않습니다. {mfgReady?"제조업 기업이익은 재고평가 조정분의 일반 전년비 증가율이며, 금액은 십억 달러·계절조정 연율(SAAR)입니다.":""}</p>
  </section>
  <Link className="cnn-return-cta" href="/">← 메인 대시보드로 돌아가기</Link>
 </>;
}

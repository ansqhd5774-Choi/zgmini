"use client";
import {Fragment,useMemo,type CSSProperties} from "react";
import Link from "next/link";
import {useStoredIndex} from "../../components/use-stored-index";
import {economicDetailById,type EconomicDomainId} from "../../lib/economic-detail-catalog";
import {liquidityStoredScoreComparisons} from "../../worker/projection-builders/liquidity-stored-history.mjs";
import {economicOneYearChart} from "../../lib/economic-trend-chart-r60.mjs";
import {consumptionAcceptedDisplayWindow,consumptionReadyDisplayWindow} from "../../lib/consumption-accepted-display-window.mjs";
import {useChartCalendarDay} from "../../hooks/use-chart-calendar-day";
import {isEconomicCalendarReadyId,readyEconomicCalendarDisplayWindow} from "../../lib/economic-ready-calendar-display-r1.mjs";
import {economicCreditCalendarDisplayWindow} from "../../lib/economic-credit-calendar-display-r1.mjs";
import {breadthCalendarDisplayWindow} from "../../lib/economic-breadth-calendar-display-r1.mjs";
import {calendarScoreDisplayWindow} from "../../lib/calendar-score-display-window-r1.mjs";
import {verifiedEconomicInflationScore,verifiedEconomicInflationChart,inflationChartDisplay} from '../../lib/economic-inflation-stored-display-r4.mjs';
import {INFLATION30_BACKCAST_POLICY} from '../../lib/market-score/inflation30-v1.mjs';
import {verifiedEconomicEmploymentScore,verifiedEconomicEmploymentChart,isEconomicEmploymentChartCurrent} from '../../lib/economic-employment-stored-display-r4.mjs';
import {economicDollarFxCalendarDisplayWindow} from '../../lib/economic-dollar-fx-calendar-display-r1.mjs';
import {economicRateCalendarDisplayWindow} from '../../lib/economic-rate-calendar-display-r1.mjs';
import {verifiedEconomicRateScore,verifiedEconomicRateChart,isEconomicRateChartCurrent,isEconomicRateComparisonUsable} from '../../lib/economic-rate-stored-display-r4.mjs';
import {verifiedEconomicCreditScore,verifiedEconomicCreditChart,isEconomicCreditChartCurrent} from '../../lib/economic-credit-stored-display-r4.mjs';
import {verifiedEconomicGrowthScore,verifiedEconomicGrowthChart,isEconomicGrowthChartCurrent} from '../../lib/economic-growth-stored-display-r4.mjs';
import {verifiedEconomicConsumptionScore,verifiedEconomicConsumptionChart,isEconomicConsumptionChartCurrent,consumptionGapGuides,consumptionGapDisplayIndicators,verifiedConsumptionGapDisplay} from '../../lib/economic-consumption-stored-display-r4.mjs';
import {verifiedEconomicEarningsScore,verifiedEconomicEarningsReferenceChart,isEconomicEarningsChartCurrent,economicEarningsSourceDate,earningsGapGuides,verifiedEconomicEarningsDisplayChart} from '../../lib/economic-earnings-stored-display-r4.mjs';
import {verifiedEconomicLiquidityScore,verifiedEconomicLiquidityChart,isEconomicLiquidityChartCurrent} from '../../lib/economic-liquidity-stored-display-r4.mjs';
import {verifiedCore8History} from '../../lib/market-score/fund-flow-core8-history-display.mjs';
import {verifiedEconomicFundFlowCore8,verifiedEconomicFundFlowScore,verifiedEconomicFundFlowChart,isEconomicFundFlowChartCurrent,economicFundFlowSourceDate} from '../../lib/economic-fund-flow-stored-display-r4.mjs';
import {verifiedEconomicBreadthScore,verifiedEconomicBreadthChart,isEconomicBreadthChartCurrent,economicBreadthSourceDate} from '../../lib/economic-breadth-stored-display-r4.mjs';
import {verifiedEconomicDollarFxScore,verifiedEconomicDollarFxChart,isEconomicDollarFxChartCurrent,economicDollarFxSourceDate} from '../../lib/economic-dollar-fx-stored-display-r4.mjs';
import {verifiedEconomicCommodityScore,verifiedEconomicCommodityChart,isEconomicCommodityChartCurrent,economicCommoditySourceDate} from '../../lib/economic-commodity-stored-display-r4.mjs';
import {MarketCardHeader} from "../market-card-header";
import {MarketScoreOrb} from "../market-score-orb";
import {MarketTrendFrame} from "../market-trend-frame";
import {isRealEconomicScoreDay} from "../../lib/economic-score-trend-date.mjs";
import {MarketFearGreedChart,type MarketFearGreedChartPoint,type MarketFearGreedChartValidPoint,type MarketRetentionSegment} from "../market-fear-greed-chart";
import {InflationMiniChart,type InflationMiniTrendPoint} from "../inflation/inflation-mini-chart";
import {ContentHelp} from "../content-help";
import {EconomicFavoriteButton} from "./economic-favorite-button";
import InflationCandidate7Inputs from "./inflation-candidate-7-inputs";
import {buildResearchInputRows,researchObservationPeriod} from "../../lib/inflation-research-table-rows.mjs";
import {inflationResearchReleaseInfo} from "../../lib/inflation-research-release-calendar.mjs";
import {creditMacroTableRows} from "../../lib/credit-macro-table-rows.mjs";

type Point={date?:string;label?:string;score?:number|null;value?:number|null;breakBefore?:boolean};
type Indicator={
 id?:string;name?:string;label?:string;status?:string;score?:number|null;
 rawStatus?:"READY"|"STALE"|"UNAVAILABLE";scoreStatus?:string;
 chartStatus?:"READY"|"PARTIAL"|"UNAVAILABLE";recentQuarterPointCount?:number;
 value?:number|null;unit?:string;displayValue?:string|null;formattedValue?:string|null;
 observationDate?:string|null;asOfDate?:string|null;availableAt?:string|null;
 retrievedAt?:string|null;
 previousValue?:number|null;previousObservationDate?:string|null;
 criterion?:string|null;criterionLabel?:string|null;
 source?:string|null;sourceDisplay?:string|null;sourceStoredAt?:string|null;sourceUrl?:string|null;description?:string|null;content?:string|null;
 researchJudgement?:{name:string;tone:"positive"|"negative"|"neutral"|"missing"};
 history?:Point[];trend?:Point[];
 releaseCadence?:string|null;nextReleaseDate?:string|null;nextRelease?:string|null;
 releaseNotice?:string|null;releaseShortNotice?:string|null;releaseSourceUrl?:string|null;
};
type Domain={
 overheat?:number|null;sectors?:Array<{id:string;name:string;weight:number;score:number|null;status:string}>;
 id:string;status?:string;score?:number|null;state?:string;modelVersion?:string|null;freshness?:string|null;interpretation?:string|null;missingFactors?:string[];
 asOfDate?:string|null;observationDate?:string|null;updatedAt?:string|null;methodologyVersion?:string|null;
 dataPhase?:"OBSERVED"|"CARRY_FORWARD";scoreChange?:number|null;
 indicators?:Indicator[];trend?:Point[];inflationBackcast?:unknown;consumptionDisplay?:unknown;earningsReferenceHistory?:unknown;
 scoreComparisons?:{week?:number|null;month?:number|null;threeMonth?:number|null;sixMonth?:number|null;year?:number|null};
};
type Snapshot={fundFlowCore8History?:unknown;fundFlowCore8?:unknown;status:string;asOfDate?:string|null;domains?:Domain[];diagnostics8?:{liquidityCrisisDefense?:{status?:string;score?:number|null;missingFactors?:string[]}}};
type ResearchSnapshot={schemaVersion?:string;status?:string;indicators?:Array<Record<string,unknown>>};
type ReleaseCalendar={sources?:Record<string,{status?:string;checkedAt?:string|null}>;events?:Array<{id?:string;source?:string;date?:string;sourceUrl?:string}>};
type EmploymentR6Display={kind:string;status:string;sourceStoredAt:number;indicators:Indicator[];summary:{chartReadyFeatures:number;chartPartialFeatures:number;scoredFeatures:number;recentlyScoredFeatures:number}};
const dated=(s:unknown):s is string=>isRealEconomicScoreDay(s);
const finite=(n:unknown):n is number=>typeof n==="number"&&Number.isFinite(n);
const validScore=(n:unknown):n is number=>finite(n)&&n>=0&&n<=100;
const dateLabel=(s?:string|null)=>typeof s==="string"&&/^\d{4}-(0[1-9]|1[0-2])$/.test(s)?s.replace("-", ". ")+"월":typeof s==="string"&&/^\d{4}-\d{2}-\d{2}/.test(s)?s.slice(0,10).replaceAll("-",". ")+".":"—";
// Match existing dashboard score bands; same score must have same meaning and line color.
const tone=(score:number|null)=>score===null?"#94a3b8":score<25?"#ef4444":score<40?"#f59e0b":score<60?"#94a3b8":score<75?"#22c55e":"#10b981";
const stage=(score:number|null)=>score===null?"확인 필요":score<25?"위험":score<40?"주의":score<60?"중립":score<75?"양호":"안정";
const judgement=(score:number|null)=>score===null?{name:"평가 없음",tone:"missing"}:score>=60?{name:"긍정",tone:"positive"}:score>=40?{name:"중립",tone:"neutral"}:{name:"부정",tone:"negative"};
const textValue=(v:unknown,unit?:string|null)=>finite(v)?String(Number(v.toFixed(Math.abs(v)>=100?1:2)))+(unit??""):"—";
const technicalSource=(source?:string|null)=>source==="STORED_PIT_HISTORY"?"공개 저장 평가점수":source??"출처 미제공";
const currentPresentation=(item:Indicator)=>{
 if((item.rawStatus==="READY"||item.rawStatus==="STALE")&&finite(item.value)){
  const detail=[item.rawStatus==="STALE"?"과거 관측":"관측",dateLabel(item.observationDate)].join(" · ");
  const score=item.rawStatus==="READY"&&item.scoreStatus==="READY"&&validScore(item.score)?` · 평가 ${item.score.toFixed(1)}점`:"";
  return {value:textValue(item.value,item.unit),detail:detail+score,type:"raw"};
 }
 if(item.status==="READY"&&item.rawStatus!=="STALE"){
  const printed=[item.displayValue,item.formattedValue].find(s=>typeof s==="string"&&s.trim());
  if(printed)return {value:printed,detail:observedPeriodLabel(item,item.observationDate??item.asOfDate),type:"raw"};
  if(finite(item.value))return {value:textValue(item.value,item.unit),detail:observedPeriodLabel(item,item.observationDate??item.asOfDate),type:"raw"};
  if(validScore(item.score))return {value:item.score.toFixed(1)+"점",detail:"저장 평가점수 · 원자료 미제공",type:"score"};
 }
 return {value:"—",detail:"원자료·평가점수 미제공",type:"missing"};
};
const observedPeriodLabel=(item:Indicator,date?:string|null)=>item.id?.startsWith("research-")?researchObservationPeriod(date,item.releaseCadence)??"—":dateLabel(date);
const indicatorDescription=(item:Indicator,label:string)=>item.content??item.description??(currentPresentation(item).type==="score"?label+"의 구성 평가점수입니다. 원자료 수치가 아닙니다.":"검증된 원자료 정보가 제공되지 않았습니다.");
const approvedGrowthLabels:Record<string,string>={G010:"제조업 신규주문",G019:"산업생산",G035:"비농업고용 증감",G060:"신규 사업체 신청"};
const indicatorLabel=(item:Indicator,domainId:string,index:number)=>item.label??item.name??(domainId==="growth"&&item.id?approvedGrowthLabels[item.id]:undefined)??item.id??"구성 지표 "+(index+1);

// Presentation-only R6 list. It does not change the currently stored R54 score,
// invoke providers, or equate a historical R54 factor with a different R6 one.
const EMPLOYMENT_R6_PUBLIC_LIST=[
 {id:"U3_UNEMPLOYMENT",label:"실업률 U3",source:"BLS CPS / LNS14000000",description:"경제활동인구 중 실업자 비율",criterionLabel:"낮을수록 좋음 · 7%"},
 {id:"U6_UNEMPLOYMENT",label:"광의실업률 U6",source:"BLS CPS / LNS13327709",description:"실업·잠재구직자·비자발적 시간제 비율",criterionLabel:"낮을수록 좋음 · 5%"},
 {id:"LFPR",label:"경제활동참가율",source:"BLS CPS / LNS11300000",description:"노동시장 참여 인구 비율",criterionLabel:"높을수록 좋음 · 4%"},
 {id:"EPOP",label:"고용률",source:"BLS CPS / LNS12300000",description:"16세 이상 인구 중 취업자 비율",criterionLabel:"높을수록 좋음 · 4%"},
 {id:"PAYEMS_MOM",label:"비농업고용 월간 증감",source:"BLS CES / CES0000000001",description:"비농업 일자리의 전월 증감",criterionLabel:"높을수록 좋음 · 4%"},
 {id:"PAYEMS_3M_AVG",label:"비농업고용 3개월 평균 증감",source:"BLS CES / CES0000000001",description:"비농업 일자리 증감의 3개월 평균",criterionLabel:"높을수록 좋음 · 6%"},
 {id:"PAYEMS_ACCEL",label:"비농업고용 증가 가속도",source:"BLS CES / CES0000000001",description:"3개월 평균 고용 증감의 변화",criterionLabel:"높을수록 좋음 · 4%"},
 {id:"AVG_WEEKLY_HOURS",label:"민간 평균 주당 근로시간",source:"BLS CES / CES0500000002",description:"민간 근로자 주당 평균 근로시간",criterionLabel:"높을수록 좋음 · 3%"},
 {id:"TEMP_HELP",label:"임시직 고용",source:"BLS CES / CES6056132001",description:"임시 인력공급업 고용 인원",criterionLabel:"높을수록 좋음 · 3%"},
 {id:"INITIAL_CLAIMS",label:"신규 실업수당 청구",source:"DOL / 전국 주간 청구",description:"주간 신규 실업보험 청구 건수",criterionLabel:"낮을수록 좋음 · 3%"},
 {id:"INITIAL_CLAIMS_4W",label:"신규 실업수당 청구 4주 평균",source:"DOL / 전국 주간 청구",description:"신규 청구 건수의 4주 평균",criterionLabel:"낮을수록 좋음 · 5%"},
 {id:"CONTINUED_CLAIMS",label:"계속 실업수당 청구",source:"DOL / 전국 주간 청구",description:"실업보험 계속 청구자 수",criterionLabel:"낮을수록 좋음 · 4%"},
 {id:"IUR",label:"실업보험 수급률",source:"DOL / 전국 주간 청구",description:"보험 적용 고용 대비 수급 비율",criterionLabel:"낮을수록 좋음 · 4%"},
 {id:"STATE_CLAIMS_BREADTH",label:"주별 실업수당 확산도",source:"DOL ETA 539 / 주별 청구",description:"전년 대비 청구 증가 주의 비율",criterionLabel:"낮을수록 좋음 · 4%"},
 {id:"JOLTS_OPENINGS_RATE",label:"JOLTS 구인율",source:"BLS JOLTS / JOR",description:"월말 미충원 구인 공석 비율",criterionLabel:"높을수록 좋음 · 4.5%"},
 {id:"JOLTS_HIRES_RATE",label:"JOLTS 채용률",source:"BLS JOLTS / HIR",description:"월간 채용 인원 비율",criterionLabel:"높을수록 좋음 · 4.5%"},
 {id:"JOLTS_QUITS_RATE",label:"JOLTS 자발적 퇴직률",source:"BLS JOLTS / QUR",description:"자발적 퇴직자 비율",criterionLabel:"높을수록 좋음 · 3%"},
 {id:"JOLTS_LAYOFFS_RATE",label:"JOLTS 해고율",source:"BLS JOLTS / LDR",description:"해고·감원된 근로자 비율",criterionLabel:"낮을수록 좋음 · 3%"},
 {id:"AHE_YOY",label:"평균 시간당 임금 전년 대비",source:"BLS CES / CES0500000003",description:"시간당 임금의 전년 대비 증가율",criterionLabel:"중간이 좋음 · 2.5%"},
 {id:"ECI_12M",label:"고용비용지수 ECI 12개월 변화",source:"BLS ECI / CIU1010000000000A",description:"총보상 고용비용의 12개월 변화율",criterionLabel:"중간이 좋음 · 2.5%"},
 {id:"INDUSTRY_DIFFUSION_3M",label:"산업별 고용 확산지수",source:"BLS CES / CES0500000022",description:"산업 전반의 3개월 고용 증가 확산",criterionLabel:"높을수록 좋음 · 4.5%"},
 {id:"STATE_EMP_DIFFUSION_3M",label:"주별 고용 확산지수",source:"BLS CES State & Area",description:"주별 3개월 고용 증가 확산",criterionLabel:"높을수록 좋음 · 6%"},
 {id:"MSA_EMP_DIFFUSION_3M",label:"도시권 고용 확산지수",source:"BLS CES State & Area",description:"대도시권별 3개월 고용 증가 확산",criterionLabel:"높을수록 좋음 · 4.5%"},
 {id:"BED_GROSS_GAINS_RATE",label:"BED 총고용 증가율",source:"BLS BED",description:"사업체 확장·신설 일자리 증가율",criterionLabel:"높을수록 좋음 · 1%"},
 {id:"BED_GROSS_LOSSES_RATE",label:"BED 총고용 감소율",source:"BLS BED",description:"사업체 축소·폐업 일자리 감소율",criterionLabel:"낮을수록 좋음 · 1%"},
 {id:"BED_NET_GROSS_RATE",label:"BED 순고용 증감률",source:"BLS BED",description:"총 일자리 증가율−감소율",criterionLabel:"높을수록 좋음 · 1%"},
 {id:"BED_SMALL_FIRM_NET",label:"BED 소기업 순고용",source:"BLS BED",description:"소기업 일자리 순증감",criterionLabel:"높을수록 좋음 · 0.75%"},
 {id:"BED_STATE_BREADTH",label:"BED 주별 고용 확산도",source:"BLS BED",description:"일자리 순증가 주의 비율",criterionLabel:"높을수록 좋음 · 0.75%"},
 {id:"BED_BIRTH_DEATH_NET",label:"BED 사업체 탄생·소멸 순변화",source:"BLS BED",description:"사업체 탄생률−소멸률",criterionLabel:"높을수록 좋음 · 0.5%"},
] as const;

function employmentListRows(stored:Indicator[]):Indicator[]{
 const byR6Id=new Map(stored.filter(item=>typeof item.id==="string").map(item=>[item.id!,item]));
 return EMPLOYMENT_R6_PUBLIC_LIST.map(item=>{
  const saved=byR6Id.get(item.id);
  return saved?{...saved,id:item.id,label:item.label,source:item.source,
   status:saved.scoreStatus??saved.status,content:item.description,criterionLabel:item.criterionLabel}:{
   id:item.id,label:item.label,source:item.source,status:"PENDING",criterionLabel:item.criterionLabel,
   content:item.description,
  };
 });
}

function normalizeTrend(points:Point[]|undefined){
 const byDay=new Map<string,number>();
 for(const p of Array.isArray(points)?points:[]){
  const d=p?.date??p?.label,v=p?.score??p?.value;
  if(dated(d)&&validScore(v))byDay.set(d,v);
 }
 return [...byDay].sort(([a],[b])=>a.localeCompare(b)).map(([label,value])=>({label,value}));
}
function indicatorTrend(item:Indicator):InflationMiniTrendPoint[]{
 const rows=Array.isArray(item.trend)?item.trend:Array.isArray(item.history)?item.history:[];
 return rows.flatMap(p=>{
  const date=p?.date??p?.label,value=p?.value??p?.score;
  return (dated(date)||(typeof date==="string"&&/^\d{4}-(0[1-9]|1[0-2])$/.test(date)))&&finite(value)?[{date,value,breakBefore:p.breakBefore===true}]:[];
 });
}
function IndicatorHelp({item,title}:{item:Indicator;title:string}){
 const href=typeof item.sourceUrl==="string"&&/^https:\/\//.test(item.sourceUrl)?item.sourceUrl:null;
 return <ContentHelp label={title+" 도움말"}><p>{indicatorDescription(item,title)}</p>
  {item.id?.startsWith("credit-macro-")&&<p>{item.description}</p>}
  <p>원자료와 0~100점은 서로 다른 값입니다. 결측은 0점이 아닙니다.</p>
  <p>관측일: {dateLabel(item.observationDate??item.asOfDate)} · 출처: {technicalSource(item.source)}</p>
  {item.source==="Federal Reserve / RRPONTSYD active transform"&&<p>ZGMINI의 RRPONTSYD 자체 계산 파생 점수이며 New York Fed의 공식 점수나 승인·추천이 아닙니다. © 2026 Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.</p>}
  {item.retrievedAt&&<p>원천 최종 조회일: {dateLabel(item.retrievedAt)}</p>}
  {href&&<a href={href} target="_blank" rel="noopener noreferrer">공개 원문 열기 ↗</a>}
 </ContentHelp>;
}
export default function EconomicDetailPanel({id}:{id:EconomicDomainId}){
 const config=economicDetailById(id)!;
 const {payload,loading,error}=useStoredIndex<Snapshot>("/api/market-score");
 const {payload:researchPayload,loading:researchLoading,error:researchError}=useStoredIndex<ResearchSnapshot>("/api/inflation-causal-inputs",null,id==="inflation");
 const {payload:releaseCalendar}=useStoredIndex<ReleaseCalendar>("/api/release-calendar",null,id==="inflation");
 const {payload:employmentData,loading:employmentLoading,error:employmentError}=useStoredIndex<EmploymentR6Display>("/api/employment-r6/observations",null,id==="employment");
 const {payload:creditMacroData,error:creditMacroError}=useStoredIndex<unknown>("/api/credit-macro-stress/",null,id==="credit");
 const domain=payload?.domains?.find(item=>item.id===id);
 const core8=id==="fundFlows"?verifiedEconomicFundFlowCore8(payload?.fundFlowCore8):null;
 const liquidityDiagnostic=payload?.diagnostics8?.liquidityCrisisDefense;
 const calendarDay=useChartCalendarDay();
 const score=id==="breadth"&&error?null:id==="inflation"?verifiedEconomicInflationScore(domain,payload?.asOfDate):id==="employment"?verifiedEconomicEmploymentScore(domain,payload?.asOfDate):id==="rates"?verifiedEconomicRateScore(domain,payload?.asOfDate):id==="credit"?verifiedEconomicCreditScore(domain,payload?.asOfDate):id==="growth"?verifiedEconomicGrowthScore(domain,payload?.asOfDate):id==="consumption"?verifiedEconomicConsumptionScore(domain,payload?.asOfDate):id==="earnings"?verifiedEconomicEarningsScore(domain,payload?.asOfDate):id==="liquidity"?verifiedEconomicLiquidityScore(domain,payload?.asOfDate,liquidityDiagnostic):id==="fundFlows"?(core8?core8.score:verifiedEconomicFundFlowScore(domain,payload?.asOfDate)):id==="breadth"?verifiedEconomicBreadthScore(domain,payload?.asOfDate):id==="dollarFx"?verifiedEconomicDollarFxScore(domain,payload?.asOfDate):id==="commodities"?verifiedEconomicCommodityScore(domain,payload?.asOfDate):domain?.status==="READY"&&validScore(domain.score)?domain.score:null;
 const employmentChart=useMemo(()=>verifiedEconomicEmploymentChart(domain,payload?.asOfDate,score),[domain,payload?.asOfDate,score]);
 const employmentChartCurrent=isEconomicEmploymentChartCurrent(employmentChart,payload?.asOfDate,score);
 const rateChart=useMemo(()=>verifiedEconomicRateChart(domain,payload?.asOfDate,score),[domain,payload?.asOfDate,score]);
 const rateDisplayWindow=useMemo(()=>id==='rates'?economicRateCalendarDisplayWindow(domain,payload?.asOfDate,calendarDay??payload?.asOfDate,Boolean(error)):null,[id,domain,payload?.asOfDate,calendarDay,error]);
 const rateChartCurrent=isEconomicRateChartCurrent(rateChart,payload?.asOfDate,score);
 const creditChart=useMemo(()=>verifiedEconomicCreditChart(domain,payload?.asOfDate,score),[domain,payload?.asOfDate,score]);
 const creditChartCurrent=isEconomicCreditChartCurrent(creditChart,payload?.asOfDate,score);
 const growthChart=useMemo(()=>verifiedEconomicGrowthChart(domain,payload?.asOfDate,score),[domain,payload?.asOfDate,score]);
 const growthChartCurrent=isEconomicGrowthChartCurrent(growthChart,payload?.asOfDate,score);
 const consumptionWindow=useMemo(()=>id!=="consumption"?null:score===null?consumptionAcceptedDisplayWindow(domain,payload?.asOfDate,calendarDay??payload?.asOfDate,"1Y",Boolean(error)):consumptionReadyDisplayWindow(domain,payload?.asOfDate,calendarDay??payload?.asOfDate,"1Y",Boolean(error)),[id,domain,payload?.asOfDate,score,calendarDay,error]);
 const consumptionChart=useMemo(()=>consumptionWindow?.points??verifiedEconomicConsumptionChart(domain,payload?.asOfDate,score),[consumptionWindow,domain,payload?.asOfDate,score]);
 const consumptionChartCurrent=isEconomicConsumptionChartCurrent(consumptionChart,domain,payload?.asOfDate,score);
 const earningsReferenceChart=useMemo(()=>verifiedEconomicEarningsReferenceChart(domain,payload?.asOfDate,score),[domain,payload?.asOfDate,score]);
 const earningsReferenceComparisons=id==="earnings"&&earningsReferenceChart.length>0;
 const earningsChart=useMemo(()=>earningsReferenceComparisons?earningsReferenceChart:verifiedEconomicEarningsDisplayChart(domain,payload?.asOfDate,score),[earningsReferenceComparisons,earningsReferenceChart,domain,payload?.asOfDate,score]);
 const earningsChartCurrent=isEconomicEarningsChartCurrent(earningsChart,domain,payload?.asOfDate,score);
 const liquidityChart=useMemo(()=>verifiedEconomicLiquidityChart(domain,payload?.asOfDate,score,liquidityDiagnostic),[domain,payload?.asOfDate,score,liquidityDiagnostic]);
 const liquidityChartCurrent=isEconomicLiquidityChartCurrent(liquidityChart,domain,payload?.asOfDate,score,liquidityDiagnostic);
 const fundFlowChart=useMemo(()=>core8?verifiedCore8History(payload?.fundFlowCore8History,core8):verifiedEconomicFundFlowChart(domain,payload?.asOfDate,score),[core8,domain,payload?.asOfDate,payload?.fundFlowCore8History,score]);
 const fundFlowChartCurrent=core8?fundFlowChart.length>0:isEconomicFundFlowChartCurrent(fundFlowChart,domain,payload?.asOfDate,score);
 const readyCalendarWindow=useMemo(()=>isEconomicCalendarReadyId(id)?readyEconomicCalendarDisplayWindow(domain,payload?.asOfDate,calendarDay??payload?.asOfDate??null,"1Y",Boolean(error),liquidityDiagnostic):null,[id,domain,payload?.asOfDate,calendarDay,error,liquidityDiagnostic]);
  const creditCalendarWindow=useMemo(()=>id==="credit"?economicCreditCalendarDisplayWindow(domain,payload?.asOfDate,calendarDay??payload?.asOfDate??null,"1Y",Boolean(error)):null,[id,domain,payload?.asOfDate,calendarDay,error]);
 const breadthChart=useMemo(()=>verifiedEconomicBreadthChart(domain,payload?.asOfDate,score),[domain,payload?.asOfDate,score]);
 const breadthChartCurrent=isEconomicBreadthChartCurrent(breadthChart,domain,payload?.asOfDate,score);
 const breadthCalendarWindow=useMemo(()=>id==="breadth"&&breadthChartCurrent?breadthCalendarDisplayWindow(domain,payload?.asOfDate,calendarDay??payload?.asOfDate??null,"1Y",Boolean(error)):null,[id,domain,payload?.asOfDate,breadthChartCurrent,calendarDay,error]);
 const employmentCalendarWindow=useMemo(()=>id==="employment"&&employmentChartCurrent&&dated(payload?.asOfDate)?calendarScoreDisplayWindow({key:"EMPLOYMENT:STORED_DAILY",rows:employmentChart.map(p=>({date:p.date,score:p.score})),displayDay:calendarDay??payload?.asOfDate,period:"1Y",state:error?"SOURCE_FAILED":"UNKNOWN"}):null,[id,employmentChartCurrent,employmentChart,payload?.asOfDate,calendarDay,error]);
 const rateComparisonUsable=useMemo(()=>id==="rates"&&isEconomicRateComparisonUsable(rateChart,payload?.asOfDate,score),[id,rateChart,payload?.asOfDate,score]);
const calendarWindow=consumptionWindow??creditCalendarWindow??breadthCalendarWindow??readyCalendarWindow;
 const dollarFxCalendarWindow=useMemo(()=>id==='dollarFx'?economicDollarFxCalendarDisplayWindow(domain,payload?.asOfDate,calendarDay??payload?.asOfDate,Boolean(error)):null,[id,domain,payload?.asOfDate,calendarDay,error]);
 const activeCalendarWindow=id==='dollarFx'&&dollarFxCalendarWindow?{...dollarFxCalendarWindow,points:dollarFxCalendarWindow.displayPoints,retentionSegments:dollarFxCalendarWindow.displayRetentionSegments}:id==="earnings"&&domain?.methodologyVersion==="E1-R5"&&!earningsReferenceComparisons?null:calendarWindow??employmentCalendarWindow;
 const core8DisplayChart:MarketFearGreedChartPoint[]=core8?fundFlowChart:[];
 const core8AxisLabels=new Map(core8DisplayChart.map(p=>[p.date,p.date.slice(5,7)]));
 const core8AxisTicks=Array.from(new Set(Array.from({length:Math.min(7,core8DisplayChart.length)},(_,i)=>core8DisplayChart[Math.round(i*(core8DisplayChart.length-1)/Math.max(1,Math.min(7,core8DisplayChart.length)-1))].date)));
 const core8Last=core8DisplayChart.findLast(p=>validScore(p.score));
 const core8LatestPoint:MarketFearGreedChartValidPoint|null=core8Last&&validScore(core8Last.score)?{date:core8Last.date,score:core8Last.score}:null;


 const dollarFxChart=useMemo(()=>verifiedEconomicDollarFxChart(domain,payload?.asOfDate,score),[domain,payload?.asOfDate,score]);
 const dollarFxChartCurrent=isEconomicDollarFxChartCurrent(dollarFxChart,domain,payload?.asOfDate,score);
 const commodityChart=useMemo(()=>verifiedEconomicCommodityChart(domain,payload?.asOfDate,score),[domain,payload?.asOfDate,score]);
 const commodityV11=id==="commodities"&&domain?.methodologyVersion==="COMMODITIES_V11_MIDRANK";
 const commodityChartCurrent=isEconomicCommodityChartCurrent(commodityChart,domain,payload?.asOfDate,score);
 const inflationChart=useMemo(()=>verifiedEconomicInflationChart(domain,payload?.asOfDate,score),[domain,payload?.asOfDate,score]);
 const inflationDisplay=useMemo(()=>inflationChartDisplay(domain,payload?.asOfDate,score),[domain,payload?.asOfDate,score]);
 const history=useMemo(()=>normalizeTrend(id==="inflation"?inflationChart:id==="employment"?employmentChart:id==="rates"?rateChart:id==="credit"?creditChart:id==="growth"?growthChart:id==="consumption"?consumptionChart:id==="earnings"?earningsChart:id==="liquidity"?liquidityChart:id==="fundFlows"?fundFlowChart:id==="breadth"?breadthChart:id==="dollarFx"?dollarFxChart:id==="commodities"?commodityChart:domain?.trend),[id,inflationChart,employmentChart,rateChart,creditChart,growthChart,consumptionChart,earningsChart,liquidityChart,fundFlowChart,breadthChart,dollarFxChart,commodityChart,domain?.trend]);
 const oneYear=useMemo(()=>{
  const latest=history.at(-1)?.label;
  if(!latest)return [];
  const start=new Date(latest+"T00:00:00Z");start.setUTCFullYear(start.getUTCFullYear()-1);
  return history.filter(p=>p.label>=start.toISOString().slice(0,10));
 },[history]);
 // Keep saved-value history unchanged. Only W01's validated display policy
 // uses its own historical series for the detail comparisons.
 const chart:MarketFearGreedChartPoint[]=useMemo(()=>id==="inflation"?inflationDisplay.points:id==="employment"?employmentChart:id==="rates"?rateChart:id==="credit"?creditChart:id==="growth"?growthChart:id==="consumption"?consumptionChart:id==="earnings"?earningsChart:id==="liquidity"?liquidityChart:id==="fundFlows"?fundFlowChart:id==="breadth"?breadthChart:id==="dollarFx"?dollarFxChart:id==="commodities"?commodityChart:economicOneYearChart(domain?.trend),[id,inflationDisplay,inflationChart,employmentChart,rateChart,creditChart,growthChart,consumptionChart,earningsChart,liquidityChart,fundFlowChart,breadthChart,dollarFxChart,commodityChart,domain?.trend]);
 const displayChart:MarketFearGreedChartPoint[]=(id==='rates'?rateDisplayWindow?.displayPoints:id==='breadth'?breadthCalendarWindow?.displayPoints:undefined)??activeCalendarWindow?.points??chart;
 const last=displayChart.findLast(point=>validScore(point.score));
 const latestPoint:MarketFearGreedChartValidPoint|null=last&&validScore(last.score)?{date:last.date,score:last.score}:null;
 const chartSpanDays=displayChart.length>=2?Math.round((Date.parse(displayChart.at(-1)!.date+"T00:00:00Z")-Date.parse(displayChart[0].date+"T00:00:00Z"))/86400000):0;
 const axisLabels=new Map(displayChart.map(p=>[p.date,chartSpanDays<=45?`${p.date.slice(5,7)}.${p.date.slice(8,10)}`:p.date.slice(5,7)]));
 const axisTicks=(()=>{
  const n=displayChart.length;
  if(n<=1)return displayChart.map(p=>p.date);
  const step=Math.max(1,Math.floor((n-1)/6));
  const minEndGap=Math.max(1,Math.floor(step*0.6));
  const idx:number[]=[];
  for(let i=0;i<n-1;i+=step)idx.push(i);
  if(idx.length>1&&(n-1)-idx.at(-1)!<minEndGap)idx.pop();
  idx.push(n-1);
  return Array.from(new Set(idx.map(i=>displayChart[i].date)));
 })();
 const lastSavedHistory=history.at(-1)??null;
 const periodSourceMismatch=id==="rates"?Boolean(score!==null&&lastSavedHistory&&Math.abs(lastSavedHistory.value-score)>0.05):Boolean(score!==null&&lastSavedHistory&&Math.abs(lastSavedHistory.value-score)>1e-6);
 const inflationDisplayComparisons=id==="inflation"&&inflationDisplay.policy===INFLATION30_BACKCAST_POLICY;
 const computed=liquidityStoredScoreComparisons(history,lastSavedHistory?.label??"",score);
 const displayHistory=inflationDisplayComparisons?normalizeTrend(inflationDisplay.points):[];
 const displayPeriods=inflationDisplayComparisons?liquidityStoredScoreComparisons(displayHistory,displayHistory.at(-1)?.label??"",score):null;
 // Explicit stored comparisons take priority; derive missing slots ONLY from an
 // actually matching current score and saved historical observations.
 const producer=domain?.scoreComparisons;
 const periods=displayPeriods??{
  week:producer?.week??computed.week,
  month:producer?.month??computed.month,
  threeMonth:producer?.threeMonth??computed.threeMonth,
  sixMonth:producer?.sixMonth??computed.sixMonth,
  year:producer?.year??computed.year,
 };
 const hasVerifiedPeriodComparisons=(id!=="inflation"||(score!==null&&inflationChart.length>0))&&(id!=="rates"||(score!==null&&(rateChartCurrent||rateComparisonUsable)))&&(id!=="credit"||(score!==null&&creditChartCurrent))&&(id!=="growth"||(score!==null&&growthChartCurrent))&&(id!=="consumption"||(score!==null&&consumptionChartCurrent))&&(id!=="earnings"||(score!==null&&earningsChartCurrent))&&(id!=="liquidity"||(score!==null&&liquidityChartCurrent))&&(id!=="fundFlows"||(score!==null&&fundFlowChartCurrent))&&(id!=="breadth"||(score!==null&&breadthChartCurrent))&&(id!=="dollarFx"||(score!==null&&dollarFxChartCurrent))&&(id!=="commodities"||(score!==null&&commodityChartCurrent))&&Object.values(periods).some(value=>typeof value==="number"&&Number.isFinite(value));
 const consumptionDisplayComparisons=id==='consumption'&&consumptionWindow&&'reconstructed' in consumptionWindow&&consumptionWindow.reconstructed;
 const growthReferenceComparisons=id==='growth'&&readyCalendarWindow&&'reconstructed' in readyCalendarWindow;
 const growthReconstructed=Boolean(growthReferenceComparisons&&readyCalendarWindow.reconstructed);
 const comparisonPeriods=core8?computed:growthReferenceComparisons?readyCalendarWindow.periods:consumptionDisplayComparisons?consumptionWindow.periods:id==="consumption"&&score===null?consumptionWindow?.periods??periods:activeCalendarWindow?.periods&&id!=='dollarFx'?{
  week:activeCalendarWindow.periods.week??(score!==null?periods.week:null),
  month:activeCalendarWindow.periods.month??(score!==null?periods.month:null),
  threeMonth:activeCalendarWindow.periods.threeMonth??(score!==null?periods.threeMonth:null),
  sixMonth:activeCalendarWindow.periods.sixMonth??(score!==null?periods.sixMonth:null),
  year:activeCalendarWindow.periods.year??(score!==null?periods.year:null),
 }:consumptionWindow?.periods??periods;
 const comparisons=[{label:"1주",value:comparisonPeriods.week??null},{label:"1개월",value:comparisonPeriods.month??null},{label:"3개월",value:comparisonPeriods.threeMonth??null},{label:"6개월",value:comparisonPeriods.sixMonth??null},{label:"1년",value:comparisonPeriods.year??null}]
  .map(item=>(id==="inflation"&&(score===null||inflationChart.length===0))||(id==="employment"&&(score===null||!employmentChartCurrent))||(id==="rates"&&(score===null||(!rateChartCurrent&&!rateComparisonUsable)))||(id==="credit"&&(score===null||!creditChartCurrent))||(id==="growth"&&(score===null||(!growthReferenceComparisons&&!growthChartCurrent)))||(id==="consumption"&&!consumptionWindow&&(score===null||!consumptionChartCurrent))||(id==="earnings"&&(score===null||!earningsChartCurrent))||(id==="liquidity"&&(score===null||!liquidityChartCurrent))||(id==="fundFlows"&&(score===null||!fundFlowChartCurrent))||(id==="breadth"&&(score===null||!breadthChartCurrent))||(id==="dollarFx"&&(score===null||!dollarFxChartCurrent))||(id==="commodities"&&(score===null||!commodityChartCurrent))?{...item,value:null}:item);
 const gapIndicators=id==='consumption'?consumptionGapDisplayIndicators(domain,payload?.asOfDate):null;
 const core8Labels:Record<string,string>={C1_NET_LIQ:"순유동성",C2_RETAIL_MMF:"소매 MMF",C3_BANK_DEPOSITS:"은행 예금",C4_FUND_NET_FLOW:"펀드 순유입",C5_INDEX_NONINDEX_OUTFLOW:"펀드 유출압력",C6_TIC_TOTAL_FLOW:"해외 증권 순매수",C7_TIC_MFH:"해외 국채 보유",C8_SHORT_FUNDING:"단기 자금조달"};
 const core8Rows:Indicator[]|null=core8?Object.entries(core8.rows as Record<string,{data_status:string;raw_value:number|null;previous_raw:number|null;score:number|null;unit:string|null;observation_date:string|null;release_date:string|null;is_stale:boolean;weight_effective:number;source_url:string|null}>).map(([key,row])=>({id:key,label:core8Labels[key]??key,status:row.score!==null||row.raw_value!==null?"READY":"UNAVAILABLE",score:row.score,value:row.raw_value,previousValue:row.previous_raw,unit:row.unit?" "+row.unit:undefined,rawStatus:row.data_status==="RAW_PRESENT"?(row.is_stale?"STALE":"READY"):"UNAVAILABLE",scoreStatus:row.score===null?"UNAVAILABLE":"READY",observationDate:row.observation_date,source:row.source_url,sourceUrl:row.source_url,criterionLabel:`유효 가중치 ${(row.weight_effective*100).toFixed(1)}%`,description:`${row.data_status}${row.is_stale?" · 지연":""}${row.score!==null?` · 평가 ${row.score.toFixed(1)}점`:""}`,releaseNotice:row.release_date?`실제 발표 ${dateLabel(row.release_date)}`:null})):null;
 const storedObservations:Indicator[]=gapIndicators??((id==="inflation"||id==="employment"||id==="rates"||id==="credit"||id==="growth"||id==="consumption"||id==="earnings"||id==="liquidity"||id==="fundFlows"||id==="breadth"||id==="dollarFx"||id==="commodities")&&score===null?[]:(domain?.indicators??[])).filter((row):row is Indicator=>Boolean(row&&typeof row==="object"));
 const observations=storedObservations;
 const easternParts=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
 const easternToday=["year","month","day"].map(part=>easternParts.find(item=>item.type===part)?.value??"").join("-");
 const researchRows=id==="inflation"?(buildResearchInputRows(researchPayload) as Indicator[]).map(item=>{
  const release=inflationResearchReleaseInfo(item.id?.replace(/^research-/,"")??"",releaseCalendar,easternToday);
   return {...item,nextReleaseDate:release.nextReleaseDate,releaseNotice:release.text,releaseShortNotice:release.shortText,releaseSourceUrl:release.sourceUrl};
 }):[];
 const displayObservations=id==="inflation"?researchRows:id==="employment"?employmentListRows(employmentData?.indicators??[]):observations;
 const creditDisplayRows:Indicator[]=id==="credit"?[...observations,...creditMacroTableRows(creditMacroData)]:core8Rows??displayObservations;
 const researchReady=researchRows.filter(x=>x.status==="READY").length;
 const scored=storedObservations.filter(item=>item.status==="READY"&&validScore(item.score));
 const ranked=[...(core8Rows?core8Rows.filter(item=>item.status==="READY"&&validScore(item.score)):scored)].sort((a,b)=>(b.score??0)-(a.score??0));
 const highCount=Math.min(3,Math.ceil(ranked.length/2)),lowCount=Math.min(3,Math.floor(ranked.length/2));
 const strongest=ranked.slice(0,highCount);
 const weakest=ranked.slice(ranked.length-lowCount).reverse();
 const date=id==="commodities"?score!==null?economicCommoditySourceDate(domain,payload?.asOfDate):null:id==="dollarFx"?dollarFxCalendarWindow?payload?.asOfDate:score!==null?economicDollarFxSourceDate(domain,payload?.asOfDate):null:id==="breadth"?score!==null&&!error&&economicBreadthSourceDate(domain,payload?.asOfDate)&&dated(payload?.asOfDate)?payload.asOfDate:null:id==="earnings"&&score!==null?economicEarningsSourceDate(domain,payload?.asOfDate):id==="fundFlows"?core8?(Object.values(core8.rows)[0] as {as_of:string}).as_of.slice(0,10):score!==null?economicFundFlowSourceDate(domain,payload?.asOfDate):null:dated(domain?.asOfDate)?domain.asOfDate:dated(payload?.asOfDate)?payload.asOfDate:null;
 const v11=id==="breadth"&&domain?.methodologyVersion==="BREADTH_V11_FIXED_5F_OBSERVED_EMA3_CONTINUITY";
 const v9=v11||(id==="breadth"&&domain?.methodologyVersion==="BREADTH_R10_V9_FIXED_5F_VALID_OBSERVATION_SHADOW");
 const v9Pending=v9&&domain?.dataPhase==="CARRY_FORWARD";
 const observed=dated(domain?.observationDate)?domain.observationDate:null;
 const v9Delta=v9&&finite(domain?.scoreChange)?domain.scoreChange:null;
 const publicNote=core8?`Core8 · ${core8.mode}`:v11?"저장 평가 · V11":v9?"저장 평가 · V9":id==="rates"?domain?.modelVersion??"공개 저장 결과":domain?.methodologyVersion??"공개 저장 결과";
 const lastAccepted=id==='consumption'?verifiedConsumptionGapDisplay(domain,payload?.asOfDate)?.lastAccepted??null:null;
 const displayScore=score??lastAccepted?.score??null;
 const color=tone(displayScore);
 return <div className="economic-detail-page" data-economic-domain={id} style={{"--econ-accent":color} as CSSProperties}>
  <section className="cnn-reference-panel fg-card fg-shared-shell inflation-target-card economic-target-card" data-testid={"economic-"+id+"-hero"} aria-busy={loading} data-market-state={loading?"loading":score===null?"unavailable":"ready"} data-history-alignment={score===null?"unavailable":!lastSavedHistory?"missing":periodSourceMismatch?"mismatch":"matched"}>
   <div className="fg-header-slot"><MarketCardHeader flag="/flags/us.svg" eyebrow="ZGMINI ECONOMIC DETAIL" title={"미국 "+config.name} description="저장된 시장 점수 기준" dateLabel="데이터 기준일" date={dateLabel(lastAccepted?.date??date)} source={publicNote}/></div>
   <div className="fg-content-slot">
    <div className="fg-score-slot"><MarketScoreOrb score={loading||displayScore===null?"—":displayScore.toFixed(1)} state={loading?"확인 중":stage(displayScore)} variant="hero" comparisonItems={comparisons} comparisonAriaLabel={config.name+" 시장 우호점수 기간별 변화"+(inflationDisplayComparisons||consumptionDisplayComparisons||growthReconstructed?" (재계산 이력 포함, 당시 저장 점수 아님)":"")}/>{v9&&score!==null&&<div className="economic-v9-status" data-testid="breadth-v9-update"><span>{v9Pending?"집계 중":"자료 반영"} · 관측 {dateLabel(observed)}</span>{v9Delta!==null&&Math.abs(v9Delta)>0.0000001&&<strong data-move={v9Delta>0?"up":"down"}>{v9Delta>0?"▲":"▽"}{Math.abs(v9Delta).toFixed(1)}</strong>}</div>}</div>
    <MarketTrendFrame className="fg-analysis-slot"><div className="fg-chart-slot"><div className="fg-renderer">{core8?<MarketFearGreedChart data={core8DisplayChart} axisTicks={core8AxisTicks} axisLabels={core8AxisLabels} latestPoint={core8LatestPoint} showExtrema={core8DisplayChart.filter(point=>validScore(point.score)).length>=3} instanceKey="economic-core8" gradientId="economic-core8-fill" color={color} formatTooltipLabel={dateLabel} marketScoreBands emptyLabel={loading?"불러오는 중":"저장된 점수 이력 없음"}/>:<MarketFearGreedChart data={displayChart} axisTicks={axisTicks} axisLabels={axisLabels} latestPoint={latestPoint} timeAxis={rateDisplayWindow?.timeAxis??activeCalendarWindow?.timeAxis} leftRenderPredecessor={id==='consumption'&&consumptionWindow&&'leftRenderPredecessor' in consumptionWindow?consumptionWindow.leftRenderPredecessor as MarketFearGreedChartValidPoint|null:undefined} retentionSegments={(id==='rates'?rateDisplayWindow?.displayRetentionSegments:id==='breadth'?breadthCalendarWindow?.displayRetentionSegments:activeCalendarWindow?.retentionSegments) as MarketRetentionSegment[]|undefined} calendarAxisInspection={Boolean(rateDisplayWindow??activeCalendarWindow)} gapGuides={id==="earnings"?earningsGapGuides(displayChart):id==="consumption"||id==="inflation"?consumptionGapGuides(displayChart):undefined} showIsolatedPoints={id==="consumption"||id==="inflation"||earningsReferenceComparisons} showLatestPointTouchTooltip={id==="employment"} showExtrema={displayChart.filter(point=>validScore(point.score)).length>=3} instanceKey={"economic-"+id} gradientId={"economic-"+id+"-fill"} color={color} formatTooltipLabel={dateLabel} marketScoreBands={id!=="inflation"} emptyLabel={loading?"불러오는 중":"저장된 점수 이력 없음"}/>}</div></div></MarketTrendFrame>
   </div>
   {!core8&&!(id==="inflation"&&inflationDisplay.reconstructed)&&<div className="fg-footer-slot"><div className="cnn-panel-note"><span>{v9?"관측 기준":"차트 원칙"}</span><strong>{commodityV11?"현재 빈티지 재계산 이력 (PIT 아님) · 확보된 이력만 표시":earningsReferenceComparisons?"실제 저장 E1-R5 점수 우선 · 과거 참조 이력은 현재 빈티지 관측기간 재구성(NOT PIT) · 점선은 결측 구간 연결":growthReconstructed?"관측기간 기준 과거 재계산(PIT 아님) · 기간 비교도 재계산 이력 포함":id==="consumption"&&consumptionWindow&&'reconstructed' in consumptionWindow&&consumptionWindow.reconstructed?"발표일 기준 과거 재계산(PIT 아님) · 기간 비교도 재계산 이력 포함":id==="consumption"&&verifiedConsumptionGapDisplay(domain,payload?.asOfDate)?"관측기간 재계산, 당시 저장 점수 아님 · 최신 종합점수 결측":v9?`${dateLabel(date)} 기준 · ${dateLabel(observed)} 관측 점수${v9Pending?" 유지 · 신규 자료 반영 시 갱신":""}`:id==="credit"&&creditCalendarWindow&&"provenanceNote" in creditCalendarWindow&&typeof creditCalendarWindow.provenanceNote==="string"?creditCalendarWindow.provenanceNote:periodSourceMismatch&&lastSavedHistory&&score!==null?`현재 ${score.toFixed(1)}점(${dateLabel(date)}) · 이력 마지막 ${lastSavedHistory.value.toFixed(1)}점(${dateLabel(lastSavedHistory.label)}) · ${hasVerifiedPeriodComparisons?"기간 비교는 검증된 별도 저장 점수 기준":"서로 달라 기간별 비교 보류"}`:id==="dollarFx"&&dollarFxCalendarWindow?`실제 관측일 ${dateLabel(economicDollarFxSourceDate(domain,payload?.asOfDate))} · 평가일 ${dateLabel(date)} · 최신 공표값 유지 · 확인된 비교기간만 표시`:id==="breadth"&&score!==null&&!error?`마지막 거래 관측일 ${dateLabel(economicBreadthSourceDate(domain,payload?.asOfDate))} · 확인된 비교기간만 표시`:lastSavedHistory?`저장 이력 마지막 ${dateLabel(lastSavedHistory.label)} · 확인된 비교기간만 표시`:"저장 점수 이력 없음 · 비교 불가 기간은 —"}</strong></div></div>}
  </section>
  <section className="economic-beginner" data-testid={"economic-"+id+"-guide"}>
   <p className="cnn-eyebrow">BEGINNER GUIDE</p>
   <h2>{config.name} 점수, 처음이라면 이렇게 보세요</h2>
   <div className="economic-beginner-grid">
    <article><h3>01 · 점수가 높으면 무조건 주가가 오르나요?</h3><p>아니요. {config.reading} 시장 점수는 확률이나 매매 신호가 아닙니다.</p></article>
    <article><h3>02 · 어떤 지표를 함께 확인해야 하나요?</h3><p>{config.description} 서로 다른 지표의 관측 주기와 결측 상태도 확인하세요.</p></article>
    <article><h3>03 · 과거 점수와 오늘 점수가 다른 이유는?</h3><p>{core8?"과거 차트와 기간 비교는 현재 확보된 자료로 재계산한 값이며, 당시 저장된 점수가 아닙니다.":(growthReconstructed||id==="inflation"&&inflationDisplay.reconstructed||id==="consumption"&&consumptionWindow&&'reconstructed' in consumptionWindow&&consumptionWindow.reconstructed)?"관측일·저장일·현재 평가일은 서로 다르며, 과거 자료가 개정될 수 있습니다.":"과거 차트는 실제로 저장된 관측 점수만 표시합니다. 관측일·저장일·현재 평가일은 서로 다르며, 과거 자료가 개정될 수 있습니다."}</p></article>
    <article><h3>04 · 숫자 대신 ‘—’가 표시되는 이유는?</h3><p>검증된 비교 기간의 점수나 공식 발표일이 확보되지 않았다는 뜻입니다. 0점이나 변동 없음으로 해석하지 마세요.</p></article>
   </div>
  </section>
  {commodityV11&&score!==null&&<section className="economic-reason" aria-label="원자재 섹터 과열도" data-testid="commodity-v11-sectors"><h2>5개 섹터 과열도</h2><p>높을수록 가격 부담이 큽니다. 종합 과열도 {domain?.overheat?.toFixed(1)}점</p><div className="economic-reason-grid">{domain?.sectors?.map(s=><div key={s.id}><h3>{s.name} · {Math.round(s.weight*100)}%</h3><strong>{validScore(s.score)?s.score.toFixed(1):"—"}점</strong><p>{s.status==="STALE"?"이전 점수 유지":"자료 반영"}</p></div>)}</div></section>}
  <section className="economic-reason" data-testid={"economic-"+id+"-reasons"} aria-labelledby={"economic-"+id+"-reasons-title"}>
   <h2 id={"economic-"+id+"-reasons-title"}>왜 {score===null?"—":score.toFixed(1)}점인가요?</h2>
   <p>구성 지표의 저장 평가를 상대적으로 비교합니다. 점수의 실제 산식·가중치를 이 화면에서 재계산하지 않습니다.</p>
   <div className="economic-reason-grid">
    <div><h3>상대적으로 높은 지표</h3>{strongest.length?<ul>{strongest.map((item,i)=><li key={item.id??item.name??i}><strong>{indicatorLabel(item,id,i)}</strong><span>저장 평가 {item.score?.toFixed(1)}점 · 관측 {dateLabel(item.observationDate??item.asOfDate)}</span></li>)}</ul>:<p>비교 가능한 저장 구성 점수가 없습니다.</p>}</div>
    <div><h3>상대적으로 낮은 지표</h3>{weakest.length?<ul>{weakest.map((item,i)=><li key={item.id??item.name??i}><strong>{indicatorLabel(item,id,i)}</strong><span>저장 평가 {item.score?.toFixed(1)}점 · 관측 {dateLabel(item.observationDate??item.asOfDate)}</span></li>)}</ul>:<p>비교 가능한 저장 구성 점수가 없습니다.</p>}</div>
   </div>
   <p className="economic-reason-note">각 지표의 높고 낮음은 최종 점수에 미친 가중 기여도를 뜻하지 않습니다. 원자료의 관측일과 평가일이 다를 수 있습니다.</p>
  </section>
  <section className="inflation-explainer economic-explainer" aria-labelledby={"economic-"+id+"-intro"}>
   <p className="cnn-eyebrow">WHAT IS {id.toUpperCase()}?</p>
   <h1 id={"economic-"+id+"-intro"}>미국 {config.name} 시장점수란?</h1>
   <p>{config.description}</p>
   <div className="economic-reading-strips"><span><b>점수 읽기</b>{config.reading}</span><span><b>시장과의 관계</b>{config.impact}</span></div>
  </section>
  {((displayObservations:Indicator[])=> (
  <section className="inflation-indicator-section inflation-r2-indicators economic-indicators" aria-labelledby={"economic-"+id+"-indicators"}>
   <header><div><p className="cnn-eyebrow">ECONOMIC INDICATORS</p><h2 id={"economic-"+id+"-indicators"}>{commodityV11?"원자재 구성 지표 (25개)":id==="inflation"?"물가 관련 지표 (원자료 19개)":<>{config.name} 구성 지표 ({id==="credit"?displayObservations.length:id==="employment"?displayObservations.length:id==="growth"?observations.length+"/24":(core8Rows??observations).length}개)</>}</h2></div><p>{id==="employment"?employmentData?`R6 저장 원자료 · 1년 차트 ${employmentData.summary.chartReadyFeatures}/29개 (과거 이력 ${employmentData.summary.chartPartialFeatures}개) · 최근 평가 ${employmentData.summary.recentlyScoredFeatures}/29개. 상단 점수는 별도 저장값입니다.`:employmentLoading?"R6 공개 저장값 확인 중":"R6 공개 저장값 게시 대기 · 수치는 확인된 값만 표시":id==="inflation"?<>연구용 원자료 19개 · 판단은 <b>직전 관측값 대비 참고 방향</b>이며 공식 점수가 아닙니다.</>:<>승인된 저장 지표만 표시합니다. 이전 원자료·공식 다음 발표일·미니차트가 없으면 <b>—</b>로 구분하며 임의로 보완하지 않습니다.</>}{id==="growth"&&observations.length!==24?" 산출요인 24개 중 아직 공개되지 않은 항목이 있습니다.":""}</p></header>
   {(error||(id==="employment"&&employmentError)||(id==="credit"&&creditMacroError))&&<p className="economic-data-notice" role="status">최근 데이터 조회가 지연되고 있습니다. 저장 자료는 갱신 확인 후 표시됩니다.</p>}
   {id==="inflation"&&(researchError||researchLoading)&&<p className="economic-data-notice" role="status">{researchLoading?"연구용 원자료 19개 공개값 확인 중":"연구용 원자료 조회가 지연됩니다. 종합점수는 유지됩니다."}</p>}
   <div className="inflation-table-wrap inflation-r2-table-wrap">
    <table className="inflation-indicator-table inflation-indicator-table-r2 economic-table">
     <colgroup>{Array.from({length:10},(_,i)=><col key={i}/>)}</colgroup>
     <thead><tr><th>☆</th><th>지표</th><th>내용</th><th>{id==="inflation"?"기준":"평가 기준"}</th><th>{id==="inflation"?"이전":"이전 원값"}</th><th>{commodityV11?"과열도 점수":id==="inflation"?"현재":"현재 원값/점수"}</th><th>발표</th><th>판단</th><th>미니차트(1Y)</th><th>ⓘ</th></tr></thead>
     <tbody>{displayObservations.map((item,i)=>{
       const name=indicatorLabel(item,id,i),idKey=item.id??name,part=validScore(item.score)&&(id==="employment"?(item.scoreStatus??item.status)==="READY"&&item.rawStatus!=="STALE":item.status==="READY")?item.score:null,isResearch=id==="inflation"&&i<researchRows.length,j=commodityV11?(item.status==="STALE"?{name:"이전 점수 유지",tone:"missing"}:part===null?{name:"평가 없음",tone:"missing"}:part>=60?{name:"과열",tone:"negative"}:part>=40?{name:"중립",tone:"neutral"}:{name:"저평가",tone:"positive"}):isResearch?item.researchJudgement??{name:"—",tone:"missing"}:judgement(part),mini=indicatorTrend(item);
      const present=currentPresentation(item),previous=((id==="employment"&&(item.rawStatus==="READY"||item.rawStatus==="STALE"))||item.status==="READY")?textValue(item.previousValue,item.unit):"—";
      return <Fragment key={idKey+"-"+i}>
       {id==="inflation"&&i===0&&<tr className="economic-research-group-row"><td colSpan={10}>{"수집 원자료 19개 · 연구용 · "+researchReady+"/19 공개 확인 (최종 선정 전)"}</td></tr>}
       <tr data-judgement={j.tone} data-research-input={isResearch?item.id:undefined}>
       <td><EconomicFavoriteButton domainId={id} indicatorId={idKey} label={name}/></td>
       <th scope="row"><strong>{name}</strong><small>{technicalSource(item.source)}</small></th>
       <td>{indicatorDescription(item,name)}</td>
       <td>{item.criterionLabel??item.criterion??"저장 평가점수"}</td>
       <td className="inflation-r2-value"><strong>{previous}</strong><small>{observedPeriodLabel(item,item.previousObservationDate)}</small></td>
       <td className="inflation-r2-value" data-value-kind={present.type}><strong>{present.value}</strong><small>{present.detail}</small>{isResearch&&item.sourceDisplay&&<small title={item.sourceStoredAt?"PC 저장: "+dateLabel(item.sourceStoredAt.slice(0,10)):"원자료 제공처"}>{item.sourceDisplay}</small>}</td>
        <td className="inflation-r2-release"><strong>{item.releaseCadence??"—"}</strong><small title={item.releaseNotice??undefined}>{item.releaseNotice?(item.releaseSourceUrl?<a href={item.releaseSourceUrl} target="_blank" rel="noopener noreferrer" title={item.releaseNotice}>{item.releaseShortNotice??item.releaseNotice}</a>:item.releaseShortNotice??item.releaseNotice):dateLabel(item.nextReleaseDate??item.nextRelease)}</small></td>
       <td><span className="inflation-judgement">{j.name}</span></td>
       <td className="inflation-r2-spark-cell"><InflationMiniChart label={name} points={mini} connectMissing={id==="consumption"}/>{id==="employment"&&item.chartStatus==="PARTIAL"&&<small>최근 분기 자료 없음</small>}{id==="employment"&&item.chartStatus==="UNAVAILABLE"&&<small>1년 이력 부족</small>}</td>
       <td><IndicatorHelp item={item} title={name}/></td>
       </tr>
      </Fragment>;
     })}</tbody>
    </table>
   </div>
   <div className="inflation-r2-mobile-list">
    {displayObservations.map((item,i)=>{
      const name=indicatorLabel(item,id,i),idKey=item.id??name,part=validScore(item.score)&&(id==="employment"?(item.scoreStatus??item.status)==="READY"&&item.rawStatus!=="STALE":item.status==="READY")?item.score:null,isResearch=id==="inflation"&&i<researchRows.length,j=commodityV11?(item.status==="STALE"?{name:"이전 점수 유지",tone:"missing"}:part===null?{name:"평가 없음",tone:"missing"}:part>=60?{name:"과열",tone:"negative"}:part>=40?{name:"중립",tone:"neutral"}:{name:"저평가",tone:"positive"}):isResearch?item.researchJudgement??{name:"—",tone:"missing"}:judgement(part),mini=indicatorTrend(item);
     return <Fragment key={idKey+"-"+i}>
      {id==="inflation"&&i===0&&<p className="economic-research-mobile-group">{"수집 원자료 19개 · 연구용 · "+researchReady+"/19 공개 확인"}</p>}
      <article className="inflation-r2-mobile-card" data-judgement={j.tone} data-research-input={isResearch?item.id:undefined}>
      <div className="inflation-r2-mobile-head"><div className="economic-mobile-name"><EconomicFavoriteButton domainId={id} indicatorId={idKey} label={name}/><div><strong>{name}</strong><small>{technicalSource(item.source)}</small></div></div><div className="inflation-r2-mobile-actions"><span className="inflation-judgement">{j.name}</span><IndicatorHelp item={item} title={name}/></div></div>
      <p className="inflation-r2-mobile-content">{indicatorDescription(item,name)}</p>
      <p className="inflation-r2-mobile-criterion"><span>기준</span>{item.criterionLabel??item.criterion??"저장 평가점수"}</p>
      <div className="inflation-r2-mobile-spark"><span>미니차트(1Y)</span><InflationMiniChart label={name} points={mini} connectMissing={id==="consumption"}/>{id==="employment"&&item.chartStatus==="PARTIAL"&&<small>최근 분기 자료 없음</small>}{id==="employment"&&item.chartStatus==="UNAVAILABLE"&&<small>1년 이력 부족</small>}</div>
       <div className="inflation-r2-mobile-metrics"><div><span>{id==="inflation"?"이전":"이전 원값"}</span><strong>{((id==="employment"&&(item.rawStatus==="READY"||item.rawStatus==="STALE"))||item.status==="READY")?textValue(item.previousValue,item.unit):"—"}</strong><small>{observedPeriodLabel(item,item.previousObservationDate)}</small></div><div><span>{commodityV11?"과열도 점수":id==="inflation"?"현재":"현재 원값/점수"}</span><strong>{currentPresentation(item).value}</strong><small>{currentPresentation(item).detail}</small>{isResearch&&item.sourceDisplay&&<small title={item.sourceStoredAt?"PC 저장: "+dateLabel(item.sourceStoredAt.slice(0,10)):"원자료 제공처"}>{item.sourceDisplay}</small>}</div><div><span>발표</span><strong>{item.releaseCadence??"—"}</strong><small title={item.releaseNotice??undefined}>{item.releaseNotice?(item.releaseSourceUrl?<a href={item.releaseSourceUrl} target="_blank" rel="noopener noreferrer" title={item.releaseNotice}>{item.releaseShortNotice??item.releaseNotice}</a>:item.releaseShortNotice??item.releaseNotice):dateLabel(item.nextReleaseDate??item.nextRelease)}</small></div></div>
      </article>
     </Fragment>;
    })}
   </div>
   {id==="employment"&&<p className="economic-reason-note">출처: 미국 BLS·DOL 공식 통계. 지표별 원천 조회일은 ⓘ에서 확인할 수 있습니다. 가공 지표와 점수는 ZGMINI의 분석입니다. <a href="https://www.bls.gov/developers/termsOfService.htm" target="_blank" rel="noopener noreferrer">BLS API 이용약관</a>: “BLS.gov cannot vouch for the data or analyses derived from these data after the data have been retrieved from BLS.gov.”</p>}
   {!loading&&id!=="inflation"&&!displayObservations.length&&<p className="economic-data-notice">구성 지표가 아직 저장되지 않았습니다. 없는 항목을 가상의 지표로 채우지 않습니다.</p>}
  </section>
  ))(creditDisplayRows)}
  {id==="inflation"&&<InflationCandidate7Inputs/>}
  <Link className="cnn-return-cta economic-back-button" href="/">← 메인 대시보드로 돌아가기</Link>
 </div>;
}

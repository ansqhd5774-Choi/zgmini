"use client";
import {verifiedEconomicFundFlowCore8} from '../lib/economic-fund-flow-stored-display-r4.mjs';
import {verifiedCore8History} from '../lib/market-score/fund-flow-core8-history-display.mjs';
import {type ChartInspectionHandler,type ChartInspectionPoint} from '../components/chart-inspection-observer';
import {LiveScoreValue} from '../components/live-score-value';
import {useDashboardChartStartup} from '../hooks/use-dashboard-chart-startup';
import {domainObservationDelta} from '../lib/market-score/domain-observation-delta.mjs';

// Cloudflare Git Integration deployment marker: plain-language macro labels R1
import {lazy,Suspense,memo,startTransition,useCallback,useEffect,useMemo,useRef,useState,type ReactNode,type CSSProperties} from 'react';
import {Activity,ArrowRight,ArrowUpRight,ChevronLeft,ChevronRight,Info,Radar,Coins,Users,Percent,Droplet,Landmark,ShieldCheck,Factory,ShoppingCart,BriefcaseBusiness,ArrowLeftRight,Network,DollarSign} from 'lucide-react';
import {readProgressiveMarketResponse} from '../lib/market-score/read-progressive-response.mjs';
import {useStoredIndex} from '../components/use-stored-index';
import {selectDashboardRiskDisplay} from '../lib/market-score/dashboard-risk-provisional-display.mjs';
import {useScoreArrows,useScoreArrowDelta,StoredScoreDirection} from '../components/score-arrow-provider';
import {acceptsStoredUpdate,startStoredRefresh} from '../lib/market-score/live-refresh.mjs';
import {readMarketSnapshot,saveMarketSnapshot} from '../lib/market-score/browser-snapshot.mjs';
import {marketDetailRows} from '../lib/market-score/detail-catalog.mjs';
import {breadthNotice} from '../lib/market-score/breadth-notice.mjs';
import {breadthB1R4PreviousSessionDelta as breadthPreviousSessionDelta} from '../lib/market-score/breadth-b1-r4-ui-delta.mjs';
import {marketTrendWindowR1} from '../lib/market-score/market-trend-window-r1.mjs';
import {normalizeMarketTrendPointsR4} from '../lib/market-score/market-trend-normalize-r4.mjs';
import {appendPublishedDomainCurrent,verifiedPublishedDomainCurrentR4} from '../lib/market-score/published-domain-trend-r4.mjs';
import {inflationChartDisplay} from '../lib/economic-inflation-stored-display-r4.mjs';
import {verifiedConsumptionGapDisplay,consumptionGapDisplayIndicators} from '../lib/economic-consumption-stored-display-r4.mjs';
import {useChartCalendarDay} from '../hooks/use-chart-calendar-day';
import {verifiedEconomicEarningsDisplayChart} from '../lib/economic-earnings-stored-display-r4.mjs';
import {readyEconomicCalendarDisplayWindow} from '../lib/economic-ready-calendar-display-r1.mjs';
import {economicCreditCalendarDisplayWindow} from '../lib/economic-credit-calendar-display-r1.mjs';
import {consumptionAcceptedDisplayWindow,consumptionReadyDisplayWindow} from '../lib/consumption-accepted-display-window.mjs';
import {miniTrendGeometry,miniTrendLastPointMetadata} from '../lib/market-score/mini-trend-geometry.mjs';
import {amplifyCompositeDisplayScore,amplifyCompositeDisplayTrend,scaleCompositeDisplayScoreV2,scaleCompositeDisplayTrendV2} from '../lib/market-score/composite-display-sensitivity-r1.mjs';
import {mergeCompositeObservedDisplay} from '../lib/market-score/composite-observed-display-r1.mjs';
import {ContentHelp} from './content-help';
import {HELP,HelpText} from './help-copy';
export type DashboardPoint={label:string;value:number};
type MarketTrendPoint={label?:string;date?:string;value?:number;score?:number;status?:string};
export type Summary={label:string;score:number;value:string;note:string;data:DashboardPoint[]};
export function DashboardTip({label,children,trigger}:{label:string;children:ReactNode;trigger?:ReactNode}){return <ContentHelp label={label} trigger={trigger}>{children}</ContentHelp>;}
function MobileAxis({score,label}:{score:number|null;label:string}){
 const valid=score!==null&&Number.isFinite(score)&&score>=0&&score<=100;
 const value=valid?score:50;const left=Math.min(50,value),width=Math.abs(value-50);
 return <div className="zg-r55-mobile-axis" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={valid?value:undefined} data-missing={!valid}>
  <span className="zg-r55-mobile-axis-base"/>{valid&&<><span className="zg-r55-mobile-axis-fill" style={{left:`${left}%`,width:`${width}%`,background:`linear-gradient(90deg,${scoreColor(Math.min(50,value))},${scoreColor(Math.max(50,value))})`}}/><span className="zg-r55-mobile-axis-point" style={{left:`${value}%`,background:scoreColor(value)}}/></>}
 </div>;
}
function MobileAxisTicks(){return <div className="zg-r55-mobile-ticks" aria-hidden="true"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>}
export function ScoreScale({score,label,color}:{score:number|null;label:string;color:string}){const band=score===null?'unknown':score<25?'danger':score<40?'caution':score<60?'neutral':score<75?'positive':'strong';const style={'--zg-score':`${score??0}%`,'--zg-score-color':color} as CSSProperties;return <div className={`zg-scale zg-scale-${band}`} data-score-band={band} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={score??undefined} style={style}/>} 
const scoreColor=(score:number)=>score<25?'#ef4444':score<40?'#f59e0b':score<60?'#94a3b8':score<75?'#22c55e':'#10b981';
const CardTrend=memo(function CardTrend({data,label,color,periodDays,missingDates=[],calendarGeometry}:{data:DashboardPoint[];label:string;color:string;periodDays:number;missingDates?:string[];calendarGeometry?:{path:string;gapPath:string;retainedPath:string;retainedDashed:boolean}}){
 const geometry=calendarGeometry??miniTrendGeometry(data,periodDays,missingDates);
 // Use the actual final plotted label, not the global refresh timestamp.
 // Some monthly domain charts intentionally end months before today's card.
 const lastPoint=miniTrendLastPointMetadata(data);
 const lastText=lastPoint?` · 마지막 차트점 ${lastPoint.label}, ${Number(lastPoint.score.toFixed(2))}점`:'';
 const missingText=missingDates.length?' · 결측 월 점수는 생성하지 않고 실제 관측점끼리 연결':'';
 const chartLabel=`${label} 관측 추이${lastText}${missingText}`;
 const chartTitle=lastPoint?`${label.includes('과거 재계산(PIT 아님)')?'선택 기간 과거 재계산(PIT 아님)':'선택 기간 실제 저장 이력'} · 마지막 차트점: ${lastPoint.label}, ${Number(lastPoint.score.toFixed(2))}점${missingDates.length?' · 결측 월 점수 미생성':''}`:undefined;
 return <div className="zg-spark zg-r55-mini-chart" aria-label={chartLabel} title={chartTitle}
  data-last-chart-point-at={lastPoint?.label} data-last-chart-point-score={lastPoint?.score}
  onPointerDown={event=>event.preventDefault()}>
  <div className="zg-r55-mini-y-labels" aria-hidden="true"><span>100</span><span>50</span><span>0</span></div>
   <svg width="100%" height="100%" viewBox="0 0 220 60" preserveAspectRatio="none" role="img" aria-label={chartLabel} style={{display:'block',pointerEvents:'none'}}>
    {[0,50,100].map(value=><line key={value} x1={6} x2={214} y1={57-value*.54} y2={57-value*.54} stroke={value===0||value===100?'rgba(168,188,208,.4)':value===50?'rgba(170,197,220,.9)':'rgba(157,184,208,.8)'} strokeDasharray={value===0||value===100?undefined:'4 4'} strokeWidth={value===0||value===100?1:1.2} vectorEffect="non-scaling-stroke"/>)}
    {geometry.path?<path d={geometry.path} fill="none" stroke={color} strokeWidth={1.8} vectorEffect="non-scaling-stroke"/>:!calendarGeometry?.retainedPath?<text x={115} y={32} textAnchor="middle" fill="var(--zg-text-meta,#a8bcd0)" fontSize={10}>이력 부족</text>:null}
    {calendarGeometry?.gapPath&&<path d={calendarGeometry.gapPath} fill="none" stroke={color} strokeWidth={1.6} strokeDasharray="4 5" strokeOpacity={.65} vectorEffect="non-scaling-stroke"/>}
    {calendarGeometry?.retainedPath&&<path d={calendarGeometry.retainedPath} fill="none" stroke={color} strokeWidth={1.8} strokeDasharray={calendarGeometry.retainedDashed?"4 5":undefined} vectorEffect="non-scaling-stroke"/>}
   </svg>
 </div>;
});

const LazySummaryTrend=lazy(()=>import('../components/dashboard-summary-chart'));
const SummaryTrend=memo(function SummaryTrend(props:{onInspectPoint?:ChartInspectionHandler;regimePoints?:{date:string;leading:number;lagging:number;q1:number;q3:number;displayState?:number|null;provisional?:boolean;sourceMode?:'ACTUAL'|'REFERENCE_NOT_PIT'}[];data:DashboardPoint[];label:string;color:string;periodDays:number;calendarEndDay?:string|null;currentPublished?:{updatedAt:string;displayScore:number;modelVersion:string}|null}){
 const ready=useDashboardChartStartup();
 const placeholder=<div className="zg-spark zg-r55-mini-chart zg-r55-summary-mini-chart" style={{height:120,minHeight:120,maxHeight:120}} aria-label={`${props.label} 관측 추이`}/>;
 return ready?<Suspense fallback={placeholder}><LazySummaryTrend {...props}/></Suspense>:placeholder;
});
// Stage 12 R2 / W09.2 content ownership correction:
// The legacy 4-component market score is not the target content.
// CM-R1 now owns the public 12-domain composite contract.
// PARTIAL / UNAVAILABLE data is never converted to a fake numeric score.
type MarketScoreDomain={
 id:string;
 name:string;
 score:number|null;
 status:"READY"|"PARTIAL"|"UNAVAILABLE"|string;
 state?:string|null;
 interpretation?:string|null;
 methodologyVersion?:string|null;
 asOfDate?:string|null;
 inflationBackcast?:unknown;
 consumptionDisplay?:unknown;
 earningsReferenceHistory?:unknown;
 observationDate?:string|null;
 dataPhase?:'OBSERVED'|'CARRY_FORWARD';
 scoreChange?:number|null;
 trend?:MarketTrendPoint[];
 previousObservation?:{date:string;currentDate:string;score:number};
 indicators?:Array<{name?:string;label?:string;score?:number|null;status?:string;value?:number|null;unit?:string}>;
 freshness?:string|null;
 updatedAt?:string|null;
 missingFactors?:string[];
};
const regimeColors=["#EF4444","#FB7185","#FDA4AF","#FB923C","#FBBF24","#FACC15","#FDE047","#94A3B8","#A5B4FC","#7DD3FC","#38BDF8","#0EA5E9","#2DD4BF","#86EFAC","#4ADE80","#22C55E"];
const regimeLabels=["하락세 가속","하락세 진입","하락세 확산","하락 위험 증가","하락 전환","하락 조짐","상승세 약화","방향성 불확실","하락세 완화","회복 조짐","회복 시작","회복세 강화","회복세 확산","상승세 진입","상승세 강화","상승세 가속"];
type MarketScoreResponse={
 fundFlowCore8?:unknown;
 fundFlowCore8History?:unknown;
 marketRegime?:{status:string;current?:{displayState:number;provisional:boolean;date:string}|null;points?:{date:string;leading:number;lagging:number;q1:number;q3:number;displayState?:number|null;provisional?:boolean;sourceMode?:'ACTUAL'|'REFERENCE_NOT_PIT'}[]};
 status:string;
 asOfDate?:string|null;
 modelVersion?:string;
 lead?:{score:number|null;status:string;trend?:DashboardPoint[]};
 lag?:{score:number|null;status:string;trend?:DashboardPoint[]};
 overall:{score:number|null;status:string;state?:string|null;trend?:DashboardPoint[]};
 domains:MarketScoreDomain[];
 diagnostics8?:Record<string,{status:string;score:number|null;missingFactors?:string[]}>;
 updatedAt?:string|null;
 dataQuality?:{
  readyDomains?:number;
  totalDomains?:number;
  missingDomains?:string[];
  partialDomains?:string[];
  coverageWeight?:number;
  overallComputable?:boolean;
  reweighted?:boolean;
 };
};
const r55DomainIds=["inflation","employment","rates","credit","growth","consumption","earnings","liquidity","fundFlows","breadth","dollarFx","commodities"] as const;
const diagnosticKeys=["inflationStability","recessionDefense","stagflationSafety","creditRiskDefense","earningsRecessionDefense","assetBubbleSafety","debtRiskSafety","supplyShockSafety"] as const;
const validPublicScore=(value:unknown):value is number=>typeof value==="number"&&Number.isFinite(value)&&value>=0&&value<=100;
const marketPeriods=[{label:'1D',days:1},{label:'1W',days:7},{label:'1M',days:30},{label:'3M',days:90},{label:'6M',days:180},{label:'1Y',days:365}] as const;
function marketTrendWindow(data:DashboardPoint[]|undefined,days:number){
 return marketTrendWindowR1(data??[],days) as DashboardPoint[];
}
const publicStatusLabel=(status?:string)=>status==="READY"?"연결됨":status==="PARTIAL"?"부분 데이터":"데이터 준비 중";

const r55Cards=[
 {label:'물가',Icon:Coins,basis:'공개 점수 결과를 표시합니다. PARTIAL/UNAVAILABLE은 0점으로 대체하지 않습니다.',details:['근원 소비지출물가','근원 소비자물가','소비자물가','기대물가']},
 {label:'고용',Icon:Users,basis:'공개 점수 결과를 표시합니다. PARTIAL/UNAVAILABLE은 0점으로 대체하지 않습니다.',details:['비농업고용','실업률','실업수당','임금상승률']},
 {label:'금리',Icon:Percent,basis:'공개 점수 결과를 표시합니다. PARTIAL/UNAVAILABLE은 0점으로 대체하지 않습니다.',details:['미국 기준금리','2년 국채금리','미국 실질금리','장단기 금리차']},
 {label:'채권신용',Icon:ShieldCheck,basis:'공개 점수 결과를 표시합니다. PARTIAL/UNAVAILABLE은 0점으로 대체하지 않습니다.',details:['고위험 회사채','우량 회사채','채권 변동성','회사채 시장위험']},
 {label:'경기',Icon:Factory,basis:'Growth R2 경기 총점은 저장된 24개 지표 전체의 승인 가중합입니다. 아래 4개는 총점 산식의 대체값이 아니라 대표 점수입니다.',details:['제조업 신규주문','산업생산','비농업고용 증감','신규 사업체 신청']},
 {label:'소비',Icon:ShoppingCart,basis:'소비 R5: 실제 소비 30%, 소득 25%, 고용 15%, 가계 금융 여력 20%, 소비 확산 10%. 역사적 상대 수준을 평가하며 확률이 아닙니다.',details:['실제 소비','소득 기반','고용 기반','가계 금융 여력','소비 확산']},
 {label:'기업실적',Icon:BriefcaseBusiness,basis:'공개 점수 결과를 표시합니다. PARTIAL/UNAVAILABLE은 0점으로 대체하지 않습니다.',details:['주당이익 성장','매출 성장률','이익 증가 종목','영업·순이익률']},
 {label:'유동성',Icon:Landmark,basis:'공개 점수 결과를 표시합니다. PARTIAL/UNAVAILABLE은 0점으로 대체하지 않습니다.',details:['은행 준비금','시중 통화량','재무부 현금','연준 단기자금']},
 {label:'자금흐름',Icon:ArrowLeftRight,basis:'SEC 등록펀드의 전체 순유입, 순유입 추세, 펀드 동반 유입, 환매 압력을 저장 이력 기준으로 종합합니다. 추이는 실제 월별 관측만 사용합니다.',details:['전체 펀드 순유입','순유입 추세','펀드 동반 유입','환매 압력']},
 {label:'수급·폭',Icon:Network,basis:'B1-R5 R2는 저장된 S&P500 종가·거래량만 사용합니다. 오른 종목 비율 30% + 상승 거래비중 20% + 5일 수급 추세 30% + 20일 수급 추세 20%를 합성한 뒤 최종 3일 EMA를 적용합니다. 단기 잡음을 줄이지만 반응 지연이 생길 수 있습니다. 98% 커버리지 미달 시 점수를 만들지 않습니다.',details:[]},
 {label:'달러환율',Icon:DollarSign,basis:'미국 달러 종합지수의 수준, 단기·중기 추세, 변동성을 저장 이력 기준으로 평가합니다. 결측 시 재가중하지 않습니다.',details:['달러 강세 부담','단기 달러 추세','중기 달러 추세','달러 변동성']},
 {label:'유가원자재',Icon:Droplet,basis:'K1-R2는 미국 원유 30% + 국제 원유 25% + 구리 25% + 휘발유 20%입니다. 각 구성요소의 최신 유효 월간 점수를 독립 선택하며 최대 2개월 지연만 허용하고 결측 재가중은 하지 않습니다.',details:['미국 원유','국제 원유','구리','휘발유']}
] as const;

type RiskHistoryDetail={status?:string;score?:number|null;trend?:Array<{date?:string;label?:string;score?:number|null;value?:number|null}>;riskTrend?:Array<{date?:string;label?:string;score?:number|null;value?:number|null}>};
function visibleRiskHistory(detail:RiskHistoryDetail|null,score:number|null,periodDays:number):DashboardPoint[]{
 if(score===null||detail?.status!=='READY'||!validPublicScore(detail.score)||Math.abs(score-detail.score)>=.05)return [];
 const unique=new Map<string,number>();
 for(const row of detail.trend??detail.riskTrend??[]){const date=row.date??row.label;const value=row.value??row.score;if(date&&/^\\d{4}-\\d{2}-\\d{2}$/.test(date)&&validPublicScore(value))unique.set(date,value)}
 const sorted=[...unique].sort(([a],[b])=>a.localeCompare(b));const end=sorted.at(-1)?.[0];if(!end)return [];
 const start=new Date(end+'T00:00:00Z');start.setUTCDate(start.getUTCDate()-periodDays);
 return sorted.filter(([date])=>date>=start.toISOString().slice(0,10)).map(([label,value])=>({label,value}));
}
const diagnosticSubscores=[
 {name:'인플레이션',href:'/inflation/',components:'근원물가·기대물가·생산자물가·임금·에너지 등 16개 지표'},
 {name:'경기 침체',href:'/recession/',components:'비농업고용, 실질 GDP, 산업생산, 실질 소비지출, 실업률, 소매판매, 가처분소득'},
 {name:'스태그플레이션 위험',href:'/stagflation-risk/',components:'전체·근원 물가, 실질소비·소득, 생산, 고용, 기대인플레이션, 에너지'},
 {name:'신용 위험',href:'/credit-risk/',components:'고위험 회사채, 우량 회사채, 전체 회사채, 채권 변동성'},
 {name:'실적 침체',href:'/earnings-recession/',components:'주당이익 성장, 영업·순이익률, 매출 성장, 이익 증가 종목'},
 {name:'자산 버블',href:'/asset-bubble/',components:'밸류에이션 압력, 가격가속, 위험자산비중, 투기성 자금흐름, 시장폭 괴리, 과잉유동성'},
 {name:'부채 위험',href:'/debt-risk/',components:'Debt Service Ratio, 부채/GDP, 금리부담, 신용스트레스, 실적상환능력'},
 {name:'공급 충격',href:'/supply-shock/',components:'글로벌 공급망, 미국 석유 공급, 에너지 가격, 공급 주도 물가, 산업생산'}
] as const;

export const CompositeMarketSection=memo(function CompositeMarketSection({demo}:{demo:boolean}){
 const arrows=useScoreArrows();
 const arrowDelta=useScoreArrowDelta();
 const [expanded,setExpanded]=useState(false);
 const [mobileExpanded,setMobileExpanded]=useState<Record<string,boolean>>({});
 const [mobileViewport,setMobileViewport]=useState(false);
 useEffect(()=>{const mq=window.matchMedia('(max-width: 540px)');const sync=()=>setMobileViewport(mq.matches);sync();mq.addEventListener('change',sync);return()=>mq.removeEventListener('change',sync)},[]);
 const mobileToggle=(id:string)=>setMobileExpanded(prev=>({...prev,[id]:!(prev[id]??expanded)}));
 const mobileAllExpanded=(id:string)=>mobileExpanded[id]??expanded;
 const [periodDays,setPeriodDays]=useState(365);
 const [inspectedPoint,setInspectedPoint]=useState<ChartInspectionPoint|null>(null);
 const inspectedScore=typeof inspectedPoint?.score==='number'&&Number.isFinite(inspectedPoint.score)?inspectedPoint.score:null;
 const onInspectPoint=useCallback<ChartInspectionHandler>(point=>setInspectedPoint(point),[]);
 const [compositeArchive,setCompositeArchive]=useState<{days:number;points:Array<{observedAt:string;score:number}>}|null>(null);
 useEffect(()=>{
  const label=periodDays<=1?'1D':periodDays<=7?'1W':periodDays<=31?'1M':periodDays<=93?'3M':periodDays<=186?'6M':'1Y';
  const stop=startStoredRefresh(async(signal:AbortSignal)=>{
   try{
    const response=await fetch('/api/market-score/observations?period='+label,{signal});
    if(!response.ok)return;
    const data=await response.json() as {status?:string;period?:string;points?:Array<{observedAt:string;score:number}>};
    if(signal.aborted)return;
    // A transient PENDING/invalid response is not evidence that the last
    // verified stored history disappeared. Only replace it with a READY read.
    if(data.status==='READY'&&data.period===label&&Array.isArray(data.points))
     setCompositeArchive({days:periodDays,points:data.points});
   }catch{/* Keep the last stored archive during transient failures. */}
  });
  return stop;
 },[periodDays]);
 const [market,setMarket]=useState<MarketScoreResponse|null>(null);
 const [marketLoading,setMarketLoading]=useState(true);
 const [marketError,setMarketError]=useState<string|null>(null);
 const {payload:inflationRisk}=useStoredIndex<{status:string;score:number|null;methodologyVersion?:string}>('/api/inflation-detail');
 const {payload:assetBubble}=useStoredIndex<{status:string;score:number|null;scoreObservationQuarter?:string}>('/api/asset-bubble-detail');
 const {payload:supplyShock}=useStoredIndex<{status:string;score:number|null;scoreObservationMonth?:string}>('/api/supply-shock-detail');
 const {payload:stagflation,error:stagflationError}=useStoredIndex<{status:string;score:number|null;observationMonth?:string}>('/api/stagflation-risk-detail');
 const riskHistory0=useStoredIndex<RiskHistoryDetail>('/api/inflation-detail',null,mobileViewport);
 const riskHistory1=useStoredIndex<RiskHistoryDetail>('/api/recession-detail',null,mobileViewport);
 const riskHistory2=useStoredIndex<RiskHistoryDetail>('/api/stagflation-risk-detail',null,mobileViewport);
 const riskHistory3=useStoredIndex<RiskHistoryDetail>('/api/credit-risk-detail',null,mobileViewport);
 const riskHistory4=useStoredIndex<RiskHistoryDetail>('/api/earnings-recession-detail',null,mobileViewport);
 const riskHistory5=useStoredIndex<RiskHistoryDetail>('/api/asset-bubble-detail',null,mobileViewport);
 const riskHistory6=useStoredIndex<RiskHistoryDetail>('/api/debt-risk-detail',null,mobileViewport);
 const riskHistory7=useStoredIndex<RiskHistoryDetail>('/api/supply-shock-detail',null,mobileViewport);
 const riskHistories=[riskHistory0,riskHistory1,riskHistory2,riskHistory3,riskHistory4,riskHistory5,riskHistory6,riskHistory7];
 const {payload:stagflationProvisional,error:stagflationProvisionalError}=useStoredIndex<{status:string;phase:string;score:number;methodologyVersion:string;evaluationMode:string;inputCount:number;observedAt:string;history:{observedAt:string;score:number}[]}>('/api/stagflation-risk-provisional');

 useEffect(()=>{
  let alive=true;
  let storage:Storage|undefined;
  try{storage=window.sessionStorage}catch{/* Storage may be disabled. */}
  const cached=storage?readMarketSnapshot(storage,Date.now()):null;
  let accepted=cached?.body??null;
  // Restore cached UI asynchronously; avoid synchronous state changes inside effects.
  queueMicrotask(()=>{if(!alive)return;if(cached){setMarket(cached.body);setMarketLoading(false)}else setMarketLoading(true)});
  const publish=(body:MarketScoreResponse)=>{
   if(!acceptsStoredUpdate(accepted,body))return false;
   accepted=body;startTransition(()=>{setMarket(body);setMarketError(null);});
   return true;
  };
  const load=(signal:AbortSignal)=>{
   return fetch('/api/market-score',{signal,cache:'no-store',headers:{accept:'application/x-ndjson'}})
    .then(async response=>{
     if(response.status===503){const failure=await response.clone().json() as {reason?:string};if(alive&&!signal.aborted&&failure.reason==='STORED_SCORE_STALE')setMarket(null);}
     return readProgressiveMarketResponse(response,
     (body:MarketScoreResponse)=>{
      if(!alive||signal.aborted)return;
      publish(body);
     },
     (body:MarketScoreResponse,headers:Headers)=>{
      if(!alive||signal.aborted)return;
      if(publish(body)&&storage)saveMarketSnapshot(storage,body,headers);
     });})
    .catch(error=>{
     if(error?.name==='AbortError')return;
     if(alive){
      // Preserve the last accepted response on transient failure.
      setMarketError('MARKET_SCORE_UNAVAILABLE');
     }
    })
    .finally(()=>{if(alive)setMarketLoading(false)});
  };
  const stop=startStoredRefresh(load);
  return()=>{alive=false;stop()};
 },[]);

 const toggle=()=>{setExpanded(v=>!v);setMobileExpanded({})};

 const busy=marketLoading;
 const overallRawScore=market?.overall?.status==='READY'&&validPublicScore(market.overall.score)?market.overall.score:null;
 const cmV2=market?.modelVersion==='CM-V2';
 const overallScore=cmV2?scaleCompositeDisplayScoreV2(overallRawScore):overallRawScore===null?null:amplifyCompositeDisplayScore(overallRawScore);
 const gaugeScore=inspectedScore??overallScore;
 const verifiedOverallHistory=useMemo(()=>normalizeMarketTrendPointsR4(market?.overall?.trend,market?.updatedAt),
  [market?.overall?.trend,market?.updatedAt]);
 const regimeCurrent=inspectedPoint?market?.marketRegime?.points?.find(p=>p.date===inspectedPoint.date.slice(0,10))??null:market?.marketRegime?.status==='READY'&&market.marketRegime.current?.date===market.asOfDate?market.marketRegime.current:null;
 const regimeIndex=regimeCurrent&&typeof regimeCurrent.displayState==='number'&&Number.isInteger(regimeCurrent.displayState)&&regimeCurrent.displayState>=1&&regimeCurrent.displayState<=16?regimeCurrent.displayState-1:-1;
 const overallStatus=busy?'불러오는 중':marketError?'데이터 확인 중':publicStatusLabel(market?.overall?.status);
 const readyDomains=market?.dataQuality?.readyDomains??0;
 const totalDomains=market?.dataQuality?.totalDomains??12;
 const coverageWeight=market?.dataQuality?.coverageWeight??0;
 // A retired source is not a valid historical chart license. The saved
 // archive is preserved privately; this display must not graph its scores.
 const retiredCompositeHistory=market?.overall?.state==='PROVIDER_REMOVED_MARKETPARQUET_PUBLICATION_DENIED';
 const overallTrend=(()=>{
  if(retiredCompositeHistory)return [];
  const cmV2CleanOverallHistory=cmV2?(()=>{
   const lead=normalizeMarketTrendPointsR4(market?.lead?.trend,market?.updatedAt);
   const lag=normalizeMarketTrendPointsR4(market?.lag?.trend,market?.updatedAt);
   const lagByDay=new Map(lag.map(p=>[p.label.slice(0,10),p.value]));
   const derived=lead.flatMap(p=>{const date=p.label.slice(0,10),c=lagByDay.get(date);
    return validPublicScore(p.value)&&typeof c==='number'&&validPublicScore(c)?[{label:date,value:0.51*p.value+0.49*c}]:[];
   }).sort((a,b)=>a.label.localeCompare(b.label));
   return derived.length?derived:verifiedOverallHistory;
  })():verifiedOverallHistory;
  const daily=cmV2?marketTrendWindowR1(scaleCompositeDisplayTrendV2(cmV2CleanOverallHistory),periodDays,{includeBoundaryCarry:false}):marketTrendWindowR1(amplifyCompositeDisplayTrend(verifiedOverallHistory),periodDays,{includeBoundaryCarry:false});
  const archived=!cmV2&&compositeArchive?.days===periodDays?compositeArchive.points.flatMap(point=>{
   const display=amplifyCompositeDisplayScore(point.score);
   return display===null||!Number.isFinite(Date.parse(point.observedAt))?[]:[{label:point.observedAt,value:display}];
  }):[];
  // Current is already a verified, published score; the 15-minute archive
  // may not yet contain its calculation time. Never synthesize earlier points.
  const current=overallScore===null||!market?.updatedAt?null:{label:market.updatedAt,value:overallScore,boundToPublishedCard:true};
  return mergeCompositeObservedDisplay(daily,archived,periodDays,current);
 })();
 const compositeRegimePoints=cmV2?(()=>{
  const lead=normalizeMarketTrendPointsR4(market?.lead?.trend,market?.updatedAt);
  const lag=normalizeMarketTrendPointsR4(market?.lag?.trend,market?.updatedAt);
  const lagByDay=new Map(lag.map(p=>[p.label.slice(0,10),p.value]));
  const states=new Map((market?.marketRegime?.points??[]).map(p=>[p.date,p]));
  return lead.flatMap(p=>{const date=p.label.slice(0,10),c=lagByDay.get(date),state=states.get(date);
   const leading=scaleCompositeDisplayScoreV2(p.value),lagging=scaleCompositeDisplayScoreV2(c);
   const clippedBand=state?.q1===0&&state?.q3===100;
   return leading!==null&&lagging!==null?[{date,leading,lagging,q1:clippedBand||state?.q1==null?Math.min(leading,lagging):state.q1,q3:clippedBand||state?.q3==null?Math.max(leading,lagging):state.q3,displayState:state?.displayState,provisional:state?.provisional,sourceMode:state?.sourceMode}]:[];
  });
 })():market?.marketRegime?.points;
 const calendarDay=useChartCalendarDay();
 const consumptionDomain=market?.domains?.find(d=>d.id==='consumption');
 const consumptionCalendar=useMemo(()=>{
  const project=consumptionDomain?.status==='READY'?consumptionReadyDisplayWindow:consumptionAcceptedDisplayWindow;
  const asOf=consumptionDomain?.asOfDate;
  return project(consumptionDomain,asOf,calendarDay??asOf,periodDays<=1?'1D':periodDays<=7?'1W':periodDays<=31?'1M':periodDays<=93?'3M':periodDays<=186?'6M':'1Y',Boolean(marketError));
 },[consumptionDomain,calendarDay,periodDays,marketError]);
 const growthDomain=market?.domains?.find(d=>d.id==='growth');
 const growthCalendar=useMemo(()=>{
  if(!growthDomain)return null;
  const asOf=growthDomain.asOfDate??market?.asOfDate;
  return readyEconomicCalendarDisplayWindow(growthDomain,asOf,calendarDay??asOf,periodDays<=1?'1D':periodDays<=7?'1W':periodDays<=31?'1M':periodDays<=93?'3M':periodDays<=186?'6M':'1Y',Boolean(marketError));
 },[growthDomain,market?.asOfDate,calendarDay,periodDays,marketError]);
 const earningsDomain=market?.domains?.find(d=>d.id==='earnings');
 const earningsCalendar=useMemo(()=>{
  if(!earningsDomain)return null;
  const asOf=earningsDomain.asOfDate??market?.asOfDate;
  if(earningsDomain.methodologyVersion==='E1-R5'&&!verifiedEconomicEarningsDisplayChart(earningsDomain,asOf,earningsDomain.score).length)return null;
  return readyEconomicCalendarDisplayWindow(earningsDomain,asOf,calendarDay??asOf,periodDays<=1?'1D':periodDays<=7?'1W':periodDays<=31?'1M':periodDays<=93?'3M':periodDays<=186?'6M':'1Y',Boolean(marketError));
 },[earningsDomain,market?.asOfDate,calendarDay,periodDays,marketError]);
 const creditDomain=market?.domains?.find(d=>d.id==='credit');
 const creditCalendar=useMemo(()=>{
  if(!creditDomain)return null;
  const asOf=creditDomain.asOfDate??market?.asOfDate;
  return economicCreditCalendarDisplayWindow(creditDomain,asOf,calendarDay??asOf,periodDays<=1?'1D':periodDays<=7?'1W':periodDays<=31?'1M':periodDays<=93?'3M':periodDays<=186?'6M':'1Y',Boolean(marketError));
 },[creditDomain,market?.asOfDate,calendarDay,periodDays,marketError]);
 const hasDatedHistory=overallTrend.length>1||Boolean(growthCalendar?.mini.path||growthCalendar?.mini.retainedPath)||Boolean(earningsCalendar?.mini.path||earningsCalendar?.mini.retainedPath)||Boolean(creditCalendar?.mini.path||creditCalendar?.mini.retainedPath)||Boolean(consumptionCalendar?.mini.retainedPath)||
  [verifiedOverallHistory,...(market?.domains??[]).map(d=>d.trend)].some(data=>marketTrendWindow(normalizeMarketTrendPointsR4(data,market?.updatedAt),365).length>1);
 // Independent diagnostic responses and arrow expiry do not change these histories.
 // All 12 domain charts use the same selected period as the composite chart.
 // Sparse monthly history remains sparse; never invent points to fill the window.
 const domainChartDays=periodDays;
 const dashboardCore8=verifiedEconomicFundFlowCore8(market?.fundFlowCore8);
 const dashboardCore8History=useMemo(()=>verifiedCore8History(market?.fundFlowCore8History,market?.fundFlowCore8),[market?.fundFlowCore8History,market?.fundFlowCore8]);
 const domainChartTrends=useMemo(()=>r55DomainIds.map(id=>{
  if(id==='fundFlows'&&dashboardCore8)return marketTrendWindowR1(dashboardCore8History.flatMap((p:{date:string;score:number|null})=>validPublicScore(p.score)?[{label:p.date,value:p.score}]:[]),domainChartDays,{includeBoundaryCarry:false});
  const domain=market?.domains?.find(d=>d.id===id);
  if(id==='earnings'&&domain?.methodologyVersion==='E1-R5')return [];
  const inflationDisplay=id==='inflation'&&domain?inflationChartDisplay(domain,domain.asOfDate,domain.score):null;
  const gap=id==='consumption'?verifiedConsumptionGapDisplay(domain,domain?.asOfDate):null;
  const displayTrend=gap?.trend??(inflationDisplay?.reconstructed?inflationDisplay.points:domain?.trend);
  const daily=marketTrendWindowR1(normalizeMarketTrendPointsR4(displayTrend,market?.updatedAt),domainChartDays,{includeBoundaryCarry:false});
  const score=domain?.status==='READY'&&validPublicScore(domain.score)?domain.score:null;
  // The global snapshot time is not the source event time for old monthly data.
  const current=score===null?null:verifiedPublishedDomainCurrentR4(domain,market?.updatedAt);
  return appendPublishedDomainCurrent(daily,current,domainChartDays);
 }),[market?.domains,market?.updatedAt,periodDays,dashboardCore8,dashboardCore8History]);
 const riskHeading=<h2><a href="/risk-indicators/"><ShieldCheck aria-hidden="true"/>8대 위험 지표<ArrowUpRight aria-hidden="true"/></a></h2>;

 return <section id="market" className="zg-section zg-r55-market">
  <div className="zg-section-heading zg-r55-heading">
   <div>
    <h2><Activity/>종합 시장 점수<DashboardTip label="종합 시장 점수 도움말"><HelpText copy={HELP.composite}/></DashboardTip></h2>
    <span className="zg-r55-beta-label" style={{fontSize:12,fontWeight:500,color:'#a8bacb',whiteSpace:'nowrap'}}>베타 버전 v1.2</span>
    <span className="zg-brand-tag">ZGmini 독자 지표{demo?' · 예시':''}</span>
   </div>
   <div className="zg-section-heading zg-r55-risk-heading zg-r55-risk-heading-desktop">{riskHeading}</div>
   <div className="zg-r55-header-controls">
   <div className="zg-r55-period" role="group" aria-label="종합 시장 점수 추이 기간" title={hasDatedHistory?'제공된 관측 마지막 날짜 기준':'날짜가 있는 추이 데이터 제공 시 이용 가능'}>
    {marketPeriods.map(p=><button key={p.label} type="button" disabled={!hasDatedHistory} aria-pressed={periodDays===p.days} onClick={()=>setPeriodDays(p.days)}>{p.label}</button>)}
   </div>
   </div>
  </div>

  <div className="zg-r55-shell" data-testid="macro-row" data-expanded={expanded?'true':'false'}>
   <div className="zg-r55-body">
    <article className="zg-r55-summary" data-testid="composite-panel">
     <div className="zg-r55-primary-zone">
     <div className="zg-r55-summary-top" role="img" aria-label={`종합 시장 점수 ${gaugeScore===null?overallStatus:`${gaugeScore.toFixed(1)}점`}`}>
      <div className="zg-composite-gauge">
       <svg viewBox="0 0 220 190" aria-hidden="true">
        {(()=>{
         const polar=(r:number,v:number)=>({x:110+r*Math.cos((135+v*2.7)*Math.PI/180),y:105+r*Math.sin((135+v*2.7)*Math.PI/180)});
         const arc=(r:number,a:number,b:number)=>{const p=polar(r,a),q=polar(r,b);return `M ${p.x} ${p.y} A ${r} ${r} 0 ${(b-a)*2.7>180?1:0} 1 ${q.x} ${q.y}`;};
         const value=gaugeScore===null?null:Math.max(0,Math.min(100,gaugeScore));
         return <>
          {regimeColors.map((c,i)=><path key={i} d={arc(98,i*6.25+.35,(i+1)*6.25-.35)} stroke={c} strokeWidth="4" fill="none"/>)}
          {regimeIndex>=0&&<circle cx={polar(98,(regimeIndex+.5)*6.25).x} cy={polar(98,(regimeIndex+.5)*6.25).y} r="4.5" fill={regimeColors[regimeIndex]} stroke="#fff" strokeWidth="1.5"/>}
          <path d={arc(84,0,100)} stroke="#162b3e" strokeWidth="11" fill="none" strokeLinecap="round"/>
          {value!==null&&value>0&&<path d={arc(84,0,value)} stroke={value>=75?'#10b981':value<=35?'#ef4444':'#94a3b8'} strokeWidth="11" fill="none" strokeLinecap="round"/>}
          {Array.from({length:41},(_,i)=>{const v=i*2.5,major=[0,35,50,75,100].includes(v),p=polar(73,v),q=polar(major?65:69,v);return <line key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={major?'#94a3b8':'#334e68'} strokeWidth={major?1.8:1.1}/>;})}
          {[0,35,50,75,100].map(v=>{const p=polar(54,v);return <text key={v} x={p.x} y={p.y+3.5} textAnchor="middle" fontSize="10.5" fill="#94a3b8">{v}</text>;})}
          {value!==null&&<circle cx={polar(84,value).x} cy={polar(84,value).y} r="5" fill="#fff"/>}
         </>;
        })()}
       </svg>
       <div className="zg-composite-gauge-value"><LiveScoreValue value={gaugeScore}>{inspectedScore!==null?inspectedScore.toFixed(1):overallScore===null?'—':overallScore.toFixed(1)}</LiveScoreValue></div>
       <span className="zg-composite-gauge-regime" style={{color:regimeColors[regimeIndex]??'#94a3b8'}}>{regimeIndex>=0?regimeLabels[regimeIndex]:inspectedPoint?'국면 데이터 없음':'국면 데이터 준비 중'}</span>
       <span className="zg-composite-gauge-status" data-zone={gaugeScore===null?'unknown':gaugeScore>=75?'overheat':gaugeScore<=35?'fear':gaugeScore>=60?'greed':'neutral'}>{gaugeScore===null?overallStatus:gaugeScore>=75?'과열':gaugeScore<=35?'공포':gaugeScore>=60?'탐욕':'중립'}</span>
      </div>
     </div>

     <div className="zg-r55-summary-chart">
      {overallTrend.length>0
       ?<SummaryTrend regimePoints={retiredCompositeHistory?[]:compositeRegimePoints} data={overallTrend} calendarEndDay={calendarDay} label="종합 시장 점수" color={overallScore===null?'#94a3b8':scoreColor(overallScore)} periodDays={periodDays} onInspectPoint={onInspectPoint}
        currentPublished={overallScore!==null&&market?.updatedAt&&typeof market?.modelVersion==='string'
         ?{updatedAt:market.updatedAt,displayScore:overallScore,modelVersion:market.modelVersion}:null}/>
       :<div className="zg-r55-empty-spark" aria-label="종합 추이 데이터 없음">추이 데이터 준비 중</div>}
     </div>
     </div>

    </article>
    <article className="zg-r55-risk-panel" data-testid="risk-panel" aria-label="8대 위험 지표">
     <div className="zg-section-heading zg-r55-risk-heading zg-r55-risk-heading-inline">{riskHeading}</div>
     <div className="zg-r55-diagnostics-zone">
      <div className="zg-r55-subscore-area" aria-label="8개 위험 지표">
       <MobileAxisTicks/>
       <div className="zg-r55-subscore-grid">
       {diagnosticSubscores.map((s,index)=>{
        // Risk Inflation must use the R2 detail producer, not the separate market Price diagnostic.
        const diag=diagnosticKeys[index]==='inflationStability'?inflationRisk:diagnosticKeys[index]==='stagflationSafety'?(stagflationError?null:stagflation):diagnosticKeys[index]==='assetBubbleSafety'?assetBubble:diagnosticKeys[index]==='supplyShockSafety'?supplyShock:market?.diagnostics8?.[diagnosticKeys[index]];
        const confirmedScore=diag?.status==='READY'&&validPublicScore(diag.score)?diag.score:null;
        const selected=selectDashboardRiskDisplay({key:diagnosticKeys[index],confirmed:confirmedScore,
         stagflation:stagflationProvisionalError?null:stagflationProvisional});
        const score=selected.score;
        const riskTrend=visibleRiskHistory(riskHistories[index].payload,score,periodDays);
        return <div key={s.name} className="zg-r55-subscore" data-index={index} data-score-source={selected.provisional?"provisional":"confirmed"} title={diagnosticKeys[index]==='assetBubbleSafety'&&assetBubble?.scoreObservationQuarter?`평가 분기 ${assetBubble.scoreObservationQuarter} · 상세 페이지와 동일한 R10 저장 점수`:undefined}>
         <div className="zg-r55-subscore-head">
          <span className="zg-r55-subscore-title"><DashboardTip label={`${s.name} 도움말`}><HelpText copy={HELP[s.name]}/></DashboardTip><a className="zg-subscore-name-link" href={s.href}><b>{s.href==='/stagflation-risk/'?'스태그플레이션':s.name}</b></a></span>
          <span onClick={e=>e.stopPropagation()} className="zg-r55-subscore-info"><a className="zg-info" href={s.href} aria-label={`${s.name} 상세페이지 열기`} title={`${s.name} 상세페이지`}><ArrowUpRight size={18} aria-hidden="true"/></a></span>
         </div>
         <div className="zg-r55-subscore-mobile-axis"><MobileAxis score={score} label={`${s.name} 위험 점수`}/></div>
         <div className="zg-r55-subscore-mobile-trend">{riskTrend.length>=2?<CardTrend data={riskTrend} label={s.name} color={score===null?'#94a3b8':scoreColor(score)} periodDays={periodDays}/>:<span aria-label={`${s.name} 이력 부족`}>—</span>}</div>
         <div className="zg-r55-subscore-foot">
          <span className="zg-r55-subscore-meter" aria-hidden="true"><i style={{width:`${score??0}%`,background:score===null?'transparent':scoreColor(score)}}/></span>
          <LiveScoreValue value={score===null?null:Math.round(score)} className="zg-r55-subscore-value" style={{color:score===null?'#94a3b8':scoreColor(score)}}>{score===null?'—':Math.round(score)}{diagnosticKeys[index]==='inflationStability'||selected.provisional?null:<StoredScoreDirection id={'diagnostic:'+diagnosticKeys[index]} score={score}/>}</LiveScoreValue>
         </div>
        </div>
       })}
      </div>
     </div>
     </div>
    </article>

    <div className="zg-r55-component-panel" data-testid="component-panel">
     <div className="zg-r55-economic-heading"><h2><a href="/economic-indicators/"><Activity aria-hidden="true"/>12대 경제 지표<ArrowUpRight aria-hidden="true"/></a></h2></div>
     <MobileAxisTicks/>
     <div className="zg-r55-card-grid" data-testid="component-grid">
      {r55Cards.map((m,index)=>{
       const Icon=m.Icon;
       const domain=market?.domains?.find(d=>d.id===r55DomainIds[index]);
       const cardCore8=r55DomainIds[index]==='fundFlows'?dashboardCore8:null;
       const score=cardCore8?cardCore8.score:domain?.status==='READY'&&validPublicScore(domain.score)?domain.score:null;
       const calendar=r55DomainIds[index]==='credit'?creditCalendar:r55DomainIds[index]==='consumption'?consumptionCalendar:r55DomainIds[index]==='growth'?growthCalendar:r55DomainIds[index]==='earnings'?earningsCalendar:null;
       const trend=calendar?calendar.points.flatMap((p:{date:string;score:number|null})=>typeof p.score==='number'?[{label:p.date,value:p.score}]:[]):domainChartTrends[index];
       const gap=r55DomainIds[index]==='consumption'?verifiedConsumptionGapDisplay(domain,domain?.asOfDate):null;
       const lastAccepted=gap?.lastAccepted??null;
       const displayScore=score??lastAccepted?.score??null;
       const reconstructed=Boolean(cardCore8)||(r55DomainIds[index]==='growth'&&Boolean(growthCalendar&&'reconstructed' in growthCalendar&&growthCalendar.reconstructed))||(r55DomainIds[index]==='earnings'&&Boolean(earningsCalendar&&'reconstructed' in earningsCalendar&&earningsCalendar.reconstructed))||Boolean(gap)||(r55DomainIds[index]==='consumption'&&Boolean(calendar)&&domain?.methodologyVersion==='CONSUMPTION_R65'&&calendar?.points.some((p:{date:string;score:number|null})=>p.date<(domain?.trend?.[0]?.date??'')))||(r55DomainIds[index]==='inflation'&&inflationChartDisplay(domain,domain?.asOfDate,score).reconstructed);
       const v9Breadth=r55DomainIds[index]==='breadth'&&domain?.methodologyVersion==='BREADTH_R10_V9_FIXED_5F_VALID_OBSERVATION_SHADOW';
       const v9Movement=v9Breadth&&typeof domain?.scoreChange==='number'&&Number.isFinite(domain.scoreChange)?domain.scoreChange:null;
       const breadthDelta=cardCore8?null:r55DomainIds[index]==='breadth'?breadthPreviousSessionDelta(domain?.trend):domainObservationDelta(domain?.trend,score,domain?.previousObservation);
       const comparison=r55DomainIds[index]==='breadth'?'전 거래일':'직전 관측일';
       const publishedDelta=cardCore8?null:arrowDelta('domain:'+r55DomainIds[index],score);
       const directionDelta=v9Breadth?v9Movement:(publishedDelta??breadthDelta?.delta??null);

       const itemExpanded=mobileViewport?mobileAllExpanded(r55DomainIds[index]):expanded;
       const band=displayScore===null?'unknown':displayScore<25?'danger':displayScore<40?'caution':displayScore<60?'neutral':displayScore<75?'positive':'strong';
       const gapIndicators=gap?consumptionGapDisplayIndicators(domain,domain?.asOfDate):null;
       const detailRows=cardCore8?[]:marketDetailRows(r55DomainIds[index],gapIndicators??domain?.indicators,domain?.methodologyVersion??null) as Array<{label:string;score:number|null;raw:boolean;value:number|null;displayValue?:string|null;unit:string;asOfDate?:string|null;source?:string|null;area?:string;areaHeading?:string|null;weight?:number|null;referenceCount?:number;referenceExpected?:number}>;
       const notice=!busy?breadthNotice(domain):null;
       return <article
        key={m.label}
        className={`zg-r55-card band-${band}`}
        style={{'--r55-card-accent':displayScore===null?'#94a3b8':scoreColor(displayScore)} as CSSProperties}
        data-status={(domain?.status??'unavailable').toLowerCase()}
        data-expanded={itemExpanded?"true":"false"}
        onClick={event=>{
         // Card background expands, but native title/help links retain their own actions.
         if((event.target as HTMLElement).closest("a,button,[role=button]"))return;
         if(mobileViewport)mobileToggle(r55DomainIds[index]);else toggle();
        }}
       >
        <div className="zg-r55-card-head">
         <span className="zg-r55-card-icon"><Icon size={18} aria-hidden="true"/></span>
         <h3><a className="zg-r55-card-title-link" href={"/economic-indicators/"+({inflation:"inflation",employment:"employment",rates:"rates",credit:"credit",growth:"growth",consumption:"consumption",earnings:"earnings",liquidity:"liquidity",fundFlows:"fund-flows",breadth:"breadth",dollarFx:"dollar-fx",commodities:"commodities"}[r55DomainIds[index]])+"/"} onClick={event=>event.stopPropagation()} aria-label={m.label+" 상세페이지 열기"} title={m.label+" 상세페이지"}>{m.label}<ArrowUpRight className="zg-r55-title-arrow" size={13} aria-hidden="true"/></a></h3>
         <span onClick={e=>e.stopPropagation()}><DashboardTip label={`${m.label} 도움말`}><HelpText copy={v9Breadth?{...HELP[m.label],note:'※ V9는 검증된 5개 구성 지표를 사용합니다. 최신 거래일 자료가 부족하면 마지막 유효 관측 점수를 유지합니다.'}:HELP[m.label]}/></DashboardTip></span>
        </div>
        {notice&&<p data-testid="breadth-unavailable-reason" style={{margin:'6px 0',fontSize:12,lineHeight:1.5,color:'#cbd5e1'}}>{notice.message}</p>}
        <div className="zg-r55-mobile-axis-wrap"><MobileAxis score={displayScore} label={`${m.label} 점수`}/></div>
        <div className="zg-r55-card-mid">
         <div className="zg-r55-card-number">
          <span className="zg-r55-badge" title={lastAccepted?`${lastAccepted.date} 마지막 정상 저장 점수 · 최신 결측`:undefined}>{busy&&score===null?'로딩':displayScore===null?(notice?.badge??'미완료'):(lastAccepted||cardCore8?undefined:domain?.state)??(displayScore<25?'위험':displayScore<40?'주의':displayScore<60?'중립':displayScore<75?'양호':'안정')}</span>
          <LiveScoreValue value={displayScore===null?null:Math.round(displayScore)} style={{color:displayScore===null?'#94a3b8':scoreColor(displayScore)}}>{displayScore===null?'—':Math.round(displayScore)}</LiveScoreValue>
          <span
            className="zg-r55-day-change"
            data-arrow-active={v9Breadth?false:cardCore8?false:arrows('domain:'+r55DomainIds[index],score)}
            data-direction={directionDelta===null?'unknown':directionDelta>0?'up':directionDelta<0?'down':'flat'}
            aria-label={v9Breadth?(v9Movement===null?'직전 유효 V9 관측 비교 불가':`직전 유효 V9 관측 대비 ${v9Movement>=0?'+':''}${v9Movement.toFixed(1)}점 · 관측 ${domain?.observationDate??'미확인'}`):publishedDelta!==null?`직전 공개 점수 대비 ${publishedDelta>0?'+':''}${publishedDelta.toFixed(1)}점`:breadthDelta?`${comparison} ${breadthDelta.previousDate} 대비 ${breadthDelta.delta>=0?'+':''}${breadthDelta.delta.toFixed(1)}점`:'직전 관측 대비 확인 불가'}
            title={v9Breadth?'직전 유효 V9 관측 점수 대비':publishedDelta!==null?'직전 공개 점수 대비 · 변동 후 24시간 표시':breadthDelta?`${breadthDelta.previousDate} 대비`:'검증된 직전 관측 비교 점수 없음'}
           >{directionDelta===null?'—':directionDelta>0?'\u25B2':directionDelta<0?'\u25BC':'-'}</span>
          <div className="zg-r55-card-compact-scale"><ScoreScale score={displayScore} label={`${m.label} ${lastAccepted?'마지막 정상 저장 ':''}점수`} color={displayScore===null?'#64748b':scoreColor(displayScore)}/></div>
         </div>
         <div className="zg-r55-card-visual" title={reconstructed?'과거 재계산 · 당시 발표값 기준(PIT) 아님':undefined}>
          {trend.length>0||calendar?.mini.retainedPath
           ?<CardTrend data={trend} calendarGeometry={calendar?.mini} label={reconstructed?m.label+' · 과거 재계산(PIT 아님)':m.label} color={displayScore===null?'#94a3b8':scoreColor(displayScore)} periodDays={domainChartDays} missingDates={r55DomainIds[index]==='consumption'?(calendar?calendar.points.filter((p:{date:string;score:number|null})=>p.score===null).map((p:{date:string;score:number|null})=>p.date):(gap?.trend??domain?.trend??[]).filter((point:MarketTrendPoint)=>point.value==null&&point.score==null).map((point:MarketTrendPoint)=>point.date??point.label??'')):undefined}/>
           :<div className="zg-r55-card-spark-empty" aria-label={`${m.label} 추이 데이터 없음`}>—</div>}
         </div>
        </div>
        <div className="zg-r55-card-wide-scale"><ScoreScale score={displayScore} label={`${m.label} ${lastAccepted?'마지막 정상 저장 ':''}점수`} color={displayScore===null?'#64748b':scoreColor(displayScore)}/></div>
        <div className="zg-r55-scale-labels" aria-hidden="true"><span>0</span><span>50</span><span>100</span></div>

        <div className="zg-r55-details" aria-hidden={!itemExpanded}>
         {detailRows.map(row=>{
          const breadthMeta=r55DomainIds[index]==='breadth';
          const rawText=row.displayValue??(row.value===null?'—':`${Number(row.value.toFixed(2))}${breadthMeta?(row.unit?` ${row.unit}`:''):row.unit}`);
          if(row.area)return <div key={row.label} style={{gridColumn:'1 / -1',minWidth:0}}>
           {row.areaHeading&&<div style={{fontWeight:700,margin:'10px 0 6px',color:'#cbd5e1'}}>{row.areaHeading}</div>}
           <div className="zg-r55-detail"><span>{row.label}</span><ScoreScale score={row.score} label={`${row.label} 구성 점수`} color={row.score===null?'#64748b':scoreColor(row.score)}/><b style={{color:row.score===null?'#94a3b8':scoreColor(row.score)}}>{row.score===null?'—':Math.round(row.score)}</b></div>
           <div style={{fontSize:11,color:'#94a3b8',lineHeight:1.6,overflowWrap:'anywhere'}}>원값 {rawText} · 전체 비중 {row.weight??'—'}% · 기준 {row.asOfDate??'미확인'}<br/>{row.source??'출처 미확인'}{row.referenceCount!==undefined&&row.referenceExpected!==undefined&&row.referenceCount<row.referenceExpected?` · 참조 ${row.referenceCount}/${row.referenceExpected}`:''}</div>
          </div>;
          return <div className="zg-r55-detail" key={row.label}>
           <span style={r55DomainIds[index]==='consumption'?{fontSize:'clamp(10px, 2.6vw, 14px)'}:undefined}>{row.label}</span>
           {!row.raw&&<ScoreScale score={row.score} label={`${row.label} 구성 점수`} color={row.score===null?'#64748b':scoreColor(row.score)}/>}
           <b style={{color:row.score===null?'#94a3b8':scoreColor(row.score),gridColumn:row.raw?'2 / 4':undefined,textAlign:'right'}}>{row.raw?rawText:(row.score===null?'—':Math.round(row.score))}</b>
          </div>;
         })}
        </div>

       </article>
      })}
     </div>
    </div>
   </div>
  </div>
 </section>
});

export type Scenario={id:string;title:string;category:string;probability:number|null;previous?:number;updatedAt?:string;confidence?:string;reason?:string};
export function ScenarioSection({items=[]}:{items?:Scenario[]}){const ref=useRef<HTMLDivElement>(null),[position,setPosition]=useState({left:false,right:items.length>4});useEffect(()=>{const el=ref.current;if(!el)return;const measure=()=>setPosition({left:el.scrollLeft>4,right:el.scrollLeft+el.clientWidth<el.scrollWidth-4});const observer=new ResizeObserver(measure);observer.observe(el);measure();return()=>observer.disconnect();},[items.length]);const move=(dir:number)=>ref.current?.scrollBy({left:dir*ref.current.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});return <section id="scenarios" className="zg-section"><div className="zg-section-heading"><h2><Radar/>아웃브레이크</h2><p>주요 사건의 가능성을 추적하는 모델</p></div>{!items.length?<div className="zg-scenario-empty"><Radar size={28}/><div><h3>모델 준비 중</h3><p>검증된 시나리오가 연결되면 확률과 산출 근거를 제공합니다. 현재 공개된 확률은 없습니다.</p></div><span>—</span></div>:<div className="zg-carousel-wrap">{position.left&&<button className="zg-prev" aria-label="이전 아웃브레이크" onClick={()=>move(-1)}><ChevronLeft/></button>}<div ref={ref} className="zg-scenario-track" onScroll={()=>{const e=ref.current!;setPosition({left:e.scrollLeft>4,right:e.scrollLeft+e.clientWidth<e.scrollWidth-4})}}>{items.map(s=><article className="zg-scenario-card" key={s.id}><div className="zg-card-heading"><span className="zg-neutral-tag">{s.category}</span>{s.confidence&&<span>{s.confidence}</span>}</div><h3>{s.title}</h3><div className="zg-scenario-number">{s.probability===null?'—':`${s.probability}%`}{s.previous!==undefined&&s.probability!==null&&<small>{s.probability-s.previous>=0?'+':''}{s.probability-s.previous}%p</small>}</div><ScoreScale score={s.probability} label={s.title} color="#FABC42"/><small>기준 {s.updatedAt??'확인 중'}</small>{s.reason&&<DashboardTip label="아웃브레이크 근거">{s.reason}</DashboardTip>}</article>)}</div>{position.right&&<button className="zg-next" aria-label="다음 아웃브레이크" onClick={()=>move(1)}><ChevronRight/></button>}</div>}</section>}
export function StrengthPanel({title,items,points,onAll,onFavorite,isFavorite}:{title:string;items:{name:string;score:number;data:DashboardPoint[]}[];points:number;onAll:()=>void;onFavorite?:(name:string)=>void;isFavorite?:(name:string)=>boolean}){return <section className="zg-strength"><div className="zg-card-heading"><h2>{title}<DashboardTip label={`${title.replace(' (예시)','')} 도움말`}><HelpText copy={title.includes('섹터')?HELP.sector:HELP.theme}/></DashboardTip></h2><button className="zg-detail" onClick={onAll}>전체 보기 <ArrowRight size={14}/></button></div><p>표시용 예시 순위 · 실제 지수 아님</p><ol>{[...items].sort((a,b)=>b.score-a.score).slice(0,5).map((item,index)=>{const series=item.data.slice(-points),delta=series.length>1?series.at(-1)!.value-series[0].value:null;return <li key={item.name}><span>{index+1}</span><b>{item.name}</b><strong className="zg-strength-score">예시 {item.score}</strong><DashboardTip label={`${item.name} 기간 비교`}><HelpText copy={{...(title.includes('섹터')?HELP.sector:HELP.theme),meaning:`${item.name}의 표시용 예시 점수입니다. 현재 예시 점수는 ${item.score}점입니다.`}}/></DashboardTip>{onFavorite&&<button className="zg-detail" onClick={()=>onFavorite(item.name)} aria-label={`${item.name} 즐겨찾기`}>{isFavorite?.(item.name)?'해제':'추가'}</button>}</li>})}</ol></section>}

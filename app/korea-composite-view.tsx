"use client";
import {createChartInspectionStore,type ChartInspectionStore} from '../components/chart-inspection-observer';
import {lazy,Suspense,useMemo,useState,useSyncExternalStore,type CSSProperties} from 'react';
import {useKoreaFunds,type Composite} from './korea-funds-store';
import {DEFAULT_KOREA_MARKET_PERIOD,getMarketPeriodConfig,getMarketPeriodDays,type MarketPeriod} from './market-card-shared';
import {MarketPeriodControls} from './market-period-controls';
import {MarketScoreOrb} from './market-score-orb';
import {FearGreedCardShell} from './fear-greed-card-shell';
import {MarketBreadthStrip} from './market-breadth-strip';
import {MarketCardInsight} from './market-card-insight';
import {MarketFearGreedChart,type MarketFearGreedChartPoint,type MarketFearGreedChartValidPoint} from './market-fear-greed-chart';
import {fearGreedStateColor} from '../lib/fear-greed-state-color.mjs';
import marketSelectorStyles from './fear-greed/usa/market-selector.module.css';
import {HELP} from './help-copy';
import {koreaRev7DisplayDayMs,koreaRev7VisibleHistoryDays,koreaRev7ChartScore} from '../lib/korea-rev7-display-day-r4.mjs';

const KoreaCompositePlot=lazy(()=>import('../components/korea-composite-plot'));

export const formatDate=(s:string|null)=>s?`${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}`:'—';
const time=(d:string)=>koreaRev7DisplayDayMs(d);
const colors:Record<string,string>={EXTREME_FEAR:'#b91c1c',FEAR:'#dc2626',NEUTRAL:'#64748b',GREED:'#15803d',EXTREME_GREED:'#166534'};

const periodComparisonLabels:Record<MarketPeriod,string>={
 "1W":"1주 대비",
 "1M":"1개월 대비",
 "3M":"3개월 대비",
 "6M":"6개월 대비",
 "1Y":"1년 대비",
};

function cardDate(value:string|null|undefined){
 const ms=koreaRev7DisplayDayMs(value);
 return Number.isFinite(ms)
  ?new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeZone:'Asia/Seoul'}).format(new Date(ms))
  :'—';
}

function normalizeCompositeHistory(history:Composite['history']):Array<MarketFearGreedChartPoint&{time:number}>{
 return history.flatMap(point=>{
  if(!/^\d{8}$/.test(point.date))return [];
  const pointTime=time(point.date);
  if(!Number.isFinite(pointTime))return [];
  const score=koreaRev7ChartScore(point);
  return [{date:point.date,time:pointTime,score}];
 }).sort((a,b)=>a.time-b.time);
}

function validHistory(points:ReturnType<typeof normalizeCompositeHistory>){
 return points.filter((point):point is MarketFearGreedChartValidPoint&{time:number}=>typeof point.score==='number');
}

function previousHistoryBaseline(points:ReturnType<typeof normalizeCompositeHistory>,observationDate:string|null|undefined){
 if(!observationDate)return null;
 const observedTime=time(observationDate);
 if(!Number.isFinite(observedTime))return null;
 let candidate:number|null=null;
 for(const point of points){
  if(point.time>=observedTime)break;
  if(typeof point.score==='number')candidate=point.score;
 }
 return candidate;
}

function targetPeriodTime(observationDate:string|null|undefined,period:MarketPeriod){
 if(!observationDate)return null;
 const date=new Date(time(observationDate));
 if(!Number.isFinite(date.getTime()))return null;
 if(period==='1W')date.setUTCDate(date.getUTCDate()-7);
 else if(period==='1M')date.setUTCMonth(date.getUTCMonth()-1);
 else if(period==='3M')date.setUTCMonth(date.getUTCMonth()-3);
 else if(period==='6M')date.setUTCMonth(date.getUTCMonth()-6);
 else date.setUTCMonth(date.getUTCMonth()-12);
 return date.getTime();
}

function historicalBaseline(points:ReturnType<typeof normalizeCompositeHistory>,targetTime:number|null){
 if(targetTime===null)return null;
 let candidate:number|null=null;
 for(const point of points){
  if(point.time>targetTime)break;
  if(typeof point.score==='number')candidate=point.score;
 }
 return candidate;
}

function samplePoints<T>(points:T[],count:number){
 if(points.length<=count)return points;
 if(count<=1)return [points[points.length-1]];
 const selected:T[]=[],seen=new Set<number>();
 for(let index=0;index<count;index+=1){
  const pointIndex=Math.round(index*(points.length-1)/(count-1));
  if(seen.has(pointIndex))continue;
  seen.add(pointIndex);
  selected.push(points[pointIndex]);
 }
 return selected;
}

function buildKoreaAxisTicks(points:ReturnType<typeof normalizeCompositeHistory>,period:MarketPeriod){
 const labels=new Map<string,string>();
 if(points.length===0)return {ticks:[] as string[],labels};
 const add=(point:(typeof points)[number],label:string)=>labels.set(point.date,label);

 if(period==='1W'||period==='1M'){
  for(const point of samplePoints(points,period==='1W'?4:5))add(point,`${point.date.slice(4,6)}.${point.date.slice(6,8)}`);
  return {ticks:[...labels.keys()],labels};
 }

 const groups=new Map<string,{year:number;month:number;monthText:string;point:(typeof points)[number]}>();
 for(const point of points){
  const year=Number(point.date.slice(0,4)),month=Number(point.date.slice(4,6)),monthText=point.date.slice(4,6);
  const key=`${year}-${monthText}`;
  if(!groups.has(key))groups.set(key,{year,month,monthText,point});
 }
 const monthly=[...groups.values()];
 if(period==='3M'||period==='6M'){
  const selected=period==='6M'?monthly.slice(-6):monthly;
  selected.forEach(group=>add(group.point,group.monthText));
  return {ticks:[...labels.keys()],labels};
 }

 const selectedIndexes=new Set<number>([0,monthly.length-1]);
 for(let index=2;index<monthly.length-1;index+=2)selectedIndexes.add(index);
 const latestYear=monthly.at(-1)?.year;
 monthly.forEach((group,index)=>{if(group.month===12&&latestYear&&group.year<latestYear)selectedIndexes.add(index);});
 [...selectedIndexes].sort((a,b)=>a-b).forEach(index=>{
  const group=monthly[index];
  if(group)add(group.point,group.month===12&&latestYear&&group.year<latestYear?`${String(group.year).slice(-2)}.12`:group.monthText);
 });
 return {ticks:[...labels.keys()],labels};
}

function componentModelLabel(composite:Composite|null){
 if(composite?.methodologyVersion==='kr-fg-national-cap-r1.0.0')return '한국 전체시장 투자심리';
 if(!composite)return '한국 Revision 7';
 return ['kr-fg-cnn-r7-1.0.0','kr-fg-kofia-r7-1.0.0'].includes(composite.methodologyVersion)
  ?'한국 시장 투자심리'
  :'한국 Revision 7';
}

function buildKoreaInsight({
 composite,
 dayDelta,
 periodDelta,
 periodLabel,
 loading,
}:{
 composite:Composite|null;
 dayDelta:number|null;
 periodDelta:number|null;
 periodLabel:string;
 loading:boolean;
}){
 if(loading)return '한국 Revision 7 투자심리 데이터를 확인하고 있습니다.';
 if(!composite||typeof composite.displayScore!=='number'){
  if(composite?.status==='WARMUP')return '한국 Revision 7 모델의 계산 준비기간입니다.';
  return '한국 Revision 7 모델의 유효 관측값을 확인할 수 없습니다.';
 }

 const model=componentModelLabel(composite);
 const stage=composite.stageLabel??'확인 불가';
 if(composite.status==='STALE')return `${model} 기준 ${stage} 구간이며 최신 공통 관측일 갱신이 지연되고 있습니다.`;

 const periodName=periodLabel.replace(' 대비','');
 const dayDown=dayDelta!==null&&dayDelta<-0.05,dayUp=dayDelta!==null&&dayDelta>0.05;
 const periodDown=periodDelta!==null&&periodDelta<-0.05,periodUp=periodDelta!==null&&periodDelta>0.05;

 if(dayDown&&periodDown)return `${model} 기준 ${stage} 구간이며 이전 관측과 ${periodName} 흐름이 모두 약화됐습니다.`;
 if(dayUp&&periodUp)return `${model} 기준 ${stage} 구간이며 이전 관측과 ${periodName} 흐름이 모두 개선됐습니다.`;
 if(dayUp&&periodDown)return `${model} 기준 ${stage} 구간입니다. 이전 관측 대비 반등했지만 ${periodName} 흐름은 약세입니다.`;
 if(dayDown&&periodUp)return `${model} 기준 ${stage} 구간입니다. 이전 관측 대비 약화됐지만 ${periodName} 흐름은 개선됐습니다.`;
 if(dayDown)return `${model} 기준 ${stage} 구간에서 이전 관측 대비 심리가 약화됐습니다.`;
 if(dayUp)return `${model} 기준 ${stage} 구간에서 이전 관측 대비 심리가 개선됐습니다.`;
 if(periodDown)return `${model} 기준 ${stage} 구간이며 ${periodName} 흐름은 약화된 상태입니다.`;
 if(periodUp)return `${model} 기준 ${stage} 구간이며 ${periodName} 흐름은 개선된 상태입니다.`;
 return `${model} 기준 ${stage} 구간에서 뚜렷한 방향 변화는 확인되지 않습니다.`;
}

type CompositeChartProps = {
 item: Composite;
 mini?: boolean;
 slot?: boolean;
 period?: MarketPeriod;
 initialPeriod?: MarketPeriod;
 onPeriodChange?: (period: MarketPeriod) => void;
 showControls?: boolean;
};

export function CompositeChart({
 item,
 mini=false,
 slot=false,
 period,
 initialPeriod=DEFAULT_KOREA_MARKET_PERIOD,
 onPeriodChange,
 showControls=!slot,
}:CompositeChartProps){
 const [internalPeriod,setInternalPeriod]=useState<MarketPeriod>(initialPeriod);
 const activePeriod=period??internalPeriod;
 const activeDays=getMarketPeriodDays(activePeriod);
 // The published completed trading day, not the last raw-row insertion,
 // fixes the chart endpoint. Invalid/future days are never plotted.
 const rows=koreaRev7VisibleHistoryDays(item.history,item.observationDate,activeDays);

 const handlePeriodChange=(nextPeriod:MarketPeriod)=>{
  if(onPeriodChange) onPeriodChange(nextPeriod);
  else setInternalPeriod(nextPeriod);
 };

 const chart=<Suspense fallback={null}><KoreaCompositePlot rows={rows} mini={mini} color={colors[item.stageCode??'']??'#64748b'}/></Suspense>;

 if(slot){
  return <div className="fg-chart-renderer" aria-label="한국 공포탐욕 추이 0~100점">{chart}</div>;
 }

 return <div className="min-w-0">
  {!mini&&showControls&&<MarketPeriodControls activeKey={activePeriod} onChange={handlePeriodChange} ariaLabel="한국 공포탐욕 차트 기간"/>}
  <div className={`korea-composite-chart-host ${mini?'is-mini':'is-detail'}`} aria-label="한국 공포탐욕 추이 0~100점">{chart}</div>
  {!mini&&<p className="text-xs text-slate-500">제공 구간 {formatDate(rows[0]?.date??null)} ~ {formatDate(rows.at(-1)?.date??null)} · 실제 제공 이력만 표시</p>}
 </div>;
}

export function KoreaCompositeView({detail=false}:{detail?:boolean}){
 const {composite:c,loading}=useKoreaFunds();
 const valid=typeof c?.displayScore==='number'&&Number.isFinite(c.displayScore)&&c.displayScore>=0&&c.displayScore<=100
  &&Number.isFinite(koreaRev7DisplayDayMs(c?.observationDate));
 return <div className="min-w-0" data-testid="kr-composite" aria-busy={loading}>
  <p className="mt-1 text-sm text-slate-600">ZGmini 자체 산출 · 베타</p>
  <div className="my-5 min-h-12" aria-live="polite"><strong className="text-5xl font-black text-slate-950">{valid?c!.displayScore!.toFixed(1):'—'}</strong><span className="ml-3 text-sm font-bold" style={{color:colors[c?.stageCode??'']??'#64748b'}}>{valid?c!.stageLabel:loading?'확인 중':c?.status==='WARMUP'?'준비기간':'확인 불가'}</span></div>
  {valid&&<div role="meter" aria-label="한국 공포·탐욕지수" aria-valuemin={0} aria-valuemax={100} aria-valuenow={c!.displayScore!} className="h-2 overflow-hidden rounded bg-slate-200"><div className="h-full" style={{width:`${c!.displayScore}%`,background:colors[c!.stageCode??'']}}/></div>}
  <p className="mt-3 text-xs text-slate-600">관측 기준일 {cardDate(c?.observationDate)}</p>
  <p className="mt-2 text-sm text-slate-700">이전 관측 대비 {valid&&c?.changePoints!=null&&Number.isFinite(koreaRev7DisplayDayMs(c?.previousObservationDate))?`${c.changePoints>=0?'+':''}${c.changePoints.toFixed(1)}점 (${formatDate(c.previousObservationDate)})`:'비교 자료 없음'}</p>
  {valid&&c?.status==='STALE'&&<p role="status" className="mt-2 text-sm text-amber-700">갱신 대기 · Revision 7의 최근 유효 관측값을 표시합니다.</p>}
  {c&&<CompositeChart item={c} mini={!detail}/>}
  {detail&&<p className="mt-3 text-xs">과거 점수는 현재 확보한 원자료로 재구성한 이력이며 당시 point-in-time 빈티지는 검증되지 않았습니다. 현재는 연구용 베타입니다.</p>}
 </div>;
}

function KoreanInspectedGauge({store,value,state,dayDelta,periodDelta,periodLabel,metaDate}:{store:ChartInspectionStore;value:string;state:string;dayDelta:number|null;periodDelta:number|null;periodLabel:string;metaDate:string}){
 const point=useSyncExternalStore(store.subscribe,store.getSnapshot,store.getServerSnapshot);
 const score=typeof point?.score==='number'&&Number.isFinite(point.score)?point.score:null;
 const stage=score===null?state:score<25?'극단적 공포':score<45?'공포':score<=55?'중립':score<=75?'탐욕':'극단적 탐욕';
 return <MarketScoreOrb arrowId="korea" score={score===null?value:score.toFixed(1)} state={stage} caption="" variant="hero" dayDelta={dayDelta} periodDelta={periodDelta} periodLabel={periodLabel} metaDate={metaDate} dayLabel="이전 대비" comparisonAriaLabel="한국 공포탐욕 변화량"/>;
}

export function KoreanCountryCard({detail=false,showBreadth=false}:{detail?:boolean;showBreadth?:boolean}={}){
 const {composite:c,loading,markets}=useKoreaFunds();
 const [selectedMarkets,setSelectedMarkets]=useState<string[]>([]);
 const inspectionStore=useMemo(()=>createChartInspectionStore(),[]);
 const marketOptions=([{id:'kospi',key:'KOSPI',label:'코스피',color:'#3b82f6'},{id:'kosdaq',key:'KOSDAQ',label:'코스닥',color:'#ec4899'},{id:'konex',key:'KONEX',label:'코넥스',color:'#a855f7'}] as const);
 const comparisonLines=marketOptions.filter(m=>selectedMarkets.includes(m.id)&&markets[m.key]?.status==='READY').map(m=>({id:m.id,color:m.color,values:new Map((markets[m.key]?.history??[]).map(p=>[p.date,p.score]))}));
 const renderMarketButtons=()=>marketOptions.map(m=>{
  const value=markets[m.key],ready=value?.status==='READY';
  return <button key={m.id} className={marketSelectorStyles.tab} type="button" data-kr-market={m.id} title={m.key==='KONEX'?'비교 가능 종목집합 · 자체 7팩터 지수(PCR·신용잔고 대체)':undefined} disabled={!ready} aria-pressed={selectedMarkets.includes(m.id)&&ready} onClick={()=>{inspectionStore.publish(null);setSelectedMarkets(prev=>prev.includes(m.id)?prev.filter(id=>id!==m.id):[...prev,m.id]);}}>
   <span className={marketSelectorStyles.dot} aria-hidden="true" style={{background:m.color}}/>
   <span className={marketSelectorStyles.label}><span data-market-label>{m.label}</span><span className={marketSelectorStyles.score} data-market-score><span data-market-score-text style={{'--usa-score-color':ready?fearGreedStateColor(value!.score!<25?'극단적 공포':value!.score!<45?'공포':value!.score!<=55?'중립':value!.score!<=75?'탐욕':'극단적 탐욕'):undefined} as CSSProperties}>{ready?value?.score?.toFixed(1)??'—':'—'}</span></span></span>
  </button>;
 });
 const [selectedPeriod,setSelectedPeriod]=useState<MarketPeriod>(DEFAULT_KOREA_MARKET_PERIOD);
 const valid=typeof c?.displayScore==='number'&&Number.isFinite(c.displayScore)&&c.displayScore>=0&&c.displayScore<=100
  &&Number.isFinite(koreaRev7DisplayDayMs(c?.observationDate));
 const allHistory=useMemo(()=>normalizeCompositeHistory(c?.history??[]),[c?.history]);
 const observedTime=c?.observationDate?time(c.observationDate):null;
 const chartHistory=useMemo(()=>koreaRev7VisibleHistoryDays(
  allHistory,c?.observationDate,getMarketPeriodConfig(selectedPeriod).days,
 ),[allHistory,c?.observationDate,selectedPeriod]);

 const dayBaseline=useMemo(
  ()=>previousHistoryBaseline(allHistory,c?.observationDate),
  [allHistory,c?.observationDate],
 );
 const periodBaseline=useMemo(
  ()=>historicalBaseline(allHistory,targetPeriodTime(c?.observationDate,selectedPeriod)),
  [allHistory,c?.observationDate,selectedPeriod],
 );
 const score=valid?c!.displayScore!:null;
 // Match the USA detail card's 52-week statistics without inventing values
 // when the stored Korean series does not cover the comparison window.
 const extremaObservationDate=c?.observationDate;
 const extrema52Week=useMemo(()=>{
  if(!detail||score===null||!extremaObservationDate||observedTime===null||!Number.isFinite(observedTime))return null;
  const start=observedTime-364*86400000;
  const historyInWindow=validHistory(allHistory).filter(point=>point.time>=start&&point.time<=observedTime);
  if(historyInWindow.length<180||!allHistory.length||
   historyInWindow[0].time>start+7*86400000||
   historyInWindow[historyInWindow.length-1].time<observedTime-7*86400000)return null;
  const points=[...historyInWindow,{date:extremaObservationDate,time:observedTime,score}];
  let highest=points[0],lowest=points[0];
  for(const point of points){
   if(point.score>=highest.score)highest=point;
   if(point.score<=lowest.score)lowest=point;
  }
  return {highest,lowest};
 },[allHistory,extremaObservationDate,detail,observedTime,score]);
 const fixedPeriodChanges=useMemo(
  ()=>!detail?[]:(["1W","1M","3M","6M","1Y"] as const).map((period,index)=>{
   const labels=["1주","1개월","3개월","6개월","1년"];
   const baseline=historicalBaseline(allHistory,targetPeriodTime(c?.observationDate,period));
   return {label:labels[index],delta:score!==null&&baseline!==null?score-baseline:null};
  }),
  [allHistory,c?.observationDate,detail,score],
 );
 const dayDelta=score!==null&&dayBaseline!==null?score-dayBaseline:null;
 const periodDelta=score!==null&&periodBaseline!==null?score-periodBaseline:null;
 const periodLabel=periodComparisonLabels[selectedPeriod];
 const latestHistoryPoint=validHistory(chartHistory).at(-1)??null;
 const chartAxis=useMemo(()=>buildKoreaAxisTicks(chartHistory,selectedPeriod),[chartHistory,selectedPeriod]);
 const insight=buildKoreaInsight({composite:valid?c:null,dayDelta,periodDelta,periodLabel,loading});
 const source=c?.sourceAttribution??'금융위원회(공공데이터포털 · 금융투자협회종합통계정보)';

 return <FearGreedCardShell
  className="korea-target-card"
  helpCopy={c?.methodologyVersion==='kr-fg-national-cap-r1.0.0'?HELP.koreaNational:undefined}
  layoutVariant="shared"
  testId="kr-composite"
  marketState={loading?'loading':!c?'empty':valid?c.status.toLowerCase():'unavailable'}
  busy={loading}
  showHeaderDate={detail}
  header={{
   flag:"/flags/kr.svg",
   eyebrow:"ZGMINI KOREA FEAR & GREED",
   title:"한국 시장",
   description:c?.methodologyVersion==='kr-fg-national-cap-r1.0.0'?(comparisonLines.length?"시총가중 종합 · 흰 점선":"세 시장 · 전일 시총가중 종합"):"KOSPI 기반 · 시장 투자심리",
   dateLabel:"관측 기준일",
   date:cardDate(c?.observationDate),
   source,
   rightContent:<MarketCardInsight text={insight}/>,
  }}
  score={{arrowId:"korea",
   value:loading||score===null?'—':score.toFixed(1),
   state:loading?'확인 중':valid?(c!.stageLabel??'확인 불가'):c?.status==='WARMUP'?'준비 중':'확인 불가',
   caption:"",
   variant:"hero",
   dayDelta,
   periodDelta,
   periodLabel,
   metaDate:cardDate(c?.observationDate),
   dayLabel:"이전 대비",
   comparisonAriaLabel:"한국 공포탐욕 변화량",
   mobileInlineDayDelta:detail,
  }}
  scoreOverride={!detail?<KoreanInspectedGauge store={inspectionStore} value={loading||score===null?'—':score.toFixed(1)} state={loading?'확인 중':valid?(c!.stageLabel??'확인 불가'):c?.status==='WARMUP'?'준비 중':'확인 불가'} dayDelta={dayDelta} periodDelta={periodDelta} periodLabel={periodLabel} metaDate={cardDate(c?.observationDate)}/>:undefined}
  scoreAside={detail ? <div className="korea-score-stats" aria-label="한국 공포탐욕 52주 최고 최저와 기간별 점수 변동">
   <div className="korea-score-extremes">
    {([
      {label:"52주 최고",point:extrema52Week?.highest??null,tone:"high"},
      {label:"52주 최저",point:extrema52Week?.lowest??null,tone:"low"},
    ]).map(({label,point,tone})=><div className={`korea-score-stat is-${tone}`} key={tone}>
      <span className="korea-score-stat-label">{label}</span>
      <strong className="korea-score-stat-value">{point?point.score.toFixed(1):"—"}</strong>
      {point?<time className="korea-score-stat-date" dateTime={formatDate(point.date)}>{point.date.slice(0,4)}.{point.date.slice(4,6)}.{point.date.slice(6,8)}</time>
        :<small className="korea-score-stat-date">—</small>}
    </div>)}
   </div>
   <div className="korea-score-changes">
    {fixedPeriodChanges.map(({label,delta})=>{
      const direction=delta===null||Math.abs(delta)<0.05?"neutral":delta>0?"positive":"negative";
      const rounded=delta===null?"—":(Math.abs(delta)<0.05?0:delta).toFixed(1);
      return <div className={`korea-score-stat is-${direction}`} key={label}>
        <span className="korea-score-stat-label">{label}</span>
        <strong className="korea-score-stat-value">{delta!==null&&delta>=0.05?"+":""}{rounded}{direction==="positive"?<small aria-hidden="true">▲</small>:direction==="negative"?<small aria-hidden="true">▼</small>:null}</strong>
      </div>;
    })}
   </div>
  </div> : undefined}
  period={<MarketPeriodControls
   activeKey={selectedPeriod}
   onChange={period=>{inspectionStore.publish(null);setSelectedPeriod(period);}}
   ariaLabel="한국 공포탐욕 차트 기간"
  />}
  chart={<><div className={detail?"kr-detail-market-selector":"kr-desktop-market-selector"}><div className={'kr-desktop-market-row '+marketSelectorStyles.row} role="group" aria-label="한국 시장 비교 선택">{renderMarketButtons()}</div></div><MarketFearGreedChart
   showExtrema
   onInspectPoint={detail?undefined:inspectionStore.publish}
   axisDateOnly={!detail}
   color="#cbd5e1"
   data={chartHistory}
   comparisonLines={comparisonLines}
   dashed={comparisonLines.length>0}
   axisTicks={chartAxis.ticks}
   axisLabels={chartAxis.labels}
   latestPoint={latestHistoryPoint}
   instanceKey={`kr-${selectedPeriod}`}
   gradientId="korea-fg-fill"
   formatTooltipLabel={value=>formatDate(value)}
   emptyLabel={loading?'확인 중':c?.status==='WARMUP'?'계산 준비 중':'공통 관측 이력 없음'}
  />{!detail&&<div className={'kr-mobile-selector '+marketSelectorStyles.row} role="group" aria-label="한국 시장 비교 선택">{renderMarketButtons()}</div>}</>}
  breadth={showBreadth && !detail ? <MarketBreadthStrip market="korea"/> : undefined}
  footer={{
   href:"/fear-greed/korea/",
   label:"자세히",
   ariaLabel:"한국 공포탐욕지수 상세보기",
   children:<>{source}{c?.methodologyVersion==='kr-fg-kofia-r7-1.0.0'&&<span> · 본 지표는 공공데이터를 자체 산식으로 가공한 파생 점수(0~100)입니다.</span>}</>,
  }}
 />;
}

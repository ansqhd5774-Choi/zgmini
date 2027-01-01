"use client";
import {filterThemes} from '../lib/theme-search.mjs';
import {dashboardThemeLegend} from '../lib/theme-legend-selection.mjs';
import {beginChartPointer,chartPointerMayLeave} from '../lib/chart-pointer-capture.mjs';
import {useDashboardMobileAxis} from '../hooks/use-dashboard-mobile-axis';
import {useCallback,useEffect,useRef,useState,useSyncExternalStore,type CSSProperties} from 'react';
import {useStoredIndex} from './use-stored-index';
import marketSelectorStyles from '../app/fear-greed/usa/market-selector.module.css';
import {buildSectorRotationIndexR1,mergeSectorRotationScoresByDate} from '../lib/market-score/sector-rotation-index-r1.mjs';
import {rotationBands} from '../lib/market-score/sector-rotation-bands.mjs';
import {rotationColorsByDate} from '../lib/market-score/sector-rotation-colors.mjs';
import {useSectorRotationR2} from '../lib/market-score/use-sector-rotation-r2';
import {ArrowUpRight,ChevronRight,Plus,Layers3,Sparkles,Search,X} from 'lucide-react';
import {Bar,Cell,ComposedChart,Line,ResponsiveContainer,CartesianGrid,XAxis,YAxis,Tooltip,ReferenceLine,ReferenceDot,ReferenceArea} from 'recharts';
import {chartExtrema,clampedChartIndex} from '../lib/chart-extrema.mjs';
import ChartExtremumPoint from './chart-extremum-point';
import ChartInspectionObserver,{type ChartInspectionHandler,type ChartInspectionStore} from './chart-inspection-observer';
import {MarketHoverAxisDate,MarketHoverAxisTick} from './market-hover-axis-date';
import './sector-sentiment-chart.css';
import ChartAxisLabels from './chart-axis-labels';
import {uniqueChartTooltipEntries} from '../lib/chart-tooltip-unique.mjs';
import {placeSectorHeldTooltip} from '../lib/sector-tooltip-position.mjs';
import './chart-axis-labels.css';

export const SECTORS=[
 {id:'technology',name:'정보기술',color:'#38bdf8'},
 {id:'financials',name:'금융',color:'#34d399'},
 {id:'communication',name:'커뮤니케이션',color:'#a78bfa'},
 {id:'discretionary',name:'임의소비재',color:'#fb7185'},
 {id:'industrials',name:'산업재',color:'#fbbf24'},
 {id:'energy',name:'에너지',color:'#e879f9'},
 {id:'healthcare',name:'헬스케어',color:'#2dd4bf'},
 {id:'staples',name:'필수소비재',color:'#a3e635'},
 {id:'utilities',name:'유틸리티',color:'#c084fc'},
 {id:'materials',name:'소재',color:'#f97316'},
 {id:'realEstate',name:'부동산',color:'#94a3b8'},
] as const;
export type SectorId=typeof SECTORS[number]['id'];
const SHORT_NAMES:Record<SectorId,string>={technology:'기술',communication:'통신',discretionary:'재량',industrials:'산업',financials:'금융',utilities:'유틸',healthcare:'의료',materials:'소재',energy:'에너지',staples:'필수',realEstate:'부동산'};
// Connect dated formula outputs here. Missing values stay null; no synthetic scores.
export type SectorSentimentPoint={date:string}&Partial<Record<SectorId,number|null>>;
export type SentimentSeries={id:string;name:string;color:string;shortName?:string;nameEn?:string;aliases?:readonly string[]};
type ChartInputRow={date:string;provisional?:boolean}&Record<string,string|number|boolean|null|undefined>;
type EtfCalendarAxis={domain:[number,number];ticks:number[];labels:ReadonlyMap<number,string>};
type EtfCalendarRetention=Record<string,Array<{from:{date:string;score:number};to:{date:string;score:number};sourceAt:number;kind:'VERIFIED_HOLD'|'OFFICIAL_GAP_RETAINED'|'UNVERIFIED_RETAINED'}>>;
export type SectorSnapshotMeta={confirmedObservationDate?:string;phase?:string;provisional?:{date:string;asOf:string;delayMinutes:number|null}};
type SectorFearGreedStoredPayload=SectorSnapshotMeta&{status?:string;history?:ChartInputRow[]};
// Use the published fear/greed 25/45/55/75 boundaries for numeric text only.
function scoreBand(value:number|null|undefined){
 if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>100)return undefined;
 return value<25?'extreme-fear':value<45?'fear':value<=55?'neutral':value<=75?'greed':'extreme-greed';
}

type SectorTooltipEntry={id:string;name:string;color:string;score:number};
function SectorTooltipCard({date,entries}:{date:string;entries:SectorTooltipEntry[]}){
 if(!entries.length)return null;
 const single=entries.length===1;
 return <div className={`cnn-history-tooltip zg-sector-tooltip${single?'':' is-multi'}`} role="status">
  <span className="zg-sector-tooltip-date">{date}</span>
  {single?<strong className="zg-sector-tooltip-score" data-score-band={scoreBand(entries[0].score)}>{entries[0].score.toFixed(1)}</strong>
   :<ul className="zg-sector-tooltip-values">{entries.map(entry=><li key={entry.id} style={{color:entry.color}} title={entry.name}><span>{entry.name}</span><strong data-score-band={scoreBand(entry.score)}>{entry.score.toFixed(1)}</strong></li>)}</ul>}
 </div>;
}

const emptyInspectionSubscribe=()=>()=>{};
const emptyInspectionSnapshot=()=>null;
function SectorLegendScore({sector,latestRow,visibleRows,inspectionStore}:{sector:SentimentSeries;latestRow?:ChartInputRow;visibleRows:ChartInputRow[];inspectionStore?:ChartInspectionStore}){
 const point=useSyncExternalStore(inspectionStore?.subscribe??emptyInspectionSubscribe,inspectionStore?.getSnapshot??emptyInspectionSnapshot,inspectionStore?.getServerSnapshot??emptyInspectionSnapshot);
 const selected=point?visibleRows.find(row=>row.date===point.date):null;
 const row=selected??latestRow;
 const value=row?.[sector.id];
 const valid=typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100;
 const score=valid?String(Math.round(value)):'—';
 return <strong className="zg-sector-legend-score" data-score-band={scoreBand(valid?value:undefined)} aria-label={score==='—'?'점수 결측':`${score}점`}>{score}</strong>;
}

export default function SectorSentimentChart({data=[],series=SECTORS,title='섹터별 공포·탐욕',draggable=false,themePicker=false,dashboardThemeScores=false,linkToDetail=true,showProvisionalNotice=true,snapshot,provisionalBySeries,embeddedDays,calendarTimeAxis,calendarRetentionBySeries,onInspectPoint,inspectionStore}:{data?:ChartInputRow[];series?:readonly SentimentSeries[];title?:string;draggable?:boolean;themePicker?:boolean;dashboardThemeScores?:boolean;linkToDetail?:boolean;showProvisionalNotice?:boolean;snapshot?:SectorSnapshotMeta;provisionalBySeries?:Record<string,string>;embeddedDays?:number;calendarTimeAxis?:EtfCalendarAxis;calendarRetentionBySeries?:EtfCalendarRetention;onInspectPoint?:ChartInspectionHandler;inspectionStore?:ChartInspectionStore}){
 const mobileAxisRight=useDashboardMobileAxis();
 const embeddedMarket=embeddedDays!==undefined;
 const calendarMode=embeddedMarket&&calendarTimeAxis!==undefined;
 const reportInspection=inspectionStore?.publish??onInspectPoint;
 const dateAxis=Boolean(reportInspection)&&(embeddedMarket||Boolean(inspectionStore));
 const [mouseHover,setMouseHover]=useState(false);
 const plotNode=useRef<HTMLDivElement>(null);
 const [measuredPlotHeight,setMeasuredPlotHeight]=useState(0);
 useEffect(()=>{const node=plotNode.current;if(!node||typeof ResizeObserver==='undefined')return;
  const observer=new ResizeObserver(entries=>setMeasuredPlotHeight(entries[0]?.contentRect.height??0));
  observer.observe(node);return()=>observer.disconnect();
 },[]);
 const autoStored=data.length===0&&series===SECTORS&&title==='섹터별 공포·탐욕'&&!draggable;
 const plotMargin=embeddedMarket?(mobileAxisRight?{top:10,right:6,left:8,bottom:0}:{top:6,right:14,left:0,bottom:4}):{top:6,right:autoStored&&!themePicker&&!mobileAxisRight?44:12,bottom:0,left:0};
 const axisWidth=embeddedMarket?28:32;
 const [hidden,setHidden]=useState<Set<string>>(()=>new Set(series===SECTORS?SECTORS.map(sector=>sector.id):dashboardThemeScores?series.map(item=>item.id):[]));
 const drag=useRef<{x:number;left:number;active:boolean;moved:boolean}>({x:0,left:0,active:false,moved:false});
 const legendRef=useRef<HTMLDivElement>(null);
 const dashboardSectorDefaultApplied=useRef(false);
 const dashboardThemeDefaultApplied=useRef(false);
 const [atEnd,setAtEnd]=useState(false);
 const [pickerOpen,setPickerOpen]=useState(false);
 const [themeQuery,setThemeQuery]=useState('');
 const [themeSort,setThemeSort]=useState<'asc'|'desc'>('desc');
 const selectedThemeCount=series.filter(item=>!hidden.has(item.id)).length;
 const toggleThemePicker=()=>setPickerOpen(open=>!open);
 const clearThemeSelection=()=>{dashboardThemeDefaultApplied.current=true;setHidden(new Set(series.map(item=>item.id)));};
 // Apply immediately; dashboard themes may all be cleared.
 const toggleThemePickerItem=(id:string)=>{
  setHidden(previous=>{
  const next=new Set(previous);
  if(next.has(id))next.delete(id);else next.add(id);
  if(!dashboardThemeScores&&series.length>0&&series.every(item=>next.has(item.id)))return previous;
  return next;
  });
 };

 const [touchTooltip,setTouchTooltip]=useState<boolean|null>(null);
 const heldPointer=useRef<number|null>(null);
 const [heldIndex,setHeldIndex]=useState<number|null>(null);
 const [heldPosition,setHeldPosition]=useState({x:4,y:4});
 const heldTooltipRef=useRef<HTMLDivElement>(null);
 const releasePlot=useCallback(()=>{heldPointer.current=null;setHeldIndex(null);setTouchTooltip(false);if(dateAxis)setMouseHover(false);reportInspection?.(null)},[reportInspection,dateAxis]);
 useEffect(()=>{window.addEventListener('blur',releasePlot);return()=>window.removeEventListener('blur',releasePlot)},[releasePlot]);
 const {payload}=useStoredIndex<SectorFearGreedStoredPayload>('/api/sector-fear-greed',null,autoStored);
 const storedData=autoStored&&payload?.status==='READY'&&Array.isArray(payload.history)?payload.history:[];
 const nextKeyword=()=>{const list=legendRef.current;if(!list)return;const next=Array.from(list.children).find(child=>(child as HTMLElement).offsetLeft>list.scrollLeft+2) as HTMLElement|undefined;const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;list.scrollTo({left:next?next.offsetLeft:list.scrollWidth-list.clientWidth,behavior:reduce?'auto':'smooth'});};
 const [period,setPeriod]=useState(90);
 const [rotationVisible,setRotationVisible]=useState(false);
 const sourceData:ChartInputRow[]=data.length?data:storedData;
 const datedRows=sourceData.filter(row=>/^\d{4}-\d{2}-\d{2}$/.test(row.date)&&Number.isFinite(Date.parse(row.date))).sort((a,b)=>a.date.localeCompare(b.date));
 const activeSnapshot=snapshot??(autoStored?payload:undefined);
 const provisionalDate=activeSnapshot?.phase==='PROVISIONAL'?activeSnapshot.provisional?.date:undefined;
 const rotationHistory=datedRows.filter(row=>{
  const confirmedDate=activeSnapshot?.confirmedObservationDate;
  if(confirmedDate&&row.date>confirmedDate)return false;
  return row.provisional!==true&&row.date!==provisionalDate;
 });
 const improvedRotation=useSectorRotationR2(autoStored&&!themePicker);
 const rotationRows=improvedRotation??(autoStored&&payload?.status==='READY'
  ?buildSectorRotationIndexR1(rotationHistory,{sectorIds:SECTORS.map(({id})=>id)})
  :[]);
 const rotationColors=rotationColorsByDate(rotationRows);
 const latestRotation=rotationRows.findLast(point=>typeof point.score==='number'&&Number.isFinite(point.score));
 const latestRotationScore=typeof latestRotation?.score==='number'&&Number.isFinite(latestRotation.score)?latestRotation.score:null;
 const rotationEnabled=autoStored&&!themePicker;
 const latestRotationColor=latestRotation?rotationColors.get(latestRotation.date)??'#9ca3af':'#9ca3af';
 const rotationLabelBackground=['#dc2626','#1d4ed8'].includes(latestRotationColor)?'#f8fafc':'#111827';
 const bands=rotationEnabled&&rotationVisible?rotationBands(rotationRows):null;
 const activeBands=[{band:bands?.high,color:'#f87171'},{band:bands?.low,color:'#60a5fa'}].flatMap(({band,color})=>band?[{...band,color}]:[]);
 const rotationTicks=rotationEnabled?[0,50,100].filter(value=>!rotationVisible||!activeBands.some(b=>Math.abs(b.mean-value)*Math.max(1,measuredPlotHeight-30-plotMargin.top-plotMargin.bottom)/100<13)):[0,25,50,75,100];
 const firstProvisional=datedRows.findIndex(row=>row.provisional===true||row.date===provisionalDate);
 // Theme-only override: one calendar day can be confirmed for one ETF pair
 // and provisional for another. The sector chart keeps its original boundary.
 const individualStarts=provisionalBySeries===undefined?null:new Map(series.flatMap(({id})=>{
  const start=provisionalBySeries[id];
  if(!start||!datedRows.some(row=>row.date===start&&typeof row[id]==='number'))return [];
  const anchor=datedRows.findLastIndex(row=>row.date<start&&typeof row[id]==='number');
  return anchor<0?[]:[[id,{start,anchor}] as const];
 }));
 const hasProvisional=individualStarts?individualStarts.size>0:firstProvisional>0;
 const rows:ChartInputRow[]=datedRows.map((row,i)=>({
  date:row.date,
  ...Object.fromEntries(series.flatMap(({id})=>{
   const value=row[id],v=typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100?value:null;
   if(individualStarts){
    const boundary=individualStarts.get(id);
    return [[id,v],[id+'__solid',!boundary||row.date<boundary.start?v:null],
     [id+'__dash',boundary&&(row.date>=boundary.start||i===boundary.anchor)?v:null]];
   }
   return hasProvisional?[[id,v],[id+'__solid',i<firstProvisional?v:null],[id+'__dash',i>=firstProvisional-1?v:null]]:[[id,v]];
  })),
 }));
 const toggle=(id:string)=>{if(compactSectorScores)dashboardSectorDefaultApplied.current=true;setHidden(previous=>{const next=new Set(previous);if(next.has(id))next.delete(id);else next.add(id);return next})};
 const end=calendarMode?calendarTimeAxis.domain[1]:rows.length?Date.parse(rows[rows.length-1].date):0;
 const start=calendarMode?calendarTimeAxis.domain[0]:end-(embeddedDays??period)*86400000;
 let visibleRows=rows.filter(row=>Date.parse(row.date)>=start);
 // A weekly market comparison can start on a closure where only CNN has
 // a value. Include the preceding genuine observation, with its own date.
 if(!calendarMode&&embeddedMarket&&embeddedDays===7&&visibleRows.length){
  let anchorIndex=rows.indexOf(visibleRows[0]);
  for(const {id} of series){
   if(typeof visibleRows[0][id]==='number'||!visibleRows.some(row=>typeof row[id]==='number'))continue;
   const previousIndex=rows.findLastIndex(row=>Date.parse(row.date)<start&&typeof row[id]==='number');
   if(previousIndex>=0)anchorIndex=Math.min(anchorIndex,previousIndex);
  }
  visibleRows=rows.slice(anchorIndex);
 }
 const latestSectorRow=rows.at(-1);
 const visibleDatesKey=visibleRows.map(row=>row.date).join('|');
 useEffect(()=>{if(!inspectionStore)return;inspectionStore.publish(null);let cancelled=false;queueMicrotask(()=>{if(!cancelled)setMouseHover(false)});return ()=>{cancelled=true};},[inspectionStore,period,hidden,visibleDatesKey]);
 const compactSectorScores=!themePicker&&series===SECTORS;
 const showDashboardThemeScores=themePicker&&dashboardThemeScores;
 const legendSeries=compactSectorScores?series.map((sector,index)=>{
  const value=latestSectorRow?.[sector.id];
  return {sector,index,score:typeof value==='number'&&Number.isFinite(value)?Math.round(value):-1};
 }).sort((a,b)=>b.score-a.score||a.index-b.index).map(({sector})=>sector):series;
 useEffect(()=>{
  if(!compactSectorScores||dashboardSectorDefaultApplied.current||!latestSectorRow)return;
  const highest=legendSeries.at(0);
  if(!highest||typeof latestSectorRow[highest.id]!=='number'||!Number.isFinite(latestSectorRow[highest.id]))return;
  // Apply the first asynchronous stored snapshot once, without a synchronous effect update.
  let cancelled=false;
  queueMicrotask(()=>{
   if(cancelled||dashboardSectorDefaultApplied.current)return;
   dashboardSectorDefaultApplied.current=true;
   setHidden(new Set(series.filter(({id})=>id!==highest.id).map(({id})=>id)));
  });
  return ()=>{cancelled=true};
 },[compactSectorScores,latestSectorRow,legendSeries,series]);
 const shownSeries=series.filter(s=>!hidden.has(s.id));
 const rankedThemeEntries=showDashboardThemeScores?series.map((item,index)=>{
  const lastObserved=rows.findLast(row=>typeof row[item.id]==='number'&&Number.isFinite(row[item.id]));
  const value=lastObserved?.[item.id];
  return {item,index,score:typeof value==='number'&&Number.isFinite(value)?Math.round(value):-1};
 }).sort((a,b)=>b.score-a.score||a.index-b.index):[];
 const rankedThemeSeries=rankedThemeEntries.map(({item})=>item);
 const pickerThemeSeries=themeSort==='desc'?rankedThemeSeries:[...rankedThemeEntries].sort((a,b)=>Number(a.score===-1)-Number(b.score===-1)||a.score-b.score||a.index-b.index).map(({item})=>item);
 const themeLegendSeries=showDashboardThemeScores?dashboardThemeLegend(rankedThemeSeries,hidden):shownSeries;
 // Select the highest eight once, without overriding later manual toggles.
 useEffect(()=>{
  if(!showDashboardThemeScores||dashboardThemeDefaultApplied.current||!rankedThemeEntries.some(({score})=>score>=0))return;
  let cancelled=false;
  queueMicrotask(()=>{
   if(cancelled||dashboardThemeDefaultApplied.current)return;
   dashboardThemeDefaultApplied.current=true;
   const selected=new Set(rankedThemeEntries.filter(({score})=>score>=0).slice(0,8).map(({item})=>item.id));
   setHidden(new Set(series.filter(({id})=>!selected.has(id)).map(({id})=>id)));
   const list=legendRef.current;
   if(list)list.scrollLeft=0;
  });
  return ()=>{cancelled=true};
 },[showDashboardThemeScores,rankedThemeEntries,series]);
 const extrema=shownSeries.length===1?chartExtrema(visibleRows.map(row=>({date:row.date,value:row[shownSeries[0].id]}))):[];
 const heldRow=heldIndex===null?null:visibleRows[heldIndex];
 const hoverAxisProps={heldDate:heldRow?.date??null,suppressHover:touchTooltip===false||!mouseHover,numericAxis:calendarMode};
 const moveHeld=(clientX:number,clientY:number,element:HTMLDivElement)=>{
  const rect=element.getBoundingClientRect();
  const chartLeft=rect.left+plotMargin.left+(mobileAxisRight?0:axisWidth);
  const chartWidth=rect.width-plotMargin.left-plotMargin.right-axisWidth;
  const fraction=chartWidth>0?(clientX-chartLeft)/chartWidth:-1;
  const target=calendarMode?calendarTimeAxis.domain[0]+fraction*(calendarTimeAxis.domain[1]-calendarTimeAxis.domain[0]):null;
  const closest=target!==null&&fraction>=0&&fraction<=1&&visibleRows.length?visibleRows.reduce((best,row,i)=>Math.abs(Date.parse(row.date)-target)<Math.abs(Date.parse(visibleRows[best].date)-target)?i:best,0):null;
  const heldTail=calendarMode&&target!==null&&shownSeries.some(item=>(calendarRetentionBySeries?.[item.id]??[]).some(segment=>target>Date.parse(segment.from.date)&&target<=Date.parse(segment.to.date)));
  const index=calendarMode?(heldTail?null:closest!==null&&target!==null&&Math.abs(Date.parse(visibleRows[closest].date)-target)<=43200000?closest:null):clampedChartIndex(clientX,chartLeft,chartWidth,visibleRows.length);
  setHeldIndex(index);
  const date=index===null?null:visibleRows[index]?.date??null;
  reportInspection?.(date===null?null:{date});
  const width=heldTooltipRef.current?.offsetWidth||(shownSeries.length>1?Math.min(320,rect.width-8):112);
  const height=heldTooltipRef.current?.offsetHeight||(shownSeries.length>1?112:56);
  setHeldPosition(placeSectorHeldTooltip({pointerX:clientX-rect.left,pointerY:clientY-rect.top,
   plotWidth:rect.width,plotHeight:rect.height,tooltipWidth:width,tooltipHeight:height}));
 };
 const rotationAlignedRows=rotationEnabled?mergeSectorRotationScoresByDate(visibleRows,rotationRows):visibleRows;
 const chartRows=calendarMode?rotationAlignedRows.map(row=>({...row,calendarTimestamp:Date.parse(row.date)})):rotationAlignedRows;
 const plot=<div ref={plotNode} className="zg-sector-chart-plot" style={embeddedDays===undefined?{touchAction:"none"}:{height:"100%",width:"100%",touchAction:"none"}} onPointerDownCapture={event=>{if(!beginChartPointer(heldPointer,event))return;if(dateAxis)setMouseHover(false);moveHeld(event.clientX,event.clientY,event.currentTarget);setTouchTooltip(event.pointerType!=='mouse');if(event.pointerType==='mouse')event.preventDefault()}} onPointerUpCapture={releasePlot} onPointerCancelCapture={releasePlot} onLostPointerCapture={releasePlot} onPointerLeave={reportInspection?()=>{if(chartPointerMayLeave(heldPointer)){if(dateAxis)setMouseHover(false);reportInspection(null)}}:undefined} onPointerMoveCapture={event=>{if(heldPointer.current===event.pointerId){moveHeld(event.clientX,event.clientY,event.currentTarget)}else if(event.pointerType==='mouse'){if(dateAxis){const source=(event.nativeEvent as PointerEvent&{sourceCapabilities?:{firesTouchEvents?:boolean}}).sourceCapabilities;if(source?.firesTouchEvents)return;setMouseHover(true)}setTouchTooltip(null)}}}>
   {heldRow&&!dateAxis&&<div ref={heldTooltipRef} className="zg-sector-held-tooltip" style={{left:heldPosition.x,top:heldPosition.y}}><SectorTooltipCard date={heldRow.date} entries={[
    ...shownSeries.flatMap(item=>typeof heldRow[item.id]==='number'&&Number.isFinite(heldRow[item.id])?[{id:item.id,name:item.name,color:item.color,score:Number(heldRow[item.id])}]:[]),
    ...(rotationVisible&&typeof heldRow.rotationScore==='number'&&Number.isFinite(heldRow.rotationScore)?[{id:'rotationScore',name:'순환매',color:rotationColors.get(heldRow.date)??'#9ca3af',score:heldRow.rotationScore}]:[]),
   ]}/></div>}
   {!rows.length&&<ChartAxisLabels ticks={[0,25,50,75,100]} top={2.15} bottom={97.85} left={4.67}/>}
   {!rows.length?<svg className="zg-chart-empty-svg" width="100%" height="100%" viewBox="0 0 600 280" preserveAspectRatio="none" role="img" aria-label={`${title} 차트, 0부터 100점 축`}><rect x="36" y="6" width="552" height="268" fill="#071a27"/>{[0,25,50,75,100].map(value=>{const y=274-value*2.68;return <g key={value}><line x1="36" x2="588" y1={y} y2={y} stroke={value===50?'#64748b':'#25465a'} strokeDasharray="3 5"/><text x="28" y={y+4} textAnchor="end" fontSize="11" fill="#9db0c2">{value}</text></g>})}</svg>:<ResponsiveContainer width="100%" height="100%">
    <ComposedChart data={chartRows} margin={plotMargin} barCategoryGap="10%">
     <style>{'@media (prefers-reduced-motion: reduce){.zg-rotation-animated-bar{transition:none!important}}'}</style><CartesianGrid vertical={false} stroke="#25465a" strokeDasharray="3 5" syncWithTicks/>
     <XAxis dataKey={calendarMode?'calendarTimestamp':'date'} type={calendarMode?'number':'category'} scale={calendarMode?'time':undefined} domain={calendarMode?calendarTimeAxis.domain:undefined} ticks={calendarMode?calendarTimeAxis.ticks:undefined} allowDataOverflow={calendarMode} stroke={embeddedMarket?undefined:"#9db0c2"} fontSize={embeddedMarket?9:11} {...(embeddedMarket?{tick:dateAxis?<MarketHoverAxisTick {...hoverAxisProps} formatTick={date=>calendarMode?calendarTimeAxis.labels.get(Number(date))??'':date.slice(5)}/>: {fill:"var(--zg-text-meta,#a8bcd0)",fontSize:9},tickMargin:5}:dateAxis?{tick:<MarketHoverAxisTick {...hoverAxisProps} formatTick={date=>calendarMode?calendarTimeAxis.labels.get(Number(date))??'':date.slice(5)} fontSize={11} fill="#9db0c2"/>,tickMargin:5}:{})} axisLine={false} tickLine={false} tickFormatter={date=>calendarMode?calendarTimeAxis.labels.get(Number(date))??'':String(date).slice(5)} minTickGap={36}/>
     <YAxis orientation={mobileAxisRight?"right":"left"} domain={[0,100]} ticks={rotationTicks} interval={0} axisLine={false} tickLine={false} stroke={embeddedMarket?undefined:"#9db0c2"} fontSize={embeddedMarket?9:11} {...(embeddedMarket?{tick:{fill:"var(--zg-text-meta,#a8bcd0)",fontSize:9}}:{tickMargin:5})} width={axisWidth} {...(rotationEnabled?{tick:({x,y,payload,viewBox}:{x:string|number;y:string|number;payload:{value:number};viewBox?:{y:number;height:number}})=>{const fontSize=embeddedMarket?9:11;const height=viewBox?.height||Math.max(0,measuredPlotHeight-30-plotMargin.top-plotMargin.bottom);const overlap=activeBands.some(b=>{const value=Number(payload.value);const distance=Math.abs(b.mean-value);return Math.abs(b.mean-50)<1.1&&value===50||distance===0||(height>0&&distance*height/100<fontSize+2)});return overlap?null:<text data-rotation-axis-tick={payload.value} x={Number(x)} y={Number(y)} dy=".32em" textAnchor={mobileAxisRight?"start":"end"} fill="#9db0c2" fontSize={fontSize}>{payload.value}</text>}}:{})}/>
     {activeBands.map(b=><ReferenceArea key={b.color} y1={b.min} y2={b.max} fill={b.color} fillOpacity={0.2} stroke="none" ifOverflow="hidden"/>)}
     <ReferenceLine y={50} stroke="#64748b" strokeDasharray="3 5"/>
     <Tooltip active={heldRow||touchTooltip===false||(dateAxis&&!mouseHover)?false:undefined} offset={12} allowEscapeViewBox={{x:false,y:false}} wrapperStyle={{zIndex:20,pointerEvents:'none'}} isAnimationActive={false} cursor={{stroke:'#cbd5e1',strokeWidth:1,strokeDasharray:'3 3'}} content={({active,payload,label})=>{
       const date=active&&payload?.length&&(!dateAxis||mouseHover)?String(label):null;
       return <>{reportInspection&&!heldRow&&<ChartInspectionObserver date={date} onInspectPoint={reportInspection}/>}
        {!dateAxis&&date!==null&&payload?.length?<SectorTooltipCard date={String(label)} entries={uniqueChartTooltipEntries(payload).filter(entry=>rotationVisible||entry.dataKey!=='rotationScore').flatMap(entry=>{const score=Number(entry.value);return Number.isFinite(score)&&score>=0&&score<=100?[{id:String(entry.dataKey),name:String(entry.name),color:String(entry.color??'#94a3b8'),score}]:[]})}/>:null}</>;
      }}/>
     {dateAxis&&<MarketHoverAxisDate {...hoverAxisProps}/>}
     {rotationEnabled&&<Bar key="sector-rotation-index-r1" dataKey="rotationScore" name="순환매" fill="#f5d34f" fillOpacity={0.45} stroke="none" hide={latestRotationScore===null} isAnimationActive={false} shape={(props:{x?:number;y?:number;width?:number;height?:number;fill?:string;payload?:{rotationScore?:number}})=><g className="zg-rotation-animated-bar" style={{transformOrigin:'bottom',transformBox:'fill-box',transform:rotationVisible?'scaleY(1)':'scaleY(0)',transition:'transform '+(rotationVisible?1500:500)+'ms cubic-bezier(.4,0,.2,1)',pointerEvents:'none'}}><rect x={props.x} y={props.y} width={props.width} height={Math.max(0,props.height??0)} fill={props.fill} fillOpacity={0.45}/>{activeBands.map(b=>{const score=props.payload?.rotationScore??0;const h=props.height??0;if(score<=b.min||h<=0)return null;return <rect key={b.color} x={props.x} y={(props.y??0)+h*(score-Math.min(score,b.max))/score} width={props.width} height={h*(Math.min(score,b.max)-b.min)/score} fill="#fff" fillOpacity={0.3}/>})}</g>}>{chartRows.map(row=><Cell key={row.date} fill={rotationColors.get(row.date)??'#9ca3af'}/>)}</Bar>}
     {activeBands.map(b=><ReferenceLine key={b.color} y={b.mean} stroke={b.color} strokeWidth={1} label={({viewBox}:{viewBox?:{x?:number;y?:number;width?:number}})=>viewBox?(rotationEnabled&&!mobileAxisRight?<g transform={`translate(${(viewBox.x??0)+(viewBox.width??0)},${viewBox.y??0})`} data-rotation-band-arrow><path d="M0 0 L6 -7 H40 V7 H6 Z" fill={b.color==='#f87171'?'#48282e':'#183957'}/><text x={23} y={0} dy=".32em" textAnchor="middle" fill={b.color} fontSize={9}>{b.mean.toFixed(1)}</text></g>:<text x={(viewBox.x??0)+(viewBox.width??0)+(mobileAxisRight?4:-4)} y={viewBox.y??0} dy=".32em" textAnchor={mobileAxisRight?"start":"end"} fill={b.color} fontSize={embeddedMarket?9:11}>{b.mean.toFixed(1)}</text>):null}/>)}
     {rotationEnabled&&rotationVisible&&latestRotationScore!==null&&<ReferenceLine y={latestRotationScore} stroke="none" label={({viewBox}:{viewBox?:{x?:number;y?:number;width?:number}})=>viewBox?<g data-rotation-current-arrow transform={`translate(${(viewBox.x??0)+(viewBox.width??0)},${viewBox.y??0})`}><path d="M0 0 L5 -7 H32 V7 H5 Z" fill={rotationLabelBackground}/><text x={18} y={0} dy=".32em" textAnchor="middle" fontSize={9} fontWeight={700} fill={latestRotationColor}>{latestRotationScore.toFixed(1)}</text></g>:null}/>}

     {series.map(sector=>hasProvisional?[
      <Line key={sector.id+'-solid'} dataKey={sector.id+'__solid'} name={sector.name} stroke={sector.color} hide={hidden.has(sector.id)} strokeWidth={2} dot={false} activeDot={dateAxis&&(!mouseHover||heldRow||touchTooltip===false)?false:{r:4}} connectNulls={false} isAnimationActive={false}/>,
      <Line key={sector.id+'-dash'} dataKey={sector.id+'__dash'} name={sector.name} stroke={sector.color} strokeDasharray="4 5" hide={hidden.has(sector.id)} strokeWidth={2} dot={false} activeDot={dateAxis&&(!mouseHover||heldRow||touchTooltip===false)?false:{r:4}} connectNulls={false} isAnimationActive={false}/>
     ]:<Line key={sector.id} dataKey={sector.id} name={sector.name} stroke={sector.color} hide={hidden.has(sector.id)} strokeWidth={2} dot={false} activeDot={dateAxis&&(!mouseHover||heldRow||touchTooltip===false)?false:{r:4}} connectNulls={embeddedMarket&&!calendarMode} isAnimationActive={false}/>)}
     {!calendarMode&&extrema.map(point=><ReferenceDot key={'extreme-'+point.kind} x={point.date} y={point.value} ifOverflow="visible" shape={<ChartExtremumPoint point={point} peerIndex={extrema.find(p=>p.kind!==point.kind)?.index} samples={visibleRows.map(p=>({x:p.date,value:typeof p[shownSeries[0].id]==='number'?Number(p[shownSeries[0].id]):null}))} count={visibleRows.length} color={shownSeries[0].color}/>}/>)}
     {calendarMode&&shownSeries.flatMap(item=>(calendarRetentionBySeries?.[item.id]??[]).map((segment,i)=><ReferenceLine key={'etf-retained-'+item.id+'-'+i} segment={[{x:Date.parse(segment.from.date),y:segment.from.score},{x:Date.parse(segment.to.date),y:segment.to.score}]} stroke={item.color} strokeWidth={2} strokeDasharray={segment.kind==='VERIFIED_HOLD'?undefined:'4 5'} ifOverflow="hidden"/>))}
     {heldRow&&<ReferenceLine x={calendarMode?Date.parse(heldRow.date):heldRow.date} stroke="#cbd5e1" strokeDasharray="3 3"/>}
     {heldRow&&shownSeries.map(s=>typeof heldRow[s.id]==='number'?<ReferenceDot key={'held-'+s.id} x={calendarMode?Date.parse(heldRow.date):heldRow.date} y={Number(heldRow[s.id])} r={4} fill={s.color} stroke="#fff" ifOverflow="visible"/>:null)}
    </ComposedChart>
   </ResponsiveContainer>}
  </div>;
 if(embeddedDays!==undefined)return plot;
 return <section className={`zg-sector-chart${compactSectorScores?' zg-sector-score-card':''}${themePicker?" zg-theme-picker-enabled":""}${showDashboardThemeScores?' zg-theme-score-card':''}`} aria-label={`${series.length}개 ${title} 비교 차트`}>
  <div className="zg-sector-chart-heading">
   <div className="zg-sector-heading-main"><h2>{draggable?<Sparkles size={18} aria-hidden="true"/>:<Layers3 size={18} aria-hidden="true"/>}{showDashboardThemeScores?<a href="/theme-fear-greed/">{title}<ArrowUpRight className="zg-sector-detail-arrow" size={14} color="#fbbf24" aria-hidden="true"/></a>:autoStored&&linkToDetail?<a href="/sector-fear-greed/">{title}<ArrowUpRight className="zg-sector-detail-arrow" size={14} color="#fbbf24" aria-hidden="true"/></a>:title}</h2>
   {rotationEnabled&&<div className={`${marketSelectorStyles.row} zg-sector-rotation-row`}>
    <button type="button" className={`${marketSelectorStyles.tab} zg-sector-rotation-tab`} aria-pressed={rotationVisible} aria-label={`순환매 ${latestRotationScore===null?'점수 없음':latestRotationScore.toFixed(1)}점 배경 막대 ${rotationVisible?'표시':'숨김'}`} disabled={latestRotationScore===null} onClick={()=>setRotationVisible(value=>!value)}>
     <span className={marketSelectorStyles.dot} aria-hidden="true" style={{'--market-dot':'#94b2c7'} as CSSProperties}/>
     <span className={marketSelectorStyles.label}><span data-market-label>순환매</span><span className={marketSelectorStyles.score} data-market-score><span style={{color:latestRotationColor,background:rotationLabelBackground,borderRadius:3,padding:'1px 3px'}}>{latestRotationScore===null?'—':latestRotationScore.toFixed(1)}</span></span></span>
    </button>
   </div>}</div>
   <div className="zg-sector-period" aria-label={`${title} 기간`}>{[[7,'1W'],[30,'1M'],[90,'3M'],[180,'6M'],[365,'1Y']].map(([days,label])=><button key={days} type="button" aria-pressed={period===days} onClick={()=>setPeriod(Number(days))}>{label}</button>)}</div>
  </div>
  {showProvisionalNotice&&hasProvisional&&<small className="zg-provisional-label" role="status">{datedRows.at(-1)?.date} 잠정 · 점선 구간</small>}
  {plot}
  {themePicker?<>
   <div className="zg-theme-picker-clip">
   <div id="zg-theme-picker-options" className={`zg-theme-picker-panel${pickerOpen?' is-open':''}`} role="region" aria-label="테마 선택" aria-hidden={!pickerOpen} inert={!pickerOpen} onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();setPickerOpen(false);}}}>
    {showDashboardThemeScores&&<div className="zg-theme-picker-toolbar"><span className="zg-theme-picker-count" aria-label={`선택 ${selectedThemeCount} / ${series.length}`}><Layers3 size={12} aria-hidden="true"/><b>{selectedThemeCount}</b> / {series.length}<span className="zg-theme-picker-progress" aria-hidden="true"><span style={{width:`${series.length?selectedThemeCount/series.length*100:0}%`}}/></span></span><div className="zg-theme-picker-search"><Search size={12} aria-hidden="true"/><input aria-label="테마 검색" placeholder="테마 검색" value={themeQuery} onChange={event=>setThemeQuery(event.target.value)}/>{themeQuery&&<button type="button" aria-label="검색어 지우기" onClick={()=>setThemeQuery('')}><X size={12}/></button>}</div><div className="zg-theme-picker-sort" role="group" aria-label="점수 정렬"><button type="button" aria-pressed={themeSort==='asc'} onClick={()=>setThemeSort('asc')}>↑ 낮은순</button><button type="button" aria-pressed={themeSort==='desc'} onClick={()=>setThemeSort('desc')}>↓ 높은순</button></div><button type="button" onClick={clearThemeSelection} disabled={!selectedThemeCount}>전체 해제{selectedThemeCount?` (${selectedThemeCount})`:''}</button></div>}
    <div className="zg-theme-picker-options">
 {showDashboardThemeScores&&filterThemes(pickerThemeSeries,themeQuery).length===0&&<div className="zg-theme-picker-empty" role="status">검색 결과 없음</div>}
     {(showDashboardThemeScores?filterThemes(pickerThemeSeries,themeQuery):series).map((item:SentimentSeries)=><button key={item.id} type="button" aria-pressed={!hidden.has(item.id)} onClick={()=>toggleThemePickerItem(item.id)} title={item.name}><span aria-hidden="true" style={{background:item.color}}/><span className="zg-theme-picker-name">{item.name}</span>{showDashboardThemeScores&&<SectorLegendScore sector={item} latestRow={rows.findLast(row=>typeof row[item.id]==='number'&&Number.isFinite(row[item.id]))} visibleRows={visibleRows} inspectionStore={inspectionStore}/>}</button>)}
    </div>
   </div>
   </div>
   <div className="zg-legend-row zg-theme-picker-legend">
    <div ref={legendRef} className="zg-sector-chart-legend is-draggable" aria-label="차트에 표시 중인 테마" onPointerDown={event=>{if(event.pointerType!=='mouse'||event.button!==0)return;drag.current={x:event.clientX,left:event.currentTarget.scrollLeft,active:true,moved:false}}} onPointerMove={event=>{if(!drag.current.active)return;const dx=event.clientX-drag.current.x;if(Math.abs(dx)>5){drag.current.moved=true;event.currentTarget.setPointerCapture(event.pointerId);event.currentTarget.scrollLeft=drag.current.left-dx;event.preventDefault()}}} onPointerUp={()=>{drag.current.active=false}} onPointerCancel={()=>{drag.current.active=false}} onLostPointerCapture={()=>{drag.current.active=false}} onClickCapture={event=>{if(drag.current.moved){event.preventDefault();event.stopPropagation();drag.current.moved=false}}}>
     {themeLegendSeries.map(item=>{
      const lastObserved=showDashboardThemeScores?rows.findLast(row=>typeof row[item.id]==='number'&&Number.isFinite(row[item.id])):undefined;
      const value=lastObserved?.[item.id];
      const score=typeof value==='number'&&Number.isFinite(value)?String(Math.round(value)):'—';
      return showDashboardThemeScores?<button key={item.id} type="button" className="zg-theme-selected-label has-score" title={lastObserved?`${item.name} · ${lastObserved.date} 관측`:item.name} aria-label={`${item.name} · ${score==='—'?'점수 결측':`${score}점`}`} aria-pressed={!hidden.has(item.id)} onClick={()=>toggleThemePickerItem(item.id)} style={{borderBottomColor:item.color}}><span className="zg-theme-legend-name">{item.shortName??item.name}</span><span className="zg-theme-legend-color" style={{backgroundColor:item.color}} aria-hidden="true"/><SectorLegendScore sector={item} latestRow={lastObserved} visibleRows={visibleRows} inspectionStore={inspectionStore}/></button>:<span key={item.id} className="zg-theme-selected-label" title={item.name} style={{borderBottomColor:item.color}}>{item.shortName??item.name}</span>;
     })}
     {!showDashboardThemeScores&&!shownSeries.length&&<span className="zg-theme-picker-empty">표시 가능한 테마 없음</span>}
    </div>
    <button type="button" className="zg-theme-next" aria-label={pickerOpen?'테마 목록 닫기':'테마 목록 펼치기'} aria-controls="zg-theme-picker-options" aria-expanded={pickerOpen} onClick={toggleThemePicker} disabled={!rows.length||!series.length}>
     <Plus size={16} aria-hidden="true"/>
    </button>
   </div>
  </>:  <div className={`zg-legend-row${draggable?' has-next':''}`}><div ref={legendRef} className={`zg-sector-chart-legend${draggable?' is-draggable':''}${compactSectorScores?' zg-sector-compact-legend':''}`} aria-label={draggable?'표시할 테마 선택':'표시할 섹터 선택'} onScroll={event=>{const list=event.currentTarget;setAtEnd(list.scrollLeft+list.clientWidth>=list.scrollWidth-2)}} onPointerDown={event=>{if(!draggable||event.pointerType!=='mouse'||event.button!==0)return;drag.current={x:event.clientX,left:event.currentTarget.scrollLeft,active:true,moved:false}}} onPointerMove={event=>{if(!drag.current.active)return;const dx=event.clientX-drag.current.x;if(Math.abs(dx)>5){drag.current.moved=true;event.currentTarget.setPointerCapture(event.pointerId);event.currentTarget.scrollLeft=drag.current.left-dx;event.preventDefault()}}} onPointerUp={()=>{drag.current.active=false}} onPointerCancel={()=>{drag.current.active=false}} onLostPointerCapture={()=>{drag.current.active=false}} onClickCapture={event=>{if(drag.current.moved){event.preventDefault();event.stopPropagation();drag.current.moved=false}}}>{legendSeries.map(sector=><button key={sector.id} type="button" title={sector.name} aria-label={sector.name} aria-pressed={!hidden.has(sector.id)} onClick={()=>toggle(sector.id)} style={compactSectorScores?undefined:{borderBottomColor:sector.color}}>{compactSectorScores?<><span className="zg-sector-legend-name">{sector.shortName??SHORT_NAMES[sector.id as SectorId]??sector.name}</span><span className="zg-sector-legend-color" style={{backgroundColor:sector.color}} aria-hidden="true"/><SectorLegendScore sector={sector} latestRow={latestSectorRow} visibleRows={visibleRows} inspectionStore={inspectionStore}/></>:sector.shortName??SHORT_NAMES[sector.id as SectorId]??sector.name}</button>)}</div>{draggable&&<button type="button" className="zg-theme-next" aria-label="다음 테마로 이동" onClick={nextKeyword} disabled={atEnd}><ChevronRight size={16} aria-hidden="true"/></button>}</div>}
 </section>;
}

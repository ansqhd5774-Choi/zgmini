"use client";
import {useDashboardMobileAxis} from '../hooks/use-dashboard-mobile-axis';
import {useCallback,useEffect,useId,useRef,useState} from 'react';
import {useStoredIndex} from './use-stored-index';
import {ChevronRight,ChevronUp,ChevronDown,Layers3,Sparkles} from 'lucide-react';
import {Line,LineChart,ResponsiveContainer,CartesianGrid,XAxis,YAxis,Tooltip,ReferenceLine,ReferenceDot,useXAxisScale,useYAxisScale} from 'recharts';
import {chartExtrema,clampedChartIndex} from '../lib/chart-extrema.mjs';
import ChartExtremumPoint from './chart-extremum-point';
import ChartInspectionObserver,{type ChartInspectionHandler} from './chart-inspection-observer';
import {MarketHoverAxisDate,MarketHoverAxisTick} from './market-hover-axis-date';
import './sector-sentiment-chart.css';
import ChartAxisLabels from './chart-axis-labels';
import {uniqueChartTooltipEntries} from '../lib/chart-tooltip-unique.mjs';
import {placeSectorHeldTooltip} from '../lib/sector-tooltip-position.mjs';
import {marketObservedSegments} from '../lib/multi-market-calendar-display-r1.mjs';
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
export type SentimentSeries={id:string;name:string;color:string;shortName?:string};
type ChartInputRow={date:string;provisional?:boolean}&Record<string,string|number|boolean|null|undefined>;
export type SectorSnapshotMeta={confirmedObservationDate?:string;phase?:string;provisional?:{date:string;asOf:string;delayMinutes:number|null}};
type SectorFearGreedStoredPayload=SectorSnapshotMeta&{status?:string;history?:ChartInputRow[]};
// Use the published fear/greed 25/45/55/75 boundaries for numeric text only.
function scoreBand(value:number|null|undefined){
 if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>100)return undefined;
 return value<25?'extreme-fear':value<45?'fear':value<=55?'neutral':value<=75?'greed':'extreme-greed';
}

type SectorTooltipEntry={id:string;name:string;color:string;score:number};
type CalendarAxis={domain:[number,number];ticks:number[];labels:ReadonlyMap<number,string>};
type CalendarRetention=Record<string,Array<{from:{date:string;score:number};to:{date:string;score:number};sourceAt:number;kind:'VERIFIED_HOLD'|'OFFICIAL_GAP_RETAINED'|'UNVERIFIED_RETAINED'}>>;

// Recharts owns the plot scales; one SVG path per market keeps geometry separate
// from observation rows and preserves explicit null breaks.
function MultiMarketCalendarGeometry({rows,series,retentionBySeries,timeAxis,categoryMode=false}:{rows:ChartInputRow[];series:readonly SentimentSeries[];retentionBySeries:CalendarRetention;timeAxis?:CalendarAxis;categoryMode?:boolean}){
 const xScale=useXAxisScale(0),yScale=useYAxisScale(0),rawClipId=useId();
 const clipId=rawClipId.replace(/[^a-zA-Z0-9_-]/g,'');
 if(!xScale||!yScale||(!categoryMode&&!timeAxis))return <g data-market-calendar-geometry="true" data-category-mode={categoryMode?"true":"false"} data-x-scale={Boolean(xScale)} data-y-scale={Boolean(yScale)} data-observed-series="0" data-retention-series="0"/>;
 // Recharts exposes mapped scale functions rather than the underlying d3 scale.
 // Map the configured domain endpoints and score bounds to recover the plot rect.
 const xRange=categoryMode?[]:[Number(xScale(timeAxis!.domain[0])),Number(xScale(timeAxis!.domain[1]))];
 const yRange=[Number(yScale(0)),Number(yScale(100))];
 if((!categoryMode&&![...xRange,...yRange].every(Number.isFinite))||!yRange.every(Number.isFinite))
  return <g data-market-calendar-geometry="true" data-category-mode={categoryMode?"true":"false"} data-x-scale="true" data-y-scale="true" data-scale-range="invalid"/>;
 const clipArea=categoryMode?null:{x:Math.min(...xRange),y:Math.min(...yRange),width:Math.abs(xRange[1]-xRange[0]),height:Math.abs(yRange[1]-yRange[0])};
 const xValue=(date:string)=>categoryMode?date:Date.parse(date);
 const observed=series.map(item=>{
  const segments=marketObservedSegments(rows,item.id),parts:string[]=[];let previousEnd:string|null=null;
  for(const segment of segments){
   const {from,to}=segment;
   const x1=xScale(xValue(from.date)),y1=yScale(from.score),x2=xScale(xValue(to.date)),y2=yScale(to.score);
   if(![x1,y1,x2,y2].every(Number.isFinite))continue;
   if(previousEnd!==from.date)parts.push(`M${x1},${y1}`);
   parts.push(`L${x2},${y2}`);previousEnd=to.date;
  }
  return {id:item.id,color:item.color,d:parts.join(''),segments};
 });
 const retained=series.map(item=>{
  const segments=retentionBySeries[item.id]??[];
  const kinds=[...new Set(segments.map(segment=>segment.kind))];
  return {id:item.id,color:item.color,paths:kinds.map(kind=>({kind,d:segments.filter(segment=>segment.kind===kind).map(segment=>{
   const x1=xScale(xValue(segment.from.date)),x2=xScale(xValue(segment.to.date));
   const y1=yScale(segment.from.score),y2=yScale(segment.to.score);
   return [x1,x2,y1,y2].every(Number.isFinite)?`M${x1},${y1}L${x2},${y2}`:'';
  }).join('')}))};
 });
 return <g data-market-calendar-geometry="true" data-x-scale="true" data-y-scale="true"
  data-observed-series={observed.filter(item=>item.d).length}
  data-retention-series={retained.filter(item=>item.paths.some(path=>path.d)).length}>
  {!categoryMode&&clipArea&&<defs><clipPath id={clipId} data-market-calendar-plot-clip="true"><rect x={clipArea.x} y={clipArea.y} width={clipArea.width} height={clipArea.height}/></clipPath></defs>}
  <g clipPath={!categoryMode&&clipArea?`url(#${clipId})`:undefined}>
   {observed.map(item=>item.d?<path key={item.id+'-observed'} data-market-calendar-observed={item.id} d={item.d} fill="none" stroke={item.color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/>:null)}
   {retained.map(item=>item.paths.map(path=>{
    if(!path.d)return null;
    const verified=path.kind==='VERIFIED_HOLD';
    return <path key={item.id+'-retained-'+path.kind} data-market-calendar-retention={item.id} d={path.d} fill="none" stroke={item.color} strokeWidth={2} strokeOpacity={verified?1:.65} strokeDasharray={verified?undefined:'4 5'} strokeLinecap="round"/>;
   }))}
  </g>
 </g>;
}
function SectorTooltipCard({date,entries}:{date:string;entries:SectorTooltipEntry[]}){
 if(!entries.length)return null;
 const single=entries.length===1;
 return <div className={`cnn-history-tooltip zg-sector-tooltip${single?'':' is-multi'}`} role="status">
  <span className="zg-sector-tooltip-date">{date}</span>
  {single?<strong className="zg-sector-tooltip-score" data-score-band={scoreBand(entries[0].score)}>{entries[0].score.toFixed(1)}</strong>
   :<ul className="zg-sector-tooltip-values">{entries.map(entry=><li key={entry.id} style={{color:entry.color}} title={entry.name}><span>{entry.name}</span><strong data-score-band={scoreBand(entry.score)}>{entry.score.toFixed(1)}</strong></li>)}</ul>}
 </div>;
}

export default function SectorSentimentChart({data=[],series=SECTORS,title='섹터별 공포·탐욕',draggable=false,themePicker=false,dashboardThemeScores=false,linkToDetail=true,showProvisionalNotice=true,snapshot,provisionalBySeries,embeddedDays,calendarTimeAxis,calendarCategoryDisplayDay,calendarRetentionBySeries,onInspectPoint}:{data?:ChartInputRow[];series?:readonly SentimentSeries[];title?:string;draggable?:boolean;themePicker?:boolean;dashboardThemeScores?:boolean;linkToDetail?:boolean;showProvisionalNotice?:boolean;snapshot?:SectorSnapshotMeta;provisionalBySeries?:Record<string,string>;embeddedDays?:number;calendarTimeAxis?:CalendarAxis;calendarCategoryDisplayDay?:string;calendarRetentionBySeries?:CalendarRetention;onInspectPoint?:ChartInspectionHandler}){
 const mobileAxisRight=useDashboardMobileAxis();
 const embeddedMarket=embeddedDays!==undefined;
 const dateAxis=embeddedMarket&&Boolean(onInspectPoint);
 const calendarMode=embeddedMarket&&calendarTimeAxis!==undefined;
 const calendarCategoryMode=embeddedMarket&&!calendarMode&&Boolean(calendarCategoryDisplayDay)&&calendarRetentionBySeries!==undefined;
 const calendarGeometryMode=calendarMode||calendarCategoryMode;
 const [mouseHover,setMouseHover]=useState(false);
 const plotMargin=embeddedMarket?(mobileAxisRight?{top:10,right:6,left:8,bottom:0}:{top:6,right:14,left:0,bottom:4}):{top:6,right:12,bottom:0,left:0};
 const axisWidth=embeddedMarket?28:32;
 const [hidden,setHidden]=useState<Set<string>>(()=>new Set(series===SECTORS?SECTORS.map(sector=>sector.id):dashboardThemeScores?series.map(item=>item.id):[]));
 const drag=useRef<{x:number;left:number;active:boolean;moved:boolean}>({x:0,left:0,active:false,moved:false});
 const legendRef=useRef<HTMLDivElement>(null);
 const dashboardSectorDefaultApplied=useRef(false);
 const dashboardThemeDefaultApplied=useRef(false);
 const [atEnd,setAtEnd]=useState(false);
 const [pickerOpen,setPickerOpen]=useState(false);
 const toggleThemePicker=()=>setPickerOpen(open=>!open);
 // Apply immediately on selection; preserve at least one visible theme.
 const toggleThemePickerItem=(id:string)=>setHidden(previous=>{
  const next=new Set(previous);
  if(next.has(id))next.delete(id);else next.add(id);
  if(series.length>0&&series.every(item=>next.has(item.id)))return previous;
  return next;
 });

 const [touchTooltip,setTouchTooltip]=useState<boolean|null>(null);
 const heldPointer=useRef<number|null>(null);
 const [heldIndex,setHeldIndex]=useState<number|null>(null);
 const [heldCalendarRow,setHeldCalendarRow]=useState<ChartInputRow|null>(null);
 const [heldPosition,setHeldPosition]=useState({x:4,y:4});
 const heldTooltipRef=useRef<HTMLDivElement>(null);
 const releasePlot=useCallback(()=>{heldPointer.current=null;setHeldIndex(null);setHeldCalendarRow(null);setTouchTooltip(false);if(dateAxis)setMouseHover(false);onInspectPoint?.(null)},[onInspectPoint,dateAxis]);
 useEffect(()=>{window.addEventListener('blur',releasePlot);return()=>window.removeEventListener('blur',releasePlot)},[releasePlot]);
 const autoStored=data.length===0&&series===SECTORS&&title==='섹터별 공포·탐욕'&&!draggable;
 const {payload}=useStoredIndex<SectorFearGreedStoredPayload>('/api/sector-fear-greed',null,autoStored);
 const storedData=autoStored&&payload?.status==='READY'&&Array.isArray(payload.history)?payload.history:[];
 const nextKeyword=()=>{const list=legendRef.current;if(!list)return;const next=Array.from(list.children).find(child=>(child as HTMLElement).offsetLeft>list.scrollLeft+2) as HTMLElement|undefined;const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;list.scrollTo({left:next?next.offsetLeft:list.scrollWidth-list.clientWidth,behavior:reduce?'auto':'smooth'});};
 const [period,setPeriod]=useState(90);
 const sourceData:ChartInputRow[]=data.length?data:storedData;
 const actualDatedRows=sourceData.filter(row=>/^\d{4}-\d{2}-\d{2}$/.test(row.date)&&Number.isFinite(Date.parse(row.date))).sort((a,b)=>a.date.localeCompare(b.date));
 const datedRows=calendarCategoryMode?(()=>{const byDate=new Map<string,ChartInputRow>(actualDatedRows.map(row=>[row.date,row] as const));for(const segment of Object.values(calendarRetentionBySeries??{}).flat())for(const date of [segment.from.date,segment.to.date])if(!byDate.has(date))byDate.set(date,{date});if(calendarCategoryDisplayDay&&!byDate.has(calendarCategoryDisplayDay))byDate.set(calendarCategoryDisplayDay,{date:calendarCategoryDisplayDay});return [...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date));})():actualDatedRows;
 const activeSnapshot=snapshot??(autoStored?payload:undefined);
 const provisionalDate=activeSnapshot?.phase==='PROVISIONAL'?activeSnapshot.provisional?.date:undefined;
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
 const end=calendarMode?calendarTimeAxis!.domain[1]:calendarCategoryMode?Date.parse(calendarCategoryDisplayDay!):(rows.length?Date.parse(rows[rows.length-1].date):0);
 const start=calendarMode?calendarTimeAxis!.domain[0]:end-(embeddedDays??period)*86400000;
 let visibleRows=rows.filter(row=>Date.parse(row.date)>=start&&Date.parse(row.date)<=end);
 // A weekly market comparison can start on a closure where only CNN has
 // a value. Include the preceding genuine observation, with its own date.
 if(!calendarGeometryMode&&embeddedMarket&&embeddedDays===7&&visibleRows.length){
  let anchorIndex=rows.indexOf(visibleRows[0]);
  for(const {id} of series){
   if(typeof visibleRows[0][id]==='number'||!visibleRows.some(row=>typeof row[id]==='number'))continue;
   const previousIndex=rows.findLastIndex(row=>Date.parse(row.date)<start&&typeof row[id]==='number');
   if(previousIndex>=0)anchorIndex=Math.min(anchorIndex,previousIndex);
  }
  visibleRows=rows.slice(anchorIndex);
 }
 const latestSectorRow=calendarCategoryMode?actualDatedRows.at(-1):rows.at(-1);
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
 const themeLegendSeries=showDashboardThemeScores?rankedThemeEntries.map(({item})=>item):shownSeries;
 // Select the highest published score once, without overriding later manual toggles.
 useEffect(()=>{
  if(!showDashboardThemeScores||dashboardThemeDefaultApplied.current||!rankedThemeEntries.some(({score})=>score>=0))return;
  let cancelled=false;
  queueMicrotask(()=>{
   if(cancelled||dashboardThemeDefaultApplied.current)return;
   dashboardThemeDefaultApplied.current=true;
   const selected=new Set(rankedThemeEntries.filter(({score})=>score>=0).slice(0,1).map(({item})=>item.id));
   setHidden(new Set(series.filter(({id})=>!selected.has(id)).map(({id})=>id)));
   const list=legendRef.current;
   if(list)list.scrollLeft=0;
  });
  return ()=>{cancelled=true};
 },[showDashboardThemeScores,rankedThemeEntries,series]);
 const extrema=shownSeries.length===1?chartExtrema(visibleRows.map(row=>({date:row.date,value:row[shownSeries[0].id]}))):[];
 const heldRow=heldCalendarRow??(heldIndex===null?null:visibleRows[heldIndex]);
 const chartRows=calendarMode?visibleRows.map(row=>({...row,calendarTimestamp:Date.parse(row.date)})):visibleRows;
 const hoverAxisProps={heldDate:heldRow?.date??null,suppressHover:touchTooltip===false||!mouseHover,numericAxis:calendarMode};
 const moveHeld=(clientX:number,clientY:number,element:HTMLDivElement)=>{
  const rect=element.getBoundingClientRect();
  let index:number|null=null;
  if(calendarCategoryMode){
   setHeldCalendarRow(null);
   index=clampedChartIndex(clientX,rect.left+plotMargin.left+(mobileAxisRight?0:axisWidth),rect.width-plotMargin.left-plotMargin.right-axisWidth,visibleRows.length);
   const candidate=index===null?null:visibleRows[index];
   const hasActual=candidate&&shownSeries.some(item=>typeof candidate[item.id]==='number'&&Number.isFinite(candidate[item.id]));
   if(!hasActual){index=null;onInspectPoint?.(null);}else onInspectPoint?.({date:candidate!.date});
  }else if(calendarMode&&calendarTimeAxis){
   setHeldCalendarRow(null);
   const surface=element.querySelector<SVGSVGElement>('.recharts-surface');
   const bounds=surface?.getBoundingClientRect();
   const clip=surface?.querySelector('defs clipPath[data-market-calendar-plot-clip] rect');
   let pointerValid=false;
   if(surface&&bounds&&bounds.width>0){
    const scale=bounds.width/(surface.viewBox.baseVal.width||bounds.width);
    const left=clip?Number(clip.getAttribute('x'))*scale:plotMargin.left+(mobileAxisRight?0:axisWidth);
    const width=clip?Number(clip.getAttribute('width'))*scale:rect.width-left-plotMargin.right;
    const fraction=width>0?(clientX-bounds.left-left)/width:-1;
    if(Number.isFinite(fraction)&&fraction>=0&&fraction<=1){
     const target=calendarTimeAxis.domain[0]+fraction*(calendarTimeAxis.domain[1]-calendarTimeAxis.domain[0]);
     let distance=Infinity;
     visibleRows.forEach((row,i)=>{const delta=Math.abs(Date.parse(row.date)-target);if(delta<distance){distance=delta;index=i;}});
     if(index!==null){
      const source=visibleRows[index],candidate:ChartInputRow={...source};
      for(const item of series){
       const retained=(calendarRetentionBySeries?.[item.id]??[]).some(segment=>target>segment.sourceAt&&target<=Date.parse(segment.to.date));
       if(retained)delete candidate[item.id];
      }
      const hasActual=series.some(item=>typeof candidate[item.id]==='number'&&Number.isFinite(candidate[item.id]));
      if(hasActual){pointerValid=true;setHeldCalendarRow(candidate);onInspectPoint?.({date:candidate.date});}
     }
    }
   }
   if(!pointerValid){index=null;setHeldCalendarRow(null);onInspectPoint?.(null);}
  }else{
   index=clampedChartIndex(clientX,rect.left+plotMargin.left+(mobileAxisRight?0:axisWidth),rect.width-plotMargin.left-plotMargin.right-axisWidth,visibleRows.length);
   setHeldCalendarRow(null);
   const date=index===null?null:visibleRows[index]?.date??null;
   onInspectPoint?.(date===null?null:{date});
  }
  setHeldIndex(index);
  const width=heldTooltipRef.current?.offsetWidth||(shownSeries.length>1?Math.min(320,rect.width-8):112);
  const height=heldTooltipRef.current?.offsetHeight||(shownSeries.length>1?112:56);
  setHeldPosition(placeSectorHeldTooltip({pointerX:clientX-rect.left,pointerY:clientY-rect.top,
   plotWidth:rect.width,plotHeight:rect.height,tooltipWidth:width,tooltipHeight:height}));
 };
 const plot=<div className="zg-sector-chart-plot" data-market-calendar-mode={calendarGeometryMode?"true":"false"} data-market-calendar-category-mode={calendarCategoryMode?"true":"false"} style={embeddedDays===undefined?undefined:{height:"100%",width:"100%"}} onPointerDownCapture={event=>{if(event.pointerType==='mouse'&&event.button!==0)return;heldPointer.current=event.pointerId;if(dateAxis)setMouseHover(false);if(event.pointerType==='mouse')event.currentTarget.setPointerCapture(event.pointerId);moveHeld(event.clientX,event.clientY,event.currentTarget);setTouchTooltip(event.pointerType!=='mouse');if(event.pointerType==='mouse')event.preventDefault()}} onPointerUpCapture={releasePlot} onPointerCancelCapture={releasePlot} onLostPointerCapture={releasePlot} onPointerLeave={onInspectPoint?()=>{if(heldPointer.current===null){if(dateAxis)setMouseHover(false);if(calendarGeometryMode){setHeldIndex(null);setHeldCalendarRow(null)}onInspectPoint(null)}}:undefined} onPointerMoveCapture={event=>{if(heldPointer.current===event.pointerId){moveHeld(event.clientX,event.clientY,event.currentTarget)}else if(event.pointerType==='mouse'){if(dateAxis){const source=(event.nativeEvent as PointerEvent&{sourceCapabilities?:{firesTouchEvents?:boolean}}).sourceCapabilities;if(source?.firesTouchEvents)return;setMouseHover(true)}if(calendarGeometryMode)moveHeld(event.clientX,event.clientY,event.currentTarget);setTouchTooltip(null)}}}>
   {heldRow&&!dateAxis&&<div ref={heldTooltipRef} className="zg-sector-held-tooltip" style={{left:heldPosition.x,top:heldPosition.y}}><SectorTooltipCard date={heldRow.date} entries={shownSeries.flatMap(item=>typeof heldRow[item.id]==='number'&&Number.isFinite(heldRow[item.id])?[{id:item.id,name:item.name,color:item.color,score:Number(heldRow[item.id])}]:[])}/></div>}
   {!rows.length&&<ChartAxisLabels ticks={[0,25,50,75,100]} top={2.15} bottom={97.85} left={4.67}/>}
   {!rows.length?<svg className="zg-chart-empty-svg" width="100%" height="100%" viewBox="0 0 600 280" preserveAspectRatio="none" role="img" aria-label={`${title} 차트, 0부터 100점 축`}><rect x="36" y="6" width="552" height="268" fill="#071a27"/>{[0,25,50,75,100].map(value=>{const y=274-value*2.68;return <g key={value}><line x1="36" x2="588" y1={y} y2={y} stroke={value===50?'#64748b':'#25465a'} strokeDasharray="3 5"/><text x="28" y={y+4} textAnchor="end" fontSize="11" fill="#9db0c2">{value}</text></g>})}</svg>:<ResponsiveContainer width="100%" height="100%">
    <LineChart data={chartRows} margin={plotMargin}>
     <CartesianGrid vertical={false} stroke="#25465a" strokeDasharray="3 5"/>
     <XAxis dataKey={calendarMode?"calendarTimestamp":"date"} type={calendarMode?"number":"category"} scale={calendarMode?"time":undefined} domain={calendarMode?calendarTimeAxis!.domain:undefined} allowDataOverflow={calendarMode} ticks={calendarMode?calendarTimeAxis!.ticks:undefined} stroke={embeddedMarket?undefined:"#9db0c2"} fontSize={embeddedMarket?9:11} {...(embeddedMarket?{tick:dateAxis?<MarketHoverAxisTick {...hoverAxisProps} formatTick={value=>calendarMode?calendarTimeAxis!.labels.get(Number(value))??"":value.slice(5)}/>: {fill:"var(--zg-text-meta,#a8bcd0)",fontSize:9},tickMargin:5}:{})} axisLine={false} tickLine={false} tickFormatter={value=>calendarMode?calendarTimeAxis!.labels.get(Number(value))??"":String(value).slice(5)} minTickGap={36}/>
     <YAxis yAxisId={0} orientation={mobileAxisRight?"right":"left"} domain={[0,100]} ticks={[0,25,50,75,100]} interval={0} axisLine={false} tickLine={false} stroke={embeddedMarket?undefined:"#9db0c2"} fontSize={embeddedMarket?9:11} {...(embeddedMarket?{tick:{fill:"var(--zg-text-meta,#a8bcd0)",fontSize:9}}:{tickMargin:5})} width={axisWidth}/>
     <ReferenceLine yAxisId={0} y={50} stroke="#64748b" strokeDasharray="3 5"/>
     {!calendarMode&&<><Tooltip active={heldRow||touchTooltip===false||(dateAxis&&!mouseHover)?false:undefined} offset={12} allowEscapeViewBox={{x:false,y:false}} wrapperStyle={{zIndex:20,pointerEvents:'none'}} isAnimationActive={false} cursor={{stroke:'#cbd5e1',strokeWidth:1,strokeDasharray:'3 3'}} content={({active,payload,label})=>{
       const date=active&&payload?.length&&(!dateAxis||mouseHover)?String(label):null;
       return <>{onInspectPoint&&!heldRow&&<ChartInspectionObserver date={date} onInspectPoint={onInspectPoint}/>}
        {!dateAxis&&date!==null&&payload?.length?<SectorTooltipCard date={String(label)} entries={uniqueChartTooltipEntries(payload).flatMap(entry=>{const score=Number(entry.value);return Number.isFinite(score)&&score>=0&&score<=100?[{id:String(entry.dataKey),name:String(entry.name),color:String(entry.color??'#94a3b8'),score}]:[]})}/>:null}</>;
      }}/>
     </>}
     {dateAxis&&<MarketHoverAxisDate {...hoverAxisProps}/>}
     {series.map(sector=>hasProvisional?[
      <Line key={sector.id+'-solid'} dataKey={sector.id+'__solid'} name={sector.name} stroke={sector.color} hide={hidden.has(sector.id)} strokeOpacity={calendarGeometryMode?0:1} strokeWidth={2} dot={false} activeDot={calendarGeometryMode?false:{r:4}} connectNulls={false} isAnimationActive={false}/>,
      <Line key={sector.id+'-dash'} dataKey={sector.id+'__dash'} name={sector.name} stroke={sector.color} strokeDasharray="4 5" hide={hidden.has(sector.id)} strokeOpacity={calendarGeometryMode?0:1} strokeWidth={2} dot={false} activeDot={calendarGeometryMode?false:{r:4}} connectNulls={false} isAnimationActive={false}/>
     ]:<Line key={sector.id} dataKey={sector.id} name={sector.name} stroke={sector.color} hide={hidden.has(sector.id)} strokeOpacity={calendarGeometryMode?0:1} strokeWidth={2} dot={false} activeDot={calendarGeometryMode?false:{r:4}} connectNulls={embeddedMarket} isAnimationActive={false}/>)} 
     {calendarMode&&<MultiMarketCalendarGeometry rows={visibleRows} series={shownSeries} retentionBySeries={calendarRetentionBySeries??{}} timeAxis={calendarTimeAxis!}/>}
     {calendarCategoryMode&&<MultiMarketCalendarGeometry rows={visibleRows} series={shownSeries} retentionBySeries={calendarRetentionBySeries??{}} categoryMode/>}
     {extrema.map(point=><ReferenceDot key={'extreme-'+point.kind} x={point.date} y={point.value} ifOverflow="visible" shape={<ChartExtremumPoint point={point} peerIndex={extrema.find(p=>p.kind!==point.kind)?.index} samples={visibleRows.map(p=>({x:p.date,value:typeof p[shownSeries[0].id]==='number'?Number(p[shownSeries[0].id]):null}))} count={visibleRows.length} color={shownSeries[0].color}/>}/>)}
     {heldRow&&<ReferenceLine x={calendarMode?Date.parse(heldRow.date):heldRow.date} stroke="#cbd5e1" strokeDasharray="3 3"/>}
     {heldRow&&shownSeries.map(s=>typeof heldRow[s.id]==='number'?<ReferenceDot key={'held-'+s.id} x={heldRow.date} y={Number(heldRow[s.id])} r={4} fill={s.color} stroke="#fff" ifOverflow="visible"/>:null)}
    </LineChart>
   </ResponsiveContainer>}
  </div>;
 if(embeddedDays!==undefined)return plot;
 return <section className={`zg-sector-chart${compactSectorScores?' zg-sector-score-card':''}${themePicker?" zg-theme-picker-enabled":""}${showDashboardThemeScores?' zg-theme-score-card':''}`} aria-label={`${series.length}개 ${title} 비교 차트`}>
  <div className="zg-sector-chart-heading"><h2>{draggable?<Sparkles size={18} aria-hidden="true"/>:<Layers3 size={18} aria-hidden="true"/>}{showDashboardThemeScores?<a href="/theme-fear-greed/">{title}</a>:autoStored&&linkToDetail?<a href="/sector-fear-greed/">{title}</a>:title}</h2><div className="zg-sector-period" aria-label={`${title} 기간`}>{[[7,'1W'],[30,'1M'],[90,'3M'],[180,'6M'],[365,'1Y']].map(([days,label])=><button key={days} type="button" aria-pressed={period===days} onClick={()=>setPeriod(Number(days))}>{label}</button>)}</div></div>
  {showProvisionalNotice&&hasProvisional&&<small className="zg-provisional-label" role="status">{datedRows.at(-1)?.date} 잠정 · 점선 구간</small>}
  {plot}
  {themePicker?<>
   <div className="zg-theme-picker-clip">
   <div id="zg-theme-picker-options" className={`zg-theme-picker-panel${pickerOpen?' is-open':''}`} role="region" aria-label="테마 선택" aria-hidden={!pickerOpen} inert={!pickerOpen} onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();setPickerOpen(false);}}}>
    <div className="zg-theme-picker-options">
     {series.map(item=><button key={item.id} type="button" aria-pressed={!hidden.has(item.id)} onClick={()=>toggleThemePickerItem(item.id)} title={item.name}><span aria-hidden="true" style={{background:item.color}}/>{item.name}</button>)}
    </div>
   </div>
   </div>
   <div className="zg-legend-row zg-theme-picker-legend">
    <div ref={legendRef} className="zg-sector-chart-legend is-draggable" aria-label="차트에 표시 중인 테마" onPointerDown={event=>{if(event.pointerType!=='mouse'||event.button!==0)return;drag.current={x:event.clientX,left:event.currentTarget.scrollLeft,active:true,moved:false}}} onPointerMove={event=>{if(!drag.current.active)return;const dx=event.clientX-drag.current.x;if(Math.abs(dx)>5){drag.current.moved=true;event.currentTarget.setPointerCapture(event.pointerId);event.currentTarget.scrollLeft=drag.current.left-dx;event.preventDefault()}}} onPointerUp={()=>{drag.current.active=false}} onPointerCancel={()=>{drag.current.active=false}} onLostPointerCapture={()=>{drag.current.active=false}} onClickCapture={event=>{if(drag.current.moved){event.preventDefault();event.stopPropagation();drag.current.moved=false}}}>
     {themeLegendSeries.map(item=>{
      const lastObserved=showDashboardThemeScores?rows.findLast(row=>typeof row[item.id]==='number'&&Number.isFinite(row[item.id])):undefined;
      const value=lastObserved?.[item.id];
      const score=typeof value==='number'&&Number.isFinite(value)?String(Math.round(value)):'—';
      return showDashboardThemeScores?<button key={item.id} type="button" className="zg-theme-selected-label has-score" title={lastObserved?`${item.name} · ${lastObserved.date} 관측`:item.name} aria-label={`${item.name} · ${score==='—'?'점수 결측':`${score}점`}`} aria-pressed={!hidden.has(item.id)} onClick={()=>toggleThemePickerItem(item.id)} style={{borderBottomColor:item.color}}><span className="zg-theme-legend-name">{item.shortName??item.name}</span><span className="zg-theme-legend-color" style={{backgroundColor:item.color}} aria-hidden="true"/><strong className="zg-theme-legend-score" data-score-band={scoreBand(typeof value==='number'?value:undefined)} aria-label={score==='—'?'점수 결측':`${score}점`}>{score}</strong></button>:<span key={item.id} className="zg-theme-selected-label" title={item.name} style={{borderBottomColor:item.color}}>{item.shortName??item.name}</span>;
     })}
     {!showDashboardThemeScores&&!shownSeries.length&&<span className="zg-theme-picker-empty">표시 가능한 테마 없음</span>}
    </div>
    <button type="button" className="zg-theme-next" aria-label={pickerOpen?'테마 목록 닫기':'테마 목록 펼치기'} aria-controls="zg-theme-picker-options" aria-expanded={pickerOpen} onClick={toggleThemePicker} disabled={!rows.length||!series.length}>
     {pickerOpen?<ChevronDown size={16} aria-hidden="true"/>:<ChevronUp size={16} aria-hidden="true"/>}
    </button>
   </div>
  </>:  <div className={`zg-legend-row${draggable?' has-next':''}`}><div ref={legendRef} className={`zg-sector-chart-legend${draggable?' is-draggable':''}${compactSectorScores?' zg-sector-compact-legend':''}`} aria-label={draggable?'표시할 테마 선택':'표시할 섹터 선택'} onScroll={event=>{const list=event.currentTarget;setAtEnd(list.scrollLeft+list.clientWidth>=list.scrollWidth-2)}} onPointerDown={event=>{if(!draggable||event.pointerType!=='mouse'||event.button!==0)return;drag.current={x:event.clientX,left:event.currentTarget.scrollLeft,active:true,moved:false}}} onPointerMove={event=>{if(!drag.current.active)return;const dx=event.clientX-drag.current.x;if(Math.abs(dx)>5){drag.current.moved=true;event.currentTarget.setPointerCapture(event.pointerId);event.currentTarget.scrollLeft=drag.current.left-dx;event.preventDefault()}}} onPointerUp={()=>{drag.current.active=false}} onPointerCancel={()=>{drag.current.active=false}} onLostPointerCapture={()=>{drag.current.active=false}} onClickCapture={event=>{if(drag.current.moved){event.preventDefault();event.stopPropagation();drag.current.moved=false}}}>{legendSeries.map(sector=>{const value=latestSectorRow?.[sector.id];const score=typeof value==='number'&&Number.isFinite(value)?String(Math.round(value)):'—';return <button key={sector.id} type="button" title={sector.name} aria-label={sector.name} aria-pressed={!hidden.has(sector.id)} onClick={()=>toggle(sector.id)} style={compactSectorScores?undefined:{borderBottomColor:sector.color}}>{compactSectorScores?<><span className="zg-sector-legend-name">{sector.shortName??SHORT_NAMES[sector.id as SectorId]??sector.name}</span><span className="zg-sector-legend-color" style={{backgroundColor:sector.color}} aria-hidden="true"/><strong className="zg-sector-legend-score" data-score-band={scoreBand(typeof value==='number'?value:undefined)} aria-label={score==='—'?'점수 결측':`${score}점`}>{score}</strong></>:sector.shortName??SHORT_NAMES[sector.id as SectorId]??sector.name}</button>})}</div>{draggable&&<button type="button" className="zg-theme-next" aria-label="다음 테마로 이동" onClick={nextKeyword} disabled={atEnd}><ChevronRight size={16} aria-hidden="true"/></button>}</div>}
 </section>;
}

'use client';
import {beginChartPointer,chartPointerMayLeave,endChartPointer,chartPointerInsidePlot} from '../lib/chart-pointer-capture.mjs';
import {type ChartInspectionHandler} from './chart-inspection-observer';
import {memo,useId,useState,useRef,useCallback,useEffect} from 'react';
import {useDashboardMobileAxis} from '../hooks/use-dashboard-mobile-axis';
import {MarketHoverAxisDate,MarketHoverAxisTick} from './market-hover-axis-date';
import ChartExtremumPoint from './chart-extremum-point';
import {regimeChartRows} from '../lib/market-score/market-regime-chart-2525.mjs';
import {chartExtrema} from '../lib/chart-extrema.mjs';
import {splitCompositeChartProvenance} from '../lib/market-score/composite-chart-provenance-r4.mjs';
import {compositeSummaryCalendarWindow,compositeSummaryCalendarPoints} from '../lib/market-score/composite-summary-calendar-axis-r1.mjs';
import type {DashboardPoint} from '../app/dashboard-ui';
import {Area,AreaChart,ResponsiveContainer,XAxis,YAxis,ReferenceDot,ReferenceLine,Tooltip} from 'recharts';
const scoreColor=(score:number)=>score<25?'#ef4444':score<40?'#f59e0b':score<60?'#94a3b8':score<75?'#22c55e':'#10b981';
function timeScaledTrend(data:DashboardPoint[],periodDays:number){
 const points=splitCompositeChartProvenance(data).flatMap(point=>{
  const ts=Date.parse(point.label);
  return Number.isFinite(ts)?[{...point,ts}]:[];
 });
 const end=points.length?Math.max(...points.map(point=>point.ts)):Date.now();
 const start=end-Math.max(1,periodDays)*86400000;
 return {points,start,end};
}
// KST calendar mode is a separate, opt-in projection. The existing 1D
// and other chart consumers retain their original observed-time function.
function timeScaledCalendarTrend(data:DashboardPoint[],periodDays:number,calendarEndDay:string){
 const window=compositeSummaryCalendarWindow(calendarEndDay,periodDays);
 if(!window)return timeScaledTrend(data,periodDays);
 const permitted=compositeSummaryCalendarPoints(data,window)??[];
 const points=splitCompositeChartProvenance(permitted).flatMap(point=>{
  const ts=Date.parse(point.label);
  return Number.isFinite(ts)?[{...point,ts}]:[];
 });
 return {points,start:window.start,end:window.end};
}

function summaryDateParts(ts:number){
 const date=new Date(ts);
 if(!Number.isFinite(date.getTime()))return null;
 return {year:date.getUTCFullYear(),month:date.getUTCMonth()+1,monthText:String(date.getUTCMonth()+1).padStart(2,'0'),dayText:String(date.getUTCDate()).padStart(2,'0')};
}
function summaryTooltipDate(point:DashboardPoint&{ts:number}){
 if(typeof point.label==='string'&&point.label.includes('T'))return new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(point.ts));
 const parts=summaryDateParts(point.ts);
 return parts?`${parts.year}. ${parts.monthText}. ${parts.dayText}.`:point.label;
}
function sampleSummaryPoints<T>(points:T[],count:number){
 if(points.length<=count)return points;
 if(count<=1)return [points.at(-1)!];
 const selected:T[]=[];
 const seen=new Set<number>();
 for(let index=0;index<count;index++){
  const pointIndex=Math.round(index*(points.length-1)/(count-1));
  if(seen.has(pointIndex))continue;
  seen.add(pointIndex);selected.push(points[pointIndex]);
 }
 return selected;
}
function summaryAxisConfig(points:Array<DashboardPoint&{ts:number}>,start:number,end:number,periodDays:number){
 const labels=new Map<number,string>();
 const add=(ts:number,label:string)=>labels.set(ts,label);
 if(!points.length)return {ticks:[] as number[],labels};
 if(periodDays<=1){
  const clock=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hour12:false});
  for(const point of sampleSummaryPoints(points,5))add(point.ts,clock.format(new Date(point.ts)));
  return {ticks:[...labels.keys()],labels};
 }
 if(periodDays<=30){
  const count=periodDays<=7?4:5;
  const step=(end-start)/Math.max(1,count-1);
  for(let i=0;i<count;i++){
   const tickTs=start+i*step;
   const parts=summaryDateParts(tickTs);
   if(parts)add(tickTs,`${parts.monthText}.${parts.dayText}`);
  }
  return {ticks:[...labels.keys()],labels};
 }
 const monthGroups=new Map<string,{year:number;month:number;monthText:string;ts:number}>();
 const current=new Date(Date.UTC(new Date(start).getUTCFullYear(),new Date(start).getUTCMonth(),1));
 const endYear=new Date(end).getUTCFullYear();
 const endMonth=new Date(end).getUTCMonth();
 while(current.getTime()<=Date.UTC(endYear,endMonth,1)){
  const year=current.getUTCFullYear();
  const month=current.getUTCMonth()+1;
  const monthText=String(month).padStart(2,'0');
  const key=`${year}-${monthText}`;
  const ts=current.getTime();
  if(ts>=start&&ts<=end){
   monthGroups.set(key,{year,month,monthText,ts});
  }
  current.setUTCMonth(current.getUTCMonth()+1);
 }
 const groups=[...monthGroups.values()];
 if(periodDays<=90){
  for(const group of groups)add(group.ts,group.monthText);
  return {ticks:[...labels.keys()],labels};
 }
 if(periodDays<=180){
  for(const group of groups.slice(-6))add(group.ts,group.monthText);
  return {ticks:[...labels.keys()],labels};
 }
 const selectedIndexes=new Set<number>([0,Math.max(0,groups.length-1)]);
 for(let index=2;index<groups.length-1;index+=2)selectedIndexes.add(index);
 const latestYear=groups.at(-1)?.year;
 groups.forEach((group,index)=>{if(group.month===12&&latestYear&&group.year<latestYear)selectedIndexes.add(index)});
 [...selectedIndexes].sort((a,b)=>a-b).forEach(index=>{
  const group=groups[index];if(!group)return;
  add(group.ts,group.month===12&&latestYear&&group.year<latestYear?`${String(group.year).slice(-2)}.12`:group.monthText);
 });
 return {ticks:[...labels.keys()],labels};
}

// SVG clip definitions do not expose a reliable client bounding box.
function plotScreenBounds(plot:Element){
 const matrix=(plot as SVGRectElement).getScreenCTM();if(!matrix)return null;
 const x=Number(plot.getAttribute('x')),y=Number(plot.getAttribute('y'));
 const first=new DOMPoint(x,y).matrixTransform(matrix);
 const last=new DOMPoint(x+Number(plot.getAttribute('width')),y+Number(plot.getAttribute('height'))).matrixTransform(matrix);
 return {left:Math.min(first.x,last.x),top:Math.min(first.y,last.y),width:Math.abs(last.x-first.x),height:Math.abs(last.y-first.y)};
}

const SummaryTrend=memo(function SummaryTrend({data,label,color,periodDays,calendarEndDay,regimePoints,onInspectPoint}:{onInspectPoint?:ChartInspectionHandler;regimePoints?:{date:string;leading:number;lagging:number;q1:number;q3:number}[];data:DashboardPoint[];label:string;color:string;periodDays:number;calendarEndDay?:string|null;currentPublished?:{updatedAt:string;displayScore:number;modelVersion:string}|null}){
 const mobileAxisRight=useDashboardMobileAxis();
 const plotRef=useRef<HTMLDivElement>(null);
 const touching=useRef(false);
 const heldPointer=useRef<number|null>(null);
 const [hoverPoint,setHoverPoint]=useState<(DashboardPoint&{ts:number})|null>(null);
 const [touchedLatestAt,setTouchedLatestAt]=useState<number|null>(null);
 const clearInspection=useCallback(()=>{setHoverPoint(null);setTouchedLatestAt(null);onInspectPoint?.(null);},[onInspectPoint]);
 const inspecting=hoverPoint!==null;
 useEffect(()=>{
  if(!inspecting)return;
  const outside=(event:PointerEvent)=>{
   if(event.pointerType!=='mouse')return;
   const plot=plotRef.current?.querySelector('svg.recharts-surface clipPath rect');
   if(!plot||!chartPointerInsidePlot(plotScreenBounds(plot),event.clientX,event.clientY))clearInspection();
  };
  const leaveWindow=(event:PointerEvent)=>{if(event.pointerType==='mouse'&&event.relatedTarget===null)clearInspection();};
  window.addEventListener('pointermove',outside);
  window.addEventListener('pointerout',leaveWindow);
  window.addEventListener('blur',clearInspection);
  return ()=>{window.removeEventListener('pointermove',outside);window.removeEventListener('pointerout',leaveWindow);window.removeEventListener('blur',clearInspection);};
 },[inspecting,clearInspection]);
 const scaled=calendarEndDay?timeScaledCalendarTrend(data,periodDays,calendarEndDay):timeScaledTrend(data,periodDays),latest=scaled.points.at(-1),axis=summaryAxisConfig(scaled.points,scaled.start,scaled.end,periodDays);
 const singlePointLabel=scaled.points.length===1&&latest?`${summaryTooltipDate(latest)} · ${latest.value.toFixed(1)}점`:null;
 const gradientId=`summary-${useId().replace(/:/g,'')}`;
 // Restore real period-specific minimum/maximum values and dates; no plotted dot markers.
 const extrema=chartExtrema(scaled.points.map(p=>({date:new Date(p.ts).toISOString().slice(0,10),value:p.value})));
 const chartRows=regimeChartRows(scaled.points,regimePoints??[],scaled.start,scaled.end,periodDays);
 const [selected,setSelected]=useState<string[]>([]);
 const groups=[{label:"공포·탐욕",items:[{id:"usa",label:"미국",color:"#fbbf24"},{id:"korea",label:"한국",color:"#a78bfa"}]},{label:"주가지수",items:[{id:"sp500",label:"S&P",color:"#38bdf8"},{id:"kospi",label:"코스피",color:"#fb7185"}]}];
 const inspectCoordinate=(target:HTMLDivElement,clientX:number,clientY:number,clampOutside=false)=>{
   const plot=target.querySelector('svg.recharts-surface clipPath rect');
   if(!plot||!scaled.points.length){clearInspection();return;}
   if(!clampOutside&&!chartPointerInsidePlot(plotScreenBounds(plot),clientX,clientY)){clearInspection();return;}
   const matrix=(plot as SVGRectElement).getScreenCTM();if(!matrix)return;
   const left=new DOMPoint(Number(plot.getAttribute('x')),0).matrixTransform(matrix).x;
   const right=new DOMPoint(Number(plot.getAttribute('x'))+Number(plot.getAttribute('width')),0).matrixTransform(matrix).x;
   const box={left,width:right-left};if(box.width<=0)return;
   const ts=scaled.start+Math.max(0,Math.min(1,(clientX-box.left)/box.width))*(scaled.end-scaled.start);
   const point=scaled.points.reduce((a,b)=>Math.abs(a.ts-ts)<=Math.abs(b.ts-ts)?a:b);
   setHoverPoint(point);
   onInspectPoint?.({date:point.label,score:point.value});
 };
 return <><div ref={plotRef} className="zg-spark zg-r55-mini-chart zg-r55-summary-mini-chart" style={{height:mobileAxisRight?120:149,minHeight:mobileAxisRight?120:149,maxHeight:mobileAxisRight?120:149,position:"relative",touchAction:"none"}} aria-label={`${label} 관측 추이${singlePointLabel?` · 단일 실제 관측점 ${singlePointLabel}`:""}`} title={singlePointLabel??undefined} data-w06-touch-tooltip-ready="true"
  onTouchMove={event=>{const touch=event.touches.item(0);if(touch)inspectCoordinate(event.currentTarget,touch.clientX,touch.clientY,true);}}
  onPointerDown={event=>{if(beginChartPointer(heldPointer,event))inspectCoordinate(event.currentTarget,event.clientX,event.clientY,event.pointerType!=='mouse');}}
  onPointerMove={event=>{if(heldPointer.current===event.pointerId||event.pointerType==='mouse'&&chartPointerMayLeave(heldPointer))inspectCoordinate(event.currentTarget,event.clientX,event.clientY,event.pointerType!=='mouse');}}
  onPointerUp={event=>{if(endChartPointer(heldPointer,event)){setHoverPoint(null);setTouchedLatestAt(null);onInspectPoint?.(null);}}}
  onPointerCancel={event=>{if(endChartPointer(heldPointer,event)){setHoverPoint(null);setTouchedLatestAt(null);onInspectPoint?.(null);}}}
  onLostPointerCapture={event=>{if(endChartPointer(heldPointer,event)){setHoverPoint(null);setTouchedLatestAt(null);onInspectPoint?.(null);}}}
  onPointerLeave={event=>{if(event.pointerType==='mouse'||chartPointerMayLeave(heldPointer))clearInspection();}}
  onMouseLeave={clearInspection} onTouchEnd={()=>{touching.current=false;setHoverPoint(null);setTouchedLatestAt(null);onInspectPoint?.(null)}} onTouchCancel={()=>{touching.current=false;setHoverPoint(null);setTouchedLatestAt(null);onInspectPoint?.(null)}}
  onClick={event=>{if(latest&&touchedLatestAt===latest.ts)event.stopPropagation();}}
  onTouchStart={event=>{
   touching.current=true;setHoverPoint(null);const initialTouch=event.touches.item(0);if(initialTouch)inspectCoordinate(event.currentTarget,initialTouch.clientX,initialTouch.clientY,true);
   // Recharts does not reliably open its hover tooltip for a real touch tap.
   // Keep an invisible touch target at the latest real observation, not a visible dot.
   const touch=event.touches.item(0);
   const dot=event.currentTarget.querySelector('.recharts-reference-dot circle');
   if(!touch||!dot||!latest){setTouchedLatestAt(null);return;}
   const rect=dot.getBoundingClientRect();
   const distance=Math.hypot(touch.clientX-(rect.left+rect.width/2),touch.clientY-(rect.top+rect.height/2));
   if(distance<=24)event.stopPropagation();
   setTouchedLatestAt(distance<=24?latest.ts:null);
  }}>
  <ResponsiveContainer width="100%" height="100%" initialDimension={{width:1,height:1}}>
   <AreaChart data={chartRows} accessibilityLayer={false} tabIndex={-1} margin={mobileAxisRight?{top:8,right:2,left:4,bottom:0}:{top:8,right:18,left:0,bottom:0}}>
    <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".6"/><stop offset="100%" stopColor={color} stopOpacity="0"/></linearGradient></defs>
    <XAxis dataKey="ts" type="number" domain={[scaled.start,scaled.end]} ticks={axis.ticks} interval={mobileAxisRight?'preserveStartEnd':0} minTickGap={5} tickMargin={mobileAxisRight?2:5} tickFormatter={value=>axis.labels.get(Number(value))??''} tick={<MarketHoverAxisTick heldDate={hoverPoint?new Date(hoverPoint.ts).toISOString().slice(0,10):null} suppressHover numericAxis formatTick={value=>axis.labels.get(Number(value))??''}/>} axisLine={false} tickLine={false} height={mobileAxisRight?16:21}/>
    <YAxis orientation={mobileAxisRight?"right":"left"} domain={[0,100]} ticks={[0,25,50,75,100]} tick={{fill:'#a9bfd1',fontSize:9}} axisLine={false} tickLine={false} width={mobileAxisRight?22:28}/>
    <Area type="linear" dataKey="regimeBand" name="Q1–Q3" stroke="none" fill="#94a3b8" fillOpacity={.18} dot={false} activeDot={false} connectNulls={false} isAnimationActive={false}/>
    <Area type="linear" dataKey="leading" name="선행" stroke="#38bdf8" fill="none" strokeWidth={1.5} dot={false} activeDot={false} connectNulls={false} isAnimationActive={false}/>
    <Area type="linear" dataKey="lagging" name="후행" stroke="#fbbf24" fill="none" strokeWidth={1.5} dot={false} activeDot={false} connectNulls={false} isAnimationActive={false}/>
    <ReferenceLine y={50} stroke="rgba(148,163,184,.20)" strokeDasharray="3 5"/>
    <Tooltip
     isAnimationActive={false}
     active={false} cursor={false}
     content={()=>null}
    />
    {hoverPoint&&<ReferenceLine x={hoverPoint.ts} stroke="var(--zg-chart-crosshair,#aab2bc)" strokeDasharray="3 4"/>}
    {hoverPoint&&<ReferenceDot x={hoverPoint.ts} y={hoverPoint.value} r={3.5} fill={color} stroke="none"/>}
    <MarketHoverAxisDate heldDate={hoverPoint?new Date(hoverPoint.ts).toISOString().slice(0,10):null} suppressHover numericAxis/>
    {/* Draw one continuous visual path through saved, time-ordered points.
        The individual reconstructed/calculated provenance remains on each point
        as source metadata; connecting known points does not assert equal model versions
        or create a missing observation between them. */}
    <Area type="linear" dataKey="value" stroke={color} fill="none" strokeWidth={2.1} dot={false} activeDot={false} connectNulls={true} isAnimationActive={false}/>
    {extrema.map(point=><ReferenceDot key={'extreme-'+point.kind} x={scaled.points[point.index].ts} y={point.value} ifOverflow="visible" shape={<ChartExtremumPoint point={point} peerIndex={extrema.find(p=>p.kind!==point.kind)?.index} samples={scaled.points.map(p=>({x:p.ts,value:p.value}))} count={scaled.points.length} color={color} showMarker={false}/>}/>)}
    {latest&&<ReferenceDot x={latest.ts} y={latest.value} r={8} fill="transparent" stroke="transparent" strokeWidth={0}/>}
   </AreaChart>
  </ResponsiveContainer>
  {latest&&touchedLatestAt===latest.ts&&<div data-testid="w06-touch-tooltip" role="status" aria-live="polite" className="cnn-history-tooltip" style={{position:'absolute',top:mobileAxisRight?12:0,right:mobileAxisRight?26:4,zIndex:5,pointerEvents:'none',boxSizing:'border-box',minWidth:0,width:'max-content',whiteSpace:'normal',overflowWrap:'anywhere',maxWidth:mobileAxisRight?'calc(100% - 30px)':'calc(100% - 8px)'}}>
   <span>{summaryTooltipDate(latest)}</span>
   <strong style={{color:scoreColor(latest.value)}}>{latest.value.toFixed(1)}</strong>
  </div>}
  {singlePointLabel&&<span role="status" title={singlePointLabel} style={{position:"absolute",top:0,right:6,maxWidth:"90%",fontSize:10,color:"var(--zg-text-meta,#a8bcd0)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{singlePointLabel}</span>}
 </div><div className="zg-composite-overlay-controls">{groups.map(group=><div className="zg-composite-overlay-group" role="group" aria-label={group.label} key={group.label}><span>{group.label}</span><div className="zg-composite-button-pair">{group.items.map(item=><button type="button" key={item.id} data-series={item.id} aria-pressed={selected.includes(item.id)} style={{color:selected.includes(item.id)?item.color:undefined}} onClick={()=>setSelected(prev=>prev.includes(item.id)?prev.filter(id=>id!==item.id):[...prev,item.id])}>{item.label}</button>)}</div></div>)}</div></>;
});

export default SummaryTrend;

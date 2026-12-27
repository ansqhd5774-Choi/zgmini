import {beginChartPointer,chartPointerMayLeave} from '../lib/chart-pointer-capture.mjs';
import {useDashboardMobileAxis} from '../hooks/use-dashboard-mobile-axis';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CircleAlert } from 'lucide-react';
import {fearGreedStateColor} from '../lib/fear-greed-state-color.mjs';
import {chartExtrema,clampedChartIndex} from '../lib/chart-extrema.mjs';
import {validChartRetention, inspectTimeAxisPoint, timeAxisInspectionRows} from '../lib/chart-time-axis-retention-r1.mjs';
import {placeSectorHeldTooltip} from '../lib/sector-tooltip-position.mjs';
import ChartExtremumPoint from '../components/chart-extremum-point';
import ChartInspectionObserver,{type ChartInspectionHandler} from '../components/chart-inspection-observer';
import {MarketHoverAxisDate,MarketHoverAxisTick} from '../components/market-hover-axis-date';
import {
  Area,
  AreaChart,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import {MarketChartAnimationContext} from './market-chart-animation-context';
import type {MarketFearGreedChartPoint,MarketFearGreedChartValidPoint,MarketObservedRange,MarketChartTimeAxis,MarketRetentionSegment} from './market-fear-greed-chart';

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!media) return;

    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener?.('change', sync);

    return () => media.removeEventListener?.('change', sync);
  }, []);

  return reduced;
}

export function MarketFearGreedChart({
  data,
  axisTicks,
  axisLabels,
  latestPoint,
  gapGuides = [],
  lineSegments,
  dashed = false,
  instanceKey,
  gradientId,
  formatTooltipLabel,
  emptyLabel = '이력 없음',
  compact = false,
  yAxisMax = 100,
  color = '#ff7076',
  showExtrema = false,
  showPrimaryLine = true,
  axisTickInterval = 0,
  marketScoreBands = false,
  observedRanges = [],
  timeAxis,
  retentionSegments,
  leftRenderPredecessor,
  calendarAxisInspection=false,
  showLatestPointTouchTooltip = false,
  showIsolatedPoints = false,
  hideLatestPointMarker = false,
  onInspectPoint,
  axisDateOnly=false,
  comparisonLines=[],
}: {
  data: MarketFearGreedChartPoint[];
  axisTicks: string[];
  axisLabels: ReadonlyMap<string, string>;
  latestPoint: MarketFearGreedChartValidPoint | null;
  gapGuides?: Array<{from:MarketFearGreedChartValidPoint;to:MarketFearGreedChartValidPoint}>;
  lineSegments?: Array<{from:MarketFearGreedChartValidPoint;to:MarketFearGreedChartValidPoint;dashed?:boolean}>;
  dashed?: boolean;
  instanceKey: string;
  gradientId: string;
  formatTooltipLabel: (value: string) => string;
  emptyLabel?: string;
  compact?: boolean;
  yAxisMax?: number;
  color?: string;
  showExtrema?: boolean;
  showPrimaryLine?: boolean;
  axisTickInterval?: 0 | 'preserveStartEnd';
  marketScoreBands?: boolean;
  observedRanges?: MarketObservedRange[];
  timeAxis?: MarketChartTimeAxis;
  retentionSegments?: MarketRetentionSegment[];
  leftRenderPredecessor?: MarketFearGreedChartValidPoint|null;
  calendarAxisInspection?: boolean;
  showLatestPointTouchTooltip?: boolean;
  showIsolatedPoints?: boolean;
  hideLatestPointMarker?: boolean;
  onInspectPoint?: ChartInspectionHandler;
  axisDateOnly?: boolean;
  comparisonLines?: readonly {id:string;color:string;values:ReadonlyMap<string,number|null>}[];
}) {
  const mobileAxisRight=useDashboardMobileAxis();
  const animate=useContext(MarketChartAnimationContext);
  const prefersReducedMotion = usePrefersReducedMotion();
  const [touchReleased, setTouchReleased] = useState(false);
  const [latestTouched, setLatestTouched] = useState(false);
  const touchOrigin=useRef<{x:number;y:number;dragged:boolean}|null>(null);
  const inspectionPointer=useRef<number|null>(null);
  const [heldTouch,setHeldTouch]=useState<{point:MarketFearGreedChartPoint;x:number;y:number}|null>(null);
  const touchInspecting=heldTouch!==null;
  const numericInspection=Boolean(timeAxis&&calendarAxisInspection);
  const canInspect=!timeAxis||numericInspection;
  const dateAxis=axisDateOnly&&canInspect&&!compact;
  const [numericMouseDate,setNumericMouseDate]=useState<string|null>(null);
  const acceptedRetention=useMemo(()=>validChartRetention(timeAxis?.domain,retentionSegments),[timeAxis,retentionSegments]);
  const inspectionRows=useMemo(()=>numericInspection?timeAxisInspectionRows(data):[],[numericInspection,data]);
  // Recharts retains its raw touch tooltip state after touchend. Only a real
  // mouse movement may re-enable hover after a held touch is released.
  const [mouseHover,setMouseHover]=useState(false);
  const hoverAxisProps=numericInspection?{heldDate:heldTouch?.point.date??(!touchReleased&&mouseHover?numericMouseDate:null),suppressHover:true,numericAxis:true}:{heldDate:heldTouch?.point.date??null,suppressHover:touchReleased||!mouseHover};
  // Use the same categorical-slot mapping as the embedded multi-market chart.
  // A rect in SVG defs has no rendered CSS box. Use its SVG coordinates
  // relative to the real surface, with the same margin fallback as sector.
  const inspectPoint=(clientX:number,element:HTMLDivElement)=>{
    if(!canInspect)return null;
    const surface=element.querySelector<SVGSVGElement>('.recharts-surface');
    const bounds=surface?.getBoundingClientRect();
    if(!surface||!bounds||bounds.width<=0)return null;
    const clip=surface.querySelector('defs clipPath rect');
    const scale=bounds.width/(surface.viewBox.baseVal.width||bounds.width);
    const left=clip?Number(clip.getAttribute('x'))*scale:(mobileAxisRight?8:28);
    const width=clip?Number(clip.getAttribute('width'))*scale:bounds.width-left-(mobileAxisRight?34:14);
    if(numericInspection&&timeAxis)return inspectTimeAxisPoint(inspectionRows,timeAxis.domain,acceptedRetention,clientX,bounds.left+left,width) as MarketFearGreedChartPoint|null;
    const index=clampedChartIndex(clientX,bounds.left+left,width,data.length);
    return index===null?null:data[index];
  };
  const inspectTouch=(clientX:number,clientY:number,element:HTMLDivElement)=>{
    if(!onInspectPoint||!canInspect)return;
    const point=inspectPoint(clientX,element);
    if(!point){setHeldTouch(null);onInspectPoint(null);return;}
    const box=element.getBoundingClientRect();
    const position=placeSectorHeldTooltip({pointerX:clientX-box.left,pointerY:clientY-box.top,plotWidth:box.width,plotHeight:box.height,tooltipWidth:112,tooltipHeight:56});
    setHeldTouch({point,...position});
    onInspectPoint({date:point.date,score:point.score});
  };
  const releaseInspection=()=>{
    if(inspectionPointer.current===null)return;
    inspectionPointer.current=null;
    setHeldTouch(null);
    if(dateAxis){setTouchReleased(true);setMouseHover(false);}else{setTouchReleased(true);setMouseHover(false);}
    setNumericMouseDate(null);
    onInspectPoint?.(null);
  };
  useEffect(()=>{
    if(!onInspectPoint)return;
    const release=()=>{
      if(!touchOrigin.current&&inspectionPointer.current===null)return;
      inspectionPointer.current=null;setHeldTouch(null);
      touchOrigin.current=null;setTouchReleased(true);setLatestTouched(false);if(dateAxis)setMouseHover(false);onInspectPoint(null);
    };
    window.addEventListener("touchend",release,dateAxis);
    window.addEventListener("touchcancel",release,dateAxis);
    return ()=>{window.removeEventListener("touchend",release,dateAxis);window.removeEventListener("touchcancel",release,dateAxis);};
  },[onInspectPoint,dateAxis]);
  const extrema=compact||!showExtrema?[]:chartExtrema(data.map(p=>({date:/^\d{8}$/.test(p.date)?`${p.date.slice(0,4)}-${p.date.slice(4,6)}-${p.date.slice(6,8)}`:p.date.slice(0,10),value:p.score})));
  const rangeByDate=new Map(observedRanges.map(row=>[row.date,row]));
  const chartX=(date:string)=>timeAxis?Date.parse(date):date;
  // Only the Area geometry receives the original offscreen predecessor.
  // Keep tooltip inspection, extrema and latest marker on the in-window data.
  const predecessorAt=Date.parse(leftRenderPredecessor?.date??'');
  const firstAt=Date.parse(data[0]?.date??'');
  const renderData=timeAxis&&leftRenderPredecessor&&Number.isFinite(predecessorAt)&&
    Number.isFinite(leftRenderPredecessor.score)&&leftRenderPredecessor.score>=0&&leftRenderPredecessor.score<=100&&
    predecessorAt<timeAxis.domain[0]&&firstAt>timeAxis.domain[0]&&typeof data[0]?.score==='number'
    ?[leftRenderPredecessor,...data]:data;
  const baseChartData=timeAxis?renderData.map(point=>({...point,chartTime:Date.parse(point.date)})):data;
  const chartData=comparisonLines.length?baseChartData.map(point=>({...point,...Object.fromEntries(comparisonLines.map(line=>[line.id,line.values.get(point.date.slice(0,10))??null]))})):baseChartData;

  if (!acceptedRetention.length&&(data.length === 0 || (!compact && !showIsolatedPoints && data.length === 1))) {
    return <div className="cnn-chart-empty"><CircleAlert size={18}/><span>{emptyLabel}</span></div>;
  }

  return <div
    className="cnn-history-chart-hitbox"
    style={onInspectPoint&&canInspect?{position:showLatestPointTouchTooltip?'relative':undefined,touchAction:'none'}:showLatestPointTouchTooltip?{position:'relative'}:undefined}
    onMouseDown={event=>event.preventDefault()}
    onMouseLeave={onInspectPoint||numericInspection?()=>{if(chartPointerMayLeave(inspectionPointer)){if(dateAxis)setMouseHover(false);if(numericInspection)setNumericMouseDate(null);onInspectPoint?.(null);}}:undefined}
    onPointerLeave={()=>{if(chartPointerMayLeave(inspectionPointer)){setMouseHover(false);setNumericMouseDate(null);onInspectPoint?.(null);}}}
    onPointerDownCapture={onInspectPoint&&canInspect?event=>{
      if(!beginChartPointer(inspectionPointer,event))return;
      if(dateAxis)setMouseHover(false);
      setTouchReleased(false);
      if(numericInspection)setNumericMouseDate(null);
      setLatestTouched(false);
      inspectTouch(event.clientX,event.clientY,event.currentTarget);
    }:undefined}
    onPointerMoveCapture={onInspectPoint&&canInspect?event=>{
      if(inspectionPointer.current===event.pointerId)inspectTouch(event.clientX,event.clientY,event.currentTarget);
    }:undefined}
    onPointerUpCapture={onInspectPoint?event=>{if(inspectionPointer.current===event.pointerId)releaseInspection();}:undefined}
    onPointerCancelCapture={onInspectPoint?event=>{if(inspectionPointer.current===event.pointerId)releaseInspection();}:undefined}
    onLostPointerCapture={onInspectPoint?event=>{if(inspectionPointer.current===event.pointerId)releaseInspection();}:undefined}
    onTouchStart={event => {
      const touch=event.touches[0];
      touchOrigin.current=touch?{x:touch.clientX,y:touch.clientY,dragged:false}:null;
      setTouchReleased(false);if(dateAxis)setMouseHover(false);if(numericInspection)setNumericMouseDate(null);if(showLatestPointTouchTooltip)setLatestTouched(false);
    }}
    onTouchMove={event=>{
      const touch=event.touches[0],origin=touchOrigin.current;
      if(touch&&origin&&Math.hypot(touch.clientX-origin.x,touch.clientY-origin.y)>8)origin.dragged=true;
    }}
    onTouchEnd={event => {
      setTouchReleased(true);
      if(dateAxis)setMouseHover(false);
      releaseInspection();
      onInspectPoint?.(null);
      const origin=touchOrigin.current;
      touchOrigin.current=null;
      if(origin?.dragged){setLatestTouched(false);return;}
      if(!showLatestPointTouchTooltip||!latestPoint)return;
      const touch=event.changedTouches[0];
      const marker=event.currentTarget.querySelector('.cnn-latest-point circle, circle.cnn-latest-point');
      if(!touch||!marker)return;
      const rect=marker.getBoundingClientRect();
      const centerX=rect.left+rect.width/2,centerY=rect.top+rect.height/2;
      // Only a genuine tap on the stored latest dot shows this detail.
      // Other data points and unrelated market charts remain unchanged.
      setLatestTouched(Math.hypot(touch.clientX-centerX,touch.clientY-centerY)<=24);
    }}
    onTouchCancel={() => {releaseInspection();touchOrigin.current=null;setTouchReleased(true);if(dateAxis)setMouseHover(false);setLatestTouched(false);onInspectPoint?.(null);}}
    onPointerMove={event => {
      if(event.pointerType!=='mouse')return;
      if(dateAxis||numericInspection){
        const source=(event.nativeEvent as PointerEvent&{sourceCapabilities?:{firesTouchEvents?:boolean}}).sourceCapabilities;
        if(source?.firesTouchEvents||inspectionPointer.current!==null||touchOrigin.current)return;
        setMouseHover(true);
      }
      if(numericInspection){
        const point=inspectPoint(event.clientX,event.currentTarget);
        setNumericMouseDate(point?.date??null);
        onInspectPoint?.(point?{date:point.date,score:point.score}:null);
      }
      setTouchReleased(false);
    }}
  >
    {heldTouch&&!dateAxis&&<div className="cnn-history-tooltip" role="status" style={{position:'absolute',left:heldTouch.x,top:heldTouch.y,zIndex:3,pointerEvents:'none'}}>
      <span>{formatTooltipLabel(heldTouch.point.date)}</span>
      <strong style={{color:fearGreedStateColor(heldTouch.point.score===null?'확인 불가':heldTouch.point.score<45?'공포':heldTouch.point.score<=55?'중립':'탐욕')}}>{heldTouch.point.score===null?'—':heldTouch.point.score.toFixed(1)}</strong>
    </div>}
    <ResponsiveContainer width="100%" height="100%" initialDimension={{width:1,height:1}}>
    <AreaChart data={chartData} accessibilityLayer={false} tabIndex={-1} margin={compact ? {top:6,right:6,left:6,bottom:6} : mobileAxisRight ? {top:10,right:6,left:8,bottom:0} : { top: 6, right: 14, left: 0, bottom: 4 }}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity=".6"/>
          <stop offset="100%" stopColor={color} stopOpacity="0"/>
        </linearGradient>
      </defs>
      <XAxis
        hide={compact}
        dataKey={timeAxis?"chartTime":"date"}
        type={timeAxis?"number":"category"}
        scale={timeAxis?"time":"auto"}
        domain={timeAxis?.domain}
        allowDataOverflow={Boolean(timeAxis)}
        ticks={timeAxis?.ticks??axisTicks}
        interval={axisTickInterval}
        axisLine={false}
        tickLine={false}
        tickMargin={5}
        tickFormatter={(value) => timeAxis?timeAxis.labels.get(Number(value))??'':axisLabels.get(String(value))??''}
        tick={dateAxis?<MarketHoverAxisTick {...hoverAxisProps} formatTick={value=>timeAxis?timeAxis.labels.get(Number(value))??'':axisLabels.get(value)??''}/>: { fill: 'var(--zg-text-meta,#a8bcd0)', fontSize: 9 }}
      />
      {compact ? <YAxis orientation={mobileAxisRight?"right":"left"}
        hide
        domain={[0, yAxisMax]}
        ticks={[0, 25, 50, 75, 100]}
        allowDataOverflow
        axisLine={false}
        tickLine={false}
        width={28}
        tick={{ fill: 'var(--zg-text-meta,#a8bcd0)', fontSize: 9 }}
      /> : <YAxis orientation={mobileAxisRight?"right":"left"}
        hide={false}
        domain={[0, 100]}
        ticks={[0, 25, 50, 75, 100]}
        axisLine={false}
        tickLine={false}
        width={28}
        tick={{ fill: 'var(--zg-text-meta,#a8bcd0)', fontSize: 9 }}
      />}
      {marketScoreBands?<>
        <ReferenceArea y1={0} y2={25} fill="#ef4444" fillOpacity={0.055} ifOverflow="hidden"/>
        <ReferenceArea y1={25} y2={40} fill="#f59e0b" fillOpacity={0.04} ifOverflow="hidden"/>
        <ReferenceArea y1={40} y2={60} fill="#94a3b8" fillOpacity={0.04} ifOverflow="hidden"/>
        <ReferenceArea y1={60} y2={75} fill="#22c55e" fillOpacity={0.04} ifOverflow="hidden"/>
        <ReferenceArea y1={75} y2={100} fill="#10b981" fillOpacity={0.045} ifOverflow="hidden"/>
        <ReferenceLine y={25} stroke="rgba(239,68,68,.45)" strokeDasharray="3 5" strokeWidth={1}/>
        <ReferenceLine y={40} stroke="rgba(245,158,11,.7)" strokeDasharray="3 5" strokeWidth={1}/>
        <ReferenceLine y={60} stroke="rgba(148,163,184,.7)" strokeDasharray="3 5" strokeWidth={1}/>
        <ReferenceLine y={75} stroke="rgba(34,197,94,.45)" strokeDasharray="3 5" strokeWidth={1}/>
      </>:<>
        <ReferenceArea y1={0} y2={25} fill="#8f1f2f" fillOpacity={0.055} ifOverflow="hidden"/>
        <ReferenceArea y1={25} y2={45} fill="#f2555a" fillOpacity={0.035} ifOverflow="hidden"/>
        <ReferenceArea y1={45} y2={55} fill="#9aa8b6" fillOpacity={0.045} ifOverflow="hidden"/>
        <ReferenceArea y1={55} y2={75} fill="#58c88a" fillOpacity={0.03} ifOverflow="hidden"/>
        <ReferenceArea y1={75} y2={100} fill="#15865e" fillOpacity={0.04} ifOverflow="hidden"/>
        <ReferenceLine y={25} stroke="rgba(255,98,107,.40)" strokeDasharray="3 5" strokeWidth={1}/>
        <ReferenceLine y={45} stroke="rgba(240,163,74,.80)" strokeDasharray="3 5" strokeWidth={1}/>
        <ReferenceLine y={55} stroke="rgba(168,188,208,.80)" strokeDasharray="3 5" strokeWidth={1}/>
        <ReferenceLine y={75} stroke="rgba(35,201,143,.40)" strokeDasharray="3 5" strokeWidth={1}/>
      </>}
      {heldTouch&&<ReferenceLine x={chartX(heldTouch.point.date)} stroke="var(--zg-chart-crosshair,#aab2bc)" strokeDasharray="3 4" ifOverflow="hidden"/>}
      {heldTouch&&typeof heldTouch.point.score==='number'&&<ReferenceDot x={chartX(heldTouch.point.date)} y={heldTouch.point.score} r={3.5} fill={color} stroke="none" ifOverflow="hidden"/>}
      {latestPoint ? <ReferenceDot
        key={`latest-${instanceKey}-${latestPoint.date}-${latestPoint.score}`}
        className="cnn-latest-point"
        x={chartX(latestPoint.date)}
        y={latestPoint.score}
        r={compact ? 3 : 4.4}
        fill={hideLatestPointMarker ? "transparent" : color}
        stroke={hideLatestPointMarker ? "none" : "#fff7f7"}
        strokeWidth={hideLatestPointMarker ? 0 : 2}
        ifOverflow="visible"
      /> : null}
      <Tooltip
        active={touchReleased||touchInspecting||(dateAxis&&!mouseHover) ? false : undefined}
        isAnimationActive="auto"
        cursor={{ stroke: 'var(--zg-chart-crosshair,#aab2bc)', strokeDasharray: '3 4' }}
        content={({ active, payload: tooltipPayload, label: tooltipLabel }) => {
          if (touchReleased || touchInspecting || (dateAxis&&!mouseHover) || (numericInspection&&!numericMouseDate) || !active || !tooltipPayload?.length) return onInspectPoint&&!numericInspection&&!touchInspecting?<ChartInspectionObserver date={null} onInspectPoint={onInspectPoint}/>:null;
          const rawTooltipValue = (comparisonLines.length?tooltipPayload.find(item=>item.dataKey==='score'):tooltipPayload[0])?.value;
          const tooltipValue = typeof rawTooltipValue === 'number' && Number.isFinite(rawTooltipValue)
            ? rawTooltipValue
            : null;
          const sourceLabel=timeAxis&&typeof tooltipPayload[0]?.payload?.date==='string'
            ? tooltipPayload[0].payload.date : String(tooltipLabel);
          if(numericInspection&&sourceLabel!==numericMouseDate)return null;
          const observedRange=rangeByDate.get(sourceLabel);
          return <>
            {!numericInspection&&onInspectPoint&&!touchInspecting&&<ChartInspectionObserver date={sourceLabel} score={tooltipValue} onInspectPoint={onInspectPoint}/>}
            {!dateAxis&&<div className="cnn-history-tooltip">
            <span>{formatTooltipLabel(sourceLabel)}</span>
            <strong style={{color:marketScoreBands?(tooltipValue===null?'#94a3b8':tooltipValue<25?'#ef4444':tooltipValue<40?'#f59e0b':tooltipValue<60?'#94a3b8':tooltipValue<75?'#22c55e':'#10b981'):fearGreedStateColor(tooltipValue===null?'확인 불가':tooltipValue<45?'공포':tooltipValue<=55?'중립':'탐욕')}}>{tooltipValue === null ? '—' : tooltipValue.toFixed(1)}</strong>
            {observedRange&&<small>실제 수집 최저 {observedRange.low.toFixed(1)} · 최고 {observedRange.high.toFixed(1)}</small>}
          </div>}</>;
        }}
      />
      {dateAxis&&<MarketHoverAxisDate {...hoverAxisProps}/>}
      {comparisonLines.map(line=><Area key={line.id} className={`cnn-comparison-${line.id}`} type="monotone" dataKey={line.id} stroke={line.color} fill="none" strokeWidth={2.2} dot={false} connectNulls={false} activeDot={false} isAnimationActive={false}/>)}
      {showPrimaryLine&&<Area
        type="monotone"
        dataKey="score"
        stroke={lineSegments ? 'none' : color}
        strokeDasharray={dashed ? '5 5' : undefined}
        fill={comparisonLines.length?'none':`url(#${gradientId})`}
        strokeWidth={2.2}
        dot={false}
        connectNulls={false}
        activeDot={hideLatestPointMarker || (dateAxis&&(!mouseHover||touchReleased||touchInspecting)) ? false : { r: 3.5, strokeWidth: 0, fill: color }}
        isAnimationActive={animate && !compact && !prefersReducedMotion}
        animationBegin={120}
        animationDuration={950}
        animationEasing="ease-out"
      />}
      {showIsolatedPoints&&data.map((point,index)=>typeof point.score==='number'&&point.date!==latestPoint?.date&&typeof data[index-1]?.score!=='number'&&typeof data[index+1]?.score!=='number'?<ReferenceDot key={`isolated-${point.date}`} x={chartX(point.date)} y={point.score} r={2.5} fill={color} stroke="none" ifOverflow="visible"/>:null)}
      {observedRanges.filter(row=>row.high>row.low).map(row=><ReferenceLine
        key={`cnn-observed-range-${instanceKey}-${row.date}`}
        segment={[{x:chartX(row.date),y:row.low},{x:chartX(row.date),y:row.high}]}
        stroke={color} strokeWidth={1.6} strokeOpacity={.76} ifOverflow="hidden"
      />)}
      {lineSegments?.map((segment,i)=><ReferenceLine key={`segment-${instanceKey}-${i}-${segment.to.date}`}
        segment={[{x:chartX(segment.from.date),y:segment.from.score},{x:chartX(segment.to.date),y:segment.to.score}]}
        stroke={color} strokeWidth={2.2} strokeDasharray={segment.dashed ? '5 5' : undefined}
        ifOverflow="hidden"/>)}
      {acceptedRetention.map((segment,i)=><ReferenceLine key={`retention-${instanceKey}-${i}-${segment.to.date}`}
        segment={[{x:chartX(segment.from.date),y:segment.from.score},{x:chartX(segment.to.date),y:segment.to.score}]}
        stroke={color} strokeWidth={2.2} strokeDasharray={segment.kind==='VERIFIED_HOLD'?undefined:'4 5'}
        strokeOpacity={segment.kind==='VERIFIED_HOLD'?1:0.65} ifOverflow="hidden"/>)}
      {gapGuides.map(guide=><ReferenceLine key={`missing-guide-${guide.from.date}-${guide.to.date}`} segment={[{x:chartX(guide.from.date),y:guide.from.score},{x:chartX(guide.to.date),y:guide.to.score}]} stroke={color} strokeWidth={1.6} strokeDasharray="4 5" strokeOpacity={0.65} ifOverflow="hidden"/>)}
      {extrema.map(point=><ReferenceDot key={'extreme-'+point.kind} x={chartX(data[point.index].date)} y={point.value} ifOverflow="visible" shape={<ChartExtremumPoint point={point} peerIndex={extrema.find(p=>p.kind!==point.kind)?.index} samples={data.map(p=>({x:chartX(p.date),value:p.score}))} count={data.length} color={color}/>}/>)}
    </AreaChart>
    </ResponsiveContainer>
    {!dateAxis&&showLatestPointTouchTooltip&&latestTouched&&latestPoint&&
      <div data-testid="w04-r54-latest-touch-tooltip" role="status"
        className="cnn-history-tooltip"
        style={{position:'absolute',right:10,bottom:10,zIndex:3,pointerEvents:'none'}}>
        <span>{formatTooltipLabel(latestPoint.date)}</span>
        <strong>{latestPoint.score.toFixed(1)}</strong>
      </div>}
  </div>;
}

export default MarketFearGreedChart;

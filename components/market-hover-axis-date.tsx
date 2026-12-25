"use client";
import {Text,useActiveTooltipCoordinate,useActiveTooltipLabel,useIsTooltipActive,usePlotArea,useChartWidth,useXAxisScale} from 'recharts';
import {cnnUsMultiDayTooltipDate} from '../lib/cnn-tooltip-calendar-date-r1.mjs';
import {hoverAxisDatePlacement,overlapsHoverAxisDate} from '../lib/market-hover-axis-layout.mjs';

type HoverProps={heldDate?:string|null;suppressHover?:boolean;numericAxis?:boolean};
function useHoverDate({heldDate,suppressHover,numericAxis}:HoverProps){
 const active=useIsTooltipActive();
 const label=useActiveTooltipLabel();
 const coordinate=useActiveTooltipCoordinate();
 const plot=usePlotArea();
 const width=useChartWidth();
 const scale=useXAxisScale(0);
 const sourceDate=heldDate??(!suppressHover&&active&&typeof label==='string'?label:null);
 const raw=typeof sourceDate==='string'&&/^\d{8}$/.test(sourceDate)?`${sourceDate.slice(0,4)}-${sourceDate.slice(4,6)}-${sourceDate.slice(6,8)}`:sourceDate;
 const date=cnnUsMultiDayTooltipDate(raw);
 const x=heldDate?scale?.(numericAxis?Date.parse(heldDate):heldDate):coordinate?.x;
 const placement=raw&&plot?hoverAxisDatePlacement(x,width,date):null;
 return placement&&plot?{date,placement,y:plot.y+plot.height+5}:null;
}
export function MarketHoverAxisDate(props:HoverProps){
 const hover=useHoverDate(props);
 if(!hover)return null;
 return <g data-testid="market-hover-axis-date" data-hover-date={hover.date} pointerEvents="none">
  <Text x={hover.placement.x} y={hover.y} textAnchor="middle" verticalAnchor="start" fill="var(--zg-text,#F4F7FB)" fontSize={9} fontWeight={600}>{hover.date}</Text>
 </g>;
}
export function MarketHoverAxisTick({formatTick,x,y,payload,fontSize=9,fill="var(--zg-text-meta,#a8bcd0)",...hoverProps}:HoverProps&{formatTick:(value:string)=>string;x?:number;y?:number;fontSize?:number;fill?:string;payload?:{value?:string|number}}){
 const hover=useHoverDate(hoverProps);
 if(typeof x!=='number'||typeof y!=='number'||!payload)return null;
 const text=formatTick(String(payload.value));
 const hidden=overlapsHoverAxisDate(x,text,hover?.placement);
 return <Text className="recharts-cartesian-axis-tick-value" x={x} y={y} textAnchor="middle" verticalAnchor="start" fill={fill} fontSize={fontSize} visibility={hidden?'hidden':undefined}>{text}</Text>;
}

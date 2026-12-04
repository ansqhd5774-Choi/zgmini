"use client";
import {useEffect} from 'react';
export type ChartInspectionPoint={date:string;score?:number|null};
export type ChartInspectionHandler=(point:ChartInspectionPoint|null)=>void;
// Notify after commit, not during Recharts Tooltip rendering.
export default function ChartInspectionObserver({date,score,onInspectPoint}:{
 date:string|null;score?:number|null;onInspectPoint?:ChartInspectionHandler
}){
 useEffect(()=>{onInspectPoint?.(date===null?null:{date,score});},[date,score,onInspectPoint]);
 return null;
}

// The inspection stream only subscribes the market selector, never the chart
// parent. Pointer movement must not recreate chart data or interrupt gestures.
export function createChartInspectionStore(){
 let point:ChartInspectionPoint|null=null;
 const listeners=new Set<()=>void>();
 return {
  getSnapshot:()=>point,
  getServerSnapshot:()=>null,
  subscribe(listener:()=>void){listeners.add(listener);return ()=>{listeners.delete(listener);};},
  publish(next:ChartInspectionPoint|null){
   if(point===next||(point&&next&&point.date===next.date&&point.score===next.score))return;
   point=next;listeners.forEach(listener=>listener());
  },
 };
}
export type ChartInspectionStore=ReturnType<typeof createChartInspectionStore>;

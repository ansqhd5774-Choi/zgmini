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

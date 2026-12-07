'use client';
import {useEffect,useState} from 'react';
import {calendarDay} from '../lib/chart-time-window-r1.mjs';
// Display clock only. No network or producer work; one midnight timeout.
export function useChartCalendarDay(enabled=true){
 const [day,setDay]=useState<string|null>(null);
 useEffect(()=>{
  if(!enabled)return;
  let alive=true,timer:ReturnType<typeof setTimeout>|undefined;
  const sync=()=>{
   if(!alive)return;
   const now=Date.now();setDay(calendarDay(now,'Asia/Seoul'));
   if(timer!==undefined)clearTimeout(timer);
   timer=setTimeout(sync,86400000-(now+9*3600000)%86400000+50);
  };
  queueMicrotask(sync);
  const visible=()=>{if(document.visibilityState==='visible')sync();};
  document.addEventListener('visibilitychange',visible);
  return ()=>{alive=false;if(timer!==undefined)clearTimeout(timer);document.removeEventListener('visibilitychange',visible);};
 },[enabled]);
 return day;
}

"use client";
import {useEffect,useState} from 'react';
type RotationPoint={date:string;score:number|null;status:'READY'|'INSUFFICIENT_HISTORY'};
export function useSectorRotationR2(enabled:boolean){
 const [rows,setRows]=useState<RotationPoint[]|null>(null);
 useEffect(()=>{
  if(!enabled)return;
  const controller=new AbortController();
  fetch('/api/sector-rotation',{cache:'no-store',signal:controller.signal}).then(async response=>{
   if(!response.ok)return;
   const body=await response.json();
   if(body.version==='SECTOR-ROTATION-R2-ACTIVITY-7-85-15'&&body.status==='READY'&&Array.isArray(body.history)&&body.history.length&&!controller.signal.aborted)setRows(body.history);
  }).catch(()=>{});
  return ()=>controller.abort();
 },[enabled]);
 return enabled?rows:null;
}

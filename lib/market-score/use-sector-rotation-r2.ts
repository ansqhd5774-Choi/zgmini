"use client";
import {useEffect,useState} from 'react';
type RotationPoint={date:string;score:number|null;status:'READY'|'INSUFFICIENT_HISTORY'};
function validPoint(value:unknown):value is RotationPoint{
 if(!value||typeof value!=='object')return false;
 const p=value as Record<string,unknown>;
 return typeof p.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(p.date)&&(p.status==='READY'?typeof p.score==='number'&&Number.isFinite(p.score)&&p.score>=0&&p.score<=100:p.status==='INSUFFICIENT_HISTORY'&&p.score===null);
}
export function useSectorRotationR2(enabled:boolean){
 const [rows,setRows]=useState<RotationPoint[]|null>(null);
 useEffect(()=>{
  if(!enabled)return;
  const controller=new AbortController();
  fetch('/api/sector-rotation',{cache:'no-store',signal:controller.signal}).then(async response=>{
   if(!response.ok)return;
   const value:unknown=await response.json();
   if(!value||typeof value!=='object')return;
   const body=value as Record<string,unknown>;
   if(body.version==='SECTOR-ROTATION-R2-ACTIVITY-7-85-15'&&body.status==='READY'&&Array.isArray(body.history)&&body.history.length&&body.history.every(validPoint)&&!controller.signal.aborted)setRows(body.history);
  }).catch(()=>{});
  return ()=>controller.abort();
 },[enabled]);
 return enabled?rows:null;
}

// #2028 calendar-only display projection for already verified score series.
// Source validation and effective coverage are supplied by the domain adapter.
import {dayMs,buildWindow,prepareSeries,projectWindow,periodDelta} from './chart-time-window-r1.mjs';
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100;
const date=t=>new Date(t).toISOString().slice(0,10);
/** @param {{key:string,rows:any[],displayDay:string,period?:string,state?:string,guides?:(points:{date:string,score:number|null}[])=>any[]}} input */
export function calendarScoreDisplayWindow({key,rows,displayDay,period='1Y',state='UNKNOWN',guides}){
 const window=buildWindow({asOf:displayDay,period});
 if(!window)return null;
 const series=prepareSeries({key,rows:rows.map(p=>({...p,seriesKey:key}))});
 if(!series.valid)return null;
 const projection=projectWindow(series,window,state),tail=projection.tail,last=projection.lastValid;
 if(!projection.domain||!last)return null;
 const observed=projection.observed.map(p=>({date:p.date,score:p.score}));
 const latestPoint=last.at>=window.start?{date:last.date,score:last.score}:null;
 const tickCount=period==='1Y'||period==='6M'?7:5;
 const ticks=[...new Set(Array.from({length:tickCount},(_,i)=>i===tickCount-1?window.end:Math.floor((window.start+(window.end-window.start)*i/(tickCount-1))/86400000)*86400000))];
 /** @type {[number,number]} */
 const domainRange=[window.start,window.end];
 const timeAxis={domain:domainRange,ticks,labels:new Map(ticks.map(t=>[t,date(t).slice(5,7)]))};
 const retentionSegments=tail?[{from:{date:date(tail.from),score:tail.score},to:{date:date(tail.to),score:tail.score},sourceAt:tail.sourceAt,kind:tail.kind}]:[];
 // A verified predecessor may cover the left edge without becoming a new observation.
 const boundary=projection.boundary,first=projection.observed[0];
 if(boundary&&first&&valid(first.score)){
  const predecessor=series.points.find(p=>p.at===boundary.sourceAt);
  const end=Math.min(predecessor?.holdUntil??boundary.at,first.at,window.end);
  if(end>boundary.at)retentionSegments.push({from:{date:date(boundary.at),score:boundary.score},to:{date:date(end),score:boundary.score},sourceAt:boundary.sourceAt,kind:boundary.kind});
 }
 const periods={week:periodDelta(series,window,state,'1W'),month:periodDelta(series,window,state,'1M'),threeMonth:periodDelta(series,window,state,'3M'),sixMonth:periodDelta(series,window,state,'6M'),year:periodDelta(series,window,state,'1Y')};
 const x=t=>6+(t-window.start)/(window.end-window.start)*208,y=v=>57-v*.54;
 const coord=(t,v)=>`${x(t).toFixed(3)},${y(v).toFixed(3)}`;
 let path='',previous=false;
 for(const p of observed){if(!valid(p.score)){previous=false;continue;}path+=(previous?'L':'M')+coord(dayMs(p.date),p.score);previous=true;}
 const gapPath=(guides?.(observed)??[]).map(g=>'M'+coord(dayMs(g.from.date),g.from.score)+'L'+coord(dayMs(g.to.date),g.to.score)).join('');
 const retainedPath=tail?'M'+coord(tail.from,tail.score)+'L'+coord(tail.to,tail.score):'';
 return {points:observed,periods,timeAxis,retentionSegments,latestPoint,mini:{path:observed.filter(p=>valid(p.score)).length>=2?path:'',gapPath,retainedPath,retainedDashed:tail?.kind!=='VERIFIED_HOLD'},status:projection.status};
}

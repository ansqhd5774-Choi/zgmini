// #2028 consumption pilot. Display-only geometry, no new observations.
import {verifiedConsumptionGapDisplay,verifiedEconomicConsumptionChart,consumptionGapGuides} from './economic-consumption-stored-display-r4.mjs';
import {dayMs,buildWindow,prepareSeries,projectWindow,periodDelta} from './chart-time-window-r1.mjs';
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100;
const date=t=>new Date(t).toISOString().slice(0,10);
const key='CONSUMPTION_R5:CURRENT_VINTAGE_ONLY';
/** @param {any} domain @param {string|null|undefined} asOf @param {string|null|undefined} [displayDay] @param {string} [period] @param {boolean} [failed] */
export function consumptionAcceptedDisplayWindow(domain,asOf,displayDay=asOf,period='1Y',failed=false){
 const gap=verifiedConsumptionGapDisplay(domain,asOf),accepted=gap?.lastAccepted;
 if(!accepted||dayMs(displayDay)===null||displayDay<asOf)return null;
 const points=verifiedEconomicConsumptionChart(domain,asOf,null);
 const current=points.findLast(p=>valid(p.score));
 if(current?.date!==accepted.date)return null;
 const window=buildWindow({asOf:displayDay,period});
 if(!window)return null;
 const series=prepareSeries({key,rows:points.map(p=>({...p,seriesKey:key}))});
 if(!series.valid)return null;
 const state=failed||displayDay!==asOf?'UNKNOWN':'OFFICIAL_GAP';
 const projection=projectWindow(series,window,state),tail=projection.tail;
 if(!projection.domain||!tail)return null;
 const observed=projection.observed.map(p=>({date:p.date,score:p.score}));
 const last=projection.lastValid;
 const latestPoint=last&&last.at>=window.start?{date:last.date,score:last.score}:null;
 const tickCount=period==='1Y'||period==='6M'?7:5;
 const ticks=[...new Set(Array.from({length:tickCount},(_,i)=>i===tickCount-1?window.end:Math.floor((window.start+(window.end-window.start)*i/(tickCount-1))/86400000)*86400000))];
 /** @type {[number,number]} */
 const domainRange=[window.start,window.end];
 const timeAxis={domain:domainRange,ticks,labels:new Map(ticks.map(t=>[t,date(t).slice(5,7)]))};
 const retentionSegments=[{from:{date:date(tail.from),score:tail.score},to:{date:date(tail.to),score:tail.score},sourceAt:tail.sourceAt,kind:tail.kind}];
 const periods={week:periodDelta(series,window,state,'1W'),month:periodDelta(series,window,state,'1M'),threeMonth:periodDelta(series,window,state,'3M'),sixMonth:periodDelta(series,window,state,'6M'),year:periodDelta(series,window,state,'1Y')};
 const x=t=>6+(t-window.start)/(window.end-window.start)*208,y=v=>57-v*.54;
 const coord=(t,v)=>`${x(t).toFixed(3)},${y(v).toFixed(3)}`;
 let path='',previous=false;
 for(const p of observed){if(!valid(p.score)){previous=false;continue;}path+=(previous?'L':'M')+coord(dayMs(p.date),p.score);previous=true;}
 const gapPath=consumptionGapGuides(observed).map(g=>'M'+coord(dayMs(g.from.date),g.from.score)+'L'+coord(dayMs(g.to.date),g.to.score)).join('');
 const retainedPath='M'+coord(tail.from,tail.score)+'L'+coord(tail.to,tail.score);
 return {points:observed,periods,timeAxis,retentionSegments,latestPoint,mini:{path:observed.filter(p=>valid(p.score)).length>=2?path:'',gapPath,retainedPath},status:projection.status};
}

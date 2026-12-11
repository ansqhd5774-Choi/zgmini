// #2028 verified official-gap adapter. Do not splice accepted headline into current vintage.
import {verifiedConsumptionBackcast,verifiedConsumptionGapDisplay,verifiedEconomicConsumptionChart,verifiedEconomicConsumptionScore,isEconomicConsumptionChartCurrent,consumptionGapGuides} from './economic-consumption-stored-display-r4.mjs';
import {dayMs,buildWindow} from './chart-time-window-r1.mjs';
import {calendarScoreDisplayWindow} from './calendar-score-display-window-r1.mjs';
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100;
/** @param {any} domain @param {string|null|undefined} asOf @param {string|null|undefined} [displayDay] @param {string} [period] @param {boolean} [failed] */
export function consumptionAcceptedDisplayWindow(domain,asOf,displayDay=asOf,period='1Y',failed=false){
 const gap=verifiedConsumptionGapDisplay(domain,asOf),accepted=gap?.lastAccepted;
 if(!accepted||dayMs(displayDay)===null||displayDay<asOf)return null;
 const points=verifiedEconomicConsumptionChart(domain,asOf,null);
 // The accepted headline is a separate evaluation. Do not require its date to
 // equal the latest valid point in the current-vintage trend, and never splice
 // the accepted score into that trend. The calendar window is projected only
 // from the independently validated current-vintage points below.
 const state=failed?'UNKNOWN':'OFFICIAL_GAP';
 return calendarScoreDisplayWindow({key:'CONSUMPTION_R5:CURRENT_VINTAGE_ONLY',rows:points,displayDay,period,state,guides:consumptionGapGuides});
}

// #2028 READY display-only calendar projection. Preserve the verified R5
// current-vintage score/history contract and never synthesize observations.
export function consumptionReadyDisplayWindow(domain,asOf,displayDay=asOf,period='1Y',failed=false){
 if(dayMs(asOf)===null||dayMs(displayDay)===null||displayDay<asOf)return null;
 const score=verifiedEconomicConsumptionScore(domain,asOf);
 if(!valid(score))return null;
 const points=verifiedEconomicConsumptionChart(domain,asOf,score);
 if(!isEconomicConsumptionChartCurrent(points,domain,asOf,score))return null;
 const daily=domain.historyMode==='STORED_DAILY_R65';
 const state=failed?'SOURCE_FAILED':'UNKNOWN';
 const actual=calendarScoreDisplayWindow({key:domain.methodologyVersion+':READY_CURRENT_VINTAGE',
  rows:points,displayDay,period,state});
 if(daily&&actual){
  const backcast=verifiedConsumptionBackcast(domain,asOf);
  if(backcast){
   const merged=new Map(backcast.points.map(p=>[p.date,{date:p.date,score:p.value}]));
   for(const p of points)merged.set(p.date,p);
   const rows=[...merged.values()].sort((a,b)=>a.date.localeCompare(b.date));
   const view=calendarScoreDisplayWindow({key:domain.methodologyVersion+':DAILY_BACKCAST_NOT_PIT',rows,displayDay,period,state,guides:consumptionGapGuides});
   if(view)return {...view,reconstructed:true,actualPeriods:actual.periods,leftRenderPredecessor:null};
  }
 }
 if(!daily||!actual||!Array.isArray(domain.monthlyTrend))return actual;
 // Show the earlier current-vintage observation curve, not fictitious saved daily scores.
 // Historical monthly values are never used for daily period comparisons.
 const first=points[0]?.date;
 const earlier=new Map();
 for(const p of domain.monthlyTrend){
  const date=p?.date;
  if(dayMs(date)===null||!date.endsWith('-01')||!first||date>=first)continue;
  if(p.status==='READY'&&valid(p.value))earlier.set(date,{date,score:p.value});
  else if(p.status==='PARTIAL'&&p.value===null)earlier.set(date,{date,score:null});
 }
 if(!earlier.size)return actual;
 const rows=[...earlier.values()].sort((a,b)=>a.date.localeCompare(b.date)).concat(points);
 const view=calendarScoreDisplayWindow({key:domain.methodologyVersion+':MONTHLY_AND_STORED_DAILY',
  rows,displayDay,period,state,guides:consumptionGapGuides});
 if(!view)return actual;
 // Keep the original predecessor outside the visible domain for curve clipping.
 // Only adjacent valid monthly observations may bridge the left edge.
 // Never add a synthetic observation to points, extrema, inspection or comparisons.
 const window=buildWindow({asOf:displayDay,period});
 const index=window?rows.findIndex(p=>dayMs(p.date)>=window.start):-1;
 const before=index>0?rows[index-1]:null,after=index>0?rows[index]:null;
 let leftRenderPredecessor=null;
 if(window&&before&&after&&dayMs(before.date)<window.start&&dayMs(after.date)>window.start&&
    earlier.has(before.date)&&earlier.has(after.date)&&valid(before.score)&&valid(after.score)){
  const next=new Date(before.date+'T00:00:00Z');next.setUTCMonth(next.getUTCMonth()+1);
  if(next.toISOString().slice(0,10)===after.date)leftRenderPredecessor=before;
 }
 // The mini renderer uses straight segments between the same real points.
 // Clip only SVG geometry at the left edge; never create an observation.
 let mini=view.mini;
 if(leftRenderPredecessor&&window&&after&&mini.path.startsWith('M')){
  const a=dayMs(leftRenderPredecessor.date),z=dayMs(after.date);
  const ratio=(window.start-a)/(z-a);
  const y=57-(leftRenderPredecessor.score+(after.score-leftRenderPredecessor.score)*ratio)*.54;
  mini={...mini,path:'M6.000,'+y.toFixed(3)+'L'+mini.path.slice(1)};
 }
 return {...view,mini,periods:actual.periods,leftRenderPredecessor};
}

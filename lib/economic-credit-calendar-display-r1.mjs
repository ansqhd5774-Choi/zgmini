// #2028 Unit 3: calendar-only display projection for the approved CREDIT_R2 series.
// The current four-factor headline and historical weekly CMDI points use different as-of clocks.
// Keep both source values intact and never insert the current headline as a history point.
import {verifiedEconomicCreditScore,verifiedEconomicCreditChart} from './economic-credit-stored-display-r4.mjs';
import {calendarScoreDisplayWindow} from './calendar-score-display-window-r1.mjs';
import {liquidityStoredScoreComparisons} from '../worker/projection-builders/liquidity-stored-history.mjs';

const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)
 &&Number.isFinite(Date.parse(value+'T00:00:00Z'))
 &&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
const validScore=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100;

export function economicCreditCalendarDisplayWindow(domain,asOfDate,displayDay=asOfDate,period='1Y',failed=false){
 if(domain?.status!=='READY'||!validDate(asOfDate)||!validDate(displayDay)||displayDay<asOfDate)return null;
 const score=verifiedEconomicCreditScore(domain,asOfDate);
 if(!validScore(score))return null;
 const actual=verifiedEconomicCreditChart(domain,asOfDate,score);
 const last=actual.at(-1);
 // CREDIT_R2 can update its headline from daily bond inputs while the chart
 // remains on its previous weekly CMDI anchor. That real historical endpoint
 // is valid but must not be relabeled or replaced with the current headline.
 if(!last||!validDate(last.date)||last.date>asOfDate||!validScore(last.score))return null;
 const window=calendarScoreDisplayWindow({
  key:'credit:'+domain.methodologyVersion,
  rows:actual.map(point=>({date:point.date,score:point.score})),
  displayDay,
  period,
  state:failed?'SOURCE_FAILED':'UNKNOWN',
 });
 if(!window)return null;
 const result={...window,tailState:failed?'SOURCE_FAILED':'UNKNOWN'};
 if(domain.historyMode!=='STORED_DAILY_CREDIT_R2'||!Array.isArray(domain.creditReferenceHistory?.trend))return result;
 // Preserve the approved year-long reference curve continuously on screen.
 // Actual saved evaluations extend only beyond its last date; overlapping
 // vintages never replace reference points.
 const reference=verifiedEconomicCreditChart({...domain,trend:domain.creditReferenceHistory.trend},asOfDate,score);
 const end=reference.at(-1);
 if(!end||reference[0]?.date>=actual[0]?.date)return result;
 const tail=actual.filter(point=>point.date>end.date);
 if(!tail.length)return result;
 const combinedWindow=calendarScoreDisplayWindow({
  key:'credit:'+domain.methodologyVersion,
  rows:[...reference,...tail].map(point=>({date:point.date,score:point.score})),
  displayDay,
  period,
  state:failed?'SOURCE_FAILED':'UNKNOWN',
 });
 if(!combinedWindow)return result;
 // Compute all 5 period deltas using the unclipped validated reference history
 // (so 1Y finds the prior observation near asOfDate - 365d) plus actual tail rows.
 const refMap=new Map();
 let refConflict=false;
 for(const row of domain.creditReferenceHistory.trend){
  const label=row?.label,value=row?.value;
  if(!validDate(label)||label>asOfDate||!validScore(value))continue;
  if(refMap.has(label)&&Math.abs(refMap.get(label)-value)>1e-6){refConflict=true;break;}
  refMap.set(label,value);
 }
 if(refConflict||!refMap.size)return result;
 const fullRef=[...refMap.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([label,value])=>({label,value}));
 const fullTail=actual.filter(point=>point.date>fullRef.at(-1).label).map(point=>({label:point.date,value:point.score}));
 const combinedPeriods=liquidityStoredScoreComparisons([...fullRef,...fullTail],asOfDate,score);
 const periods={
  week:window.periods.week??combinedPeriods.week,
  month:window.periods.month??combinedPeriods.month,
  threeMonth:window.periods.threeMonth??combinedPeriods.threeMonth,
  sixMonth:window.periods.sixMonth??combinedPeriods.sixMonth,
  year:window.periods.year??combinedPeriods.year,
 };
 return {...combinedWindow,
  periods,
  tailState:failed?'SOURCE_FAILED':'UNKNOWN',
  provenanceNote:`과거 참조 이력 포함 · ${tail[0].date.replaceAll('-','. ')}부터 실제 저장 · 마지막 ${last.date.replaceAll('-','. ')}`,
 };
}

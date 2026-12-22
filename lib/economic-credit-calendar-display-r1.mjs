// #2028 Unit 3: calendar-only display projection for the approved CREDIT_R2 series.
// The current four-factor headline and historical weekly CMDI points use different as-of clocks.
// Keep both source values intact and never insert the current headline as a history point.
import {verifiedEconomicCreditScore,verifiedEconomicCreditChart} from './economic-credit-stored-display-r4.mjs';
import {calendarScoreDisplayWindow} from './calendar-score-display-window-r1.mjs';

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
 // Preserve the approved year-long reference curve on screen. Actual saved
 // evaluations extend only beyond its last date; overlapping vintages never
 // replace its points. A null display separator keeps the two paths distinct.
 const reference=verifiedEconomicCreditChart({...domain,trend:domain.creditReferenceHistory.trend},asOfDate,score);
 const end=reference.at(-1);
 if(!end||reference[0]?.date>=actual[0]?.date)return result;
 const tail=actual.filter(point=>point.date>end.date);
 if(!tail.length)return result;
 const project=rows=>calendarScoreDisplayWindow({key:'credit:'+domain.methodologyVersion,
  rows,displayDay,period,state:failed?'SOURCE_FAILED':'UNKNOWN'});
 const before=project(reference),after=project(tail);
 if(!before||!after)return result;
 return {...result,
  points:[...before.points,{date:end.date,score:null},...after.points],
  // Comparisons remain exclusively on actual saved evaluations (window).
  // In particular, reference history must not manufacture a 3M/6M/1Y delta.
  mini:{...window.mini,path:[before.mini.path,after.mini.path].filter(Boolean).join(' ')},
  provenanceNote:`과거 참조 이력 · ${tail[0].date.replaceAll('-','. ')}부터 실제 저장 · 마지막 ${last.date.replaceAll('-','. ')}`,
 };
}

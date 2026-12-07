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
 return window?{...window,tailState:failed?'SOURCE_FAILED':'UNKNOWN'}:null;
}

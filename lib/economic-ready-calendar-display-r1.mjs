// Calendar-only display adapter for four existing READY economic contracts.
// Existing score/history verification remains authoritative; this module never scores.
import {verifiedEconomicGrowthScore,verifiedEconomicGrowthChart,isEconomicGrowthChartCurrent,verifiedGrowthBackcast,verifiedGrowthActualHistory} from './economic-growth-stored-display-r4.mjs';
import {verifiedEconomicEarningsScore,verifiedEconomicEarningsChart,verifiedEconomicEarningsReferenceChart,isEconomicEarningsChartCurrent,earningsGapGuides} from './economic-earnings-stored-display-r4.mjs';
import {verifiedEconomicLiquidityScore,verifiedEconomicLiquidityChart,isEconomicLiquidityChartCurrent} from './economic-liquidity-stored-display-r4.mjs';
import {verifiedEconomicFundFlowScore,verifiedEconomicFundFlowChart,isEconomicFundFlowChartCurrent} from './economic-fund-flow-stored-display-r4.mjs';
import {calendarScoreDisplayWindow} from './calendar-score-display-window-r1.mjs';

const ADAPTERS=Object.freeze({
 growth:{score:verifiedEconomicGrowthScore,chart:verifiedEconomicGrowthChart,current:(points,domain,asOfDate,score)=>isEconomicGrowthChartCurrent(points,asOfDate,score)},
 earnings:{score:verifiedEconomicEarningsScore,chart:verifiedEconomicEarningsChart,current:isEconomicEarningsChartCurrent},
 liquidity:{score:verifiedEconomicLiquidityScore,chart:verifiedEconomicLiquidityChart,current:isEconomicLiquidityChartCurrent},
 fundFlows:{score:verifiedEconomicFundFlowScore,chart:verifiedEconomicFundFlowChart,current:isEconomicFundFlowChartCurrent},
});
export const economicCalendarReadyIds=Object.freeze(Object.keys(ADAPTERS));
export function isEconomicCalendarReadyId(value){return typeof value==='string'&&Object.hasOwn(ADAPTERS,value);}
const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)
 &&Number.isFinite(Date.parse(value+'T00:00:00Z'))
 &&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
const validScore=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100;

/**
 * @param {any} domain
 * @param {string|null|undefined} asOfDate
 * @param {string|null|undefined} displayDay
 * @param {string} [period]
 * @param {boolean} [failed]
 * @param {any} [diagnostic]
 */
export function readyEconomicCalendarDisplayWindow(domain,asOfDate,displayDay=asOfDate,period='1Y',failed=false,diagnostic=null){
 if(!validDate(asOfDate)||!validDate(displayDay)||displayDay<asOfDate||domain?.status!=='READY'||!isEconomicCalendarReadyId(domain?.id))return null;
 const adapter=ADAPTERS[domain.id],score=adapter.score(domain,asOfDate,diagnostic);
 if(!validScore(score))return null;
 if(domain.id==='growth'){
  const saved=verifiedGrowthActualHistory(domain,asOfDate),backcast=verifiedGrowthBackcast(domain,asOfDate);
  if(saved){
   const state=failed?'SOURCE_FAILED':'UNKNOWN';
   const actual=calendarScoreDisplayWindow({key:'GROWTH_R2:STORED_DAILY',rows:saved,displayDay,period,state});
   if(backcast&&actual){
    const by=new Map(backcast.points.map(p=>[p.date,{date:p.date,score:p.value}]));
    for(const p of saved)by.set(p.date,p);
    const rows=[...by.values()].sort((a,b)=>a.date.localeCompare(b.date));
    const view=calendarScoreDisplayWindow({key:'GROWTH_R2:REFERENCE_NOT_PIT',rows,displayDay,period,state});
    if(view)return {...view,reconstructed:true,actualPeriods:actual.periods};
   }
   if(actual)return {...actual,reconstructed:false,actualPeriods:actual.periods};
  }
 }
 if(domain.id==='earnings'){
  const reference=verifiedEconomicEarningsReferenceChart(domain,asOfDate,score);
  if(reference.length&&isEconomicEarningsChartCurrent(reference,domain,asOfDate,score)){
   const actualRows=verifiedEconomicEarningsChart(domain,asOfDate,score);
   const actual=actualRows.length&&isEconomicEarningsChartCurrent(actualRows,domain,asOfDate,score)
    ?calendarScoreDisplayWindow({key:'E1-R5:VERIFIED_ACTUAL',rows:actualRows.map(p=>({date:p.date,score:p.score})),displayDay,period,state:failed?'SOURCE_FAILED':'UNKNOWN'})
    :null;
   const view=calendarScoreDisplayWindow({
    key:'E1-R5:OBSERVATION_PERIOD_REFERENCE_NOT_PIT',
    rows:reference.map(p=>({date:p.date,score:p.score})),
    displayDay,period,state:failed?'SOURCE_FAILED':'UNKNOWN',guides:earningsGapGuides,
   });
   if(view)return {...view,reconstructed:true,actualPeriods:actual?.periods??null};
  }
 }
 const actual=adapter.chart(domain,asOfDate,score,diagnostic);
 if(!Array.isArray(actual)||!adapter.current(actual,domain,asOfDate,score,diagnostic))return null;
 const last=actual.at(-1);
 if(!last||!validDate(last.date)||last.date>displayDay||!validScore(last.score)||Math.abs(last.score-score)>1e-6)return null;
 const key=domain.id+':'+(domain.methodologyVersion??domain.modelVersion??'VERIFIED_LEGACY');
 // Existing real observation rows only; UNKNOWN/SOURCE_FAILED tail is display metadata.
 return calendarScoreDisplayWindow({
  key,rows:actual.map(point=>({date:point.date,score:point.score})),
  displayDay,period,state:failed?'SOURCE_FAILED':'UNKNOWN',
 });
}

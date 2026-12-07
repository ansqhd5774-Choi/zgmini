// Calendar-only display adapter for four existing READY economic contracts.
// Existing score/history verification remains authoritative; this module never scores.
import {verifiedEconomicGrowthScore,verifiedEconomicGrowthChart,isEconomicGrowthChartCurrent} from './economic-growth-stored-display-r4.mjs';
import {verifiedEconomicEarningsScore,verifiedEconomicEarningsChart,isEconomicEarningsChartCurrent} from './economic-earnings-stored-display-r4.mjs';
import {verifiedEconomicLiquidityScore,verifiedEconomicLiquidityChart,isEconomicLiquidityChartCurrent} from './economic-liquidity-stored-display-r4.mjs';
import {verifiedEconomicFundFlowScore,verifiedEconomicFundFlowChart,isEconomicFundFlowChartCurrent} from './economic-fund-flow-stored-display-r4.mjs';
import {verifiedEconomicCreditScore,verifiedEconomicCreditChart} from './economic-credit-stored-display-r4.mjs';
import {calendarScoreDisplayWindow} from './calendar-score-display-window-r1.mjs';

const ADAPTERS=Object.freeze({
 growth:{score:verifiedEconomicGrowthScore,chart:verifiedEconomicGrowthChart,current:(points,domain,asOfDate,score)=>isEconomicGrowthChartCurrent(points,asOfDate,score)},
 earnings:{score:verifiedEconomicEarningsScore,chart:verifiedEconomicEarningsChart,current:isEconomicEarningsChartCurrent},
 liquidity:{score:verifiedEconomicLiquidityScore,chart:verifiedEconomicLiquidityChart,current:isEconomicLiquidityChartCurrent},
 fundFlows:{score:verifiedEconomicFundFlowScore,chart:verifiedEconomicFundFlowChart,current:isEconomicFundFlowChartCurrent},
 credit:{score:verifiedEconomicCreditScore,chart:verifiedEconomicCreditChart,current:(points,domain,asOfDate,score)=>points.length>0&&points.at(-1)?.date<=asOfDate},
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
 const actual=adapter.chart(domain,asOfDate,score,diagnostic);
 if(!Array.isArray(actual)||!adapter.current(actual,domain,asOfDate,score,diagnostic))return null;
 const last=actual.at(-1);
 const historicalCreditSeries=domain.id==='credit'&&last?.date<asOfDate;
 if(!last||!validDate(last.date)||last.date>displayDay||!validScore(last.score)||(!historicalCreditSeries&&Math.abs(last.score-score)>1e-6))return null;
 const key=domain.id+':'+(domain.methodologyVersion??domain.modelVersion??'VERIFIED_LEGACY');
 // Existing real observation rows only; UNKNOWN/SOURCE_FAILED tail is display metadata.
 return calendarScoreDisplayWindow({
  key,rows:actual.map(point=>({date:point.date,score:point.score})),
  displayDay,period,state:failed?'SOURCE_FAILED':'UNKNOWN',
 });
}

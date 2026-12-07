// #2028 common READY economic display adapter. No upstream release inference.
// All original approved score/chart verification stays in its own module.
import {verifiedEconomicInflationScore,verifiedEconomicInflationChart,inflationChartDisplay} from './economic-inflation-stored-display-r4.mjs';
import {verifiedEconomicEmploymentScore,verifiedEconomicEmploymentChart,isEconomicEmploymentChartCurrent} from './economic-employment-stored-display-r4.mjs';
import {verifiedEconomicRateScore,verifiedEconomicRateChart} from './economic-rate-stored-display-r4.mjs';
import {verifiedEconomicCreditScore,verifiedEconomicCreditChart,isEconomicCreditChartCurrent} from './economic-credit-stored-display-r4.mjs';
import {verifiedEconomicGrowthScore,verifiedEconomicGrowthChart,isEconomicGrowthChartCurrent} from './economic-growth-stored-display-r4.mjs';
import {verifiedEconomicConsumptionScore,verifiedEconomicConsumptionChart,isEconomicConsumptionChartCurrent,consumptionGapGuides} from './economic-consumption-stored-display-r4.mjs';
import {verifiedEconomicEarningsScore,verifiedEconomicEarningsChart,isEconomicEarningsChartCurrent} from './economic-earnings-stored-display-r4.mjs';
import {verifiedEconomicLiquidityScore,verifiedEconomicLiquidityChart,isEconomicLiquidityChartCurrent} from './economic-liquidity-stored-display-r4.mjs';
import {verifiedEconomicFundFlowScore,verifiedEconomicFundFlowChart,isEconomicFundFlowChartCurrent} from './economic-fund-flow-stored-display-r4.mjs';
import {verifiedEconomicDollarFxScore,verifiedEconomicDollarFxChart,isEconomicDollarFxChartCurrent} from './economic-dollar-fx-stored-display-r4.mjs';
import {verifiedEconomicCommodityScore,verifiedEconomicCommodityChart,isEconomicCommodityChartCurrent} from './economic-commodity-stored-display-r4.mjs';
import {INFLATION30_BACKCAST_POLICY} from './market-score/inflation30-v1.mjs';
import {dayMs} from './chart-time-window-r1.mjs';
import {calendarScoreDisplayWindow} from './calendar-score-display-window-r1.mjs';
const ADAPTERS=Object.freeze({
 inflation:{score:verifiedEconomicInflationScore,chart:verifiedEconomicInflationChart,current:(points,d,asOf,score)=>points.length>0&&points.at(-1)?.score===score},
 employment:{score:verifiedEconomicEmploymentScore,chart:verifiedEconomicEmploymentChart,current:(points,d,asOf,score)=>isEconomicEmploymentChartCurrent(points,asOf,score)},
 rates:{score:verifiedEconomicRateScore,chart:verifiedEconomicRateChart,current:(points,d,asOf,score)=>points.length>0&&points.at(-1)?.date<=asOf},
 credit:{score:verifiedEconomicCreditScore,chart:verifiedEconomicCreditChart,current:(points,d,asOf,score)=>isEconomicCreditChartCurrent(points,asOf,score)},
 growth:{score:verifiedEconomicGrowthScore,chart:verifiedEconomicGrowthChart,current:(points,d,asOf,score)=>isEconomicGrowthChartCurrent(points,asOf,score)},
 consumption:{score:verifiedEconomicConsumptionScore,chart:verifiedEconomicConsumptionChart,current:(points,d,asOf,score,diagnostic)=>isEconomicConsumptionChartCurrent(points,d,asOf,score)},
 earnings:{score:verifiedEconomicEarningsScore,chart:verifiedEconomicEarningsChart,current:(points,d,asOf,score,diagnostic)=>isEconomicEarningsChartCurrent(points,d,asOf,score)},
 liquidity:{score:verifiedEconomicLiquidityScore,chart:verifiedEconomicLiquidityChart,current:(points,d,asOf,score,diagnostic)=>isEconomicLiquidityChartCurrent(points,d,asOf,score,diagnostic)},
 fundFlows:{score:verifiedEconomicFundFlowScore,chart:verifiedEconomicFundFlowChart,current:(points,d,asOf,score,diagnostic)=>isEconomicFundFlowChartCurrent(points,d,asOf,score)},
 dollarFx:{score:verifiedEconomicDollarFxScore,chart:verifiedEconomicDollarFxChart,current:(points,d,asOf,score,diagnostic)=>isEconomicDollarFxChartCurrent(points,d,asOf,score)},
 commodities:{score:verifiedEconomicCommodityScore,chart:verifiedEconomicCommodityChart,current:(points,d,asOf,score,diagnostic)=>isEconomicCommodityChartCurrent(points,d,asOf,score)},
});
export const economicCalendarReadyIds=Object.freeze(Object.keys(ADAPTERS));
const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100;
/** @param {any} domain @param {string|null|undefined} asOf @param {string|null|undefined} [displayDay] @param {string} [period] @param {boolean} [failed] @param {any} [diagnostic] */
export function readyEconomicCalendarDisplayWindow(domain,asOf,displayDay=asOf,period='1Y',failed=false,diagnostic=null){
 if(dayMs(asOf)===null||dayMs(displayDay)===null||displayDay<asOf||domain?.status!=='READY'||!Object.hasOwn(ADAPTERS,domain.id))return null;
 const adapter=ADAPTERS[domain.id],score=adapter.score(domain,asOf,diagnostic);
 if(!valid(score))return null;
 const actual=adapter.chart(domain,asOf,score,diagnostic);
 if(!adapter.current(actual,domain,asOf,score,diagnostic))return null;
 const last=actual.at(-1);
 const asynchronousRateHistory=domain.id==='rates'&&last?.date<asOf;
 if(!last||last.date>displayDay||!valid(last.score)||(!asynchronousRateHistory&&Math.abs(last.score-score)>1e-6))return null;
 // Preserve the explicitly approved inflation display-only comparison policy.
 // Other backcasts may be drawn but cannot supply comparison endpoints.
 const inflation=domain.id==='inflation'?inflationChartDisplay(domain,asOf,score):null;
 const rows=inflation?.points??actual;
 const key=domain.id+':'+(domain.methodologyVersion??domain.modelVersion??'VERIFIED_LEGACY');
 // READY means a verified stored calculation, not that no new source release
 // is due. Never certify a tail solely from a recent snapshot timestamp.
 const result=calendarScoreDisplayWindow({key,rows,displayDay,period,state:failed?'SOURCE_FAILED':'UNKNOWN',guides:['consumption','inflation'].includes(domain.id)?consumptionGapGuides:undefined});
 if(!result)return null;
 if(inflation?.reconstructed&&inflation.policy!==INFLATION30_BACKCAST_POLICY){
  const stored=calendarScoreDisplayWindow({key,rows:actual,displayDay,period,state:failed?'SOURCE_FAILED':'UNKNOWN'});
  result.periods=stored?.periods??{week:null,month:null,threeMonth:null,sixMonth:null,year:null};
 }
 // The shared calendar helper requires actual/approved endpoints on the
 // selected dates; an UNKNOWN tail cannot certify a current-day comparison.
 return result;
}

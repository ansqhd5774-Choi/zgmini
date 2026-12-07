// #2028 verified official-gap adapter. Do not splice accepted headline into current vintage.
import {verifiedConsumptionGapDisplay,verifiedEconomicConsumptionChart,consumptionGapGuides} from './economic-consumption-stored-display-r4.mjs';
import {dayMs} from './chart-time-window-r1.mjs';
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
 const state=failed||displayDay!==asOf?'UNKNOWN':'OFFICIAL_GAP';
 return calendarScoreDisplayWindow({key:'CONSUMPTION_R5:CURRENT_VINTAGE_ONLY',rows:points,displayDay,period,state,guides:consumptionGapGuides});
}

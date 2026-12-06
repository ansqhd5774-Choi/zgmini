// Consumption-only display window. The retained published headline and
// current-vintage history are different evaluations; never mix their values.
import {verifiedConsumptionGapDisplay,verifiedEconomicConsumptionChart} from './economic-consumption-stored-display-r4.mjs';
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100;
export function consumptionAcceptedDisplayWindow(domain,asOf){
 const gap=verifiedConsumptionGapDisplay(domain,asOf),accepted=gap?.lastAccepted;
 if(!accepted)return null;
 const points=verifiedEconomicConsumptionChart(domain,asOf,null);
 const end=accepted.date;
 const shift=months=>{const d=new Date(end+'T00:00:00Z');d.setUTCMonth(d.getUTCMonth()-months);return d.toISOString().slice(0,10)};
 const start=shift(12);
 const window=points.filter(p=>p.date>=start&&p.date<=end);
 const current=window.at(-1);
 if(current?.date!==end||!valid(current.score))return null;
 const lookup=new Map(window.map(p=>[p.date,p.score]));
 const delta=months=>{const prior=lookup.get(shift(months));return valid(prior)?Math.round((current.score-prior)*10)/10:null};
 return {points:window,periods:{week:null,month:delta(1),threeMonth:delta(3),sixMonth:delta(6),year:delta(12)}};
}

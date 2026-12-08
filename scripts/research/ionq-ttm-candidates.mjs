// #1883: use the same arithmetic as the display-only TTM projection.
import {parseIonqHistory} from '../../lib/ionq-financial-history-public.mjs';
import {buildTtmFromCanonical} from '../../lib/ionq-ttm.mjs';
export function buildIonqTtmCandidates(history){
 const canonical=parseIonqHistory(history,history?.asOf);
 if(!canonical)throw Error('IONQ_TTM_HISTORY_INVALID');
 const result=buildTtmFromCanonical(canonical);
 return {...result,series:result.series.map(s=>({...s,points:s.points.map(({sources,...p})=>p)}))};
}

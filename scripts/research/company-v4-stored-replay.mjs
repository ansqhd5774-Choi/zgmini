// Read-only independent Research entry; no network fallback or publication.
import {runTargetedCompanyV4} from './company-v4-targeted.mjs';
import {calculateFcfRunwayMonths,targetPriceBandV4} from '../../lib/company-analysis-v4/target-price.mjs';
const forbidden=new Set(['market_cap','ev','ev_to_sales','ev_to_ebitda','upside','gap_ratio','valuation_path','base_score','effective_weight','survival_cap','raw_value','current_price','wall_street_consensus','private_target']);
export function summarizeStoredReplay(out){
 const facts=JSON.parse(out.snapshot.sec_public_facts_json);
 const payload={symbol:out.symbol,cik:out.cik,asOfDay:out.asOfDay,status:out.evaluation.status,finalScore:out.evaluation.finalScore,targetPrice:out.targetPrice.target_price,targetPriceBand:targetPriceBandV4(out.targetPrice.target_price),fcfRunwayMonths:calculateFcfRunwayMonths(facts),marketSource:out.marketSource,peerUniverseCount:out.peerUniverseCount,quarterSeriesCount:out.quarterSeriesCount,quarterTargetCount:out.quarterTargetCount,financialPeriodCounts:out.financialPeriodCounts,form4Status:out.form4.status,publicationAllowed:false};
 const keys=x=>x&&typeof x==='object'?Object.entries(x).flatMap(([k,v])=>[k,...keys(v)]):[];
 const publicKeys=[...keys(out.snapshot),...keys(facts),...keys(out.targetPrice),...keys(payload)];
 const sqlLeaks=[...forbidden].filter(k=>new RegExp('\\b'+k+'\\b','i').test(out.sql));
 const forbiddenCount=publicKeys.filter(k=>forbidden.has(k.toLowerCase())).length+sqlLeaks.length;
 if(forbiddenCount)throw Error('V4_PUBLIC_FORBIDDEN_KEYS');
 return {...payload,forbiddenCount};
}
export async function replayStoredCompanyV4(mpBase,symbol='IONQ',asOfIso){
 if(typeof mpBase!=='string'||!mpBase)throw Error('V4_STORED_ROOT_REQUIRED');
 return summarizeStoredReplay(await runTargetedCompanyV4({mpBase,symbol,asOfIso,storedOnly:true}));
}

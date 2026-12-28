// Explicit projection: never spread internal engine output into a public payload.
const score=x=>Number.isFinite(x)&&x>=0&&x<=100?x:null;
const grades=new Set(['Normal','Caution','Danger','Severe','Excluded']);
const statuses=new Set(['READY','PARTIAL','MISSING','EXCLUDED']);
const reasons=Object.freeze({OUT_OF_SCOPE:'산출 대상 제외',CASH_RUNWAY:'현금 소진 기간 조건 해당',OPERATING_LOSSES:'연속 영업손실',INTEREST_COVERAGE:'이자보상 조건 해당',DILUTION:'주식수 증가',EQUITY_NON_POSITIVE:'자기자본 비양수',EQUITY_RATIO:'자기자본 비율 조건 해당',AUDIT_FLAG:'감사보고서 관련 사항',STALE_FILING:'공시 지연'});
const secKeys=['revenue','gross_profit','operating_income','net_income','pretax_income','income_tax','ocf','capex','da','interest_expense','cash','short_term_investments','long_term_marketable_securities','total_debt','current_assets','current_liabilities','total_assets','stockholders_equity','shares_diluted','research_and_development','selling_general_administrative','cost_of_revenue','stock_based_compensation','dividends_paid','share_repurchases','debt_issued','debt_repaid'];
export function publicSnapshot(row,meta,secFacts={}){
 if(!/^\d{1,10}$/.test(String(meta.cik))||!/^\d{4}-\d{2}-\d{2}$/.test(meta.as_of_date))throw new TypeError('Invalid snapshot identity');
 if(!grades.has(row.risk?.grade)||!statuses.has(row.status))throw new TypeError('Invalid snapshot state');
 const facts={};
 for(const key of secKeys)if(Number.isFinite(secFacts[key]))facts[key]=secFacts[key];
 const out={as_of_date:meta.as_of_date,cik:String(meta.cik),engine_version:'v4.0.0',status:row.status,coverage_level:row.coverageWeight>=90?'HIGH':row.coverageWeight>=70?'MEDIUM':'LOW',peer_group_label:row.peerFallback?'전체 일반기업 비교':'동일 섹터 비교',peer_fallback:row.peerFallback?1:0,final_score:score(row.finalScore),raw_rank_pct:score(row.rankPct),survival_grade:row.risk.grade,red_flag_summaries_json:JSON.stringify([...new Set((row.risk.flags??[]).map(f=>Object.hasOwn(reasons,f.code)?reasons[f.code]:null).filter(Boolean))]),sec_public_facts_json:JSON.stringify(facts)};
 for(const axis of ['G','P','C','Q','S','V','R'])out['axis_'+axis.toLowerCase()]=score(row.axes?.[axis]);
 return out;
}

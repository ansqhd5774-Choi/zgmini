import {latestFacts} from './pit.mjs';
import {ttm} from './ttm.mjs';
import {evaluateUniverse} from './engine.mjs';
const flows=['revenue','gross_profit','operating_income','net_income','pretax_income','income_tax','ocf','capex','da','interest_expense'];
const stocks=['cash','short_term_investments','long_term_marketable_securities','total_debt','current_assets','current_liabilities','total_assets','stockholders_equity','shares_diluted'];
const finite=Number.isFinite;
const avg=(a,b)=>finite(a)&&finite(b)?(a+b)/2:null;
const capital=x=>[x.total_debt,x.stockholders_equity,x.cash].every(finite)?x.total_debt+x.stockholders_equity-x.cash:null;
export function normalizeCompany(facts,asOf,cik,metadata={}){
 const visible=latestFacts(facts,asOf).filter(f=>f.cik===cik&&finite(Date.parse(f.period_end))&&Date.parse(f.period_end)<=Date.parse(asOf));
 const ends=visible.filter(f=>f.metric_key==='revenue'&&finite(f.value_num)).map(f=>f.period_end).sort();
 const end=ends.at(-1);
 const prior=end?new Date(Date.parse(end)-365*86400000).toISOString().slice(0,10):null;
 const priorEnds=prior?ends.filter(e=>Math.abs(Date.parse(e)-Date.parse(prior))<=14*86400000):[];
 const priorEnd=priorEnds.at(-1);
 const current=visible.filter(f=>f.period_end<=end);
 const previous=visible.filter(f=>f.period_end<=priorEnd);
 const point=(rows,key,target)=>rows.find(f=>f.metric_key===key&&f.period_end===target&&f.frame_duration_days==null&&finite(f.value_num))?.value_num??null;
 const now=Object.fromEntries(stocks.map(k=>[k,point(current,k,end)]));
 const old=Object.fromEntries(stocks.map(k=>[k,point(previous,k,priorEnd)]));
 const result={...metadata,cik,...now,avg_total_assets:avg(now.total_assets,old.total_assets),avg_invested_capital:avg(capital(now),capital(old))};
 for(const k of flows){result[k]=ttm(current,asOf,k,cik);result['prior_'+k]=ttm(previous,asOf,k,cik);}
 return result;
}
export function evaluatePITUniverse(companies,asOf){
 return evaluateUniverse(companies.map(({facts,cik,metadata,market})=>({facts:normalizeCompany(facts,asOf,cik,metadata),market})));
}

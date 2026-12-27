import {latestFacts} from './pit.mjs';
const finite=Number.isFinite;
const days=f=>f.frame_duration_days;
const year=f=>days(f)>=350&&days(f)<=380;
const quarter=f=>days(f)>=80&&days(f)<=105;
const date=s=>Date.parse(s);
export function ttm(facts,asOf,metricKey,cik){
 const rows=latestFacts(facts,asOf).filter(f=>f.cik===cik&&f.metric_key===metricKey&&finite(f.value_num)&&finite(date(f.period_end))&&finite(days(f))).sort((a,b)=>date(b.period_end)-date(a.period_end)||days(b)-days(a));
 if(!rows.length)return null;
 const current=rows[0];
 if(year(current))return current.value_num;
 const annual=rows.find(f=>year(f)&&date(f.period_end)<date(current.period_end));
 if(annual&&days(current)>0&&days(current)<350){
 const prior=rows.find(f=>Math.abs(days(f)-days(current))<=7&&Math.abs((date(current.period_end)-date(f.period_end))/86400000-365)<=14&&date(f.period_end)<date(annual.period_end));
 if(prior&&current.unit===annual.unit&&current.unit===prior.unit)return current.value_num+annual.value_num-prior.value_num;
 }
 const quarters=rows.filter(quarter).filter((f,i,a)=>a.findIndex(x=>x.period_end===f.period_end)===i).slice(0,4);
 if(quarters.length!==4||quarters[0].period_end!==current.period_end||quarters.some(f=>f.unit!==current.unit))return null;
 for(let i=1;i<4;i++){const gap=(date(quarters[i-1].period_end)-date(quarters[i].period_end))/86400000;if(gap<80||gap>105)return null;}
 return quarters.reduce((s,f)=>s+f.value_num,0);
}
export function normalizedFlows(facts,asOf,cik){
 const keys=['revenue','gross_profit','operating_income','net_income','pretax_income','income_tax','ocf','capex','da','interest_expense'];
 return Object.fromEntries(keys.map(k=>[k,ttm(facts,asOf,k,cik)]));
}

// #2782: normalized PIT TTM inputs; all market-derived values remain internal.
const finite = Number.isFinite;
const sub = (a,b) => finite(a)&&finite(b)?a-b:null;
const add = (a,b) => finite(a)&&finite(b)?a+b:null;
const ratio = (a,b) => finite(a)&&finite(b)&&b>0&&finite(a/b)?a/b:null;
const growth = (a,b) => {const r=ratio(a,b);return r===null?null:r-1;};
export function effectiveTaxRate(operatingIncome,tax,pretax) {
 if(finite(operatingIncome)&&operatingIncome<=0)return 0;
 if(!finite(operatingIncome)||!finite(tax)||!finite(pretax)||pretax===0)return null;
 return Math.max(0,Math.min(.35,tax/pretax));
}
export function calculateMetrics(f,m={}) {
 const fcf=sub(f.ocf,f.capex), priorFcf=sub(f.prior_ocf,f.prior_capex);
 const ebitda=add(f.operating_income,f.da);
 const tax=effectiveTaxRate(f.operating_income,f.income_tax,f.pretax_income);
 const nopat=tax===null?null:f.operating_income*(1-tax);
 const substitute=finite(ebitda)&&ebitda<=0;
 const values={
 G01:growth(f.revenue,f.prior_revenue),
 G02:growth(f.operating_income,f.prior_operating_income),
 G03:growth(fcf,priorFcf),
 P01:ratio(f.gross_profit,f.revenue),P02:ratio(f.operating_income,f.revenue),
 C01:ratio(nopat,f.avg_invested_capital),
 Q01:ratio(fcf,f.revenue),Q03:ratio(sub(f.net_income,f.ocf),f.avg_total_assets),
 S01:ratio(f.operating_income,f.interest_expense),
 S02:ratio(sub(f.total_debt,f.cash),ebitda),
 S03:ratio(f.current_assets,f.current_liabilities),
 V01:substitute?null:ratio(m.ev,ebitda),
 V04:substitute?ratio(m.ev,f.revenue):null,
 V02:ratio(fcf,m.ev),V03:ratio(m.market_cap,f.net_income),
 R01:finite(m.volatility)&&m.volatility>=0?m.volatility:null,
 R02:finite(m.mdd)&&m.mdd>=0&&m.mdd<=1?m.mdd:null,
 R03:sub(m.return_6m,m.return_1m)
 };
 const fixedScores={};
 if(f.interest_expense===0&&finite(f.operating_income)&&f.operating_income>0)fixedScores.S01=100;
 return {values,fixedScores,substitute,fcf,ebitda};
}

const finite=Number.isFinite;
const ratio=(a,b,scale=1)=>finite(a)&&finite(b)&&b>0&&finite(a/b*scale)?a/b*scale:null;
export function displayFinancialFacts(f={}){
 const fcf=finite(f.ocf)&&finite(f.capex)&&f.capex>=0&&finite(f.ocf-f.capex)?f.ocf-f.capex:null;
 return {fcf,gross_margin:ratio(f.gross_profit,f.revenue,100),operating_margin:ratio(f.operating_income,f.revenue,100),net_margin:ratio(f.net_income,f.revenue,100),cost_ratio:ratio(f.cost_of_revenue,f.revenue,100),rd_ratio:ratio(f.research_and_development,f.revenue,100),sga_ratio:ratio(f.selling_general_administrative,f.revenue,100),current_ratio:ratio(f.current_assets,f.current_liabilities),equity_ratio:ratio(f.stockholders_equity,f.total_assets,100),debt_asset_ratio:ratio(f.total_debt,f.total_assets,100),interest_coverage:ratio(f.operating_income,f.interest_expense)};
}

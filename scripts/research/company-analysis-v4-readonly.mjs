// #2782: pure read-only input conversion. No provider calls or publication.
const forms=new Set(['10-K','10-Q','10-K/A','10-Q/A']);
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString().slice(0,10)===x;
const stamp=x=>typeof x==='string'&&/T.*(?:Z|[+-]\d\d:\d\d)$/.test(x)?Date.parse(x):NaN;
const accession=x=>typeof x==='string'&&/^\d{10}-\d{2}-\d{6}$/.test(x);
export function acceptanceIndex(document){
 const r=document?.filings?.recent;
 const out=new Map(), conflicts=new Set();
 if(!Array.isArray(r?.accessionNumber))return out;
 for(let i=0;i<r.accessionNumber.length;i++){
  const a=r.accessionNumber[i], t=r.acceptanceDateTime?.[i], form=r.form?.[i], filed=r.filingDate?.[i];
  if(!accession(a)||!Number.isFinite(stamp(t))||!forms.has(form)||!day(filed))continue;
  const v={acceptance_at:t,form_type:form,filed};
  if(out.has(a)&&JSON.stringify(out.get(a))!==JSON.stringify(v))conflicts.add(a);
  out.set(a,v);
 }
 for(const a of conflicts)out.delete(a);
 return out;
}
// Only explicit US GAAP USD mappings (plus standard share count tags). No currency conversion.
const tags={
 revenue:['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet'],
 cost_of_revenue:['CostOfRevenue','CostOfGoodsAndServicesSold','CostOfGoodsAndServiceExcludingDepreciationDepletionAndAmortization'],
 gross_profit:['GrossProfit'],operating_income:['OperatingIncomeLoss'],net_income:['NetIncomeLoss'],
 pretax_income:['IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest'],
 income_tax:['IncomeTaxExpenseBenefit'],ocf:['NetCashProvidedByUsedInOperatingActivities'],
 capex:['PaymentsToAcquirePropertyPlantAndEquipment'],da:['DepreciationDepletionAndAmortization','DepreciationAndAmortization','DepreciationAmortizationAndAccretionNet','Depreciation'],
 interest_expense:['InterestExpense'],cash:['CashAndCashEquivalentsAtCarryingValue'],
 short_term_investments:['ShortTermInvestments'],long_term_marketable_securities:['MarketableSecuritiesNoncurrent','AvailableForSaleSecuritiesDebtSecuritiesNoncurrent','AvailableForSaleSecuritiesDebtMaturitiesAfterOneThroughFiveYearsFairValue'],total_debt:['DebtCurrentAndNoncurrent','DebtLongtermAndShorttermCombinedAmount','LongTermDebt'],debt_current:['DebtCurrent','LongTermDebtCurrent'],debt_noncurrent:['LongTermDebtNoncurrent'],
 current_assets:['AssetsCurrent'],current_liabilities:['LiabilitiesCurrent'],total_assets:['Assets'],
 stockholders_equity:['StockholdersEquity']
};
const shareTags=['WeightedAverageNumberOfDilutedSharesOutstanding','CommonStockSharesOutstanding'];
const flows=new Set(['revenue','cost_of_revenue','gross_profit','operating_income','net_income','pretax_income','income_tax','ocf','capex','da','interest_expense']);
export function convertCompanyFacts(doc,submissions,cik,asOf){
 if(!/^\d{10}$/.test(cik)||String(doc?.cik).padStart(10,'0')!==cik||String(submissions?.cik).padStart(10,'0')!==cik||!Number.isFinite(stamp(asOf)))throw Error('V4_IDENTITY_OR_CUTOFF_INVALID');
 const index=acceptanceIndex(submissions), selected=new Map(), conflicts=new Set();
 for(const [metric_key,aliases] of Object.entries(tags))for(const tag of aliases){
  const rows=doc.facts?.['us-gaap']?.[tag]?.units?.USD;
  if(!Array.isArray(rows))continue;
  for(const r of rows){
   const a=index.get(r.accn);
   if(!a||a.form_type!==r.form||a.filed!==r.filed||stamp(a.acceptance_at)>stamp(asOf)||!day(r.end)||r.end>r.filed||!Number.isFinite(r.val))continue;
   const flow=flows.has(metric_key);
   if(flow?(!day(r.start)||r.start>r.end):r.start!=null)continue;
   const period_start=flow?r.start:null;
   const frame_duration_days=flow?Math.round((Date.parse(r.end)-Date.parse(r.start))/86400000)+1:null;
   const key=JSON.stringify([metric_key,r.accn,period_start,r.end]);
   const value={cik,metric_key,unit:'USD',value_num:r.val,period_start,period_end:r.end,frame_duration_days,accession_number:r.accn,acceptance_at:a.acceptance_at,form_type:a.form_type};
   const existing=selected.get(key);
   if(existing){if(existing._tag===tag&&existing.value_num!==r.val)conflicts.add(key);continue;}
   selected.set(key,{...value,_tag:tag});
  }
 }
 // Point-in-time share count (unit: shares) for internal EV / target price calculation only.
 const sharePeriods=new Set();
 for(const tag of shareTags){
  const rows=doc.facts?.['us-gaap']?.[tag]?.units?.shares;
  if(!Array.isArray(rows))continue;
  for(const r of rows){
   const a=index.get(r.accn);
   if(!a||a.form_type!==r.form||a.filed!==r.filed||stamp(a.acceptance_at)>stamp(asOf)||!day(r.end)||r.end>r.filed||!Number.isFinite(r.val)||r.val<=0)continue;
   if(r.start!=null)continue;
   const key=JSON.stringify(['shares_diluted',r.accn,null,r.end]);
   if(!selected.has(key)){
    selected.set(key,{cik,metric_key:'shares_diluted',unit:'shares',value_num:r.val,period_start:null,period_end:r.end,frame_duration_days:null,accession_number:r.accn,acceptance_at:a.acceptance_at,form_type:a.form_type});
    sharePeriods.add(`${r.accn}:${r.end}`);
   }
  }
 }
 // Cover-page fallback via dei:EntityCommonStockSharesOutstanding when us-gaap share count is absent for a filing/period.
 const deiShareRows=doc.facts?.dei?.EntityCommonStockSharesOutstanding?.units?.shares;
 if(Array.isArray(deiShareRows)){
  for(const r of deiShareRows){
   const a=index.get(r.accn);
   if(!a||a.form_type!==r.form||a.filed!==r.filed||stamp(a.acceptance_at)>stamp(asOf)||!day(r.end)||r.end>r.filed||!Number.isFinite(r.val)||r.val<=0)continue;
   if(r.start!=null)continue;
   if(sharePeriods.has(`${r.accn}:${r.end}`))continue;
   const key=JSON.stringify(['shares_diluted',r.accn,null,r.end]);
   if(!selected.has(key)){
    selected.set(key,{cik,metric_key:'shares_diluted',unit:'shares',value_num:r.val,period_start:null,period_end:r.end,frame_duration_days:null,accession_number:r.accn,acceptance_at:a.acceptance_at,form_type:a.form_type});
    sharePeriods.add(`${r.accn}:${r.end}`);
   }
  }
 }
 for(const k of conflicts)selected.delete(k);
 const values=[...selected.values()].map(v=>{const copy={...v};delete copy._tag;return copy;});
 // Derive gross_profit = revenue - cost_of_revenue when gross_profit is absent for the same filing & period.
 const gpGroups=new Map();
 for(const f of values.filter(f=>['revenue','cost_of_revenue','gross_profit'].includes(f.metric_key))){
  const key=JSON.stringify([f.accession_number,f.period_start,f.period_end]);
  const g=gpGroups.get(key)??{};g[f.metric_key]=f;gpGroups.set(key,g);
 }
 for(const g of gpGroups.values()){
  if(!g.gross_profit&&g.revenue&&g.cost_of_revenue&&Number.isFinite(g.revenue.value_num)&&Number.isFinite(g.cost_of_revenue.value_num)){
   const gp=g.revenue.value_num-g.cost_of_revenue.value_num;
   if(Number.isFinite(gp))values.push({...g.revenue,metric_key:'gross_profit',value_num:gp});
  }
 }
 // Debt component sum requires identical accession and period (never sum mismatched dates).
 const groups=new Map();
 for(const f of values.filter(f=>['total_debt','debt_current','debt_noncurrent'].includes(f.metric_key))){
  const key=f.accession_number+':'+f.period_end;
  const group=groups.get(key)??{};group[f.metric_key]=f;groups.set(key,group);
 }
 for(const g of groups.values()){
  if(!g.total_debt&&g.debt_current&&g.debt_noncurrent&&g.debt_current.value_num>=0&&g.debt_noncurrent.value_num>=0){
   const sum=g.debt_current.value_num+g.debt_noncurrent.value_num;
   if(Number.isFinite(sum))values.push({...g.debt_current,metric_key:'total_debt',value_num:sum});
  }
 }
 return values.filter(f=>!['debt_current','debt_noncurrent','cost_of_revenue'].includes(f.metric_key));
}

import {paidDates,readPaidDaily,readPaidProjection} from '../pc-writer/marketparquet-paid-store.mjs';
import {normalizeCompany,evaluatePITUniverse} from '../../lib/company-analysis-v4/inputs.mjs';
// Use only completed UTC dates strictly preceding the cutoff day.
// Risk metrics use 21/126/252 trading-session windows; missing windows stay null.
export function marketInputs(series){
 const empty={market_cap:null,ev:null,volatility:null,mdd:null,return_6m:null,return_1m:null};
 if(!Array.isArray(series)||series.some((r,i)=>!day(r.date)||!Number.isFinite(r.close)||r.close<=0||(i>0&&r.date<=series[i-1].date)))throw Error('V4_MARKET_SERIES_INVALID');
 const prices=series.map(r=>r.close),n=prices.length;
 const ret=k=>n>k?prices[n-1]/prices[n-1-k]-1:null;
 if(n>=253){
  const p=prices.slice(-253),returns=p.slice(1).map((v,i)=>v/p[i]-1);
  const mean=returns.reduce((a,b)=>a+b,0)/returns.length;
  empty.volatility=Math.sqrt(returns.reduce((a,b)=>a+(b-mean)**2,0)/(returns.length-1)*252);
  let peak=p[0],drawdown=0;
  peak=p[1];for(const v of p.slice(1)){peak=Math.max(peak,v);drawdown=Math.max(drawdown,1-v/peak);}
  empty.mdd=drawdown;
 }
 empty.return_6m=ret(126);empty.return_1m=ret(21);
 // Split-adjusted prices cannot be multiplied by unverified historical shares.
 return empty;
}
export function readMarketInputs(base,symbols,asOf){
 if(!Number.isFinite(stamp(asOf))||!Array.isArray(symbols)||!symbols.length||new Set(symbols).size!==symbols.length||symbols.some(s=>typeof s!=='string'||!s))throw Error('V4_MARKET_INPUT_INVALID');
 const cutoff=new Date(stamp(asOf)).toISOString().slice(0,10);
 const dates=paidDates(base,'stock_daily').filter(d=>day(d)&&d<cutoff).slice(-253);
 const series=new Map(symbols.map(s=>[s,[]]));
 for(const date of dates){
  const {receipt}=readPaidDaily(base,'stock_daily',date);
  if(receipt.priceMode!=='SPLIT_ADJUSTED_DAILY_CLOSE')throw Error('V4_PRICE_MODE_UNVERIFIED');
  for(const row of readPaidProjection(base,'stock_daily',date))if(series.has(row.symbol))series.get(row.symbol).push({date,close:row.close});
 }
 return new Map([...series].map(([symbol,rows])=>[symbol,marketInputs(rows.length===dates.length?rows:[])]));
}
// Internal research result only. Never use this export as a public API response.
export function evaluateStoredInputs(base,companies,asOf){
 if(!Array.isArray(companies)||!companies.length||companies.length>30||new Set(companies.map(c=>c.cik)).size!==companies.length)throw Error('V4_COMPANY_SAMPLE_INVALID');
 const market=readMarketInputs(base,companies.map(c=>c.symbol),asOf);
 return evaluatePITUniverse(companies.map(c=>({cik:c.cik,metadata:c.metadata,facts:convertCompanyFacts(c.document,c.submissions,c.cik,asOf),market:{...market.get(c.symbol),...verifiedValuation(c.valuation,c.cik,c.symbol,asOf)}})),asOf);
}

import fs from 'node:fs';
import nodePath from 'node:path';
import {createHash} from 'node:crypto';
import {inspectRetainedCompanyRegistry} from '../pc-writer/company-stored-registry-readonly.mjs';
import {withCompanyFactsArchive} from '../../lib/company-facts-archive-readonly.mjs';
import {publicSnapshot} from '../../lib/company-analysis-v4/public-guard.mjs';
export function selectResearchSample(securities,sectorOf){
 const counts=new Map();
 for(const s of securities)counts.set(s.cik,(counts.get(s.cik)??0)+1);
 const eligible=securities.filter(s=>counts.get(s.cik)===1&&/^\d{10}$/.test(s.cik)&&typeof s.ticker==='string').sort((a,b)=>a.cik.localeCompare(b.cik));
 if(!sectorOf)return eligible.slice(0,30);
 const groups=new Map();
 for(const s of eligible){const sector=sectorOf(s);if(!sector)continue;const group=groups.get(sector)??[];group.push(s);groups.set(sector,group);}
 const buckets=[...groups.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,v])=>v);
 const out=[];while(out.length<30&&buckets.some(b=>b.length)){for(const b of buckets){if(b.length&&out.length<30)out.push(b.shift());}}
 return out;
}
export function runCompanyV4Research(base,{asOf}={}){
 if(!Number.isFinite(stamp(asOf)))throw Error('V4_CUTOFF_INVALID');
 const {registry}=inspectRetainedCompanyRegistry({base});
 if(registry.asOf!==new Date(stamp(asOf)).toISOString().slice(0,10))throw Error('V4_REGISTRY_HISTORICAL_IDENTITY_UNVERIFIED');
 const incoming=nodePath.join(base,'manual-input','e1-r5','incoming');
 const selected=selectResearchSample(registry.securities,s=>{
 const bytes=fs.readFileSync(nodePath.join(incoming,'submissions','CIK'+s.cik+'.json'));
 if(createHash('sha256').update(bytes).digest('hex')!==s.sourceSha256)throw Error('V4_SUBMISSIONS_CHANGED');
 const doc=JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,''));
 const classification=classifySic(doc.sic,doc);return classification.profile==='GENERAL'?classification.sector:null;
 });
 if(selected.length!==30)throw Error('V4_SAMPLE_INSUFFICIENT');
 const companies=withCompanyFactsArchive(nodePath.join(incoming,'companyfacts.zip'),read=>{
  return selected.map(s=>{
   const bytes=fs.readFileSync(nodePath.join(incoming,'submissions','CIK'+s.cik+'.json'));
   if(createHash('sha256').update(bytes).digest('hex')!==s.sourceSha256)throw Error('V4_SUBMISSIONS_CHANGED');
   const submissions=JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,''));
   const document=read(s.cik);
   if(!document)throw Error('V4_COMPANYFACTS_MISSING');
   return {cik:s.cik,symbol:s.ticker,document,submissions,metadata:classifySic(submissions.sic,submissions),shareObservations:actualShareObservations(document,submissions,s.cik,asOf)};
  });
 });
 const rows=evaluateStoredInputs(base,companies,asOf);
 const normalized=new Map(companies.map(c=>[c.cik,normalizeCompany(convertCompanyFacts(c.document,c.submissions,c.cik,asOf),asOf,c.cik,c.metadata)]));
 return {status:'CANDIDATE_ONLY',publicationAllowed:false,listingStatusVerified:false,sampleCount:rows.length,diagnostics:rows.map(row=>cashAxisDiagnostic(row,normalized.get(row.cik))),rows,snapshots:rows.map(row=>publicSnapshot(row,{cik:row.cik,as_of_date:new Date(stamp(asOf)).toISOString().slice(0,10)},normalized.get(row.cik)))};
}

export function classifySic(sic,submissions={}){
 const code=String(sic??'');
 if(!/^\d{4}$/.test(code)||code==='0000')return {profile:'UNKNOWN',sector:null};
 const n=Number(code);
 const foreign=Array.isArray(submissions.filings?.recent?.form)&&submissions.filings.recent.form.some(f=>['20-F','40-F','20-F/A','40-F/A'].includes(f));
 return {profile:(foreign||(n>=6000&&n<=6799))?'EXCLUDED':'GENERAL',sector:code.slice(0,2)};
}
// Only independently verified, same-date, same-security share/price basis evidence.
// No valuation is inferred from diluted weighted-average shares.
export function verifiedValuation(e,cik,symbol,asOf){
 const missing={market_cap:null,ev:null};
 if(!e||e.cik!==cik||e.symbol!==symbol||!day(e.date)||!Number.isFinite(stamp(asOf))||e.date>=new Date(stamp(asOf)).toISOString().slice(0,10)||!Number.isFinite(stamp(e.acceptance_at))||stamp(e.acceptance_at)>stamp(asOf)||e.priceBasis!=='UNADJUSTED'||e.shareBasis!=='ACTUAL_OUTSTANDING'||e.shareDate!==e.date||!Number.isFinite(e.price)||e.price<=0||!Number.isFinite(e.shares)||e.shares<=0)return missing;
 // The caller must authenticate the evidence; this pure function checks its consistency.
 if(e.verified!==true)return missing;
 const cap=e.price*e.shares;
 if(!Number.isFinite(cap))return missing;
 const ev=Number.isFinite(e.debt)&&e.debt>=0&&Number.isFinite(e.cash)&&e.cash>=0?cap+e.debt-e.cash:null;
 return {market_cap:cap,ev:Number.isFinite(ev)&&ev>0?ev:null};
}

 // SEC actual outstanding shares are distinct from diluted weighted averages.
export function actualShareObservations(doc,submissions,cik,asOf){
 if(String(doc?.cik).padStart(10,'0')!==cik||String(submissions?.cik).padStart(10,'0')!==cik||!Number.isFinite(stamp(asOf)))throw Error('V4_SHARE_IDENTITY_INVALID');
 const index=acceptanceIndex(submissions),out=new Map(),conflicts=new Set();
 for(const [namespace,tag] of [['dei','EntityCommonStockSharesOutstanding'],['us-gaap','CommonStockSharesOutstanding']]){
  for(const r of doc.facts?.[namespace]?.[tag]?.units?.shares??[]){
   const a=index.get(r.accn);
   if(!a||a.form_type!==r.form||a.filed!==r.filed||stamp(a.acceptance_at)>stamp(asOf)||!day(r.end)||r.end>r.filed||r.start!=null||!Number.isSafeInteger(r.val)||r.val<=0)continue;
   const key=r.accn+':'+r.end;
   if(out.has(key)&&out.get(key).shares!==r.val)conflicts.add(key);
   out.set(key,{cik,shareDate:r.end,shares:r.val,acceptance_at:a.acceptance_at,accession:r.accn,shareBasis:'ACTUAL_OUTSTANDING'});
  }
 }
 for(const key of conflicts)out.delete(key);
 return [...out.values()];
}

// Private research diagnostics only; never included in publicSnapshot.
export function cashAxisDiagnostic(row,f){return {cik:row.cik,sector:f.sector,profile:f.profile,cashAxisMissing:!Number.isFinite(row.axes.C),missingInputs:['operating_income','income_tax','pretax_income','avg_invested_capital','total_debt','stockholders_equity','cash'].filter(k=>!Number.isFinite(f[k])),nonpositiveCapital:Number.isFinite(f.avg_invested_capital)&&f.avg_invested_capital<=0};}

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
// Only explicit US GAAP USD mappings. No debt component summation or currency conversion.
const tags={
 revenue:['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet'],
 gross_profit:['GrossProfit'],operating_income:['OperatingIncomeLoss'],net_income:['NetIncomeLoss'],
 pretax_income:['IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest'],
 income_tax:['IncomeTaxExpenseBenefit'],ocf:['NetCashProvidedByUsedInOperatingActivities'],
 capex:['PaymentsToAcquirePropertyPlantAndEquipment'],da:['DepreciationDepletionAndAmortization'],
 interest_expense:['InterestExpense'],cash:['CashAndCashEquivalentsAtCarryingValue'],
 short_term_investments:['ShortTermInvestments'],total_debt:['DebtCurrentAndNoncurrent'],
 current_assets:['AssetsCurrent'],current_liabilities:['LiabilitiesCurrent'],total_assets:['Assets'],
 stockholders_equity:['StockholdersEquity']
};
const flows=new Set(['revenue','gross_profit','operating_income','net_income','pretax_income','income_tax','ocf','capex','da','interest_expense']);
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
   if(selected.has(key)&&selected.get(key).value_num!==r.val)conflicts.add(key);
   selected.set(key,value);
  }
 }
 for(const k of conflicts)selected.delete(k);
 return [...selected.values()];
}

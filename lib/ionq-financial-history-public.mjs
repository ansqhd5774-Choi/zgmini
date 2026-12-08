// #1883: isolated public SEC history. Never expose a research wrapper or paid inputs.
export const IONQ_HISTORY_KEY='public:company:ionq:history:v1';
const schema='ZGMINI_IONQ_PUBLIC_HISTORY_V1',cik='0001824920';
const defs=[
 ['revenue','RevenueFromContractWithCustomerExcludingAssessedTax','USD','flow'],
 ['operatingIncome','OperatingIncomeLoss','USD','flow'],
 ['parentIncome','NetIncomeLoss','USD','flow'],
 ['consolidatedIncome','ProfitLoss','USD','flow'],
 ['basicEps','EarningsPerShareBasic','USD/shares','eps'],
 ['assets','Assets','USD','balance'],['liabilities','Liabilities','USD','balance'],
 ['parentEquity','StockholdersEquity','USD','balance'],
 ['cash','CashAndCashEquivalentsAtCarryingValue','USD','balance'],
 ['operatingCashFlow','NetCashProvidedByUsedInOperatingActivities','USD','cashflow'],
 ['coverShares','EntityCommonStockSharesOutstanding','shares','cover'],
 ['balanceShares','CommonStockSharesOutstanding','shares','balance']
];
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const ends=['03-31','06-30','09-30','12-31'],starts=['01-01','04-01','07-01','10-01'];
const keys=['quarterly','annual','cumulative','points'];
const validValue=(v,unit)=>Number.isFinite(v)&&(unit==='USD/shares'||Number.isSafeInteger(v))&&(unit!=='shares'||v>=0);
function source(r,unit,asOf){
 if(!r||!/^\d{10}-\d{2}-\d{6}$/.test(r.accession??'')||!['10-K','10-Q','10-K/A','10-Q/A'].includes(r.form)||!day(r.filed)||!day(r.end)||r.end>r.filed||r.filed>asOf||!(r.start===null||day(r.start)&&r.start<=r.end)||!validValue(r.value,unit))return null;
 return {accession:r.accession,filed:r.filed,form:r.form,start:r.start,end:r.end,value:r.value};
}
function point(p,kind,key,unit,asOf,firstYear){
 if(!p||!day(p.end)||p.end>asOf||p.end.slice(0,4)<firstYear||!Array.isArray(p.sources))return null;
 const y=p.end.slice(0,4),q=ends.indexOf(p.end.slice(5)),jan=y+'-01-01';
 if(key==='points'){
  if(!['balance','cover'].includes(kind)||p.start!==null||kind==='balance'&&q<0)return null;
 }else{
  if(['balance','cover'].includes(kind)||q<0||p.start!==(key==='quarterly'?y+'-'+starts[q]:jan)||key==='annual'&&q!==3||key==='cumulative'&&kind!=='cashflow'||key!=='annual'&&y===firstYear)return null;
 }
 if(p.method==='MISSING'){
  if(key==='points'||p.value!==null||p.sources.length||!['CONFLICT','NOT_REPORTED','EPS_NOT_ADDITIVE','DERIVATION_UNVERIFIED'].includes(p.reason))return null;
  return {start:p.start,end:p.end,value:null,method:'MISSING',reason:p.reason,sources:[]};
 }
 if(!validValue(p.value,unit))return null;
 const src=p.sources.map(r=>source(r,unit,asOf));
 if(src.some(r=>!r))return null;
 if(p.method==='REPORTED'){
  if(src.length!==1||src[0].start!==p.start||src[0].end!==p.end||src[0].value!==p.value)return null;
 }else if(p.method==='DERIVED_DIFFERENCE'){
  if(key!=='quarterly'||q<1||!(kind==='cashflow'||kind==='flow'&&q===3)||src.length!==2)return null;
  const [a,b]=src;
  if(a.start!==jan||b.start!==jan||a.end!==p.end||b.end!==y+'-'+ends[q-1]||a.filed<b.filed||a.form.endsWith('/A')||b.form.endsWith('/A')||a.value-b.value!==p.value)return null;
 }else return null;
 return {start:p.start,end:p.end,value:p.value,method:p.method,sources:src};
}
export function projectIonqHistory(input,asOf){
 if(!day(asOf)||input?.ticker!=='IONQ'||input.cik!==cik||!day(input.asOf)||input.asOf>asOf||!Array.isArray(input.series)||input.series.length!==defs.length)return null;
 const firstYear=String(Number(input.asOf.slice(0,4))-3),series=[];
 for(const [id,tag,unit,kind] of defs){
  const found=input.series.filter(s=>s?.id===id);
  if(found.length!==1)return null;
  const s=found[0];
  if(s.tag!==tag||s.unit!==unit||s.kind!==kind)return null;
  const out={id,tag,unit,kind};
  for(const key of keys){
   if(!Array.isArray(s[key])||s[key].length>40)return null;
   const ps=s[key].map(p=>point(p,kind,key,unit,input.asOf,firstYear));
   if(ps.some(p=>!p)||ps.some((p,i)=>i>0&&p.end<=ps[i-1].end))return null;
   out[key]=ps;
  }
  const required=['balance','cover'].includes(kind)?'points':'quarterly';
  if(!out[required].some(p=>p.value!==null)||!['balance','cover'].includes(kind)&&!out.annual.some(p=>p.value!==null))return null;
  series.push(out);
 }
 // A single latest reporting-period anchor, not a clock-driven expiry.
 const revenue=series[0],latest=[...revenue.quarterly,...revenue.annual].filter(p=>p.method==='REPORTED').sort((a,b)=>b.end.localeCompare(a.end)||b.sources[0].filed.localeCompare(a.sources[0].filed))[0];
 if(!latest)return null;
 const anchor={periodEnd:latest.end,filed:latest.sources[0].filed,accession:latest.sources[0].accession};
 if(anchor.periodEnd<'2026-09-30')return null;
 const points=series.flatMap(s=>keys.flatMap(k=>s[k]));
 const counts={reported:points.filter(p=>p.method==='REPORTED').length,derived:points.filter(p=>p.method==='DERIVED_DIFFERENCE').length,missing:points.filter(p=>p.method==='MISSING').length};
 return {schema,ticker:'IONQ',cik,asOf:input.asOf,anchor,series,counts};
}
export function parseIonqHistory(body,asOf){
 if(body?.schema!==schema)return null;
 const canonical=projectIonqHistory(body,asOf);
 return canonical&&JSON.stringify(canonical)===JSON.stringify(body)?canonical:null;
}
export async function readIonqHistory(db,now=Date.now()){
 if(!db?.prepare||!Number.isSafeInteger(now)||now<1)return null;
 try{
  const r=await db.prepare('SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?').bind(IONQ_HISTORY_KEY).first();
  if(!r||!Number.isSafeInteger(Number(r.stored_at))||Number(r.stored_at)<1||Number(r.stored_at)>now)return null;
  return parseIonqHistory(JSON.parse(r.body),new Date(now).toISOString().slice(0,10));
 }catch{return null;}
}

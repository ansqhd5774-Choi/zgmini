// #1883 public display contract: fixed IONQ identity, SEC facts only.
export const IONQ_PUBLIC_KEY='public:company:ionq:filing:v1';
export const IONQ_BASELINE=Object.freeze({periodEnd:'2026-09-30',filed:'2026-11-05',accession:'0001193125-26-449829'});
const fields=[
 ['revenue','RevenueFromContractWithCustomerExcludingAssessedTax','USD','duration'],
 ['operatingIncome','OperatingIncomeLoss','USD','duration'],
 ['parentIncome','NetIncomeLoss','USD','duration'],
 ['consolidatedIncome','ProfitLoss','USD','duration'],
 ['basicEps','EarningsPerShareBasic','USD/shares','duration'],
 ['assets','Assets','USD','balance'],['liabilities','Liabilities','USD','balance'],
 ['parentEquity','StockholdersEquity','USD','balance'],
 ['totalEquity','StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest','USD','balance'],
 ['cash','CashAndCashEquivalentsAtCarryingValue','USD','balance'],
 ['operatingCashFlow','NetCashProvidedByUsedInOperatingActivities','USD','ytd'],
 ['shares','EntityCommonStockSharesOutstanding','shares','cover']
];
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const sourceFor=accn=>'https://www.sec.gov/Archives/edgar/data/1824920/'+accn.replace(/-/g,'')+'/'+accn+'-index.htm';
export function compareIonqFilings(a,b){
 if(a.periodEnd<b.periodEnd||a.filed<b.filed)return -1;
 if(a.periodEnd>b.periodEnd||a.filed>b.filed)return 1;
 return a.accession===b.accession?0:null;
}
// Projection strips research metadata, price data and arbitrary text.
export function projectIonqFiling(input,asOf){
 if(!day(asOf)||input?.ticker!=='IONQ'||input.cik!=='0001824920'||!day(input.periodEnd)||!day(input.filed)||input.periodEnd>input.filed||input.filed>asOf||!/^\d{10}-\d{2}-\d{6}$/.test(input.accession??'')||!['10-Q','10-Q/A','10-K','10-K/A'].includes(input.form)||!Array.isArray(input.fields)||input.fields.length!==12)return null;
 const annual=input.form.startsWith('10-K'),year=input.periodEnd.slice(0,4),end=input.periodEnd;
 const starts={'03-31':'01-01','06-30':'04-01','09-30':'07-01'};
 const monthDay=end.slice(5),qstart=annual?(monthDay==='12-31'?'01-01':null):starts[monthDay];
 if(!qstart||input.source!==sourceFor(input.accession))return null;
 const out=[];
 for(const [id,tag,unit,kind] of fields){
  const matches=input.fields.filter(f=>f?.id===id);
  if(matches.length!==1)return null;
  const f=matches[0];
  if(f.tag!==tag||f.unit!==unit||f.available!==1||!Number.isFinite(f.value)||!day(f.end))return null;
  if(kind==='cover'){if(f.start!==null||f.end<end||f.end>input.filed||!Number.isSafeInteger(f.value)||f.value<0)return null;}
  else if(f.end!==end||f.start!==(kind==='balance'?null:year+'-'+(kind==='ytd'?'01-01':qstart)))return null;
  out.push({id,tag,unit,available:1,value:f.value,start:f.start,end:f.end});
 }
 const body={schema:'ZGMINI_IONQ_PUBLIC_FILING_V1',ticker:'IONQ',cik:'0001824920',form:input.form,periodEnd:end,filed:input.filed,accession:input.accession,source:sourceFor(input.accession),fields:out};
 const order=compareIonqFilings(body,IONQ_BASELINE);
 return order===null||order<0?null:body;
}
export function parseIonqPublic(body,asOf){
 if(body?.schema!=='ZGMINI_IONQ_PUBLIC_FILING_V1')return null;
 const canonical=projectIonqFiling(body,asOf);
 return canonical&&JSON.stringify(canonical)===JSON.stringify(body)?canonical:null;
}
export async function readIonqPublic(db,now=Date.now()){
 if(!db?.prepare||!Number.isSafeInteger(now)||now<1)return null;
 try{
  const row=await db.prepare('SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?').bind(IONQ_PUBLIC_KEY).first();
  if(!row||!Number.isSafeInteger(Number(row.stored_at))||Number(row.stored_at)<1||Number(row.stored_at)>now)return null;
  return parseIonqPublic(JSON.parse(row.body),new Date(now).toISOString().slice(0,10));
 }catch{return null;}
}

// SEC EDGAR classification, independent of market-cap grades and vendor taxonomy.
export const SEC_CALENDAR_TAXONOMY_KEY='market-calendar:earnings-taxonomy-sec-public';
export const SEC_CREDIT_URL='https://www.sec.gov/search-filings/standard-industrial-classification-sic-code-list';
const tickerPattern=/^[A-Z0-9][A-Z0-9.\-]{0,11}$/;
const label=v=>typeof v==='string'&&v===v.trim()&&v.length>0&&v.length<=100&&!/[<>\x00-\x1f\x7f]/.test(v);
const listed=new Set(['NASDAQ','NYSE','NYSE AMERICAN']);
function sector(sic){
 const n=Number(sic);
 for(const [lo,hi,name] of [[100,999,'Agriculture, Forestry and Fishing'],[1000,1499,'Mining'],[1500,1799,'Construction'],[2000,3999,'Manufacturing'],[4000,4999,'Transportation and Utilities'],[5000,5199,'Wholesale Trade'],[5200,5999,'Retail Trade'],[6000,6799,'Finance, Insurance and Real Estate'],[7000,8999,'Services']])
  if(n>=lo&&n<=hi)return 'SEC SIC: '+name;
 return null;
}
export function buildSecCalendarTaxonomy(records){
 if(!Array.isArray(records)||records.length>10000)throw Error('SEC_TAXONOMY_INPUT_INVALID');
 const byTicker=new Map(),conflicts=new Set();
 for(const {cik,document:d} of records){
  if(!/^\d{10}$/.test(cik??'')||!d||!/^\d{1,10}$/.test(String(d.cik??''))||String(d.cik).padStart(10,'0')!==cik||
   !Array.isArray(d.tickers)||!Array.isArray(d.exchanges)||d.tickers.length!==d.exchanges.length||!label(d.sicDescription))continue;
  const sic=String(d.sic??'').padStart(4,'0'),group=/^\d{4}$/.test(sic)?sector(sic):null;
  if(!group)continue;
  for(let i=0;i<d.tickers.length;i++){
   const t=d.tickers[i],ex=String(d.exchanges[i]??'').toUpperCase();
   if(typeof t!=='string'||!tickerPattern.test(t)||!listed.has(ex))continue;
   const row={cik,sector:group,industry:d.sicDescription,sic};
   const prev=byTicker.get(t);
   if(prev&&JSON.stringify(prev)!==JSON.stringify(row))conflicts.add(t);
   else byTicker.set(t,row);
  }
 }
 for(const t of conflicts)byTicker.delete(t);
 const rows=Object.fromEntries([...byTicker].sort(([a],[b])=>a.localeCompare(b)).map(([t,{sector,industry,sic}])=>[t,{sector,industry,sic}]));
 return {status:'READY_SEC_TAXONOMY',creditUrl:SEC_CREDIT_URL,classifiedCount:Object.keys(rows).length,rows};
}
export function validateSecCalendarTaxonomy(v){
 if(v?.status!=='READY_SEC_TAXONOMY'||v.creditUrl!==SEC_CREDIT_URL||!v.rows||typeof v.rows!=='object'||Array.isArray(v.rows)||
 Object.keys(v).sort().join(',')!=='classifiedCount,creditUrl,rows,status')return null;
 const keys=Object.keys(v.rows);
 if(!keys.length||keys.length>10000||v.classifiedCount!==keys.length)return null;
 if(keys.some(t=>{const r=v.rows[t];return !tickerPattern.test(t)||!r||Object.keys(r).sort().join(',')!=='industry,sector,sic'||!/^\d{4}$/.test(r.sic)||!sector(r.sic)||r.sector!==sector(r.sic)||!label(r.industry)}))return null;
 return v;
}
// Preserve all existing vendor labels; SEC fills missing exact tickers only.
export function mergeSecCalendarRows(existing,sec){
 const valid=validateSecCalendarTaxonomy(sec);
 if(!valid)return existing??null;
 const rows=Object.assign(Object.create(null),existing?.rows??{});
 for(const [t,r] of Object.entries(valid.rows))if(!Object.hasOwn(rows,t))rows[t]={sector:r.sector,industry:r.industry};
 return {...(existing??{}),rows,secCreditUrl:valid.creditUrl};
}

// #1883 private valuation readiness: no public output, no operational writes.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const sha=b=>createHash('sha256').update(b).digest('hex');
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const read=(f,max)=>{const s=fs.lstatSync(f);if(!s.isFile()||s.isSymbolicLink()||s.size<1||s.size>max)throw Error('INPUT_INVALID');const b=fs.readFileSync(f);if(b.length!==s.size)throw Error('INPUT_CHANGED');return {bytes:b,doc:JSON.parse(b.toString('utf8'))};};
function valuationInputs(history,bps,ttm,date,close){
 if(history?.ticker!=='IONQ'||history?.cik!=='0001824920'||history.anchor?.filed>date||!Number.isFinite(close)||close<=0||!Array.isArray(history.series)||!Array.isArray(bps?.series)||!Array.isArray(ttm?.series))throw Error('VALUATION_INPUT_INVALID');
 const anchor=history.anchor.periodEnd,accession=history.anchor.accession;
 const unique=(arr,id)=>{const a=arr.filter(s=>s.id===id);if(a.length!==1)throw Error('SERIES_INVALID');return a[0];};
 const pick=(arr,end)=>{const a=arr.filter(p=>p.end===end);return a.length===1?a[0]:null;};
 const point=id=>{const p=pick(unique(history.series,id).points,anchor);if(p?.method!=='REPORTED'||p.sources?.length!==1||p.sources[0].accession!==accession||p.sources[0].filed!==history.anchor.filed||p.sources[0].value!==p.value||!Number.isFinite(p.value))throw Error('BALANCE_ANCHOR_INVALID');return p;};
 const equity=point('parentEquity'),shares=point('balanceShares'),cash=point('cash');
 if(!Number.isSafeInteger(shares.value)||shares.value<=0)throw Error('SHARES_INVALID');
 const book=pick(unique(bps.series,'bookValuePerShare').points,anchor);
 if(!book||book.reason!==null||book.value!==equity.value/shares.value)throw Error('BPS_PARITY_INVALID');
 const revenue=pick(unique(ttm.series,'revenue').points,anchor);
 const quarters=unique(history.series,'revenue').quarterly.filter(p=>p.end<=anchor).slice(-4);
 if(quarters.length!==4||quarters.some(p=>!Number.isFinite(p.value))||revenue?.method!=='TTM_QUARTER_SUM'||revenue.reason!==null||revenue.start!==quarters[0].start||revenue.value!==quarters.reduce((a,p)=>a+p.value,0)||revenue.value<=0)throw Error('TTM_PARITY_INVALID');
 const cover=unique(history.series,'coverShares').points.filter(p=>p.end<=date&&p.method==='REPORTED'&&p.sources?.length===1&&p.sources[0].filed<=date&&p.sources[0].value===p.value&&Number.isSafeInteger(p.value)&&p.value>0).sort((a,b)=>b.end.localeCompare(a.end))[0];
 if(!cover)throw Error('COVER_SHARES_MISSING');
 const marketCap=close*cover.value;
 const row=(id,value,reason)=>({id,value,reason});
 return {status:'CANDIDATE',ticker:'IONQ',priceDate:date,priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',shareDate:cover.end,financialPeriod:anchor,filingDate:history.anchor.filed,metrics:[row('marketCapEstimate',marketCap,'LAST_DISCLOSED_SHARES_NOT_CURRENT'),row('priceToBookReference',book.value>0?close/book.value:null,book.value>0?'HISTORICAL_BOOK_BASIS_SPLIT_ALIGNMENT_UNVERIFIED':'NONPOSITIVE_BOOK'),row('priceToSalesEstimate',marketCap/revenue.value,'LAST_DISCLOSED_SHARES_NOT_CURRENT'),row('priceToEarnings',null,'TTM_EPS_UNVERIFIED'),row('enterpriseValue',null,'INTEREST_BEARING_DEBT_AND_OTHER_EV_COMPONENTS_UNVERIFIED'),row('enterpriseValueToSales',null,'EV_UNVERIFIED')],inputs:{bookValuePerShare:book.value,ttmRevenue:revenue.value,cash:cash.value},splitBasisVerified:false,providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
export function inspectIonqValuation(dir,history,bps,ttm,readiness,date){
 if(!day(date)||readiness?.ticker!=='IONQ'||readiness.lastValid!==date||readiness.priceMode!=='SPLIT_ADJUSTED_DAILY_CLOSE'||readiness.observations?.filter(x=>x.date===date&&x.status==='VALID').length!==1)throw Error('READINESS_BINDING_INVALID');
 const r=read(path.join(dir,date+'.parquet.json'),32768).doc;
 const p=read(path.join(dir,date+'.parquet.rows.json'),32*1024*1024);
 if(r.schema!=='ZGMINI_MP_PAID_FILE_V1'||r.plan!=='full'||r.assetType!=='stock_daily'||r.date!==date||r.priceMode!=='SPLIT_ADJUSTED_DAILY_CLOSE'||r.rawPublished!==false||!Number.isSafeInteger(r.rows)||r.rows<1||!Number.isSafeInteger(r.bytes)||r.bytes<1||!/^([a-f0-9]{64})$/.test(r.sha256??'')||r.projectionSha256!==sha(p.bytes)||p.doc.sha256!==r.sha256||!Array.isArray(p.doc.rows)||p.doc.rows.length!==r.rows)throw Error('PROJECTION_UNVERIFIED');
 const rows=p.doc.rows.filter(x=>x?.symbol==='IONQ');
 if(rows.length!==1||rows[0].date!==date||!Number.isFinite(rows[0].close)||rows[0].close<=0||!Number.isFinite(rows[0].volume)||rows[0].volume<0)throw Error('IONQ_ROW_UNVERIFIED');
 return {...valuationInputs(history,bps,ttm,date,rows[0].close),projectionSha256:r.projectionSha256,rawParquetRehashed:false};
}

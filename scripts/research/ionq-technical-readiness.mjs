// #1883: IONQ-only stored daily projection readiness, not publication.
// Read receipt and projection once per date; never decode raw parquet or scan
// other symbols for coverage, return prices, volumes, or a reconstructible series.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const sha=b=>createHash('sha256').update(b).digest('hex');
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const read=(f,max)=>{const s=fs.lstatSync(f);if(!s.isFile()||s.isSymbolicLink()||s.size<1||s.size>max)throw Error('INPUT_INVALID');const b=fs.readFileSync(f);if(b.length!==s.size)throw Error('INPUT_CHANGED');return {bytes:b,doc:JSON.parse(b.toString('utf8'))};};
export function inspectIonqTechnicalReadiness(dir,from,through){
 if(!day(from)||!day(through)||from>through||Date.parse(through)-Date.parse(from)>380*86400000)throw Error('DATE_SCOPE_INVALID');
 const names=fs.readdirSync(dir);
 const dates=[...new Set(names.flatMap(n=>{const m=/^(\d{4}-\d{2}-\d{2})\.parquet\.(?:rows\.)?json$/.exec(n);return m&&day(m[1])&&m[1]>=from&&m[1]<=through?[m[1]]:[];}))].sort();
 if(dates.length>270)throw Error('DATE_SCOPE_LIMIT');
 const observations=[];
 for(const date of dates){
  let status='VALID';
  try{
   const r=read(path.join(dir,date+'.parquet.json'),32768).doc;
   const p=read(path.join(dir,date+'.parquet.rows.json'),32*1024*1024);
   const failed=[
    ['SCHEMA',r.schema==='ZGMINI_MP_PAID_FILE_V1'],
    ['PLAN',r.plan==='full'],['ASSET_TYPE',r.assetType==='stock_daily'],
    ['DATE',r.date===date],['PRICE_MODE',r.priceMode==='SPLIT_ADJUSTED_DAILY_CLOSE'],
    ['RAW_PUBLICATION',r.rawPublished===false],
    ['ROW_COUNT',Number.isSafeInteger(r.rows)&&r.rows>0],
    ['RAW_BYTE_COUNT',Number.isSafeInteger(r.bytes)&&r.bytes>0],
    ['RAW_SHA_FORMAT',/^[a-f0-9]{64}$/.test(r.sha256??'')],
    ['PROJECTION_SHA',r.projectionSha256===sha(p.bytes)],
    ['RAW_SHA_REFERENCE',p.doc.sha256===r.sha256],
    ['PROJECTION_ROW_COUNT',Array.isArray(p.doc.rows)&&p.doc.rows.length===r.rows]
   ].find(([,ok])=>!ok);
   if(failed)status='MISMATCH_'+failed[0];
   else{
    const match=p.doc.rows.filter(x=>x?.symbol==='IONQ');
    if(match.length===0)status='IONQ_ABSENT';
    else if(match.length!==1)status='IONQ_DUPLICATE';
    else if(match[0].date!==date||!Number.isFinite(match[0].close)||match[0].close<=0||!Number.isFinite(match[0].volume)||match[0].volume<0)status='IONQ_INVALID';
   }
  }catch(e){status=e?.code==='ENOENT'?'MISSING_PAIR':'READ_INVALID';}
  observations.push({date,status});
 }
 const valid=observations.filter(o=>o.status==='VALID'),counts={};
 for(const o of observations)counts[o.status]=(counts[o.status]??0)+1;
 let suffix=0;for(let i=observations.length-1;i>=0&&observations[i].status==='VALID';i--)suffix++;
 const windows=[['RSI14_MINIMUM',15],['SMA20',20],['SMA50',50],['SMA200',200],['VOLUME20',20],['RETURN20',21],['RETURN60',61],['RETURN120',121],['RETURN250',251]].map(([id,required])=>({id,required,available:suffix>=required&&observations.at(-1)?.date===through}));
 return {status:'CANDIDATE',ticker:'IONQ',from,through,dates:dates.length,valid:valid.length,counts,firstValid:valid[0]?.date??null,lastValid:valid.at(-1)?.date??null,consecutiveValidStoredDates:suffix,windows,observations,priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',rawParquetRehashed:false,independentTradingCalendarVerified:false,providerCalls:0,operationalWrites:0,publicationAllowed:false};
}

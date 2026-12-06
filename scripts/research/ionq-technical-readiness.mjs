// #1883: IONQ-only stored daily projection readiness, not publication.
// Read receipt and projection once per date; never decode raw parquet or scan
// other symbols for coverage, return prices, volumes, or a reconstructible series.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const sha=b=>createHash('sha256').update(b).digest('hex');
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const read=(f,max)=>{const s=fs.lstatSync(f);if(!s.isFile()||s.isSymbolicLink()||s.size<1||s.size>max)throw Error('INPUT_INVALID');const b=fs.readFileSync(f);if(b.length!==s.size)throw Error('INPUT_CHANGED');return {bytes:b,doc:JSON.parse(b.toString('utf8'))};};
function scanIonqTechnicalReadiness(dir,from,through,onValid){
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
    else if(onValid)onValid({date,close:match[0].close,volume:match[0].volume});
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

export function inspectIonqTechnicalReadiness(dir,from,through){return scanIonqTechnicalReadiness(dir,from,through);}

// D104: fixed, independently reviewed NYSE session range; not a general calendar.
function expectedTechnicalDates(){
 const holidays=new Set(['2025-12-25','2026-01-01','2026-01-19','2026-02-16','2026-04-03','2026-05-25','2026-06-19','2026-07-03','2026-09-07','2026-11-26']);
 const dates=[];
 for(let t=Date.UTC(2025,10,28);t<=Date.UTC(2026,11,2);t+=86400000){const d=new Date(t),s=d.toISOString().slice(0,10);if(d.getUTCDay()!==0&&d.getUTCDay()!==6&&!holidays.has(s))dates.push(s);}
 return dates;
}
export function buildTechnicalCandidates(rows,expected){
 const defs=[['RSI14',15],['SMA20',20],['SMA50',50],['SMA200',200],['VOLUME20',20],['RETURN20',21],['RETURN60',61],['RETURN120',121],['RETURN250',251]];
 const unavailable=reason=>({status:'INVALID',reason,metrics:defs.map(([id,required])=>({id,required,value:null}))});
 if(!Array.isArray(rows)||!Array.isArray(expected)||expected.length<251||rows.length!==expected.length||expected.some((d,i)=>i>0&&d<=expected[i-1]))return unavailable('CALENDAR_COVERAGE');
 if(rows.some((r,i)=>!r||r.date!==expected[i]||!Number.isFinite(r.close)||r.close<=0||!Number.isFinite(r.volume)||r.volume<0))return unavailable('INPUT_INVALID_OR_GAP');
 const prices=rows.map(r=>r.close),volumes=rows.map(r=>r.volume),last=prices.at(-1);
 const avg=(a,n)=>a.slice(-n).reduce((sum,v)=>sum+v/n,0);
 let gain=0,loss=0;
 for(let i=1;i<=14;i++){const delta=prices[i]-prices[i-1];gain+=Math.max(delta,0)/14;loss+=Math.max(-delta,0)/14;}
 for(let i=15;i<prices.length;i++){const delta=prices[i]-prices[i-1];gain=gain*13/14+Math.max(delta,0)/14;loss=loss*13/14+Math.max(-delta,0)/14;}
 const rsi=gain===0&&loss===0?50:loss===0?100:gain===0?0:100-100/(1+gain/loss);
 const values=[rsi,avg(prices,20),avg(prices,50),avg(prices,200),avg(volumes,20),...([20,60,120,250].map(n=>100*(last/prices.at(-n-1)-1)))];
 if(values.some(x=>!Number.isFinite(x)))return unavailable('NONFINITE_METRIC');
 return {status:'CANDIDATE',reason:null,metrics:defs.map(([id,required],i)=>({id,required,value:values[i]}))};
}
// Latest values only, private research; no public projection or price series.
export function calculateIonqTechnicalCandidates(dir){
 const expected=expectedTechnicalDates(),rows=[];
 const audit=scanIonqTechnicalReadiness(dir,expected[0],expected.at(-1),r=>rows.push(r));
 const result=buildTechnicalCandidates(rows,expected);
 return {...result,ticker:'IONQ',through:expected.at(-1),expectedSessions:expected.length,validSessions:audit.valid,observedSessions:audit.dates,priceMode:audit.priceMode,formulaCandidate:'WILDER_RSI14_SMA_VOLUME_MEAN_SIMPLE_RETURN_V1',providerCalls:0,operationalWrites:0,publicationAllowed:false};
}

// D106 independent arithmetic audit: closed-form Wilder weights and direct sums.
function referenceTechnicalValues(rows){
 const p=rows.map(r=>r.close),last=p[p.length-1],n=p.length-1,q=13/14;
 let g=0,l=0;
 for(let i=1;i<=n;i++){const d=p[i]-p[i-1];const weight=i<=14?q**(n-14)/14:q**(n-i)/14;if(d>0)g+=weight*d;else l-=weight*d;}
 const mean=(key,k)=>{let sum=0;for(let i=rows.length-k;i<rows.length;i++)sum+=rows[i][key];return sum/k;};
 const result={RSI14:g+l===0?50:100*g/(g+l),SMA20:mean('close',20),SMA50:mean('close',50),SMA200:mean('close',200),VOLUME20:mean('volume',20)};
 for(const k of [20,60,120,250]){const prev=p[p.length-1-k];result['RETURN'+k]=100*(last-prev)/prev;}
 return result;
}
export function auditIonqTechnicalCandidates(dir,prior){
 const expected=expectedTechnicalDates(),rows=[];
 const scan=scanIonqTechnicalReadiness(dir,expected[0],expected.at(-1),r=>rows.push(r));
 const ids=['RSI14','SMA20','SMA50','SMA200','VOLUME20','RETURN20','RETURN60','RETURN120','RETURN250'];
 const countsOk=scan.valid===expected.length&&scan.dates===expected.length&&rows.length===expected.length&&rows.every((r,i)=>r.date===expected[i]);
 const provenanceOk=prior?.status==='CANDIDATE'&&prior.ticker==='IONQ'&&prior.through===expected.at(-1)&&prior.validSessions===expected.length&&prior.expectedSessions===expected.length&&prior.observedSessions===expected.length&&prior.priceMode===scan.priceMode&&prior.formulaCandidate==='WILDER_RSI14_SMA_VOLUME_MEAN_SIMPLE_RETURN_V1'&&prior.publicationAllowed===false&&Array.isArray(prior.metrics)&&prior.metrics.length===ids.length&&new Set(prior.metrics.map(m=>m.id)).size===ids.length;
 const ref=countsOk&&provenanceOk?referenceTechnicalValues(rows):{};
 const comparisons=ids.map(id=>{
  const a=ref[id],b=provenanceOk?prior.metrics.find(m=>m.id===id)?.value:undefined;
  const ok=Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(a),Math.abs(b));
  return {id,matched:ok,verified:ok?1:null};
 });
 const matched=comparisons.filter(c=>c.matched).length;
 return {status:matched===9?'CANDIDATE':'INVALID',matched,comparisons,countsOk,provenanceOk,expectedSessions:expected.length,validSessions:scan.valid,through:expected.at(-1),providerCalls:0,operationalWrites:0,publicationAllowed:false};
}

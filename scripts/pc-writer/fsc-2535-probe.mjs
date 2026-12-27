import {fetchFscRows,summarizeOptions} from '../../worker/korea-rev7-fsc.mjs';
export {fetchFscRows,summarizeOptions};
export async function probeFsc(env,date,{fetchImpl=globalThis.fetch}={}){
 if(!/^\d{8}$/.test(date))throw Error('FSC_DATE_INVALID');
 const result={date,publicationAllowed:false};
 for(const kind of ['stock','bond','derivative','options']){
  const {rows,totalCount,requests}=await fetchFscRows(env,kind,{basDt:date,...(kind==='options'?{prdCtg:'파생 옵션 코스피200'}:{})},{fetchImpl});
  if(rows.some(r=>r.basDt!==date))throw Error('FSC_DATE_MISMATCH');
  result[kind]={totalCount,requests,...(kind==='options'?summarizeOptions(rows,date):{indices:rows.map(r=>({name:r.idxNm,close:kind==='bond'?r.totBnfIdxClpr:r.clpr}))})};
 }
 return result;
}
export async function probeIndexHistory(env,kind,idxNm,beginBasDt,endBasDt,options={}){
 if(kind==='options'||!idxNm||!/^\d{8}$/.test(beginBasDt)||!/^\d{8}$/.test(endBasDt)||beginBasDt>=endBasDt)throw Error('FSC_HISTORY_FILTER');
 const {rows,requests}=await fetchFscRows(env,kind,{idxNm,beginBasDt,endBasDt},options);
 const dates=new Set();
 for(const r of rows){
  const value=kind==='bond'?r.totBnfIdxClpr:r.clpr;
  if(r.idxNm!==idxNm||!/^\d{8}$/.test(r.basDt)||r.basDt<beginBasDt||r.basDt>=endBasDt||dates.has(r.basDt)||value==null||String(value).trim()===''||!Number.isFinite(Number(value))||Number(value)<=0)throw Error('FSC_HISTORY_CONTRACT');
  dates.add(r.basDt);
 }
 const sorted=[...dates].sort();return {idxNm,requests,observations:sorted.length,first:sorted[0]??null,last:sorted.at(-1)??null,meets1030:sorted.length>=1030};
}

export async function probeEquities(env,date,options={}){
 if(!/^\d{8}$/.test(date))throw Error('FSC_DATE_INVALID');
 const {rows,totalCount,requests}=await fetchFscRows(env,'equities',{basDt:date},options);
 const markets={KOSPI:0,KOSDAQ:0},seen=new Set();
 for(const r of rows){
  if(r.basDt!==date||!r.isinCd||seen.has(r.isinCd))throw Error('FSC_EQUITY_ID_DATE');
  seen.add(r.isinCd);
  if(!Object.hasOwn(markets,r.mrktCtg))continue;
  for(const k of ['clpr','hipr','lopr','mkp','trqu','vs']){
   if(r[k]==null||!/^[-+]?\d+$/.test(String(r[k]))||!Number.isSafeInteger(Number(r[k]))||(k!=='vs'&&Number(r[k])<0))throw Error('FSC_EQUITY_FIELD');
  }
  markets[r.mrktCtg]++;
 }
 if(!markets.KOSPI||!markets.KOSDAQ)throw Error('FSC_EQUITY_MARKET_MISSING');
 const konexRows=rows.filter(r=>r.mrktCtg==='KONEX');
 const fields=['clpr','hipr','lopr','vs','trqu','trPrc','mrktTotAmt','lstgStCnt'];
 const valid=(r,k)=>r[k]!=null&&/^[-+]?\d+$/.test(String(r[k]))&&Number.isSafeInteger(Number(r[k]))&&(k==='vs'||Number(r[k])>=0);
 const konex={count:konexRows.length,traded:konexRows.filter(r=>valid(r,'trqu')&&Number(r.trqu)>0).length,validFields:Object.fromEntries(fields.map(k=>[k,konexRows.filter(r=>valid(r,k)).length]))};
 const ratio=(n,d)=>d>0?n/d:null;
 konex.missingFields=Object.fromEntries(fields.map(k=>[k,konexRows.filter(r=>r[k]==null||String(r[k]).trim()==='').length]));
 konex.invalidFields=Object.fromEntries(fields.map(k=>[k,konex.count-konex.validFields[k]-konex.missingFields[k]]));
 konex.validRates=Object.fromEntries(fields.map(k=>[k,ratio(konex.validFields[k],konex.count)]));
 konex.missingRates=Object.fromEntries(fields.map(k=>[k,ratio(konex.missingFields[k],konex.count)]));
 konex.invalidRates=Object.fromEntries(fields.map(k=>[k,ratio(konex.invalidFields[k],konex.count)]));
 konex.zeroVolume=konex.validFields.trqu-konex.traded;
 konex.zeroVolumeRate=ratio(konex.zeroVolume,konex.validFields.trqu);
 return {date,totalCount,requests,markets,konex,other:totalCount-markets.KOSPI-markets.KOSDAQ-konex.count,publicationAllowed:false};
}
export function createFscRequestBudget(fetchImpl,maxRequests){
 if(!Number.isSafeInteger(maxRequests)||maxRequests<1||maxRequests>2000)throw Error('FSC_REQUEST_BUDGET');
 let attempted=0;
 return {get attempted(){return attempted},fetch:async (...args)=>{
  if(attempted>=maxRequests)throw Error('FSC_REQUEST_BUDGET_EXHAUSTED');
  attempted++;
  return fetchImpl(...args);
 }};
}
export async function probeOptionContinuity(env,beginBasDt,endBasDt,{maxDates=20,maxRequests=100,fetchImpl=globalThis.fetch}={}){
 const budget=createFscRequestBudget(fetchImpl,maxRequests);
 fetchImpl=budget.fetch;
 if(!/^\d{8}$/.test(beginBasDt)||!/^\d{8}$/.test(endBasDt)||beginBasDt>=endBasDt||!Number.isInteger(maxDates)||maxDates<1||maxDates>1030)throw Error('FSC_CONTINUITY_RANGE');
 const calendar=await fetchFscRows(env,'stock',{idxNm:'코스피',beginBasDt,endBasDt},{fetchImpl});
 const dates=calendar.rows.map(r=>{if(r.idxNm!=='코스피'||!/^\d{8}$/.test(r.basDt)||r.basDt<beginBasDt||r.basDt>=endBasDt)throw Error('FSC_CALENDAR_CONTRACT');return r.basDt;}).sort();
 if(!dates.length||dates.length>maxDates||new Set(dates).size!==dates.length)throw Error('FSC_CALENDAR_LIMIT');
 let requests=calendar.requests;const observations=[],missing=[];
 for(const date of dates){
  const data=await fetchFscRows(env,'options',{basDt:date,prdCtg:'파생 옵션 코스피200'},{fetchImpl});
  requests+=data.requests;
  const summary=summarizeOptions(data.rows,date);
  if(summary.ratio===null)missing.push(date);
  else observations.push({date,ratio:summary.ratio,requests:data.requests});
 }
 return {expected:dates.length,observed:observations.length,missing,observations,requests,publicationAllowed:false};
}

export function summarizeKonexIndices(indices){
 const matches=indices.filter(r=>typeof r.name==='string'&&/코넥스|\bKONEX\b/i.test(r.name));
 const valid=matches.filter(r=>r.close!=null&&String(r.close).trim()!==''&&Number.isFinite(Number(r.close))&&Number(r.close)>0);
 return {provided:matches.length>0,validCount:valid.length,indices:matches,publicationAllowed:false};
}
export async function probeKonexContinuity(env,beginBasDt,endBasDt,{maxDates=20,maxRequests=100,fetchImpl=globalThis.fetch}={}){
 const budget=createFscRequestBudget(fetchImpl,maxRequests);
 if(!/^\d{8}$/.test(beginBasDt)||!/^\d{8}$/.test(endBasDt)||beginBasDt>=endBasDt||!Number.isInteger(maxDates)||maxDates<1||maxDates>20)throw Error('FSC_CONTINUITY_RANGE');
 const calendar=await fetchFscRows(env,'stock',{idxNm:'코스피',beginBasDt,endBasDt},{fetchImpl:budget.fetch});
 const dates=calendar.rows.map(r=>{if(r.idxNm!=='코스피'||!/^\d{8}$/.test(r.basDt)||r.basDt<beginBasDt||r.basDt>=endBasDt)throw Error('FSC_CALENDAR_CONTRACT');return r.basDt;}).sort();
 if(!dates.length||dates.length>maxDates||new Set(dates).size!==dates.length)throw Error('FSC_CALENDAR_LIMIT');
 const observations=[],missing=[];
 for(const date of dates){
  const sample=await probeEquities(env,date,{fetchImpl:budget.fetch});
  if(sample.konex.count===0)missing.push(date);
  else observations.push({date,...sample.konex});
 }
 return {calendar:'KOSPI_TRADING_DATES',expected:dates.length,observed:observations.length,missing,observations,coverageRate:observations.length/dates.length,requests:budget.attempted,publicationAllowed:false};
}

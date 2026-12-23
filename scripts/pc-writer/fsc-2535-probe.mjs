// #2535 research-only FSC probe. No database writes or secret output.
const operations={equities:['GetStockSecuritiesInfoService_V3','getStockPriceInfo_V3'],stock:['GetMarketIndexInfoService_V3','getStockMarketIndex_V3'],bond:['GetMarketIndexInfoService_V3','getBondMarketIndex_V3'],derivative:['GetMarketIndexInfoService_V3','getDerivationProductMarketIndex_V3'],options:['GetDerivativeProductInfoService_V3','getOptionsPriceInfo_V3']};
export async function fetchFscRows(env,kind,filters,{fetchImpl=globalThis.fetch,pageSize=10000,maxPages=100}={}){
 const op=operations[kind]; if(!op||!env.FSC_API_KEY)throw Error('FSC_CONFIGURATION');
 let key;try{key=decodeURIComponent(env.FSC_API_KEY)}catch{throw Error('FSC_KEY_ENCODING')}
 const rows=[];let total=null;
 for(let page=1;page<=maxPages;page++){
  const url=new URL('https://apis.data.go.kr/1160100/'+op.join('/'));
  url.search=new URLSearchParams({...filters,serviceKey:key,resultType:'json',pageNo:String(page),numOfRows:String(pageSize)});
  let res;try{res=await fetchImpl(url,{signal:AbortSignal.timeout(30000),redirect:'error'})}catch(e){if(e?.message==='FSC_REQUEST_BUDGET_EXHAUSTED')throw e;throw Error('FSC_NETWORK_ERROR')}
  if(!res.ok)throw Error('FSC_HTTP_'+res.status);
  let data;try{data=(await res.json()).response}catch{throw Error('FSC_JSON_ERROR')}
  if(String(data?.header?.resultCode)!=='00')throw Error('FSC_API_ERROR');
  const b=data.body,n=Number(b?.totalCount);
  if(b?.totalCount==null||!Number.isSafeInteger(n)||n<0||Number(b.pageNo)!==page||(total!==null&&total!==n))throw Error('FSC_PAGE_CONTRACT');
  total=n;const item=b.items?.item,batch=Array.isArray(item)?item:item?[item]:[];
  if(batch.some(x=>!x||typeof x!=='object'||Array.isArray(x)))throw Error('FSC_ROW_CONTRACT');
  rows.push(...batch);
  if(rows.length===total)return {rows,totalCount:total,requests:page};
  if(!batch.length||rows.length>total)throw Error('FSC_INCOMPLETE');
 }
 throw Error('FSC_PAGE_LIMIT');
}
export function summarizeOptions(rows,date){
 let put=0,call=0,putCount=0,callCount=0;const seen=new Set(),unknown=[];
 for(const r of rows){
  if(r.basDt!==date)throw Error('FSC_DATE_MISMATCH');
  if(r.prdCtg!=='파생 옵션 코스피200')continue;
  const m=/^코스피200\s+([CP])\s+\d{6}\s+(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.exec(r.itmsNm);
  if(!m){unknown.push(r.itmsNm);continue;}
  if(!r.isinCd||seen.has(r.isinCd))throw Error('FSC_DUPLICATE_OR_MISSING_ID');
  seen.add(r.isinCd);
  if(!/^\d+$/.test(String(r.trqu)))throw Error('FSC_VOLUME_INVALID');
  const v=Number(r.trqu);if(!Number.isSafeInteger(v))throw Error('FSC_VOLUME_INVALID');
  if(m[1]==='P'){put+=v;putCount++}else{call+=v;callCount++}
 }
 return {put,call,putCount,callCount,unknown,ratio:!unknown.length&&putCount&&callCount&&call>0?put/call:null};
}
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
 return {date,totalCount,requests,markets,other:totalCount-markets.KOSPI-markets.KOSDAQ,publicationAllowed:false};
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

// #2535 shared FSC transport and option aggregation. No database writes or secret output.
const operations={credit:['service/GetKofiaStatisticsInfoService','getGrantingOfCreditBalanceInfo'],capital:['service/GetKofiaStatisticsInfoService','getSecuritiesMarketTotalCapitalInfo'],equities:['GetStockSecuritiesInfoService_V3','getStockPriceInfo_V3'],stock:['GetMarketIndexInfoService_V3','getStockMarketIndex_V3'],bond:['GetMarketIndexInfoService_V3','getBondMarketIndex_V3'],derivative:['GetMarketIndexInfoService_V3','getDerivationProductMarketIndex_V3'],options:['GetDerivativeProductInfoService_V3','getOptionsPriceInfo_V3']};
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

export function summarizeKosdaqOptions(rows,date){
 let put=0,call=0,putCount=0,callCount=0;
 const seen=new Set();
 for(const r of rows){
  if(r.basDt!==date)throw Error('FSC_DATE_MISMATCH');
  const name=String(r.itmsNm??'');
  const match=/^코스닥\s*150\s+([CP])\s+\d{6}\s+(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.exec(name);
  if(!match)continue;
  if(!r.isinCd||seen.has(r.isinCd)||!/^\d+$/.test(String(r.trqu)))return null;
  seen.add(r.isinCd);
  const volume=Number(r.trqu);
  if(!Number.isSafeInteger(volume))return null;
  if(match[1]==='P'){put+=volume;putCount++;}else{call+=volume;callCount++;}
 }
 return putCount&&callCount&&call>0?put/call:null;
}

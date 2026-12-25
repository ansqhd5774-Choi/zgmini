import {fetchFscRows,summarizeOptions,summarizeKosdaqOptions} from './korea-rev7-fsc.mjs';
export const REV7_PROVIDER_POLICY=Object.freeze({
  bokBase:'https://ecos.bok.or.kr/api/',
  timeoutMs:15000,
  maxBodyBytes:24000000,
  minKospiRows:500,
  researchOnly:true,
  productionEligible:false,
});
const validDate=value=>typeof value==='string'&&/^\d{8}$/.test(value);
const num=value=>{
  if(value==null || (typeof value==='string'&&!value.trim())) return null;
  const n=Number(String(value).replaceAll(',',''));
  return Number.isFinite(n)?n:null;
};
const required=(value,code)=>{if(value==null)throw Error(code);return value;};

async function readJson(response,policy) {
  if (!response.ok) throw Error(`UPSTREAM_HTTP_${response.status}`);
  const reader=response.body?.getReader();
  if (!reader) throw Error('BODY_MISSING');
  let bytes=0,text='';const decoder=new TextDecoder();
  while (true) {
    const part=await reader.read();
    if (part.done) break;
    bytes+=part.value.byteLength;
    if (bytes>policy.maxBodyBytes) { await reader.cancel(); throw Error('BODY_LIMIT'); }
    text+=decoder.decode(part.value,{stream:true});
  }
  text+=decoder.decode();
  try { return JSON.parse(text.replace(/^\uFEFF/,'')); }
  catch { throw Error('INVALID_JSON'); }
}
async function timedFetch(url,options,fetchImpl,policy) {
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),policy.timeoutMs);
  try { return await readJson(await Reflect.apply(fetchImpl,globalThis,[url,{...options,signal:controller.signal}]),policy); }
  catch (error) { if (error?.name==='AbortError') throw Error('TIMEOUT'); throw error; }
  finally { clearTimeout(timer); }
}
async function bokValue(item,date,key,fetchImpl,policy) {
  if(typeof key!=='string'||!key.trim()) throw Error('BOK_KEY_MISSING');
  const url=new URL(`StatisticSearch/${encodeURIComponent(key.trim())}/json/kr/1/100/817Y002/D/${date}/${date}/${item}`,policy.bokBase);
  const json=await timedFetch(url,{headers:{Accept:'application/json'}},fetchImpl,policy);
  const rows=json?.StatisticSearch?.row;
  if(!Array.isArray(rows)||!rows.length) return null;
  const exact=rows.find(row=>String(row.TIME??'')===date);
  return num(exact?.DATA_VALUE);
}
function exact(rows,key,value) { return rows.find(row=>String(row?.[key]??'').trim()===value) ?? null; }
function stockRows(rows,date) {
  const seen=new Set(),result=[];
  for(const row of rows) {
    if(String(row.basDt??'')!==date) throw Error('KOSPI_STOCK_DATE_MISMATCH');
    const securityId=String(row.isinCd??'').trim();
    if(!securityId || seen.has(securityId)) throw Error('KOSPI_STOCK_IDENTITY_ERROR');
    seen.add(securityId);
    const close=num(row.clpr), high=num(row.hipr), low=num(row.lopr),
      changeAmount=num(row.vs), shareVolume=num(row.trqu);
    if(close==null||high==null||low==null||shareVolume==null||shareVolume<0) continue;
    result.push({date,securityId,shortCode:String(row.srtnCd??securityId),close,high,low,changeAmount,shareVolume});
  }
  result.sort((a,b)=>a.securityId.localeCompare(b.securityId));
  return result;
}

/** One-date Revision 7 provider read. FSC and ECOS daily observations; publication remains gated. */
export async function fetchRev7Date(date,{fscKey,bokKey,fetchImpl=globalThis.fetch,policy=REV7_PROVIDER_POLICY}={}) {
  if(!validDate(date)) throw Error('INVALID_DATE');
  let fscRequestCount=0,bokRequestCount=0;
  const fsc=async (kind,filters={})=>{const result=await fetchFscRows({FSC_API_KEY:fscKey},kind,{basDt:date,...filters},{fetchImpl:async (...args)=>{fscRequestCount++;return fetchImpl(...args);}});if(result.rows.some(row=>row.basDt!==date))throw Error('FSC_DATE_MISMATCH');return result.rows;};
  const bok=async item=>{bokRequestCount++;return bokValue(item,date,bokKey,fetchImpl,policy);};

  try {
  const indexRows=await fsc('stock');
  const kospi=exact(indexRows,'idxNm','코스피');
  const kospiClose=num(kospi?.clpr);
  if(kospiClose==null) {
    if(indexRows.length===0) return {
      requestedDate:date,status:'NO_TRADING_OBSERVATION',complete:true,rows:[],series:null,
      fscRequestCount,bokRequestCount,fetchedAt:new Date().toISOString(),
      researchOnly:true,productionEligible:false,
    };
    throw Error('KOSPI_EXACT_INDEX_MISSING');
  }

  const [bondRows,derivativeRows,kospiRows,optionRows,aaMinus3Y,bbbMinus3Y]=await Promise.all([
    fsc('bond'),
    fsc('derivative'),
    fsc('equities'),
    fsc('options',{prdCtg:'파생 옵션 코스피200'}),
    bok('010300000'),
    bok('010320000'),
  ]);

  // Optional market-specific input must not interrupt the established KOSPI feed.
  let kosdaqPCR=null;
  try { kosdaqPCR=summarizeKosdaqOptions(await fsc('options',{prdCtg:'파생 옵션 코스닥150'}),date); } catch { /* missing optional source */ }
  const vkospi=exact(derivativeRows,'idxNm','코스피 200 변동성지수');
  const ktb=exact(bondRows,'idxNm','KTB 지수');
  const prime=exact(bondRows,'idxNm','국고채프라임지수');
  const rows=stockRows(kospiRows.filter(row=>row.mrktCtg==='KOSPI'),date);
  const kosdaqRows=stockRows(kospiRows.filter(row=>row.mrktCtg==='KOSDAQ'),date);
  let konexRows=[];
  try {
    const raw=kospiRows.filter(row=>row.mrktCtg==='KONEX');
    const caps=new Map(raw.map(row=>[String(row.isinCd??'').trim(),{marketCap:num(row.mrktTotAmt),listedShares:num(row.lstgStCnt),tradeValue:num(row.trPrc)}]));
    const normalized=stockRows(raw,date).map(row=>({...row,...caps.get(row.securityId)}));
    if(normalized.length===raw.length)konexRows=normalized;
  } catch { /* optional KONEX input must not interrupt existing markets */ }
  const kosdaqClose=num(exact(indexRows,'idxNm','코스닥')?.clpr);
  if(rows.length<policy.minKospiRows) throw Error('KOSPI_STOCK_ROWS_TOO_LOW');
  const options=summarizeOptions(optionRows,date);
  required(options.ratio,'STANDARD_KOSPI200_OPTION_MISSING');

  const vkospi200Close=required(num(vkospi?.clpr),'VKOSPI200_MISSING');
  const ktbTotalReturn=required(num(ktb?.totBnfIdxClpr),'KTB_TOTAL_RETURN_MISSING');
  const governmentPrimeTotalReturn=num(prime?.totBnfIdxClpr);
  const junkSpread=Number.isFinite(aaMinus3Y)&&Number.isFinite(bbbMinus3Y)?bbbMinus3Y-aaMinus3Y:null;

  return {
    requestedDate:date,
    status:'SUCCESS',
    complete:true,
    rows,
    marketInputs:{KOSPI:{rows,close:kospiClose},KOSDAQ:{rows:kosdaqRows,close:kosdaqClose,putCallRatio:kosdaqPCR},KONEX:{rows:konexRows,close:null,putCallRatio:null,researchOnly:true}},
    series:{
      date,
      kospiClose,
      vkospi200Close,
      ktbTotalReturn,
      governmentPrimeTotalReturn,
      standardPutVolume:options.put,
      standardCallVolume:options.call,
      putCallRatio:options.ratio,
      aaMinus3Y,
      bbbMinus3Y,
      junkSpread,
    },
    quality:{
      kospiCount:rows.length,
      validHighCount:rows.filter(row=>Number.isFinite(row.high)).length,
      validLowCount:rows.filter(row=>Number.isFinite(row.low)).length,
      validShareVolumeCount:rows.filter(row=>Number.isFinite(row.shareVolume)).length,
    },
    fscRequestCount,
    bokRequestCount,
    fetchedAt:new Date().toISOString(),
    researchOnly:true,
    productionEligible:false,
  };
  } catch(error) {
    error.fscRequestCount=fscRequestCount;
    error.bokRequestCount=bokRequestCount;
    throw error;
  }
}

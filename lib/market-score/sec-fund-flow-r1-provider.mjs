import {secRequestIdentity} from './sec-request-identity.mjs';


const INDEX_URL="https://www.sec.gov/data-research/investment-management-data";
export function resolveLatestSecFundFlowWorkbook(html){
 const candidates=new Map();
 for(const match of String(html??"").matchAll(/href\s*=\s*["']([^"']+)["']/gi)){
  let url;try{url=new URL(match[1],INDEX_URL)}catch{continue;}
  if(url.protocol!=="https:"||!allowedHost(url.hostname))continue;
  const m=url.pathname.match(/^\/files\/(?:investment\/)?im-investment-registered-fund-statistics-xlsx-(\d{4})(03|06|09|12)\.xlsx$/i);
  if(!m)continue;
  const end=new Date(Date.UTC(+m[1],+m[2],0)).toISOString().slice(0,10);
  if(candidates.has(end)&&candidates.get(end)!==url.href)throw Error("SEC_FLOWS_XLSX_LINK_AMBIGUOUS");
  candidates.set(end,url.href);
 }
 const periodEnd=[...candidates.keys()].sort().at(-1);
 return periodEnd?{periodEnd,url:candidates.get(periodEnd)}:null;
}

const PAGE_URL="https://www.sec.gov/data-research/statistics-data-visualizations/registered-fund-statistics/registered-funds-flows";
const TABLE_TITLE="Aggregate Inflows, Outflows, and Net Flows of Index and Non-Index Funds (Percent of Net Assets)";
const SERIES_NAMES=Object.freeze({
  allNet:"All - Net",
  indexNet:"Index - Net",
  nonIndexNet:"Non-Index - Net",
  allOutflow:"All - Outflow",
});
const SERIES_NAME=SERIES_NAMES.allNet;
const SOURCE="U.S. SEC Registered Fund Statistics";
const USER_AGENT="ZGMINI/1.0 (+https://zgmini.kr)";

const finite=value=>typeof value==="number"&&Number.isFinite(value);
const monthKey=value=>typeof value==="string"&&/^\d{4}-\d{2}$/.test(value);
const allowedHost=host=>host==="www.sec.gov"||host==="sec.gov";

function partial(reason,meta={}){
  return {
    status:"PARTIAL",
    rows:[],
    source:SOURCE,
    sourcePage:PAGE_URL,
    sourceUrl:null,
    sourceReleaseDate:null,
    unit:"PERCENT_OF_LAGGED_NET_ASSETS",
    seriesId:"FLOW_US_REGISTERED_FUND_NET_FLOW_RATIO",
    reason,
    ...meta,
  };
}

function timeoutSignal(ms){
  return typeof AbortSignal?.timeout==="function"?AbortSignal.timeout(ms):undefined;
}

export function resolveSecFundFlowsJsonUrl(html,{pageUrl=PAGE_URL}={}){
  if(typeof html!=="string"||!html.trim())return null;
  const matches=[
    ...html.matchAll(/href\s*=\s*["']([^"']*Flows_\d{2}-\d{2}-\d{4}\.json(?:\?[^"']*)?)["']/gi),
  ];
  const urls=[];
  for(const match of matches){
    try{
      const url=new URL(match[1],pageUrl);
      if(url.protocol!=="https:"||!allowedHost(url.hostname))continue;
      if(!/^\/files\/\d{4}-\d{2}\/Flows_\d{2}-\d{2}-\d{4}\.json$/i.test(url.pathname))continue;
      urls.push(url);
    }catch{}
  }
  if(urls.length!==1)return null;
  return urls[0].href;
}

export function releaseDateFromSecFlowsUrl(urlLike){
  try{
    const url=new URL(urlLike);
    if(!allowedHost(url.hostname))return null;
    const match=url.pathname.match(/\/Flows_(\d{2})-(\d{2})-(\d{4})\.json$/i);
    if(!match)return null;
    const [,mm,dd,yyyy]=match;
    const date=`${yyyy}-${mm}-${dd}`;
    const parsed=new Date(`${date}T00:00:00Z`);
    if(Number.isNaN(parsed.valueOf())||parsed.toISOString().slice(0,10)!==date)return null;
    return date;
  }catch{return null;}
}

function parsePercentSeries(allData,seriesName,{sourceUrl=null,tableKey=null}={}){
  const matches=allData.filter(item=>item?.name===seriesName);
  if(matches.length!==1||!Array.isArray(matches[0]?.data)){
    return {error:partial("SEC_FLOWS_REQUIRED_SERIES_NOT_UNIQUE",{sourceUrl,tableKey,seriesName,seriesMatches:matches.length})};
  }
  const byMonth=new Map();
  for(const point of matches[0].data){
    const key=point?.name;
    const value=point?.y;
    if(!monthKey(key)||!finite(value)){
      return {error:partial("SEC_FLOWS_INVALID_POINT",{sourceUrl,tableKey,seriesName})};
    }
    if(byMonth.has(key)){
      return {error:partial("SEC_FLOWS_DUPLICATE_MONTH",{sourceUrl,tableKey,seriesName,month:key})};
    }
    const [year,month]=key.split("-").map(Number);
    const expectedX=Date.UTC(year,month-1,1);
    if(finite(point?.x)&&point.x!==expectedX){
      return {error:partial("SEC_FLOWS_DATE_X_MISMATCH",{sourceUrl,tableKey,seriesName,month:key})};
    }
    byMonth.set(key,value);
  }
  if(!byMonth.size)return {error:partial("SEC_FLOWS_NO_ROWS",{sourceUrl,tableKey,seriesName})};
  return {byMonth};
}

export function parseSecRegisteredFundFlowPayload(payload,{sourceUrl=null}={}){
  if(!payload||typeof payload!=="object"||Array.isArray(payload)){
    return partial("SEC_FLOWS_INVALID_JSON",{sourceUrl});
  }
  const matches=Object.entries(payload).filter(([,value])=>value?.metadata?.title===TABLE_TITLE);
  if(matches.length!==1)return partial("SEC_FLOWS_PERCENT_TABLE_NOT_UNIQUE",{sourceUrl,tableMatches:matches.length});
  const [tableKey,table]=matches[0];
  const allData=table?.data?.["all-data"];
  if(!Array.isArray(allData))return partial("SEC_FLOWS_ALL_DATA_MISSING",{sourceUrl,tableKey});

  const parsed={};
  for(const [key,seriesName] of Object.entries(SERIES_NAMES)){
    const result=parsePercentSeries(allData,seriesName,{sourceUrl,tableKey});
    if(result.error)return result.error;
    parsed[key]=result.byMonth;
  }
  const months=[...parsed.allNet.keys()].sort();
  for(const key of ["indexNet","nonIndexNet","allOutflow"]){
    if(parsed[key].size!==months.length||months.some(month=>!parsed[key].has(month))){
      return partial("SEC_FLOWS_SERIES_DATE_MISMATCH",{sourceUrl,tableKey,seriesName:SERIES_NAMES[key]});
    }
  }
  const rows=months.map(month=>({
    observationDate:`${month}-01`,
    value:parsed.allNet.get(month),
    allNetRatio:parsed.allNet.get(month),
    indexNetRatio:parsed.indexNet.get(month),
    nonIndexNetRatio:parsed.nonIndexNet.get(month),
    allOutflowRatio:parsed.allOutflow.get(month),
  }));
  return {
    status:"READY_CURRENT_VINTAGE_RAW",rows,source:SOURCE,sourcePage:PAGE_URL,sourceUrl,
    sourceReleaseDate:releaseDateFromSecFlowsUrl(sourceUrl),tableKey,tableTitle:TABLE_TITLE,
    seriesName:SERIES_NAME,seriesNames:{...SERIES_NAMES},
    unit:"PERCENT_OF_LAGGED_NET_ASSETS",seriesId:"FLOW_US_REGISTERED_FUND_NET_FLOW_RATIO",
    rawPayloadExposed:false,reason:null,
  };
}

async function fetchSecFundFlowsJson({
  fetchImpl=globalThis.fetch,
  env=null,
  pageUrl=PAGE_URL,
  timeoutMs=12000,
}={}){
  if(typeof fetchImpl!=="function")return partial("SEC_FLOWS_FETCH_UNAVAILABLE");
  const declaredUserAgent=secRequestIdentity(env?.SEC_CONTACT_EMAIL).userAgent;
  let requestCount=0;

  try{
    requestCount++;
    const page=await fetchImpl(pageUrl,{
      headers:{accept:"text/html,application/xhtml+xml", "user-agent":declaredUserAgent},
      redirect:"follow",
      signal:timeoutSignal(timeoutMs),
    });
    if(!page?.ok)return partial("SEC_FLOWS_PAGE_HTTP_ERROR",{requestCount,httpStatus:page?.status??0});

    const html=await page.text();
    const dataUrl=resolveSecFundFlowsJsonUrl(html,{pageUrl});
    if(!dataUrl)return partial("SEC_FLOWS_JSON_LINK_NOT_FOUND",{requestCount});

    requestCount++;
    const data=await fetchImpl(dataUrl,{
      headers:{accept:"application/json", "user-agent":declaredUserAgent},
      redirect:"follow",
      signal:timeoutSignal(timeoutMs),
    });
    if(!data?.ok)return partial("SEC_FLOWS_JSON_HTTP_ERROR",{requestCount,httpStatus:data?.status??0,sourceUrl:dataUrl});

    const payload=await data.json();
    const parsed=parseSecRegisteredFundFlowPayload(payload,{sourceUrl:dataUrl});
    return {...parsed,requestCount};
  }catch(error){
    return partial("SEC_FLOWS_REQUEST_FAILED",{
      requestCount,
      errorCode:error?.name??"UNKNOWN",
    });
  }
}

export {
  PAGE_URL as SEC_REGISTERED_FUND_FLOWS_PAGE,
  TABLE_TITLE as SEC_REGISTERED_FUND_FLOWS_TABLE_TITLE,
  SERIES_NAME as SEC_REGISTERED_FUND_FLOWS_SERIES,
  SERIES_NAMES as SEC_REGISTERED_FUND_FLOWS_SERIES_NAMES,
};

export async function fetchSecRegisteredFundFlows(options={}){
 const {fetchImpl=globalThis.fetch,env=null,timeoutMs=12000}=options;
 const prior=await fetchSecFundFlowsJson(options);
 let requestCount=prior.requestCount??0;
 let stage="INDEX";
 const fail=reason=>partial(reason,{requestCount,previousSourceUrl:prior.sourceUrl});
 try{
  const request=async(url,accept)=>{
   requestCount++;
   return fetchImpl(url,{headers:{accept,"user-agent":secRequestIdentity(env?.SEC_CONTACT_EMAIL).userAgent},redirect:"follow",signal:timeoutSignal(timeoutMs)});
  };
  const index=await request(INDEX_URL,"text/html,application/xhtml+xml");
  if(!index.ok)return fail("SEC_FLOWS_XLSX_INDEX_HTTP_ERROR");
  stage="DISCOVERY";
  const candidate=resolveLatestSecFundFlowWorkbook(await index.text());
  if(!candidate)return fail("SEC_FLOWS_XLSX_LINK_NOT_FOUND");
  const month=candidate.periodEnd.slice(0,7)+"-01";
  const previous=prior.rows.at(-1)?.observationDate;
  if(previous&&previous>month)return {...prior,requestCount};
  stage="DOWNLOAD";
  const response=await request(candidate.url,"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  if(!response.ok)return fail("SEC_FLOWS_XLSX_HTTP_ERROR");
  if(Number(response.headers?.get("content-length"))>20000000)return fail("SEC_FLOWS_XLSX_BODY_LIMIT");
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength>20000000)return fail("SEC_FLOWS_XLSX_BODY_LIMIT");
  stage="PARSE";
  const {parseSecFundFlowCurrentXlsx}=await import("./sec-fund-flow-xlsx-r1.mjs");
  const rows=parseSecFundFlowCurrentXlsx(bytes,{periodEnd:candidate.periodEnd});
  if(!rows.length||rows.at(-1).observationDate!==month)return fail("SEC_FLOWS_XLSX_PERIOD_MISMATCH");
  const months=new Set(rows.map(x=>x.observationDate));
  if(prior.rows.some(x=>!months.has(x.observationDate)))return fail("SEC_FLOWS_XLSX_HISTORY_REGRESSION");
  return {...partial(null),status:"READY_CURRENT_VINTAGE_RAW",rows,sourcePage:INDEX_URL,sourceUrl:candidate.url,sourceReleaseDate:null,tableKey:"Tab.3.2",tableTitle:TABLE_TITLE,seriesName:SERIES_NAME,seriesNames:{...SERIES_NAMES},rawPayloadExposed:false,requestCount};
 }catch{return fail(`SEC_FLOWS_XLSX_${stage}_FAILED`);}
}

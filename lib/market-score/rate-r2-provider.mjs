const validDate = value =>
  typeof value === 'string'
  && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && Number.isFinite(Date.parse(value))
  && new Date(value).toISOString().slice(0,10) === value;

const finite = value => typeof value === 'number' && Number.isFinite(value);
const rateNumber = value => {
  if(value===null||value===undefined||(typeof value!=='number'&&typeof value!=='string')||(typeof value==='string'&&!value.trim()))return NaN;
  return Number(value);
};

export const RATE_R2_PROVIDER_URLS = Object.freeze({
  treasury: (kind,year) => `https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=${kind==='real'?'daily_treasury_real_yield_curve':'daily_treasury_yield_curve'}&field_tdr_date_value=${year}`,
  nyFedEffr: asOf =>
    `https://markets.newyorkfed.org/api/rates/unsecured/effr/search.json?startDate=2003-01-01&endDate=${asOf}&type=rate`,
  h15Nominal:
    'https://www.federalreserve.gov/datadownload/Output.aspx?filetype=csv&from=&label=include&lastobs=&layout=seriescolumn&rel=H15&series=bf17364827e38702b42a58cf8eaa3f78&to=&type=package',
  h15Real:
    'https://www.federalreserve.gov/datadownload/Output.aspx?filetype=csv&from=&label=include&lastobs=&layout=seriescolumn&rel=H15&series=0b98a66d3ff5e1ea0fbf88adc59b387f&to=&type=package',
});

const H15_SERIES = Object.freeze({
  DGS3MO:'RIFLGFCM03_N.B',
  DGS2:'RIFLGFCY02_N.B',
  DGS10:'RIFLGFCY10_N.B',
  DFII10:'RIFLGFCY10_XII_N.B',
});

// Treasury is H.15's underlying official CMT source. Keep the accepted H.15
// history unchanged and append only newer published observations, never a
// guessed business-day row or a value from the shared diagnostic feed.
export function parseTreasuryRateXml(text,asOf,{kind='nominal'}={}){
  if(!validDate(asOf)||!['nominal','real'].includes(kind))throw Error('INVALID_AS_OF');
  if(typeof text!=='string'||!/\bfeed\b/.test(text)||/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('TREASURY_XML_INVALID');
  const fields=kind==='real'?{DFII10:'TC_10YEAR'}:{DGS3MO:'BC_3MONTH',DGS2:'BC_2YEAR',DGS10:'BC_10YEAR'};
  const maps=Object.fromEntries(Object.keys(fields).map(k=>[k,new Map()]));
  const field=(entry,key)=>entry.match(new RegExp('<(?:[A-Za-z_][\\w.-]*:)?'+key+'\\b([^>]*)>([^<]*)</'));
  for(const [entry] of text.matchAll(/<entry(?:\s[^>]*)?>[\s\S]*?<\/entry>/g)){
    const date=field(entry,'NEW_DATE')?.[2]?.slice(0,10);
    if(!validDate(date)||date<'2003-01-01'||date>asOf)continue;
    for(const [id,key] of Object.entries(fields)){
      const match=field(entry,key);if(!match||/null\s*=\s*["']true/i.test(match[1]))continue;
      const value=rateNumber(match[2]);if(!finite(value))continue;
      if(maps[id].has(date)&&maps[id].get(date)!==value)throw Error('TREASURY_DUPLICATE_CONFLICT');
      maps[id].set(date,value);
    }
  }
  const out=Object.fromEntries(Object.entries(maps).map(([id,m])=>[id,[...m].sort(([a],[b])=>a.localeCompare(b)).map(([observationDate,value])=>({observationDate,value}))]));
  if(Object.values(out).some(rows=>!rows.length))throw Error('TREASURY_NO_VALID_ROWS');
  return out;
}

export function appendTreasuryRateTail(series,tail){
  const sourceKinds={},added={};
  for(const [id,rows] of Object.entries(tail)){
    if(!Array.isArray(series[id])||!series[id].length)continue;
    const end=series[id].at(-1).observationDate,newer=rows.filter(p=>p.observationDate>end);
    if(newer.length){series[id]=[...series[id],...newer];sourceKinds[id]='TREASURY_XML';added[id]=newer.length;}
  }
  return {sourceKinds,added};
}

function toIsoDate(value) {
  if (validDate(value)) return value;
  const match = typeof value === 'string' ? value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/) : null;
  if (!match) return null;
  const iso = `${match[3]}-${String(match[1]).padStart(2,'0')}-${String(match[2]).padStart(2,'0')}`;
  return validDate(iso) ? iso : null;
}

function csvLine(line) {
  const out = [];
  let value = '';
  let quoted = false;
  for (let i=0;i<line.length;i++) {
    const c=line[i];
    if (c === '"') {
      if (quoted && line[i+1] === '"') { value += '"'; i += 1; }
      else quoted = !quoted;
    } else if (c === ',' && !quoted) {
      out.push(value.trim());
      value = '';
    } else {
      value += c;
    }
  }
  out.push(value.trim());
  return out;
}

const cleanSeriesId = value => String(value ?? '').trim().replace(/^H15\/H15\//,'');

export function parseH15DdpCsv(text, asOf, mapping = {}) {
  if (!validDate(asOf)) throw new Error('INVALID_AS_OF');
  if (typeof text !== 'string' || !text.trim()) throw new Error('EMPTY_CSV');

  const lines=text.replace(/^\uFEFF/,'').replace(/\r/g,'').split('\n').filter(line=>line.trim());
  const rows=lines.map(csvLine);
  const headerIndex=rows.findIndex(cols => String(cols[0]??'').trim().toLowerCase() === 'time period');
  if (headerIndex < 0) throw new Error('TIME_PERIOD_HEADER_MISSING');

  const ids=rows[headerIndex].map(cleanSeriesId);
  const indexes={};
  for (const [outKey,seriesId] of Object.entries(mapping)) {
    const idx=ids.findIndex(id=>id===seriesId);
    if (idx<0) throw new Error(`SERIES_COLUMN_MISSING:${outKey}`);
    indexes[outKey]=idx;
  }

  const seen=Object.fromEntries(Object.keys(indexes).map(key=>[key,new Map()]));
  for (let i=headerIndex+1;i<rows.length;i++) {
    const cols=rows[i];
    const date=toIsoDate(cols[0]);
    if (!date || date<'2003-01-01' || date>asOf) continue;
    for (const [key,idx] of Object.entries(indexes)) {
      const raw=String(cols[idx]??'').trim();
      if (!raw || /^(ND|NA|N\/A)$/i.test(raw)) continue;
      const value=Number(raw);
      if (!finite(value)) throw new Error(`INVALID_NUMERIC:${key}`);
      if (seen[key].has(date) && seen[key].get(date)!==value) throw new Error(`DUPLICATE_CONFLICT:${key}`);
      seen[key].set(date,value);
    }
  }

  const out={};
  for (const key of Object.keys(indexes)) {
    out[key]=[...seen[key]]
      .sort(([a],[b])=>a.localeCompare(b))
      .map(([observationDate,value])=>({observationDate,value}));
    if (!out[key].length) throw new Error(`NO_VALID_ROWS:${key}`);
  }
  return out;
}

export function parseNyFedEffr(payload, asOf) {
  if (!validDate(asOf)) throw new Error('INVALID_AS_OF');
  if (!payload || !Array.isArray(payload.refRates)) throw new Error('INVALID_RESPONSE');
  const effr=new Map(),lower=new Map(),upper=new Map();
  for (const row of payload.refRates) {
    if (String(row?.type??'').toUpperCase() !== 'EFFR') continue;
    const date=toIsoDate(row?.effectiveDate);
    if (!date || date<'2003-01-01' || date>asOf) continue;
    const rate=rateNumber(row?.percentRate);
    if (finite(rate)) effr.set(date,rate);
    const lo=rateNumber(row?.targetRateFrom);
    const hi=rateNumber(row?.targetRateTo);
    if (finite(lo)) lower.set(date,lo);
    if (finite(hi)) upper.set(date,hi);
  }
  const rows = map => [...map]
    .sort(([a],[b])=>a.localeCompare(b))
    .map(([observationDate,value])=>({observationDate,value}));
  const result={EFFR:rows(effr),DFEDTARL:rows(lower),DFEDTARU:rows(upper)};
  if (!result.EFFR.length) throw new Error('NO_EFFR_ROWS');
  return result;
}

async function boundedText(url,{
  fetchImpl=globalThis.fetch,
  timeoutMs=10000,
  maxBytes=5_000_000,
  accept='*/*',
}={}) {
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),Math.min(Math.max(timeoutMs,1),12000));
  let reader;
  try {
    const response=await Reflect.apply(fetchImpl,globalThis,[url,{
      redirect:'follow',
      signal:controller.signal,
      headers:{
        accept,
        'user-agent':'ZGMINI/1.0 official-rate-data',
      },
    }]);
    if (!response?.ok) throw new Error(response?.status===429?'QUOTA_EXCEEDED':`HTTP_${response?.status??'ERROR'}`);
    reader=response.body?.getReader();
    if (!reader) throw new Error('INVALID_RESPONSE');
    const decoder=new TextDecoder();
    let text='',bytes=0;
    while (true) {
      const {done,value}=await reader.read();
      if (done) break;
      bytes+=value.byteLength;
      if (bytes>maxBytes) throw new Error('BODY_LIMIT');
      text+=decoder.decode(value,{stream:true});
    }
    text+=decoder.decode();
    return text;
  } catch (error) {
    if (controller.signal.aborted) throw new Error('TIMEOUT');
    throw error;
  } finally {
    clearTimeout(timer);
    if (reader) void reader.cancel().catch(()=>{});
  }
}

async function fetchNyFed(asOf,{fetchImpl=globalThis.fetch,timeoutMs=10000}={}) {
  const text=await boundedText(RATE_R2_PROVIDER_URLS.nyFedEffr(asOf),{
    fetchImpl,timeoutMs,maxBytes:4_000_000,accept:'application/json',
  });
  let payload;
  try { payload=JSON.parse(text); } catch { throw new Error('INVALID_JSON'); }
  return parseNyFedEffr(payload,asOf);
}

async function fetchH15Nominal(asOf,{fetchImpl=globalThis.fetch,timeoutMs=10000}={}) {
  const text=await boundedText(RATE_R2_PROVIDER_URLS.h15Nominal,{
    fetchImpl,timeoutMs,maxBytes:3_000_000,accept:'text/csv,*/*',
  });
  return parseH15DdpCsv(text,asOf,{
    DGS3MO:H15_SERIES.DGS3MO,
    DGS2:H15_SERIES.DGS2,
    DGS10:H15_SERIES.DGS10,
  });
}

async function fetchH15Real(asOf,{fetchImpl=globalThis.fetch,timeoutMs=10000}={}) {
  const text=await boundedText(RATE_R2_PROVIDER_URLS.h15Real,{
    fetchImpl,timeoutMs,maxBytes:3_000_000,accept:'text/csv,*/*',
  });
  return parseH15DdpCsv(text,asOf,{DFII10:H15_SERIES.DFII10});
}

export async function collectRateR2Inputs({
  base,
  asOf,
  fetchImpl=globalThis.fetch,
  timeoutMs=10000,
}={}) {
  if (!validDate(asOf)) {
    return {
      ...base,
      rateR2:{status:'PARTIAL',series:{},failures:[{provider:'RATE_R2',status:'INVALID_AS_OF'}]},
    };
  }
  const jobs=[
    ['NYFED_EFFR',()=>fetchNyFed(asOf,{fetchImpl,timeoutMs})],
    ['FED_H15_NOMINAL',()=>fetchH15Nominal(asOf,{fetchImpl,timeoutMs})],
    ['FED_H15_REAL',()=>fetchH15Real(asOf,{fetchImpl,timeoutMs})],
  ];
  const settled=await Promise.all(jobs.map(async([provider,fn])=>{
    try { return {provider,status:'READY',series:await fn()}; }
    catch(error) { return {provider,status:error?.message??'REQUEST_FAILED',series:{}}; }
  }));
  const series={};
  for (const result of settled) Object.assign(series,result.series);
  const treasuryJobs=[];
  for(const [kind,ids] of [['nominal',['DGS3MO','DGS2','DGS10']],['real',['DFII10']]]){
    if(!ids.every(id=>Array.isArray(series[id])&&series[id].length))continue;
    const oldestLatest=ids.map(id=>series[id].at(-1).observationDate).sort()[0];
    if(oldestLatest>=asOf)continue;
    for(const year of new Set([oldestLatest.slice(0,4),asOf.slice(0,4)]))treasuryJobs.push({kind,year});
  }
  const treasuryChecks=await Promise.all(treasuryJobs.map(async({kind,year})=>{
    try{const text=await boundedText(RATE_R2_PROVIDER_URLS.treasury(kind,year),{fetchImpl,timeoutMs,maxBytes:3_000_000,accept:'application/xml,text/xml'});
      return {kind,year,status:'READY',series:parseTreasuryRateXml(text,asOf,{kind})};
    }catch(error){return {kind,year,status:/^[A-Z0-9_:]+$/.test(error?.message??'')?error.message:'TREASURY_REQUEST_FAILED'};}
  }));
  const sourceKinds={},treasuryAdded={};
  for(const row of treasuryChecks.filter(x=>x.status==='READY').sort((a,b)=>a.year.localeCompare(b.year))){
    const merged=appendTreasuryRateTail(series,row.series);Object.assign(sourceKinds,merged.sourceKinds);
    for(const [id,n] of Object.entries(merged.added))treasuryAdded[id]=(treasuryAdded[id]??0)+n;
  }
  const required=['EFFR','DFEDTARL','DFEDTARU','DGS3MO','DGS2','DGS10','DFII10'];
  const missing=required.filter(id=>!Array.isArray(series[id])||!series[id].length);
  const failures=settled.filter(x=>x.status!=='READY').map(x=>({provider:x.provider,status:x.status}));
  const status=missing.length?'PARTIAL':'READY';
  return {
    ...base,
    rateR2:{
      status,
      series,
      missing,
      failures,
      providers:settled.map(x=>({provider:x.provider,status:x.status})),
      sourceKinds,
      treasuryChecks:treasuryChecks.map(({kind,year,status})=>({kind,year,status})),
      treasuryAdded,
      historyMode:'CURRENT_VINTAGE_ONLY',
      sourcePolicy:'OFFICIAL_PUBLICATION_DIRECT',
    },
    providerSummary:{
      ...(base?.providerSummary??{}),
      rateR2:{
        status,
        missing,
        failures,
        requestCount:3+treasuryJobs.length,
        sourcePolicy:'OFFICIAL_PUBLICATION_DIRECT',
      },
    },
  };
}

export const RATE_R2_PROVIDER_CONTRACT = Object.freeze({
  sourcePolicy:'OFFICIAL_PUBLICATION_DIRECT',
  nyFedTransport:'NYFED_MARKETS_API',
  treasuryTransport:'FED_BOARD_H15_DDP_CSV',
  recentTreasuryTransport:'TREASURY_XML_WITH_FED_H15_HISTORY',
  h15NominalSeries:Object.freeze({
    DGS3MO:H15_SERIES.DGS3MO,
    DGS2:H15_SERIES.DGS2,
    DGS10:H15_SERIES.DGS10,
  }),
  h15RealSeries:Object.freeze({DFII10:H15_SERIES.DFII10}),
  requiredSeries:Object.freeze(['EFFR','DFEDTARL','DFEDTARU','DGS3MO','DGS2','DGS10','DFII10']),
  displaySeries:Object.freeze(['DFEDTARL','DFEDTARU','DGS2','DFII10','DGS10']),
  retries:0,
  timeoutMs:10000,
  secretsRequired:false,
});

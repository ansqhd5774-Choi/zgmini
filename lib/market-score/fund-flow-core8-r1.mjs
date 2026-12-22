// #2490 independent saved-input calculation primitives. No network or writes.
export const METHOD='FUND_FLOW_CORE8_R1';
export const IDS=Object.freeze(['C1_NET_LIQ','C2_RETAIL_MMF','C3_BANK_DEPOSITS','C4_FUND_NET_FLOW','C5_INDEX_NONINDEX_OUTFLOW','C6_TIC_TOTAL_FLOW','C7_TIC_MFH','C8_SHORT_FUNDING']);
export const WEIGHTS=Object.freeze({core:Object.freeze([20,8,7,18,12,12,8,15]),phase1:Object.freeze([40,15,15,0,0,0,0,30])});
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const ms=86400000;
export function netLiquidityUsdB(walcl,tga,rrp){
 return [walcl,tga,rrp].every(finite)?(walcl-tga)/1000-rrp:null;
}
export function percentile(value,samples,frequency,{reverse=false}={}){
 const minimum={daily:250,weekly:52,monthly:24}[frequency];
 if(!minimum||!finite(value)||!Array.isArray(samples))return null;
 const valid=samples.filter(finite);
 if(valid.length<minimum)return null;
 const score=100*valid.reduce((n,x)=>n+(x<value?1:x===value?.5:0),0)/valid.length;
 return reverse?100-score:score;
}
export function freshness(observed,asOf,frequency,holidays=[]){
 const limit={daily:3,weekly:14,monthly:75}[frequency];
 if(!limit||!day(observed)||!day(asOf)||observed>asOf)return {is_stale:true,factor:0};
 let age=(Date.parse(asOf)-Date.parse(observed))/ms;
 if(frequency==='daily'){
  const closed=new Set(holidays);let count=0;
  for(let t=Date.parse(observed)+ms;t<=Date.parse(asOf);t+=ms){
   const d=new Date(t);if(d.getUTCDay()!==0&&d.getUTCDay()!==6&&!closed.has(d.toISOString().slice(0,10)))count++;
  }
  age=count;
 }
 return {is_stale:age>limit,factor:age>2*limit?0:age>limit?.5:1};
}
// Caller supplies dated, unit-normalized, frequency-specific observations.
// Release dates are never inferred from acquisition or observation dates.
export function buildCore8(inputs,{asOf,mode,holidays=[]}={}){
 const timestamp=day(asOf)?asOf+'T00:00:00.000Z':asOf;
 if(typeof timestamp!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(timestamp)||!Number.isFinite(Date.parse(timestamp)))throw Error('CORE8_INVALID_CONTEXT');
 asOf=new Date(timestamp).toISOString().slice(0,10);
 if(!day(asOf)||!Object.hasOwn(WEIGHTS,mode))throw Error('CORE8_INVALID_CONTEXT');
 const rows=IDS.map((id,i)=>{
  const x=inputs?.[id]??{};
  const valid=day(x.observation_date)&&x.observation_date<=asOf&&
   (x.release_date==null||(day(x.release_date)&&x.release_date<=asOf&&x.release_date>=x.observation_date));
  const raw=valid&&finite(x.raw_value)?x.raw_value:null;
  const composite=((id===IDS[1]||id===IDS[2])&&Object.hasOwn(x,'derived_score'))||id===IDS[3]||id===IDS[4]||(id===IDS[7]&&Object.hasOwn(x,'derived_score'));
  const score=valid?(composite?(finite(x.derived_score)&&x.derived_score>=0&&x.derived_score<=100?x.derived_score:null):raw!==null?percentile(Object.hasOwn(x,'score_value')?x.score_value:raw,x.samples,x.frequency,{reverse:id===IDS[7]||x.reverse===true}):finite(x.derived_score)&&x.derived_score>=0&&x.derived_score<=100?x.derived_score:null):null;
  const f=freshness(valid?x.observation_date:null,asOf,x.frequency,holidays);
  return {tier:x.tier??null,data_status:raw!==null?'RAW_PRESENT':score!==null?'DERIVED_SCORE_ONLY':'MISSING',source_url:x.source_url??null,unit:x.unit??null,raw_value:raw,previous_raw:raw!==null&&finite(x.previous_raw)?x.previous_raw:null,score,observation_date:valid?x.observation_date:null,release_date:valid?x.release_date??null:null,as_of:new Date(timestamp).toISOString(),is_stale:f.is_stale,weight_effective:score===null?0:WEIGHTS[mode][i]*f.factor};
 });
 const total=rows.reduce((n,r)=>n+r.weight_effective,0);
 if(total>0)for(const r of rows)r.weight_effective/=total;
 return {method:METHOD,mode,score:total>0?rows.reduce((n,r)=>n+(r.score??0)*r.weight_effective,0):null,rows:Object.fromEntries(IDS.map((id,i)=>[id,rows[i]]))};
}
// Read-only adapter for the existing macro batch; absence stays absence.
export async function readCore8FredSeries(store){
 const batch=await store.readInput('macro');
 const series=batch?.body?.series??{};
 return Object.fromEntries(['WALCL','WTREGEN','RRPONTSYD','WRMFNS','DPSACBW027SBOG'].map(id=>[id,Array.isArray(series[id])?series[id]:[]]));
}

export function rollingSamples(rows,asOf,frequency){
 if(!day(asOf)||!['daily','weekly','monthly'].includes(frequency))throw Error('CORE8_INVALID_WINDOW');
 const start=new Date(asOf+'T00:00:00Z');start.setUTCFullYear(start.getUTCFullYear()-5);
 const byDate=new Map();
 for(const r of rows??[]){
  const d=r?.observationDate;
  if(!day(d)||d>asOf||d<start.toISOString().slice(0,10)||!finite(r.value))continue;
  if(r.releaseDate!=null&&(!day(r.releaseDate)||r.releaseDate>asOf||r.releaseDate<d))continue;
  if(byDate.has(d)&&byDate.get(d)!==r.value)throw Error('CORE8_CONFLICTING_OBSERVATION');
  byDate.set(d,r.value);
 }
 const sorted=[...byDate].sort(([a],[b])=>a.localeCompare(b));
 return (frequency==='monthly'?sorted.slice(-60):sorted).map(([observationDate,value])=>({observationDate,value}));
}
// Weekly inputs must share an exact Wednesday anchor; only the daily RRP
// may use the previous business day when the supplied calendar marks closure.
export function alignNetLiquidity(series,{asOf,holidays=[]}={}){
 const closed=new Set(holidays);
 const map=id=>new Map(rollingSamples(series?.[id],asOf,id==='RRPONTSYD'?'daily':'weekly').map(r=>[r.observationDate,r.value]));
 const w=map('WALCL'),t=map('WTREGEN'),r=map('RRPONTSYD');
 return [...w].flatMap(([d,v])=>{
  const date=new Date(d+'T00:00:00Z');if(date.getUTCDay()!==3||!t.has(d))return [];
  while(closed.has(date.toISOString().slice(0,10))||[0,6].includes(date.getUTCDay()))date.setUTCDate(date.getUTCDate()-1);
  const value=netLiquidityUsdB(v,t.get(d),r.get(date.toISOString().slice(0,10)));
  return value===null?[]:[{observationDate:d,value}];
 });
}

export function netLiquidityChanges(series,{asOf,holidays=[],weeks=4}={}){
 if(![4,13].includes(weeks))throw Error('CORE8_CHANGE_WINDOW');
 const rows=alignNetLiquidity(series,{asOf,holidays});
 const byDate=new Map(rows.map(r=>[r.observationDate,r.value]));
 return rows.map(r=>{
  const prior=new Date(r.observationDate+'T00:00:00Z');
  prior.setUTCDate(prior.getUTCDate()-weeks*7);
  const baseline=byDate.get(prior.toISOString().slice(0,10));
  return {...r,change:finite(baseline)?r.value-baseline:null};
 });
}

export function buildSavedLiquidityCore8(series,{asOf,holidays=[],weeks=4,mode='phase1',inputs={}}={}){
 const date=typeof asOf==='string'?asOf.slice(0,10):null;
 const rows=netLiquidityChanges(series,{asOf:date,holidays,weeks});
 const latest=rows.at(-1);
 const liquidity=latest?{raw_value:latest.value,previous_raw:rows.at(-2)?.value??null,score_value:latest.change,samples:rows.map(r=>r.change),frequency:'weekly',observation_date:latest.observationDate,release_date:null,unit:'USD_B',source_url:'https://fred.stlouisfed.org/series/WALCL',tier:mode==='core'?'CORE_8':'PHASE1_FALLBACK'}:{};
 const weekly=deriveWeeklyCore8(series,date);
 const makeInput=(id,source)=>{
  const changes=weekly[id].change4w;
  const latest=changes.at(-1);
  if(!latest)return {};
  const long=weekly[id].change52w??weekly[id].change13w;
  const scores=[changes,long].map(rows=>percentile(rows.at(-1)?.change,rows.map(r=>r.change),'weekly',{reverse:weekly[id].reverse}));
  const derived_score=scores.every(finite)?(scores[0]+scores[1])/2:null;
  return {raw_value:latest.value,previous_raw:changes.at(-2)?.value??null,derived_score,reverse:weekly[id].reverse,frequency:'weekly',observation_date:latest.observationDate,release_date:null,unit:'USD_B',source_url:'https://fred.stlouisfed.org/series/'+source,tier:mode==='core'?'CORE_8':'PHASE1_FALLBACK'};
 };
 return buildCore8({...inputs,C1_NET_LIQ:liquidity,C2_RETAIL_MMF:makeInput('C2_RETAIL_MMF','WRMFNS'),C3_BANK_DEPOSITS:makeInput('C3_BANK_DEPOSITS','DPSACBW027SBOG')},{asOf,mode,holidays});
}

 // Exact weekly comparison dates; missing or zero baselines remain null.
export function weeklyChanges(rows,{asOf,weeks}={}){
 if(![4,13,52].includes(weeks))throw Error('CORE8_CHANGE_WINDOW');
 const series=rollingSamples(rows,asOf,'weekly');
 const byDate=new Map(series.map(r=>[r.observationDate,r.value]));
 return series.map(r=>{
  const prior=new Date(r.observationDate+'T00:00:00Z');
  prior.setUTCDate(prior.getUTCDate()-weeks*7);
  const baseline=byDate.get(prior.toISOString().slice(0,10));
  const change=finite(baseline)&&baseline!==0?(r.value/baseline-1)*100:null;
  return {...r,change:finite(change)?change:null};
 });
}

export function deriveWeeklyCore8(series,asOf){
 return {
  C2_RETAIL_MMF:{change4w:weeklyChanges(series?.WRMFNS,{asOf,weeks:4}),change52w:weeklyChanges(series?.WRMFNS,{asOf,weeks:52}),reverse:true},
  C3_BANK_DEPOSITS:{change4w:weeklyChanges(series?.DPSACBW027SBOG,{asOf,weeks:4}),change13w:weeklyChanges(series?.DPSACBW027SBOG,{asOf,weeks:13}),reverse:false}
 };
}

// W01 #1832 mixed-frequency candidate; pure calculation, no provider/DB/write/UI effects.
// Source snapshots must originate from the existing validated readers; sourceStoredAt is
// the actual known snapshot time, never an invented historical release time.
// Preserve V1 monthly/quarterly transformations and fixed scoring weights.
import {normalizeInflation30Inputs} from './inflation30-inputs-v1.mjs';
import {calculateInflation30,resolveInflation30BackcastScore,INFLATION30_BACKCAST_POLICY} from './inflation30-v1.mjs';
export const INFLATION30_MIXED_METHOD='CM_INFLATION_30_V2';
const MS=86400000;
const NATIVE=Object.freeze({"2":{"series":"EMM_EPMR_PTE_NUS_DPG","frequency":"WEEKLY"},"3":{"series":"DHHNGSP","frequency":"DAILY"},"18":{"series":"DTWEXBGS","frequency":"DAILY"}});
// Native-frequency YoY: daily previous calendar-year day (backward trading-day match
// at most 7 days); weekly exact 52-week lag. Reference: preceding five years,
// at least 12 distinct months of valid native-period comparisons; no reweighting.
function strictDay(v){return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v}
function time(v){return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(v)&&strictDay(v.slice(0,10))&&Number.isFinite(Date.parse(v))?Date.parse(v):null}
function priorYear(ms,years=1){const d=new Date(ms),y=d.getUTCFullYear()-years,m=d.getUTCMonth(),day=Math.min(d.getUTCDate(),new Date(Date.UTC(y,m+1,0)).getUTCDate());return Date.UTC(y,m,day)}
export function nativeInflationInput(source,id,now){
 const meta=NATIVE[id],partial=reason=>({row:null,reason});
 if(!meta||!Number.isFinite(now)||!source||source.series!==meta.series||!Array.isArray(source.observations)||source.observations.length>25000)return partial('STORED_SERIES_UNAVAILABLE');
 const stored=time(source.sourceStoredAt);
 if(stored===null||stored>now)return partial('SOURCE_VINTAGE_NOT_AVAILABLE');
 const points=[],seen=new Set(),cutoff=new Date(now).toISOString().slice(0,10);
 for(const entry of source.observations){
  const date=entry?.date??entry?.observationDate;
  if(!strictDay(date)||!Number.isFinite(entry?.value)||seen.has(date))return partial('NATIVE_OBSERVATION_INVALID');
  seen.add(date);
  // Date-only release metadata does not establish a time of day. A verified
  // snapshot containing that value is evidence of availability at its actual
  // stored time, but never before the stated release day.
  const release=entry.availableAt;
  const available=release==null?stored:strictDay(release)?
   (stored>=Date.parse(release+'T00:00:00Z')?
    Math.min(stored,Date.parse(release+'T23:59:59.999Z')):
    Date.parse(release+'T23:59:59.999Z')):time(release);
  if(available===null)return partial('OBSERVATION_AVAILABILITY_INVALID');
  if(date>cutoff||available>now)continue;
  const ms=Date.parse(date+'T00:00:00Z');
  if(meta.frequency==='WEEKLY'&&new Date(ms).getUTCDay()!==1)return partial('WEEKLY_OBSERVATION_DAY_INVALID');
  points.push({date,ms,value:entry.value});
 }
 points.sort((a,b)=>a.ms-b.ms);
 if(!points.length)return partial('NO_OBSERVATION_AVAILABLE_AS_OF');
 const lookup=target=>{let lo=0,hi=points.length-1;while(lo<=hi){const mid=(lo+hi)>>1;if(points[mid].ms<=target)lo=mid+1;else hi=mid-1;}return points[hi];};
 const growth=p=>{
  const target=meta.frequency==='WEEKLY'?p.ms-364*MS:priorYear(p.ms);
  const prev=lookup(target),limit=meta.frequency==='WEEKLY'?0:7*MS;
  return prev&&target-prev.ms<=limit&&p.value>0&&prev.value>0?100*(p.value/prev.value-1):null;
 };
 const last=points.at(-1),yoy=growth(last),referenceYoy=[],months=new Set(),start=priorYear(last.ms,5);
 for(const p of points){
  if(p.ms<start||p.ms>=last.ms)continue;
  const v=growth(p);
  if(Number.isFinite(v)){referenceYoy.push(v);months.add(p.date.slice(0,7));}
 }
 const reason=!Number.isFinite(yoy)?'NATIVE_YEAR_COMPARISON_UNAVAILABLE':months.size<12?'NATIVE_REFERENCE_COVERAGE_UNAVAILABLE':null;
 return {row:{status:reason?'PARTIAL':'READY',observationDate:last.date,mode:'yoy',yoy,referenceYoy},reason};
}
export function selectInflation30SnapshotsAsOf(histories,now){
 const sources={};
 for(const [id,versions] of Object.entries(histories??{})){
  if(!Array.isArray(versions))continue;
  let best=null,at=-Infinity,ambiguous=false;
  for(const v of versions){
   const t=time(v?.sourceStoredAt);
   if(t===null||t>now)continue;
   if(t>at){best=v;at=t;ambiguous=false;}
   else if(t===at&&JSON.stringify(v)!==JSON.stringify(best))ambiguous=true;
  }
  if(best&&!ambiguous)sources[id]=best;
 }
 return sources;
}
export function normalizeInflation30InputsV2({sources,asOf,now}={}){
 const lowFrequency=Object.fromEntries(Object.entries(sources??{}).filter(([id])=>!Object.hasOwn(NATIVE,id)));
 const {rows,reasons}=normalizeInflation30Inputs({sources:lowFrequency,asOf,now,allowCpiMissingBasePreviousMonth:true,inventoryAvailableReference:true});
 for(const id of Object.keys(NATIVE)){
  delete reasons[id];
  const {row,reason}=nativeInflationInput(sources?.[id],id,now);
  if(row)rows[id]=row;
  if(reason)reasons[id]=reason;
 }
 const result={...calculateInflation30({rows},{inventoryAvailableReference:true}),methodologyVersion:INFLATION30_MIXED_METHOD};
 for(const id of result.missingFactors)if(!reasons[id])reasons[id]='SCORE_UNAVAILABLE';
 return {rows,reasons,result};
}
// Re-evaluate actual saved snapshots on each UTC evaluation date. History is
// bounded to the existing one-year chart. No future vintage, fabricated value,
// interpolation, reweighting or provider call. Carry-forward occurs naturally
// from selecting the same still-valid snapshot until a new one is available.
export function calculateInflation30HistoryV2({evaluationDates,histories,now}={}){
 if(!Number.isFinite(now)||!Array.isArray(evaluationDates)||evaluationDates.length>367||
    evaluationDates.some(d=>!strictDay(d)||d>new Date(now).toISOString().slice(0,10))||
    new Set(evaluationDates).size!==evaluationDates.length)throw Error('INFL30_HISTORY_DATE_INVALID');
 return [...evaluationDates].sort().map(asOf=>{
  const cutoff=Math.min(now,Date.parse(asOf+'T23:59:59.999Z'));
  const {result}=normalizeInflation30InputsV2({sources:selectInflation30SnapshotsAsOf(histories,cutoff),asOf,now:cutoff});
  return {label:asOf,value:result.status==='READY'?result.score:null,methodologyVersion:INFLATION30_MIXED_METHOD};
 });
}

// Chart-only backcast from the actual calculation vintage. This is NOT PIT.
// Preserve sourceStoredAt and the true calculation clock; clip observation
// periods and any known publication timestamps, never manufacture release dates.
export const INFLATION30_BACKCAST_MODE='CURRENT_VINTAGE_OBSERVATION_PERIOD_NOT_PIT';
export function calculateInflation30Backcast({sources,asOf,now,trend=[]}={}){
 if(!strictDay(asOf)||!Number.isFinite(now)||new Date(now).toISOString().slice(0,10)!==asOf)return null;
 const start=new Date(asOf+'T00:00:00Z');start.setUTCFullYear(start.getUTCFullYear()-1);
 const nativeIds=new Set(['2','3','18']),quarterIds=new Set(['13','14']);
 const actual=new Map(trend.map(p=>[p.label,p.value]));
 const points=[];
 for(let t=start.getTime();t<Date.parse(asOf+'T00:00:00Z');t+=MS){
  const label=new Date(t).toISOString().slice(0,10),cutoff=t+MS-1;
  if(Number.isFinite(actual.get(label)))continue;
  const clipped=Object.fromEntries(Object.entries(sources??{}).map(([id,row])=>{
   const observations=(row.observations??[]).filter(r=>{
    const d=r.date??r.observationDate??r.month;
    if(typeof d!=='string'||!/^\d{4}-\d{2}(?:-\d{2})?$/.test(d))return false;
    const full=d.length===7?d+'-01':d;
    if(!strictDay(full))return false;
    if(r.availableAt!=null&&(!Number.isFinite(Date.parse(r.availableAt))||Date.parse(r.availableAt)>cutoff))return false;
    if(nativeIds.has(id))return full<=label;
    if(full.slice(0,7)>=label.slice(0,7))return false;
    if(quarterIds.has(id)){
     const y=Number(full.slice(0,4)),m=Number(full.slice(5,7));
     return (m-1)%3===0&&new Date(Date.UTC(y,m+2,0)).toISOString().slice(0,10)<=label;
    }
    return true;
   });
   return [id,{...row,observations}];
  }));
  try{
   const result=normalizeInflation30InputsV2({sources:clipped,asOf,now}).result;
   const resolved=resolveInflation30BackcastScore(result);
   points.push(resolved?{label,...resolved}:{label,value:null,coverage:null,missingFactors:[]});
  }catch{points.push({label,value:null,coverage:null,missingFactors:[]});}
 }
 return {historyMode:INFLATION30_BACKCAST_MODE,policy:INFLATION30_BACKCAST_POLICY,lookAheadSafe:false,methodologyVersion:INFLATION30_MIXED_METHOD,asOfDate:asOf,calculatedAt:new Date(now).toISOString(),points};
}

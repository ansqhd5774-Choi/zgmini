// W01 #1832: private calculation input normalization. No provider, DB, UI or write effects.
import {INFLATION30_WEIGHTS,calculateInflation30} from './inflation30-v1.mjs';
import {INFLATION_CAUSAL_19} from '../inflation-causal-public-catalog.mjs';
import {INFLATION_CANDIDATES_7} from '../inflation-causal-candidates-public-7-catalog.mjs';
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const timestamp=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(s)&&Number.isFinite(Date.parse(s))?Date.parse(s):null;
const key=s=>{const d=typeof s==='string'&&s.length===7?s+'-01':s;return day(d)?Number(d.slice(0,4))*12+Number(d.slice(5,7))-1:null};
const month=k=>String(Math.floor(k/12)).padStart(4,'0')+'-'+String(k%12+1).padStart(2,'0')+'-01';
const end=k=>new Date(Date.UTC(Math.floor(k/12),k%12+1,0)).toISOString().slice(0,10);
const median=xs=>{const s=[...xs].sort((a,b)=>a-b),i=Math.floor(s.length/2);return s.length%2?s[i]:(s[i-1]+s[i])/2};
const pct=(a,b)=>finite(a)&&finite(b)&&a>0&&b>0?100*(a/b-1):null;
const ann=(a,b)=>finite(a)&&finite(b)&&a>0&&b>0?100*((a/b)**4-1):null;
const LEGACY={corePce:'PCEPILFE',coreCpi:'CPILFESL',cpi:'CPIAUCSL',inflationExpectations:'EXPINF5YR'};
const CATALOG=new Map([...INFLATION_CAUSAL_19,...INFLATION_CANDIDATES_7].map(x=>[x.id,x]));
const SA=new Set(['12','22','23','24','26']);
const QUARTER=new Set(['13','14']);
const HIGH_FREQ=new Set(['2','3','18']);
const TARGET=new Set(['corePce','coreCpi','cpi','inflationExpectations','31']);
// Series with an officially suppressed year-ago observation (CPI and nonfuel imports).
const EXACT_YOY_MISSING_BASE=new Set(['coreCpi','cpi','22','23','19']);
// Fixed proposal from the plan: up to 60 monthly / 20 quarterly prior periods,
// existing formula minimum 12 valid reference observations. No automatic reweight.
// CPI wedge: prior 60 exact matched YoY months (existing diagnostic minimum).
// SCE bias: prior realized 12-month CPI forecast errors, minimum 60 matched months.
export const INFLATION30_REFERENCE_POLICY=Object.freeze({monthlyWindow:60,quarterlyWindow:20,minPressure:12,minTargetPairs:60});
function normalize(source,id,asOf,now){
 if(!source||!Array.isArray(source.observations)||source.observations.length>25000)return new Map();
 const stored=timestamp(source.sourceStoredAt);
 if(stored===null||stored>now)return new Map();
 const groups=new Map(),seen=new Set(),lastComplete=key(asOf)-1;
 for(const r of source.observations){
  const d=r?.date??r?.observationDate,k=key(d);
  if(k===null||!finite(r.value)||seen.has(d))return new Map();
  seen.add(d);
  if(k>lastComplete)continue;
  const available=r.availableAt==null?null:timestamp(r.availableAt);
  if(r.availableAt!=null&&available===null)return new Map();
  if(available!==null&&available>now)continue;
  if(QUARTER.has(id)&&(k%3!==0||end(k+2)>asOf))continue;
  if(!groups.has(k))groups.set(k,[]);
  groups.get(k).push({date:d.length===7?d+'-01':d,value:r.value});
 }
 const out=new Map();
 for(const [k,points] of [...groups].sort(([a],[b])=>a-b)){
  points.sort((a,b)=>a.date.localeCompare(b.date));
  if(HIGH_FREQ.has(id)){
   // Use completed months with the existing saved observation cadence.
   // A weekly month must contain every weekly slot; daily trading series
   // require coverage of both month boundaries and no week-long holes.
   const ms=86400000,ds=points.map(p=>Date.parse(p.date+'T00:00:00Z'));
   const start=Date.parse(month(k)+'T00:00:00Z'),finish=Date.parse(end(k)+'T00:00:00Z');
   const gap=ds.slice(1).map((v,i)=>(v-ds[i])/ms);
   if(id==='2'){
    if(points.length<4||gap.some(v=>v!==7)||(ds[0]-start)/ms>6||(finish-ds.at(-1))/ms>6)continue;
   }else if(points.length<15||gap.some(v=>v>7)||(ds[0]-start)/ms>6||(finish-ds.at(-1))/ms>6)continue;
   out.set(k,{value:points.reduce((s,p)=>s+p.value,0)/points.length,date:points.at(-1).date});
  }else{
   if(points.length!==1)return new Map();
   out.set(k,points[0]);
  }
 }
 return out;
}
function growth(m,k,lag=12,fn=pct){return fn(m?.get(k)?.value,m?.get(k-lag)?.value)}
function ttm(m,k){
 let a=0,b=0;
 for(let i=0;i<12;i++){const x=m?.get(k-i)?.value,y=m?.get(k-i-12)?.value;if(!finite(x)||!finite(y))return null;a+=x;b+=y;}
 return b>0&&finite(a)?100*(a/b-1):null;
}
function realInventory(n,p){return finite(n)&&finite(p)&&p>-100?100*((1+n/100)/(1+p/100)-1):null}
function last(m){return m?.size?[...m.keys()].at(-1):null}
function prior(m,k,fn,step=1,window=60){
 const xs=[];for(let i=window;i>=1;i--){const v=fn(k-i*step);if(finite(v))xs.push(v);}
 return xs;
}
function pairedWedge(a,b,k){
 const xs=[];
 for(const j of a.keys()){if(j>=k)continue;const x=growth(a,j),y=growth(b,j);if(finite(x)&&finite(y))xs.push(x-y);}
 return xs.length>=60?2+median(xs):null;
}
function sceTarget(sce,cpi,pce,k){
 const xs=[];
 // Only fully realized forecast horizons strictly before this evaluation month.
 for(const j of sce.keys()){
  if(j+12>=k)continue;
  const x=sce.get(j)?.value,y=growth(cpi,j+12);
  if(finite(x)&&finite(y))xs.push(x-y);
 }
 const target=pairedWedge(cpi,pce,k);
 return xs.length>=60&&finite(target)?target+median(xs):null;
}
export function normalizeInflation30Inputs({sources,asOf,now,allowCpiMissingBasePreviousMonth=false,inventoryAvailableReference=false}={}){
 if(!day(asOf)||!finite(now)||asOf!==new Date(now).toISOString().slice(0,10))throw Error('INFL30_EVALUATION_DATE_INVALID');
 const src=sources??{},maps={};
 for(const id of [...Object.keys(INFLATION30_WEIGHTS),'headlinePce']){
  const expected=LEGACY[id]??(id==='headlinePce'?'PCEPI':CATALOG.get(id)?.series);
  maps[id]=src[id]?.series===expected?normalize(src[id],id,asOf,now):new Map();
 }
 const rows={},reasons={};
 for(const id of Object.keys(INFLATION30_WEIGHTS)){
  const m=maps[id];let k=last(m);
  // V2 only: an officially absent comparison month (e.g. October 2025)
  // can invalidate the latest YoY without invalidating the last actual
  // comparable observation. Use the immediately preceding month only if
  // its own exact comparisons exist. Preserve its date and all score guards.
  if(allowCpiMissingBasePreviousMonth===true&&EXACT_YOY_MISSING_BASE.has(id)&&k!==null&&
     !m.has(k-12)&&finite(growth(m,k-1))&&
     (!SA.has(id)||finite(growth(m,k-1,3,ann))))k-=1;
  if(id==='29'||id==='28'){
   const match=j=>finite(growth(m,j))&&finite(growth(maps['29'],j))&&
    (id==='29'?finite(growth(maps['26'],j)):finite(growth(maps['24'],j)));
   k=[...m.keys()].reverse().find(match)??null;
  }
  if(k===null){reasons[id]='STORED_SERIES_UNAVAILABLE';continue;}
  const row={status:'READY',observationDate:m.get(k).date,mode:SA.has(id)?'yoy+3m':'yoy'};
  if(TARGET.has(id)){
   if(id==='inflationExpectations'||id==='31')row.level=m.get(k).value;
   else row.yoy=growth(m,k);
   if(id==='corePce')row.target=2;
   else if(id==='coreCpi')row.target=pairedWedge(m,maps.corePce,k);
   else if(id==='cpi')row.target=pairedWedge(m,maps.headlinePce,k);
   else if(id==='inflationExpectations')row.target=pairedWedge(maps.cpi,maps.headlinePce,k);
   else row.target=sceTarget(m,maps.cpi,maps.headlinePce,k);
   if(!finite(row.target)||!finite(row.level??row.yoy))reasons[id]='TARGET_OR_VALUE_UNAVAILABLE';
  }else if(id==='21')row.level=m.get(k).value;
  else{
   const step=QUARTER.has(id)?3:1,window=step===3?20:60;
   let transform=j=>growth(m,j);
   row.yoy=growth(m,k);
   if(id==='16'){transform=j=>ttm(m,j);row.ttmYoy=transform(k);}
   if(id==='29'){
    row.alignedDemandYoy=growth(maps['26'],k);
    transform=j=>{const a=growth(maps['26'],j),b=growth(m,j);return finite(a)&&finite(b)?a-b:null;};
   }
   if(id==='28'){
    row.alignedProductionYoy=growth(maps['29'],k);row.alignedDeflatorYoy=growth(maps['24'],k);
    transform=j=>{const a=growth(maps['29'],j),b=realInventory(growth(m,j),growth(maps['24'],j));return finite(a)&&finite(b)?a-b:null;};
   }
   row.referenceYoy=prior(m,k,transform,step,window);
   // V2 inventory may use the actual available prior comparisons; the scoring
    // function still requires finite, strictly positive MAD (one point cannot qualify).
    if(!finite(transform(k))||row.referenceYoy.length<(id==='28'&&inventoryAvailableReference?1:12))reasons[id]='ALIGNED_YOY_OR_REFERENCE_UNAVAILABLE';
   if(row.mode==='yoy+3m'){
    row.annualized3m=growth(m,k,3,ann);
    row.reference3m=prior(m,k,j=>growth(m,j,3,ann));
    if(!finite(row.annualized3m)||row.reference3m.length<12)reasons[id]='THREE_MONTH_REFERENCE_UNAVAILABLE';
   }
  }
  if(reasons[id])row.status='PARTIAL';
  rows[id]=row;
 }
 const result=calculateInflation30({rows},{inventoryAvailableReference});
 for(const id of result.missingFactors)if(!reasons[id])reasons[id]='SCORE_UNAVAILABLE';
 return {rows,reasons,result};
}

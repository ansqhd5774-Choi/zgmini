import { evaluateRegimeSeries, stabilizeRegimeSignalsV2 } from '../../lib/market-score/market-regime-2525-candidate.mjs';
import { DOMAIN_WEIGHTS, buildCompositeMarketScore } from '../../lib/market-score/composite-model-r1.mjs';
import { buildCompositeMarketScoreV2 } from '../../lib/market-score/composite-model-v2.mjs';

const valid=x=>Number.isFinite(x)&&x>=0&&x<=100;
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x);
const ids=DOMAIN_WEIGHTS.map(d=>d.id);
const parse=row=>typeof row.body==='string'?JSON.parse(row.body):row.body;
function canonical(body){
 if(!Array.isArray(body?.domains)||body.domains.length!==ids.length||!ids.every(id=>body.domains.filter(d=>d.id===id).length===1))return null;
 return body.domains;
}
function point(label,baseline,v2,lead,lag,missingDomains=[]){
 return {label,baseline:valid(baseline)?baseline:null,score:valid(v2)?v2:null,lead,lag,missingDomains,delta:valid(baseline)&&valid(v2)?v2-baseline:null};
}
function regimes(points){
 const quant=(a,p)=>{const k=(a.length-1)*p,i=Math.floor(k);return a[i]+(a[Math.ceil(k)]-a[i])*(k-i);};
 const rows=points.map(p=>{
  const scores=p.domainScores??[],a=[...scores].sort((x,y)=>x-y);
  return {date:p.label,l:p.lead,c:p.lag,scores,iqr:scores.length===12&&scores.every(valid)?quant(a,.75)-quant(a,.25):null};
 });
 const signals=[];
 for(let i=10;i<rows.length;i++){
  const window=rows.slice(i-10,i+1);
  const e=evaluateRegimeSeries(window,{threshold:1}).points[0],r=evaluateRegimeSeries(window,{threshold:.5}).points[0];
  signals.push(e&&r?{date:e.date,enter:e.state,retain:r.state}:null);
 }
 return stabilizeRegimeSignalsV2(signals);
}
function summarize(points){
 const paired=points.filter(p=>p.delta!==null);
 return {days:points.length,paired:paired.length,missingDays:points.length-paired.length,regime:regimes(points),
  meanAbsoluteDelta:paired.length?paired.reduce((s,p)=>s+Math.abs(p.delta),0)/paired.length:null,
  maxAbsoluteDelta:paired.length?Math.max(...paired.map(p=>Math.abs(p.delta))):null,points};
}
export function compareStoredCompositeRows(rows,{from='0000-01-01',asOf}={}){
 if(!date(asOf))throw Error('SHADOW_AS_OF_REQUIRED');
 const daily=[],seen=new Set();
 let current=null;
 for(const row of rows){
  if(row.snapshot_key!=='current'&&(!date(row.snapshot_key)||row.snapshot_key>asOf||row.snapshot_key<from))continue;
  if(!Number.isSafeInteger(row.stored_at)||new Date(row.stored_at).toISOString().slice(0,10)>asOf)continue;
  const body=parse(row);
  if(row.snapshot_key==='current'){current=body;continue;}
  const label=row.snapshot_key;
  if(seen.has(label))throw Error('SHADOW_DUPLICATE_DAY');
  seen.add(label);
  const domains=canonical(body);
  if(!domains||body.asOfDate!==label||body.modelVersion!=='CM-R1'||new Date(row.stored_at).toISOString().slice(0,10)!==label){
   daily.push(point(label,null,null,null,null,ids));continue;
  }
  const v2=buildCompositeMarketScoreV2(domains,{updatedAt:label});
  daily.push({...point(label,body.overall?.status==='READY'?body.overall.score:null,v2.overall.score,v2.lead.score,v2.lag.score,v2.domains.filter(d=>d.status!=='READY'||!valid(d.score)).map(d=>d.id)),domainScores:ids.map(id=>domains.find(d=>d.id===id)?.status==='READY'?domains.find(d=>d.id===id).score:null)});
 }
 const latest=[];
 const domains=canonical(current);
 if(domains&&current.modelVersion==='CM-R1'&&date(current.asOfDate)&&current.asOfDate<=asOf){
  const options={updatedAt:current.asOfDate};
  const r1=buildCompositeMarketScore(domains,options),v2=buildCompositeMarketScoreV2(domains,options);
  const baseline=new Map(r1.overall.trend.map(p=>[p.label,p.value]));
  for(const p of v2.trend){
   if(p.label<from||p.label>asOf)continue;
   const scores=ids.map(id=>{
    const d=domains.find(d=>d.id===id);
    if(p.label===current.asOfDate)return d.status==='READY'?d.score:null;
    const rows=(d.trend??[]).map(t=>({date:t.label??t.date??t.observationDate??t.asOfDate,value:t.status&&t.status!=='READY'?null:valid(t.value)?t.value:t.score})).filter(t=>date(t.date)&&t.date<=p.label).sort((a,b)=>a.date.localeCompare(b.date));
    return rows.at(-1)?.value??null;
   });
   latest.push({...point(p.label,baseline.get(p.label),p.score,p.lead,p.lag,ids.filter((_,i)=>!valid(scores[i]))),domainScores:scores});
  }
 }
 return {asOf,publicationAllowed:false,operationalWrites:0,
  storedDailySnapshot:{historyMode:'STORED_DAILY_SNAPSHOT',lookAheadSafe:false,...summarize(daily.sort((a,b)=>a.label.localeCompare(b.label)))},
  storedLatestVintage:{historyMode:'STORED_LATEST_VINTAGE',lookAheadSafe:false,...summarize(latest)}};
}
export async function readStoredCompositeComparison(db,{from,asOf}={}){
 if(!date(from)||!date(asOf)||from>asOf)throw Error('SHADOW_INVALID_WINDOW');
 const rows=(await db.prepare("SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key='current' OR (snapshot_key BETWEEN ? AND ? AND length(snapshot_key)=10) ORDER BY snapshot_key").bind(from,asOf).all()).results;
 return compareStoredCompositeRows(rows,{from,asOf});
}

export async function compareNativeStoredComposite(base,{from,asOf}={}){
 if(!date(from)||!date(asOf)||from>asOf)throw Error('SHADOW_INVALID_WINDOW');
 const {DatabaseSync}=await import('node:sqlite');
 const {join}=await import('node:path');
 const db=new DatabaseSync(join(base,'storage','core.sqlite'),{readOnly:true});
 try{
  const rows=db.prepare("SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key='current' OR (snapshot_key BETWEEN ? AND ? AND length(snapshot_key)=10) ORDER BY snapshot_key").all(from,asOf);
  return {...compareStoredCompositeRows(rows,{from,asOf}),providerCalls:0};
 }finally{db.close();}
}

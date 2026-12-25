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
function summarize(points){
 const paired=points.filter(p=>p.delta!==null);
 return {days:points.length,paired:paired.length,missingDays:points.length-paired.length,
  meanAbsoluteDelta:paired.length?paired.reduce((s,p)=>s+Math.abs(p.delta),0)/paired.length:null,
  maxAbsoluteDelta:paired.length?Math.max(...paired.map(p=>Math.abs(p.delta))):null,points};
}
export function compareStoredCompositeRows(rows,{asOf}={}){
 if(!date(asOf))throw Error('SHADOW_AS_OF_REQUIRED');
 const daily=[],seen=new Set();
 let current=null;
 for(const row of rows){
  if(row.snapshot_key!=='current'&&(!date(row.snapshot_key)||row.snapshot_key>asOf))continue;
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
  daily.push(point(label,body.overall?.status==='READY'?body.overall.score:null,v2.overall.score,v2.lead.score,v2.lag.score,v2.domains.filter(d=>d.status!=='READY'||!valid(d.score)).map(d=>d.id)));
 }
 const latest=[];
 const domains=canonical(current);
 if(domains&&current.modelVersion==='CM-R1'&&date(current.asOfDate)&&current.asOfDate<=asOf){
  const options={updatedAt:current.asOfDate};
  const r1=buildCompositeMarketScore(domains,options),v2=buildCompositeMarketScoreV2(domains,options);
  const baseline=new Map(r1.overall.trend.map(p=>[p.label,p.value]));
  for(const p of v2.trend)latest.push(point(p.label,baseline.get(p.label),p.score,p.lead,p.lag));
 }
 return {asOf,publicationAllowed:false,operationalWrites:0,
  storedDailySnapshot:{historyMode:'STORED_DAILY_SNAPSHOT',lookAheadSafe:false,...summarize(daily.sort((a,b)=>a.label.localeCompare(b.label)))},
  storedLatestVintage:{historyMode:'STORED_LATEST_VINTAGE',lookAheadSafe:false,...summarize(latest)}};
}
export async function readStoredCompositeComparison(db,{from,asOf}={}){
 if(!date(from)||!date(asOf)||from>asOf)throw Error('SHADOW_INVALID_WINDOW');
 const rows=(await db.prepare("SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key='current' OR (snapshot_key BETWEEN ? AND ? AND length(snapshot_key)=10) ORDER BY snapshot_key").bind(from,asOf).all()).results;
 return compareStoredCompositeRows(rows,{asOf});
}

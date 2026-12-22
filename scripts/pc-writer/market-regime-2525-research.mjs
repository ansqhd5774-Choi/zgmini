import {DatabaseSync} from 'node:sqlite';
import path from 'node:path';
const weights={rates:10,credit:10,liquidity:10,fundFlows:8,breadth:8,dollarFx:5,inflation:8,employment:7,growth:8,consumption:7,earnings:13,commodities:6};
const ids=Object.keys(weights);
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const score=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100;
const str=s=>typeof s==='string'&&s.trim()?s:null;
const q=(a,p)=>{const k=(a.length-1)*p,i=Math.floor(k);return a[i]+(a[Math.ceil(k)]-a[i])*(k-i)};
export function inspectSnapshots(rows){
 const points=[],rejected={},coverage=Object.fromEntries(ids.map(id=>[id,0]));
 const reject=k=>rejected[k]=(rejected[k]??0)+1;
 for(const row of rows){
  let b;try{b=JSON.parse(row.body)}catch{reject('JSON');continue}
  const date=row.snapshot_key,at=Date.parse(b.updatedAt);
  if(!day(date)||b.asOfDate!==date||b.status!=='SUCCESS'||!Number.isFinite(at)||!Number.isSafeInteger(row.stored_at)||at>row.stored_at||new Date(at).toISOString().slice(0,10)!==date){reject('SNAPSHOT_TIME');continue}
  const domains={};
  for(const id of ids){
   const matches=(Array.isArray(b.domains)?b.domains:[]).filter(d=>d?.id===id);
   const d=matches[0];if(matches.length!==1||d.status!=='READY'||!score(d.score))continue;
   coverage[id]++;
   domains[id]={score:d.score,asOfDate:day(d.asOfDate)?d.asOfDate:null,source:str(d.source),method:str(d.methodologyVersion??d.modelVersion),calculatedAt:str(d.lastCalculationEvent?.calculatedAt),releaseDate:day(d.releaseDate)?d.releaseDate:null};
  }
  const complete=ids.every(id=>domains[id]&&domains[id].asOfDate&&domains[id].asOfDate<=date&&(domains[id].source||domains[id].method)&&(!domains[id].calculatedAt||(Number.isFinite(Date.parse(domains[id].calculatedAt))&&Date.parse(domains[id].calculatedAt)<=at))&&(!domains[id].releaseDate||domains[id].releaseDate<=date));
  const p={date,calculatedAt:b.updatedAt,storedAt:row.stored_at,domains,complete,overall:score(b.overall?.score)?b.overall.score:null};
  if(complete&&b.overall?.status==='READY'){
   const sum=ids.reduce((s,id)=>s+weights[id]*domains[id].score,0);
   if(p.overall!==null&&Math.abs(sum/100-p.overall)<1e-6){
    const a=ids.map(id=>domains[id].score).sort((a,b)=>a-b);
    p.leading=ids.slice(0,6).reduce((s,id)=>s+weights[id]*domains[id].score,0)/51;
    p.lagging=ids.slice(6).reduce((s,id)=>s+weights[id]*domains[id].score,0)/49;
    p.spread=p.leading-p.lagging;p.q1=q(a,.25);p.q3=q(a,.75);
   }else reject('OVERALL_MISMATCH');
  }
  points.push(p);
 }
 return {rows:rows.length,coverage,rejected,points,completePoints:points.filter(p=>Number.isFinite(p.leading)).length,releaseDateCoverage:Object.fromEntries(ids.map(id=>[id,points.filter(p=>p.domains[id]?.releaseDate).length])),timeMeaning:'STORED_EVALUATION_SNAPSHOT_NOT_PROVIDER_PIT',operationalWrites:0,providerCalls:0};
}
export function inspectMarketRegimeHistory(base){
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 try{
  const rows=db.prepare("SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key GLOB '????-??-??' ORDER BY snapshot_key DESC LIMIT 370").all().reverse();
  return inspectSnapshots(rows);
 }finally{db.close()}
}

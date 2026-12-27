import {DatabaseSync} from 'node:sqlite';
import path from 'node:path';
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const validScore=s=>Number.isFinite(s)&&s>=0&&s<=100;
const periods=[['week',7,7],['month',30,14],['threeMonth',90,21],['sixMonth',180,30],['year',365,45]];
export function inspectStoredRates(base){
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 try{
 const row=db.prepare('SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?').get('current');
 if(!row)throw Error('RATE_CURRENT_MISSING');
 const body=JSON.parse(row.body),domain=body.domains?.find(d=>d.id==='rates');
 if(!domain)throw Error('RATE_DOMAIN_MISSING');
 const trend=Array.isArray(domain.trend)?domain.trend:[];
 const map=new Map();
 for(const p of trend){
 const date=p.label??p.date,score=p.value??p.score;
 if(!validDate(date)||!validScore(score))continue;
 if(map.has(date)&&map.get(date)!==score)throw Error('RATE_TREND_CONFLICT');
 map.set(date,score);
 }
 const points=[...map].map(([date,score])=>({date,score})).sort((a,b)=>a.date.localeCompare(b.date));
 const last=points.at(-1)??null;
 const comparisons=periods.map(([id,days,tolerance])=>{
 const target=last?new Date(Date.parse(last.date)-days*86400000).toISOString().slice(0,10):null;
 const prior=target?points.filter(p=>p.date<=target).at(-1)??null:null;
 const lag=prior?(Date.parse(target)-Date.parse(prior.date))/86400000:null;
 const reason=!last?'NO_TREND':!validScore(domain.score)?'NO_HEADLINE':Math.abs(last.score-domain.score)>1e-6?'HEADLINE_MISMATCH':!prior?'NO_PRIOR':lag>tolerance?'OUTSIDE_TOLERANCE':null;
 return {id,target,prior,lag,tolerance,reason,computed:reason?null:Math.round((domain.score-prior.score)*10)/10,producer:domain.scoreComparisons?.[id]??null};
 });
 const daily=db.prepare("SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key GLOB '????-??-??' ORDER BY snapshot_key DESC LIMIT 420").all().map(r=>{
 const b=JSON.parse(r.body),d=b.domains?.find(x=>x.id==='rates');
 return {date:r.snapshot_key,storedAt:r.stored_at,asOfDate:d?.asOfDate??b.asOfDate??null,score:validScore(d?.score)?d.score:null,status:d?.status??null,modelVersion:d?.modelVersion??null};
 });
 return {storedAt:row.stored_at,snapshotAsOf:body.asOfDate??null,domainAsOf:domain.asOfDate??null,status:domain.status??null,modelVersion:domain.modelVersion??null,score:domain.score??null,last,points,comparisons,daily,providerCalls:0,operationalWrites:0};
 }finally{db.close();}
}

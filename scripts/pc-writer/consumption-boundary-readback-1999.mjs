// #1999 follow-up: compare actual accepted score and prior boundary from saved batches.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import path from 'node:path';
import {calculateConsumptionR5} from '../../lib/market-score/consumption-r5.mjs';
const decode=s=>JSON.parse(s.startsWith('gzip:')?gunzipSync(Buffer.from(s.slice(5),'base64'),{maxOutputLength:32000000}).toString('utf8'):s);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100;
export function inspectConsumptionBoundary(file,asOf){
 if(path.basename(file)!=='core.sqlite'||!/^\d{4}-\d{2}-\d{2}$/.test(asOf))throw Error('SCOPE');
 const db=new DatabaseSync(file,{readOnly:true});
 try{
  db.exec('PRAGMA query_only=ON; BEGIN');
  const stmt=db.prepare('SELECT body,stored_at FROM market_input_batches_v1 WHERE batch_key LIKE ? ORDER BY stored_at DESC LIMIT 1');
  const read=key=>{const row=stmt.get(key+':%');if(!row)throw Error('MISSING');const body=decode(row.body),{sourceVersion,...payload}=body;return {body,storedAt:row.stored_at,integrity:sourceVersion==='CONSUMPTION_R5:'+hash(payload)}};
  const accepted=read('consumption-r5'),pending=read('consumption-r5-pending');
  const storedAsOf=new Date(accepted.storedAt).toISOString().slice(0,10);
  const a=calculateConsumptionR5(accepted.body,{asOfDate:storedAsOf}),p=calculateConsumptionR5(pending.body,{asOfDate:asOf});
  const previous=p.trend.findLast(x=>x.status==='READY'&&valid(x.value));
  const release=pending.body.series.realPce.find(x=>x.observationDate===previous?.date)?.availableDate;
  const prior=release?calculateConsumptionR5(pending.body,{asOfDate:release}):null;
  const boundary=prior?.trend?.[0]??null;
  const oldBoundary=a.trend[0]??null;
  const overlap=prior?.trend?.filter(x=>p.trend.some(y=>y.date===x.date))??[];
  const overlapDiff=overlap.filter(x=>{const y=p.trend.find(y=>y.date===x.date);return x.status!==y.status||(x.value!==null&&y.value!==null?Math.abs(x.value-y.value)>1e-7:x.value!==y.value)}).map(x=>x.date);
  return {accepted:{integrity:accepted.integrity,storedAsOf,storedAt:new Date(accepted.storedAt).toISOString(),status:a.status,score:a.score,date:a.updatedAt,first:oldBoundary,trendCount:a.trend.length},pending:{integrity:pending.integrity,status:p.status,score:p.score,date:p.updatedAt,first:p.trend[0],lastValid:previous,missingFactors:p.missingFactors},priorBoundary:{release,first:boundary,last:prior?.trend?.at(-1)??null,points:prior?.trend?.length??0,overlapCount:overlap.length,overlapDiff},checks:accepted.integrity&&pending.integrity&&a.status==='READY'&&valid(a.score)&&p.status==='PARTIAL'&&p.score===null&&valid(boundary?.value)&&overlapDiff.length===0?[1]:[],operationalWrites:0};
 }finally{db.close()}
}

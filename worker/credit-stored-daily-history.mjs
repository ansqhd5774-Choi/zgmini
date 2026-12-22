import {verifiedEconomicCreditScore} from '../lib/economic-credit-stored-display-r4.mjs';

const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)
 &&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const storedOn=(at,day)=>Number.isSafeInteger(at)&&Math.abs(at)<=8640000000000000
 &&new Date(at).toISOString().slice(0,10)===day;

// Select only the already public four-factor evaluation. Do not load the
// large reconstructed curves, other domains, or any private provider inputs.
export async function readCreditScoreHistory(db,{sinceDate,beforeDate,storedAt}){
 const rows=await db.prepare(`SELECT s.snapshot_key,s.stored_at,
  json_extract(s.body,'$.status') AS market_status,
  json_extract(s.body,'$.asOfDate') AS as_of_date,
  json_object('id',json_extract(d.value,'$.id'),
   'status',json_extract(d.value,'$.status'),
   'score',json_extract(d.value,'$.score'),
   'methodologyVersion',json_extract(d.value,'$.methodologyVersion'),
   'freshness',json_extract(d.value,'$.freshness'),
   'interpretation',json_extract(d.value,'$.interpretation'),
   'updatedAt',json_extract(d.value,'$.updatedAt'),
   'missingFactors',json_extract(d.value,'$.missingFactors'),
   'indicators',json_extract(d.value,'$.indicators')) AS domain_json
 FROM market_public_snapshots_v1 AS s JOIN json_each(s.body,'$.domains') AS d
 ON json_extract(d.value,'$.id')='credit'
 WHERE s.snapshot_key>=? AND s.snapshot_key<? AND s.stored_at<=?
 ORDER BY s.snapshot_key ASC LIMIT 370`).bind(sinceDate,beforeDate,storedAt).all();
 return (rows?.results??[]).map(r=>({date:r.snapshot_key,storedAt:r.stored_at,
  status:r.market_status,asOfDate:r.as_of_date,domain:JSON.parse(r.domain_json)}));
}

// A stored daily evaluation is distinct from the current-vintage CMDI curve.
// Never splice the two, backdate today's score, or create a point on a GET.
export async function overlayStoredCreditDailyHistory(body,{storedAt,readHistory}={}){
 const day=body?.asOfDate,domains=body?.domains;
 const credit=Array.isArray(domains)?domains.filter(d=>d?.id==='credit'):[];
 const current=credit[0];
 if(body?.status!=='SUCCESS'||credit.length!==1||!validDay(day)||!storedOn(storedAt,day)
  ||verifiedEconomicCreditScore(current,day)===null||typeof readHistory!=='function')return body;
 const begin=new Date(day+'T00:00:00Z');begin.setUTCFullYear(begin.getUTCFullYear()-1);
 const start=begin.toISOString().slice(0,10);
 let history;
 try{history=await readHistory({sinceDate:start,beforeDate:day,storedAt});}catch{return body;}
 if(!Array.isArray(history))return body;
 const points=new Map(),conflicts=new Set();
 for(const row of history){
  const date=row?.date,d=row?.domain;
  if(!validDay(date)||date<start||date>=day||row.status!=='SUCCESS'||row.asOfDate!==date
   ||!storedOn(row.storedAt,date)||row.storedAt>storedAt
   ||verifiedEconomicCreditScore(d,date)===null)continue;
  if(points.has(date)&&Math.abs(points.get(date)-d.score)>1e-6)conflicts.add(date);
  points.set(date,d.score);
 }
 for(const date of conflicts)points.delete(date);
 if(!points.size)return body;
 points.set(day,current.score);
 const domain={...current,
  creditReferenceHistory:{historyMode:current.historyMode,lookAheadSafe:current.lookAheadSafe,trend:current.trend},
  historyMode:'STORED_DAILY_CREDIT_R2',
  trend:[...points].sort(([a],[b])=>a.localeCompare(b)).map(([label,value])=>({label,value})),
 };
 return {...body,domains:domains.map(d=>d===current?domain:d)};
}

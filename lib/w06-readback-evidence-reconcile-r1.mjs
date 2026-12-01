// W06 independent evidence reconciliation. No I/O, provider, database or Controller calls.
// This function checks SUPPLIED readbacks; it cannot attest their acquisition or freshness.
const DAY=/^\d{4}-\d{2}-\d{2}$/;
const TS=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const validDay=s=>typeof s==='string'&&DAY.test(s)&&
  Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const validPoint=p=>p&&typeof p==='object'&&
 typeof p.observedAt==='string'&&TS.test(p.observedAt)&&
 Number.isFinite(Date.parse(p.observedAt))&&
 new Date(Date.parse(p.observedAt)).toISOString()===p.observedAt&&
 typeof p.score==='number'&&Number.isFinite(p.score)&&p.score>=0&&p.score<=100;
const fail=(code,extra={})=>Object.freeze({status:'UNVERIFIED',code,
 sameObservation:false,readbackAcquisitionVerified:false,
 operationalWrites:0,providerCalls:0,...extra});

function pointsFromArchive(rows){
 if(!Array.isArray(rows)||rows.length===0||rows.length>371)throw Error('ARCHIVE_ROWS_INVALID');
 const byTime=new Map();
 const seenDays=new Set();
 for(const row of rows){
  if(!validDay(row?.snapshot_key))throw Error('ARCHIVE_DATE_INVALID');
  if(seenDays.has(row.snapshot_key))throw Error('ARCHIVE_DUPLICATE_DAY');
  seenDays.add(row.snapshot_key);
  let body;try{body=typeof row.body==='string'?JSON.parse(row.body):row.body;}
  catch{throw Error('ARCHIVE_BODY_INVALID');}
  if(body?.version!=='CNN_OBSERVED_ARCHIVE_R1'||body.date!==row.snapshot_key||
    !Array.isArray(body.observations)||body.observations.length>1500)
   throw Error('ARCHIVE_BODY_INVALID');
  for(const p of body.observations){
   if(!validPoint(p)||p.observedAt.slice(0,10)!==row.snapshot_key)
    throw Error('ARCHIVE_POINT_INVALID');
   if(Object.hasOwn(p,'checkedAt')||Object.hasOwn(p,'sourceObservedAt')||
      Object.hasOwn(p,'sourceStoredAt'))throw Error('ARCHIVE_POINT_METADATA_INVALID');
   const previous=byTime.get(p.observedAt);
   if(previous!==undefined)throw Error(previous===p.score?'ARCHIVE_DUPLICATE_OBSERVATION':'ARCHIVE_CONFLICT');
   byTime.set(p.observedAt,p.score);
  }
 }
 return [...byTime].sort((a,b)=>a[0].localeCompare(b[0]))
  .map(([observedAt,score])=>({observedAt,score}));
}
const same=(a,b)=>a.length===b.length&&a.every((p,i)=>
 p.observedAt===b[i].observedAt&&Object.is(p.score,b[i].score));
function publicPoints(payload,period){
 if(payload?.status!=='READY'||payload?.period!==period||
  payload?.version!=='CNN_OBSERVED_ARCHIVE_R1'||!Array.isArray(payload.points)||
  !Number.isInteger(payload.totalObservedPoints)||payload.totalObservedPoints<0||
  payload.sampled!==false||payload.points.length!==payload.totalObservedPoints||
  payload.points.length>1500*9||payload.checkTimeMeaning!=='PC_VERIFIED_STORED_AT')
  throw Error('PUBLIC_CONTRACT_INVALID');
 if(payload.points.some(p=>!validPoint(p)||
    Object.hasOwn(p,'checkedAt')||Object.hasOwn(p,'sourceObservedAt')||
    Object.hasOwn(p,'sourceStoredAt')))
  throw Error('PUBLIC_POINTS_INVALID');
 for(let i=1;i<payload.points.length;i++)
  if(payload.points[i-1].observedAt>=payload.points[i].observedAt)
   throw Error('PUBLIC_POINTS_ORDER_INVALID');
 return payload.points.map(p=>({observedAt:p.observedAt,score:p.score}));
}

/** Requires readbacks from the same stable acquisition window, supplied by caller.
 * SQLITE and D1 must contain the same complete archive rows, not sampled
 * points. 1D is the last 24 source hours, 1W is the exact public range.
 */
export function reconcileW06ObservedReadbacks({sqliteRows,d1Rows,current,oneDay,oneWeek}={}){
 let local,remote,day,week;
 try{
  local=pointsFromArchive(sqliteRows);
  remote=pointsFromArchive(d1Rows);
  day=publicPoints(oneDay,'1D');week=publicPoints(oneWeek,'1W');
 }catch(e){return fail(e?.message??'READBACK_UNVERIFIED');}
 if(!local.length||!remote.length)return fail('SOURCE_POINTS_MISSING');
 if(!same(local,remote))return fail('SQLITE_D1_SOURCE_MISMATCH');
 const last=remote.at(-1);
 const anchor=Date.parse(last.observedAt);
 const expectedDay=remote.filter(p=>Date.parse(p.observedAt)>=anchor-86400000);
 if(!same(day,expectedDay))return fail('PUBLIC_1D_SOURCE_MISMATCH');
 const range=oneWeek?.range;
 if(!validDay(range?.start)||!validDay(range?.end)||range.start>range.end)
  return fail('PUBLIC_1W_RANGE_UNVERIFIED');
 const expectedWeek=remote.filter(p=>p.observedAt.slice(0,10)>=range.start&&
  p.observedAt.slice(0,10)<=range.end);
 if(!expectedWeek.length||!same(week,expectedWeek))
  return fail('PUBLIC_1W_SOURCE_MISMATCH');
 if(current?.status!=='verified'||!validPoint(current)||
  current.observedAt!==last.observedAt||!Object.is(current.score,last.score))
  return fail('CURRENT_SOURCE_MISMATCH');
 if(day.length<2)return fail('INSUFFICIENT_1D_SOURCE_POINTS');
 return Object.freeze({status:'PASS',code:'SUPPLIED_READBACKS_EXACT',
  sameObservation:true,observedAt:last.observedAt,score:last.score,
  oneDayPoints:day.length,oneWeekPoints:week.length,archivedPoints:remote.length,
  readbackAcquisitionVerified:false,operationalWrites:0,providerCalls:0});
}

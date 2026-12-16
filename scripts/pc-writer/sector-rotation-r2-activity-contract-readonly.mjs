// Research-only contract. No D1, API, or publication side effects.
export const ROTATION_ACTIVITY_CANDIDATE_VERSION='SECTOR-ROTATION-R2-ACTIVITY-7-85-15';
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const validScore=s=>typeof s==='number'&&Number.isFinite(s)&&s>=0&&s<=100;
export function buildRotationActivityCandidatePayload(rows){
 if(!Array.isArray(rows)||!rows.length)throw Error('ACTIVITY_HISTORY_REQUIRED');
 const history=rows.map((row,i)=>{
  if(!validDate(row?.date)||(i&&row.date<=rows[i-1].date))throw Error('ACTIVITY_DATE_INVALID');
  if(row.status==='READY'&&validScore(row.score))return {date:row.date,score:row.score,status:'READY'};
  if(row.status==='INSUFFICIENT_HISTORY'&&row.score===null)return {date:row.date,score:null,status:'INSUFFICIENT_HISTORY'};
  throw Error('ACTIVITY_SCORE_INVALID');
 });
 const last=history.at(-1);
 return {version:ROTATION_ACTIVITY_CANDIDATE_VERSION,source:'MARKETPARQUET_AUDITED_RESEARCH',observationDate:last.date,score:last.score,status:last.status,history,publicationAllowed:false};
}

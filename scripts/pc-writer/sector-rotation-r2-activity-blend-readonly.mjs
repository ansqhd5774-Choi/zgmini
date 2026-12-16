// Research only: retained derived scores, no price access or production writes.
export function blendRotationActivity(rows) {
 if (!Array.isArray(rows)) throw new TypeError('ROWS_REQUIRED');
 const result=[];
 for (let i=0;i<rows.length;i++){
  const row=rows[i];
  if(typeof row.date!=='string'||(i>0&&row.date<=rows[i-1].date)||!Number.isFinite(row.score)||row.score<0||row.score>100) throw new Error('INVALID_ACTIVITY_ROW');
  const history=rows.slice(Math.max(0,i-60),i);
  const percentile=history.length<40?null:100*history.reduce((sum,x)=>sum+(x.score<row.score?1:x.score===row.score ? 0.5 : 0),0)/history.length;
  result.push({date:row.date,absolute:row.score,percentile,score:percentile===null?null:.7*row.score+.3*percentile,status:percentile===null?'INSUFFICIENT_HISTORY':'READY'});
 }
 return result;
}
export function evaluateRetainedActivityBlend(retained){
 const value=retained?.value??retained;
 const candidate=value?.candidates?.find(c=>c.roll===7&&c.weightIndex===2&&c.normalization==='attainable');
 if(!candidate)throw new Error('CANDIDATE_MISSING');
 return {rows:blendRotationActivity(candidate.daily),operationalWrites:0,publicationAllowed:false};
}

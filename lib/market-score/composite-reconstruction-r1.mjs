export const PREFIX='composite-reconstructed:';
export const DATES=Object.freeze(['2026-12-02','2026-12-03','2026-12-04','2026-12-05','2026-12-06','2026-12-07']);
const validScore=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100;
export function projectReconstruction(key,body){
 if(!DATES.includes(body?.date)||key!==PREFIX+body.date||body.version!=='COMPOSITE_RECONSTRUCTION_R1'||body.modelVersion!=='CM-R1'||body.actualObservation!==false||body.lookAheadSafe!==false||!validScore(body.score)||!['MIXED_HISTORICAL_RECONSTRUCTION','STORED_COMPOSITE_TREND'].includes(body.source))throw Error('INVALID_RECONSTRUCTION');
 return {version:body.version,modelVersion:body.modelVersion,date:body.date,score:body.score,source:body.source,actualObservation:false,lookAheadSafe:false};
}
export function mergeReconstruction(trend,rows){
 const points=[...trend],seen=new Set(points.map(p=>p.label??p.date));
 for(const row of rows){
  const b=projectReconstruction(row.snapshot_key,JSON.parse(row.body));
  if(seen.has(b.date))continue;
  points.push({label:b.date,value:b.score,actualObservation:false,lookAheadSafe:false,source:b.source});seen.add(b.date);
 }
 return points.sort((a,b)=>String(a.label??a.date).localeCompare(String(b.label??b.date)));
}

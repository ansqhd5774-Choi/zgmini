export const SECTOR_ROTATION_INDEX_R2_VERSION='SECTOR-ROTATION-INDEX-R2';
export const SECTOR_ROTATION_INDEX_R2_MIN_HISTORY=11;
export const SECTOR_ROTATION_INDEX_R2_WEIGHTS=Object.freeze({
 rankChurn5:0.30,
 top3Turnover5:0.30,
 top3Breadth10:0.20,
 leaderDiversity10:0.10,
 acceleration5:0.10,
});

const finiteScore=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100;
const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&
 Number.isFinite(Date.parse(value+'T00:00:00Z'))&&
 new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
const round1=value=>Math.round(value*10)/10;
const clamp=value=>Math.max(0,Math.min(100,value));

function rankRow(row,sectorIds){
 if(!row||!validDate(row.date))return null;
 const values=sectorIds.map((id,index)=>{
  const score=row[id];
  return finiteScore(score)?{id,index,score}:null;
 });
 if(values.some(value=>value===null))return null;
 const sorted=values.sort((a,b)=>b.score-a.score||a.index-b.index);
 return {
  rank:new Map(sorted.map((item,index)=>[item.id,index+1])),
  leaders:sorted.slice(0,3).map(item=>item.id),
  leader:sorted[0].id,
 };
}

const mean=values=>values.length?values.reduce((sum,value)=>sum+value,0)/values.length:null;

/**
 * R2 is a rotation-activity signal, not a calibrated probability.
 * It combines recent daily rank churn, daily top-three turnover, leadership
 * breadth/diversity, and positive acceleration. It uses only observations
 * available on or before each output date.
 *
 * A calibrated probability requires a separately defined forward event,
 * sufficient historical samples, and out-of-time calibration; this function
 * intentionally does not label its 0..100 score as a probability.
 */
export function buildSectorRotationIndexR2(history=[],{sectorIds=[],momentumSessions=3}={}){
 if(!Array.isArray(history)||!Array.isArray(sectorIds)||sectorIds.length!==11||
  new Set(sectorIds).size!==sectorIds.length||
  !Number.isInteger(momentumSessions)||momentumSessions<1)return [];
 const ordered=history.filter(row=>validDate(row?.date)).slice().sort((a,b)=>a.date.localeCompare(b.date));
 const dates=new Set();
 for(const row of ordered){if(dates.has(row.date))return [];dates.add(row.date);}
 const ranked=ordered.map(row=>rankRow(row,sectorIds));
 const transitions=[];
 const maxRankShift=sectorIds.length*(sectorIds.length-1);
 for(let i=1;i<ranked.length;i++){
  const current=ranked[i],prior=ranked[i-1];
  if(!current||!prior){transitions.push(null);continue;}
  const rankShift=sectorIds.reduce((sum,id)=>sum+Math.abs(current.rank.get(id)-prior.rank.get(id)),0);
  const priorLeaders=new Set(prior.leaders);
  const overlap=current.leaders.filter(id=>priorLeaders.has(id)).length;
  transitions.push({
   rankChurn:rankShift/maxRankShift*100,
   top3Turnover:(1-overlap/3)*100,
  });
 }
 const out=[];
 for(let i=SECTOR_ROTATION_INDEX_R2_MIN_HISTORY-1;i<ordered.length;i++){
  const windowRows=ranked.slice(i-9,i+1);
  const recentTransitions=transitions.slice(i-4,i+1);
  const previousTransitions=transitions.slice(i-9,i-4);
  if(windowRows.length!==10||recentTransitions.length!==5||previousTransitions.length!==5||
    windowRows.some(row=>!row)||recentTransitions.some(row=>!row)||previousTransitions.some(row=>!row)){
   out.push({
    date:ordered[i].date,score:null,rankChurn5:null,top3Turnover5:null,
    top3Breadth10:null,leaderDiversity10:null,acceleration5:null,momentum3:null,
   });
   continue;
  }
  const rankChurn5=mean(recentTransitions.map(item=>item.rankChurn));
  const top3Turnover5=mean(recentTransitions.map(item=>item.top3Turnover));
  const top3Breadth10=new Set(windowRows.flatMap(row=>row.leaders)).size;
  const leaderDiversity10=new Set(windowRows.map(row=>row.leader)).size;
  const breadthScore=(top3Breadth10-3)/(sectorIds.length-3)*100;
  const diversityScore=(leaderDiversity10-1)/(sectorIds.length-1)*100;
  const recentActivity=mean(recentTransitions.map(item=>(item.rankChurn+item.top3Turnover)/2));
  const previousActivity=mean(previousTransitions.map(item=>(item.rankChurn+item.top3Turnover)/2));
  const acceleration5=clamp(recentActivity-previousActivity);
  const components={
   rankChurn5:rankChurn5,
   top3Turnover5:top3Turnover5,
   top3Breadth10:clamp(breadthScore),
   leaderDiversity10:clamp(diversityScore),
   acceleration5:acceleration5,
  };
  const score=Object.entries(SECTOR_ROTATION_INDEX_R2_WEIGHTS).reduce((sum,[key,weight])=>sum+components[key]*weight,0);
  const momentumIndex=i-momentumSessions;
  const priorOutput=out.findLast(point=>point.score!==null&&point.date===ordered[momentumIndex]?.date);
  const momentum3=priorOutput?round1(score-priorOutput.score):null;
  out.push({
   date:ordered[i].date,
   score:round1(clamp(score)),
   ...Object.fromEntries(Object.entries(components).map(([key,value])=>[key,round1(value)])),
   top3Breadth10,
   leaderDiversity10,
   momentum3,
  });
 }
 return out;
}

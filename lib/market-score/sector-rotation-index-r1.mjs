export const SECTOR_ROTATION_INDEX_R1_VERSION='SECTOR-ROTATION-INDEX-R1';
export const SECTOR_ROTATION_INDEX_R1_LOOKBACK_SESSIONS=20;
export const SECTOR_ROTATION_INDEX_R1_LEADERSHIP_COUNT=3;

const finiteScore=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100;
const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
const round1=value=>Math.round(value*10)/10;

function rankedSectors(row,sectorIds){
 if(!row||!validDate(row.date))return null;
 const values=sectorIds.map((id,index)=>{
  const score=row[id];
  return finiteScore(score)?{id,index,score}:null;
 });
 if(values.some(value=>value===null))return null;
 const sorted=values.sort((a,b)=>b.score-a.score||a.index-b.index);
 return {rank:new Map(sorted.map((item,index)=>[item.id,index+1])),leaders:new Set(sorted.slice(0,SECTOR_ROTATION_INDEX_R1_LEADERSHIP_COUNT).map(item=>item.id))};
}

/**
 * Measures observed sector-leadership rotation, not a probability or ETF cash-flow amount.
 * Inputs are the existing daily R3 composite sector scores (0..100).
 *
 * rankMovement: mean absolute rank movement over 20 observations, normalized to 0..100.
 * leadershipReplacement: share of today's top three sectors not present in the prior top three.
 * Final score: equal-weight mean of the two normalized measures.
 */
/**
 * @param {Array<Record<string, string | number | boolean | null | undefined>>} [history=[]]
 * @param {{sectorIds?: string[], lookback?: number}} [options={}]
 */
export function buildSectorRotationIndexR1(history=[],{
 sectorIds=[],
 lookback=SECTOR_ROTATION_INDEX_R1_LOOKBACK_SESSIONS,
}={}){
 if(!Array.isArray(history)||!Array.isArray(sectorIds)||sectorIds.length<3||
  new Set(sectorIds).size!==sectorIds.length||
  !Number.isInteger(lookback)||lookback<1)return [];
 const ordered=history.filter(row=>validDate(row?.date)).slice().sort((a,b)=>a.date.localeCompare(b.date));
 const dates=new Set();
 for(const row of ordered){if(dates.has(row.date))return [];dates.add(row.date);}
 const out=[];
 for(let index=lookback;index<ordered.length;index++){
  const currentRow=ordered[index],priorRow=ordered[index-lookback];
  const current=rankedSectors(currentRow,sectorIds),prior=rankedSectors(priorRow,sectorIds);
  if(!current||!prior){
   out.push({date:currentRow.date,score:null,rankMovement:null,leadershipReplacement:null});
   continue;
  }
  const absoluteRankShift=sectorIds.reduce((sum,id)=>sum+Math.abs(current.rank.get(id)-prior.rank.get(id)),0);
  const maximumShift=sectorIds.length*(sectorIds.length-1);
  const rankMovement=maximumShift>0?absoluteRankShift/maximumShift*100:null;
  const leaderCount=Math.min(SECTOR_ROTATION_INDEX_R1_LEADERSHIP_COUNT,sectorIds.length);
  const overlap=[...current.leaders].filter(id=>prior.leaders.has(id)).length;
  const leadershipReplacement=(1-overlap/leaderCount)*100;
  out.push({
   date:currentRow.date,
   score:round1((rankMovement+leadershipReplacement)/2),
   rankMovement:round1(rankMovement),
   leadershipReplacement:round1(leadershipReplacement),
  });
 }
 return out;
}

/**
 * Align rotation scores to the existing chart's exact observation dates.
 * Missing dates remain null so Recharts breaks the line rather than interpolating.
 */
export function mergeSectorRotationScoresByDate(rows=[],rotationRows=[]){
 if(!Array.isArray(rows)||!Array.isArray(rotationRows))return [];
 const byDate=new Map(rotationRows.map(point=>[point.date,point.score]));
 return rows.map(row=>({
  ...row,
  rotationScore:byDate.get(row?.date)??null,
 }));
}

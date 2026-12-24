export const REGIME_PREFIX='regime-reconstructed:';
export const REGIME_DATES=Object.freeze(['2026-10-02',...Array.from({length:10},(_,i)=>'2026-10-'+String(i+5).padStart(2,'0')),...Array.from({length:16},(_,i)=>'2026-12-'+String(i+2).padStart(2,'0'))]);
const score=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100;
const state=v=>Number.isInteger(v)&&v>=1&&v<=16;
export function projectRegimeReconstruction(key,b){
 if(!REGIME_DATES.includes(b?.date)||key!==REGIME_PREFIX+b.date||b.version!=='REGIME_RECONSTRUCTION_R1'||b.actualObservation!==false||b.lookAheadSafe!==false||!state(b.displayState)||![b.leading,b.lagging,b.q1,b.q3].every(score)||b.q1>b.q3)throw Error('INVALID_REGIME_RECONSTRUCTION');
 return {date:b.date,leading:b.leading,lagging:b.lagging,q1:b.q1,q3:b.q3,displayState:b.displayState,provisional:true,actualObservation:false,lookAheadSafe:false,source:'HISTORICAL_RECONSTRUCTION_NOT_PIT'};
}
export function mergeRegimeReconstruction(regime,rows){
 if(!Array.isArray(regime?.points))return regime;
 const points=new Map(regime.points.map(p=>[p.date,p]));
 for(const row of rows){
  const b=projectRegimeReconstruction(row.snapshot_key,JSON.parse(row.body));
  const old=points.get(b.date);
  if(state(old?.displayState))continue;
  const next={...old,...b};
  for(const k of ['leading','lagging','q1','q3'])if(score(old?.[k]))next[k]=old[k];
  if(next.q1>next.q3)continue;
  points.set(b.date,next);
 }
 return {...regime,points:[...points.values()].sort((a,b)=>a.date.localeCompare(b.date))};
}

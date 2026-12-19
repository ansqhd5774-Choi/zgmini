// Display-only classification; never changes the published rotation score.
export const ROTATION_COLORS={flat:'#9ca3af',up:['#fca5a5','#ef4444','#dc2626'],down:['#93c5fd','#3b82f6','#1d4ed8']};
export function rotationColorsByDate(rows,window=40){
 const colors=new Map();
 const changes=[];
 let previous=null;
 for(const point of [...rows].sort((a,b)=>a.date.localeCompare(b.date))){
  const score=point.score;
  if(typeof score!=='number'||!Number.isFinite(score)){previous=null;continue;}
  let color=ROTATION_COLORS.flat;
  if(previous!==null){
   const delta=score-previous;
   const history=changes.slice(-window);
   const mean=history.reduce((a,b)=>a+b,0)/Math.max(1,history.length);
   const sigma=Math.sqrt(history.reduce((a,b)=>a+(b-mean)**2,0)/Math.max(1,history.length));
   if(delta!==0){
    const magnitude=Math.abs(delta);
    const level=history.length<window?0:sigma===0?2:magnitude>=1.5*sigma?2:magnitude>=0.5*sigma?1:0;
    color=ROTATION_COLORS[delta>0?'up':'down'][level];
   }
   changes.push(delta);
  }
  colors.set(point.date,color);
  previous=score;
 }
 return colors;
}

// Confirmed observations only; statistics are independent of chart viewport.
export function rotationBands(rows) {
 const points=[...new Map(rows.filter(p=>typeof p.score==='number'&&Number.isFinite(p.score)&&p.score>=0&&p.score<=100&&p.provisional!==true).map(p=>[p.date,p])).values()].sort((a,b)=>a.date.localeCompare(b.date)).slice(-252);
 const candidates=[];
 for(let i=5;i<points.length-5;i++){
  const v=points[i].score,left=points.slice(i-5,i).map(p=>p.score),right=points.slice(i+1,i+6).map(p=>p.score);
  const high=left.every(x=>x<v)&&right.every(x=>x<=v)&&v-Math.min(...left)>=10&&v-Math.min(...right)>=10;
  const low=left.every(x=>x>v)&&right.every(x=>x>=v)&&Math.max(...left)-v>=10&&Math.max(...right)-v>=10;
  if(high||low){const kind=high?'high':'low',last=candidates.at(-1);if(last?.kind===kind){if(high?v>last.value:v<last.value)candidates[candidates.length-1]={kind,value:v};}else candidates.push({kind,value:v});}
 }
 const stats=kind=>{const values=candidates.filter(p=>p.kind===kind).map(p=>p.value);return values.length<3?null:{min:Math.min(...values),max:Math.max(...values),mean:values.reduce((a,b)=>a+b,0)/values.length,count:values.length};};
 return {high:stats('high'),low:stats('low')};
}

// Randomize once per mounted dashboard; preserve ID assignments on refresh/reorder.
/** @param {string[]} ids @param {Record<string,string>} current @param {()=>number} random */
export function assignThemeColors(ids,current={},random=Math.random){
 const missing=ids.filter(id=>!current[id]);
 if(!missing.length)return current;
 const result={...current},used=new Set(Object.values(current)),offset=random()*360;
 const first=Array.from({length:8},(_,i)=>(offset+i*45)%360);
 for(let i=first.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[first[i],first[j]]=[first[j],first[i]];}
 const remaining=Array.from({length:24},(_,i)=>i*15).filter(hue=>hue%45!==0).map(hue=>(offset+hue)%360);
 for(let i=remaining.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[remaining[i],remaining[j]]=[remaining[j],remaining[i]];}
 const palette=[...first,...remaining];
 let index=0;
 for(const id of missing){
  let color;
  do{const hue=index<24?palette[index]:(offset+(index-24)*137.50776405)%360;
   const lightness=index<24?65:50;
   color=`hsl(${hue.toFixed(5)} 85% ${lightness}%)`;index++;
  }while(used.has(color));
  result[id]=color;used.add(color);
 }
 return result;
}
/** @param {{id:string}[]} series @param {Record<string,unknown>[]} rows */
export function rankedThemeColorIds(series,rows){
 return series.map((item,index)=>{const last=rows.findLast(row=>typeof row[item.id]==='number'&&Number.isFinite(row[item.id]));
  return {id:item.id,index,score:last?Math.round(Number(last[item.id])):-1};
 }).sort((a,b)=>b.score-a.score||a.index-b.index).map(item=>item.id);
}

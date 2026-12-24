export function regimeChartRows(points,regime,start,end,periodDays){
 const rows=new Map(points.map(p=>[p.ts,{...p}]));
 const valid=x=>Number.isFinite(x)&&x>=0&&x<=100;
 if(periodDays<=1)return [...rows.values()];
 const seen=new Set(),duplicates=new Set();
 for(const p of regime){if(seen.has(p.date))duplicates.add(p.date);seen.add(p.date);}
 const daily=new Map();
 for(const p of regime){
  const ts=Date.parse(p.date);
  if(duplicates.has(p.date)||!Number.isFinite(ts)||ts<start||ts>end||![p.leading,p.lagging,p.q1,p.q3].every(valid)||p.q1>p.q3)continue;
  daily.set(ts,{leading:p.leading,lagging:p.lagging,regimeBand:[p.q1,p.q3]});
 }
 // Explicit missing daily observations break the auxiliary series.
 for(let ts=Math.ceil(start/86400000)*86400000;ts<=end;ts+=86400000){
  rows.set(ts,{...rows.get(ts),ts,...(daily.get(ts)??{leading:null,lagging:null,regimeBand:null})});
 }
 // Interpolate only between adjacent valid daily anchors for rendering.
 // Never bridge a missing day or modify the observed composite value.
 for(const [ts,row] of rows){
  if(ts%86400000===0)continue;
  const left=Math.floor(ts/86400000)*86400000;
  const a=daily.get(left),b=daily.get(left+86400000);
  if(!a||!b)continue;
  const f=(ts-left)/86400000;
  const lerp=(x,y)=>x+(y-x)*f;
  rows.set(ts,{...row,leading:lerp(a.leading,b.leading),lagging:lerp(a.lagging,b.lagging),regimeBand:[lerp(a.regimeBand[0],b.regimeBand[0]),lerp(a.regimeBand[1],b.regimeBand[1])]});
 }
 return [...rows.values()].sort((a,b)=>a.ts-b.ts);
}

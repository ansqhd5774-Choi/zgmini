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
 return [...rows.values()].sort((a,b)=>a.ts-b.ts);
}

import {COMMODITIES_V11_ITEMS,COMMODITIES_V11_SECTORS} from './commodities-v11-catalog.mjs';
const valid=x=>typeof x==='number'&&Number.isFinite(x);
const score=x=>valid(x)&&x>=0&&x<=100;
const round=x=>Math.round((x+Number.EPSILON)*100)/100;
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
export function midrank(values,n){
 if(!Number.isInteger(n)||n<1)throw Error('INVALID_WINDOW');
 const a=values.filter(valid).slice(-n);
 if(a.length!==n)return null;
 const x=a.at(-1);
 return Math.min(100,Math.max(0,100*(a.filter(v=>v<x).length+.5*a.filter(v=>v===x).length)/n));
}
export function aggregateSectors(sectors){
 const usable=COMMODITIES_V11_SECTORS.filter(s=>score(sectors[s.id]));
 const totalWeight=usable.reduce((sum,s)=>sum+s.weight,0);
 if(!usable.length||totalWeight<0.5)return {overheat:null,marketFavorable:null};
 const overheat=round(usable.reduce((sum,s)=>sum+s.weight*sectors[s.id],0)/totalWeight);
 return {overheat,marketFavorable:round(100-overheat)};
}
export function sectorScores(items,previous={}){
 return Object.fromEntries(COMMODITIES_V11_SECTORS.map(s=>{
 const ids=COMMODITIES_V11_ITEMS.filter(i=>i.sector===s.id).map(i=>i.id);
 const available=ids.filter(id=>score(items[id]?.score));
 const missing=ids.filter(id=>!score(items[id]?.score)||items[id]?.stale_flag).length;
 if(missing*2>=ids.length)return [s.id,{score:score(previous[s.id]?.score)?previous[s.id].score:null,stale_flag:true}];
 const v=id=>score(items[id]?.score)?items[id].score:null;
 const values=s.id==='SEC_E'?[mean([v('E1'),v('E2')].filter(valid)),v('E3'),v('E4')]:available.map(v);
 return [s.id,{score:mean(values.filter(valid)),stale_flag:missing>0}];
 }));
}
export function calculateCommodities({series={},coverage={},previous={},asOf}){
 if(typeof asOf!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||!Number.isFinite(Date.parse(asOf)))throw Error('INVALID_AS_OF');
 const items=Object.fromEntries(COMMODITIES_V11_ITEMS.map(i=>{
 const rows=(series[i.id]??series[i.seriesId]??[]).filter(r=>r&&typeof r.date==='string'&&r.date<=asOf&&valid(r.value)).sort((a,b)=>a.date.localeCompare(b.date));
 const unique=[...new Map(rows.map(r=>[i.frequency==='monthly'?r.date.slice(0,7):r.date,r])).values()];
 const latest=unique.at(-1)?.date;
 let age=Infinity;
 if(latest){age=0;for(let t=Date.parse(latest)+86400000;t<=Date.parse(asOf);t+=86400000){const day=new Date(t).getUTCDay();if(i.frequency==='monthly'||(day!==0&&day!==6))age++;}}
 const current=midrank(unique.map(r=>r.value),i.window);
 const stale=coverage[i.id]?.stale_flag===true||coverage[i.seriesId]?.stale_flag===true||age>(i.frequency==='daily'?5:70)||current===null;
 return [i.id,{score:stale?(score(previous.items?.[i.id]?.score)?previous.items[i.id].score:null):current,stale_flag:stale}];
 }));
 const sectors=sectorScores(items,previous.sectors);
 const total=aggregateSectors(Object.fromEntries(Object.entries(sectors).map(([id,v])=>[id,v.score])));
 return {...total,items:Object.fromEntries(Object.entries(items).map(([id,v])=>[id,{...v,score:score(v.score)?round(v.score):null}])),sectors:Object.fromEntries(Object.entries(sectors).map(([id,v])=>[id,{...v,score:score(v.score)?round(v.score):null}]))};
}

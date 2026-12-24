// Independent reference history: never substitute R54 or claim point-in-time data.
const validScore=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100;
const validDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
/** @param {any} history @param {any} candidate */
export function verifiedCore8History(history,candidate){
 if(candidate?.method!=='FUND_FLOW_CORE8_R1'||candidate.mode!=='core'||!validScore(candidate.score)||history?.method!==candidate.method||history.mode!==candidate.mode||history.historyMode!=='CURRENT_VINTAGE_NOT_PIT'||history.publicationAllowed!==true||!validDate(history.asOf)||!Array.isArray(history.points)||history.points.length<2||history.points.length>367)return [];
 const dates=Object.values(candidate.rows??{}).map(r=>r?.as_of?.slice(0,10));
 if(dates.length!==8||dates.some(d=>d!==history.asOf))return [];
 const start=new Date(history.asOf);start.setUTCFullYear(start.getUTCFullYear()-1);
 let previous='';
 for(const p of history.points){
  if(!validDate(p?.date)||p.date<=previous||p.date<start.toISOString().slice(0,10)||p.date>history.asOf||!(p.score===null||validScore(p.score)))return [];
  previous=p.date;
 }
 const last=history.points.at(-1);
 if(last.date!==history.asOf||!validScore(last.score)||Math.abs(last.score-candidate.score)>1e-6)return [];
 return history.points.map(p=>({date:p.date,score:p.score}));
}
/** @param {any} history @param {any} candidate */
export function projectCore8ReferenceHistory(history,candidate){
 const projected={...history,publicationAllowed:true};
 const points=verifiedCore8History(projected,candidate);
 return points.length?{method:projected.method,mode:projected.mode,historyMode:projected.historyMode,publicationAllowed:true,asOf:projected.asOf,points}:null;
}

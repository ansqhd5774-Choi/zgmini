// Offline candidate only. No collection, DB, publication, UI or scheduler effects.
// Source coverage and the R1 normalization require real-data review before promotion.
export const METRICS=Object.freeze([["momentum",15,1],["stockStrength",15,1],["volumeBreadth",20,1],["putCall",10,-1],["volatility",15,-1],["riskAppetite",15,1],["safeHaven",10,1]].map(Object.freeze));
export const LOOKBACK=252;
function isDay(value){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const time=Date.parse(value+"T00:00:00Z");
 return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===value;
}
export function calculateNasdaqFearGreed(current,history){
 // Candidate R1: all raw values must be on the same actual session; never
 // substitute CNN values, impute missing components, or reweight remaining ones.
 const valid=row=>isDay(row?.date)&&METRICS.every(([key])=>Number.isFinite(row.values?.[key]))&&row.values.putCall>=0&&row.values.volatility>=0;
 const pending=reason=>({status:"UNAVAILABLE",revision:"NASDAQ_FG_CANDIDATE_R1",date:isDay(current?.date)?current.date:null,score:null,reason});
 if(!valid(current))return pending("INCOMPLETE_CURRENT");
 if(!Array.isArray(history))return pending("MISSING_HISTORY");
 // Future observations are excluded; duplicate or invalid dates cannot create extra samples.
 if(history.some(row=>!isDay(row?.date)))return pending("INVALID_HISTORY_DATE");
 const prior=history.filter(row=>row.date<current.date).sort((a,b)=>a.date.localeCompare(b.date));
 if(new Set(prior.map(row=>row.date)).size!==prior.length)return pending("DUPLICATE_HISTORY_DATE");
 const window=prior.slice(-LOOKBACK);
 if(window.length!==LOOKBACK)return pending("INSUFFICIENT_HISTORY");
 if(!window.every(valid))return pending("INCOMPLETE_HISTORY");
 const components=Object.fromEntries(METRICS.map(([key,weight,direction])=>{
  const v=current.values[key]*direction;
  let below=0,equal=0;
  for(const row of window){const x=row.values[key]*direction;if(x<v)below++;else if(x===v)equal++;}
  return [key,{score:100*(below+equal/2)/LOOKBACK,weight}];
 }));
 const score=METRICS.reduce((sum,[key,weight])=>sum+components[key].score*weight/100,0);
 return {status:"CANDIDATE",revision:"NASDAQ_FG_CANDIDATE_R1",date:current.date,score:Math.round(score*10)/10,components,baseline:{firstDate:window[0].date,lastDate:window.at(-1).date,count:LOOKBACK}};
}
export function computeNasdaqDailyBreadth({date,previousDate,members,current,previous}={}){
 // members are explicitly supplied by a dated universe; ticker names alone are not an exchange classifier.
 if(!isDay(date)||!isDay(previousDate)||previousDate>=date||!Array.isArray(members)||members.length===0||members.some(x=>typeof x!=="string"||!x)||new Set(members).size!==members.length||!Array.isArray(current)||!Array.isArray(previous))return {status:"UNAVAILABLE",reason:"INVALID_INPUT",date:date??null};
 const index=(rows,session)=>{
  const m=new Map();
  for(const row of rows){
   if(row?.date!==session||typeof row.symbol!=="string"||m.has(row.symbol)||!Number.isFinite(row.close)||row.close<=0||!Number.isFinite(row.volume)||row.volume<0)return null;
   m.set(row.symbol,row);
  }
  return m;
 };
 const a=index(current,date),b=index(previous,previousDate);
 if(!a||!b)return {status:"UNAVAILABLE",reason:"INVALID_PRICES",date};
 let up=0,down=0,flat=0,upVol=0,downVol=0,missing=0;
 for(const symbol of members){
  const x=a.get(symbol),y=b.get(symbol);
  if(!x||!y){missing++;continue;}
  if(x.close>y.close){up++;upVol+=x.volume;}else if(x.close<y.close){down++;downVol+=x.volume;}else flat++;
 }
 const coverage={expected:members.length,matched:members.length-missing,missing};
 if(missing||!Number.isFinite(upVol+downVol)||upVol+downVol===0)return {status:"UNAVAILABLE",reason:missing?"INCOMPLETE_MEMBERS":"NO_DIRECTIONAL_VOLUME",date,coverage};
 return {status:"CANDIDATE",date,coverage,up,down,flat,volumeBreadth:(upVol-downVol)/(upVol+downVol)};
}

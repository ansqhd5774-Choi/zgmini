// Private offline Nasdaq raw-input candidate. No collection, publishing or scheduling.
// Input sessions must come from an authoritative stored exchange calendar. Candidate definitions need actual-data review.
export function buildNasdaqRawCandidate({sessions,universe,readStocks,marketSeries}={}){
 const unavailable=(date,reason,details={})=>({status:"UNAVAILABLE",date:date??null,values:null,reason,...details});
 const validDay=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T00:00:00Z"))&&new Date(d+"T00:00:00Z").toISOString().slice(0,10)===d;
 const date=Array.isArray(sessions)?sessions.at(-1):null;
 if(!Array.isArray(sessions)||sessions.length<253||sessions.some((d,i)=>!validDay(d)||(i>0&&d<=sessions[i-1]))||typeof readStocks!=="function")return unavailable(date,"INVALID_SESSION_WINDOW");
 const members=universe?.members,eligible=universe?.strengthMembers;
 if(universe?.date!==date||!Array.isArray(members)||!Array.isArray(eligible)||!members.length||!eligible.length||members.some(s=>typeof s!=="string"||!s)||new Set(members).size!==members.length||new Set(eligible).size!==eligible.length)return unavailable(date,"MISSING_DATED_UNIVERSE");
 const memberSet=new Set(members),eligibleSet=new Set(eligible);
 if(eligible.some(s=>!memberSet.has(s)))return unavailable(date,"INVALID_STRENGTH_UNIVERSE");
 const days=sessions.slice(-253),previousDate=days.at(-2);
 // Every price/ratio must be a real observation on the requested session.
 // Candidate benchmark selection is explicit; the adapter never substitutes ETFs or other markets.
 const names=["nasdaqIndex","nasdaqSmallCap","qqq","treasury","putCall","vxn"];
 const series=new Map();
 for(const name of names){
  const source=marketSeries?.[name];
  if(!Array.isArray(source))return unavailable(date,"MISSING_MARKET_SERIES",{field:name});
  const lookup=new Map();
  for(const row of source){
   if(!validDay(row?.date)||lookup.has(row.date)||!Number.isFinite(row.value)||row.value<0||(name!=="putCall"&&row.value===0))return unavailable(date,"INVALID_MARKET_SERIES",{field:name});
   lookup.set(row.date,row.value);
  }
  series.set(name,lookup);
 }
 const price=(name,day)=>series.get(name).get(day);
 const past=days.at(-21);
 const indexWindow=days.slice(-125).map(d=>price("nasdaqIndex",d));
 const required=[...indexWindow,price("nasdaqIndex",past),price("nasdaqSmallCap",date),price("nasdaqSmallCap",past),price("qqq",date),price("qqq",past),price("treasury",date),price("treasury",past),price("putCall",date),price("vxn",date)];
 if(!required.every(Number.isFinite))return unavailable(date,"MISSING_DATED_MARKET_OBSERVATION");
 const ret=(name)=>price(name,date)/price(name,past)-1;
 const average=indexWindow.reduce((a,b)=>a+b,0)/125;

 // Strength is a close-based 52-week candidate, not an intraday high/low series.
 // Exclusion for short listing history must be supplied by the dated universe.
 let current,previous;
 const extremes=new Map(eligible.map(s=>[s,{min:Infinity,max:-Infinity,count:0}]));
 const rowIndex=(rows,day)=>{
  if(!Array.isArray(rows))throw Error("MISSING_STOCK_DAY");
  const result=new Map();
  for(const r of rows){
   if(!memberSet.has(r?.symbol))continue;
   if(r.date!==day||result.has(r.symbol)||!Number.isFinite(r.close)||r.close<=0||!Number.isFinite(r.volume)||r.volume<0)throw Error("INVALID_STOCK_ROW");
   result.set(r.symbol,r);
  }
  return result;
 };
 try{
  for(const day of days.slice(0,-1)){
   const rows=rowIndex(readStocks(day),day);
   if(day===previousDate)previous=rows;
   for(const [s,e] of extremes){const row=rows.get(s);if(!row)continue;e.min=Math.min(e.min,row.close);e.max=Math.max(e.max,row.close);e.count++;}
  }
  current=rowIndex(readStocks(date),date);
 }catch{return unavailable(date,"STOCK_INPUT_UNAVAILABLE");}
 let upVol=0,downVol=0,high=0,low=0;
 for(const s of members){
  const a=current.get(s),b=previous.get(s);
  if(!a||!b)return unavailable(date,"INCOMPLETE_DAILY_BREADTH");
  if(a.close>b.close)upVol+=a.volume;else if(a.close<b.close)downVol+=a.volume;
 }
 for(const s of eligible){
  const e=extremes.get(s),a=current.get(s);
  if(!a||e.count!==252)return unavailable(date,"INCOMPLETE_STRENGTH_HISTORY");
  if(a.close>e.max)high++;else if(a.close<e.min)low++;
 }
 if(!Number.isFinite(upVol+downVol)||upVol+downVol<=0)return unavailable(date,"NO_DIRECTIONAL_VOLUME");
 const values={
  momentum:price("nasdaqIndex",date)/average-1,
  stockStrength:(high-low)/eligibleSet.size,
  volumeBreadth:(upVol-downVol)/(upVol+downVol),
  putCall:price("putCall",date),
  volatility:price("vxn",date),
  riskAppetite:ret("nasdaqSmallCap")-ret("nasdaqIndex"),
  safeHaven:ret("qqq")-ret("treasury")
 };
 if(!Object.values(values).every(Number.isFinite))return unavailable(date,"NONFINITE_RESULT");
 return {status:"CANDIDATE",date,values,coverage:{breadthMembers:members.length,strengthMembers:eligible.length,priorStrengthSessions:252}};
}

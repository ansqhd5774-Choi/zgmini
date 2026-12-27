// M3 shadow only. No I/O or issuer aggregation.
const stamp=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x.replace(/Z$/,x.includes(".")?"Z":".000Z");
export function normalizeGuidanceKey(r){
 const periodKey=r.periodKey?.toUpperCase(), metric=r.metric?.toUpperCase(), basis=r.basis?.toUpperCase()==="NON-GAAP"?"ADJUSTED":r.basis?.toUpperCase(), unit=r.unit?.toUpperCase();
 if(!/^\d{10}$/.test(r.cik??"")||!/^FY20\d{2}(?:Q[1-4])?$/.test(periodKey??"")||!["GAAP","ADJUSTED"].includes(basis))return null;
 const allowed=metric==="EPS"?["USD/SHARE"]:["OPERATING MARGIN","GROSS MARGIN"].includes(metric)?["PERCENT"]:["REVENUE","SALES","EBITDA","FREE CASH FLOW"].includes(metric)?["USD","USD MILLION","USD BILLION"]:[];
 if(!allowed.includes(unit))return null;
 return JSON.stringify([r.cik,periodKey,metric,basis,unit]);
}
export function compareGuidanceTimeline(events,asOf){
 const comparisons=[], unresolved=[], duplicates=[], groups=new Map();
 const result=()=>({productionActivation:false,status:"SHADOW_ONLY",comparisons,unresolved,duplicates});
 if(!stamp(asOf)||!Array.isArray(events)){unresolved.push({reason:"INPUT_INVALID"});return result();}
 for(const r of events){
  if(!r||typeof r!=="object"){unresolved.push({reason:"EVENT_INVALID"});continue;}
  const key=normalizeGuidanceKey(r);
  if(!stamp(r.acceptedAt)||Date.parse(r.acceptedAt)>Date.parse(asOf)){unresolved.push({event:r,reason:"PIT_INVALID_OR_FUTURE"});continue;}
  // Unkeyed unresolved evidence cannot safely be assigned to a timeline.
  if(!key){unresolved.push({event:r,reason:"KEY_UNRESOLVED"});continue;}
  const rows=groups.get(key)??[];rows.push(r);groups.set(key,rows);
 }
 // Unknown-key or unknown-time evidence blocks comparisons conservatively.
 if(unresolved.some(x=>x.reason==="KEY_UNRESOLVED"||x.reason==="EVENT_INVALID"||!stamp(x.event?.acceptedAt)))return result();
 for(const [key,rows] of [...groups].sort(([a],[b])=>a.localeCompare(b))){
  rows.sort((a,b)=>Date.parse(a.acceptedAt)-Date.parse(b.acceptedAt));
  let prior=null;
  for(let i=0;i<rows.length;){
   const batch=[rows[i++]];
   while(i<rows.length&&Date.parse(rows[i].acceptedAt)===Date.parse(batch[0].acceptedAt))batch.push(rows[i++]);
   const valid=r=>/^\d{10}-\d{2}-\d{6}$/.test(r.accession??"")&&/^[a-f0-9]{64}$/i.test(r.sourceHash??"")&&typeof r.document==="string"&&r.document.length>0&&["POINT","RANGE","WITHDRAWN","QUALITATIVE"].includes(r.kind)&&(!["POINT","RANGE"].includes(r.kind)||(Number.isFinite(r.low)&&Number.isFinite(r.high)&&r.low<=r.high&&(r.kind!=="POINT"||r.low===r.high)));
   const sig=r=>JSON.stringify([r.kind,r.low??null,r.high??null,r.qualitative??null]);
   const current=batch[0];
   if(batch.some(r=>!valid(r)||sig(r)!==sig(current))){unresolved.push({key,events:batch,reason:"CONFLICT_OR_INVALID"});prior=null;continue;}
   for(const r of batch.slice(1))duplicates.push({key,event:r,reason:"SAME_TIME_DUPLICATE"});
   if(!["POINT","RANGE"].includes(current.kind)){unresolved.push({key,event:current,reason:current.kind});prior=null;continue;}
   if(!prior){unresolved.push({key,event:current,reason:"NO_COMPARABLE_PRIOR"});prior=current;continue;}
   const previousMid=prior.low/2+prior.high/2,currentMid=current.low/2+current.high/2;
   comparisons.push({key,prior,current,previousMid,currentMid,direction:currentMid>previousMid?"UP":currentMid<previousMid?"DOWN":"UNCHANGED"});
   prior=current;
  }
 }
 return result();
}

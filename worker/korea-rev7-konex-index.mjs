// Research-only KONEX price index, chained using prior-day capitalization.
// Share-count changes are unresolved corporate actions, not ordinary returns.
// Rebuild from the full corrected input history; never bridge an unresolved gap.
export function inspectKonexIndex(snapshots=[]){
 const sorted=[...snapshots].sort((a,b)=>a.series.date.localeCompare(b.series.date));
 const seen=new Set(),out=[];let previous=null,level=1000,broken=false,firstFailure=null;
 const stop=(date,code)=>{broken=true;firstFailure??={date,code};};
 for(const snapshot of sorted){
  const date=snapshot.series.date;
  if(seen.has(date))throw Error('KONEX_DUPLICATE_DATE');seen.add(date);
  const rows=snapshot.marketInputs?.KONEX?.rows;
  const current=new Map();let valid=Array.isArray(rows)&&rows.length>0;
  for(const row of rows??[]){
   if(!row.securityId||current.has(row.securityId)||!Number.isFinite(row.close)||row.close<=0||!Number.isFinite(row.marketCap)||row.marketCap<=0||!Number.isFinite(row.shareVolume)||row.shareVolume<0){valid=false;break;}
   current.set(row.securityId,row);
  }
  if(!valid){stop(date,'KONEX_INDEX_INPUT_INVALID');out.push({date,close:null});continue;}
  if(broken){out.push({date,close:null});continue;}
  if(previous){
   let weight=0,weighted=0;
   for(const [id,p] of previous){
    const c=current.get(id);if(!c)continue;
    if(Number.isFinite(p.listedShares)&&Number.isFinite(c.listedShares)&&p.listedShares!==c.listedShares){stop(date,'KONEX_UNADJUSTED_SHARE_COUNT_CHANGE');break;}
    if(c.shareVolume===0&&c.close!==p.close){stop(date,'KONEX_ZERO_VOLUME_PRICE_CHANGE');break;}
    weight+=p.marketCap;weighted+=p.marketCap*(c.close/p.close-1);
   }
   if(broken||weight<=0){if(!broken)stop(date,'KONEX_INDEX_NO_COMPARABLE_WEIGHT');out.push({date,close:null});continue;}
   level*=1+weighted/weight;
  }
  out.push({date,close:level});previous=current;
 }
 return {history:out,validDates:out.filter(p=>Number.isFinite(p.close)).length,unverifiedDates:out.filter(p=>p.close===null).length,firstFailure};
}

export function buildKonexIndex(snapshots=[]){return inspectKonexIndex(snapshots).history;}

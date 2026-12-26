// Research-only KONEX price index, chained using prior-day capitalization.
// Share-count changes are unresolved corporate actions, not ordinary returns.
// Rebuild from the full corrected input history; never bridge an unresolved gap.
export function buildKonexIndex(snapshots=[]){
 const sorted=[...snapshots].sort((a,b)=>a.series.date.localeCompare(b.series.date));
 const seen=new Set(),out=[];let previous=null,level=1000,broken=false;
 for(const snapshot of sorted){
  const date=snapshot.series.date;
  if(seen.has(date))throw Error('KONEX_DUPLICATE_DATE');seen.add(date);
  const rows=snapshot.marketInputs?.KONEX?.rows;
  const current=new Map();let valid=Array.isArray(rows)&&rows.length>0;
  for(const row of rows??[]){
   if(!row.securityId||current.has(row.securityId)||!Number.isFinite(row.close)||row.close<=0||!Number.isFinite(row.marketCap)||row.marketCap<=0||!Number.isFinite(row.shareVolume)||row.shareVolume<0){valid=false;break;}
   current.set(row.securityId,row);
  }
  if(!valid){broken=true;out.push({date,close:null});continue;}
  if(broken){out.push({date,close:null});continue;}
  if(previous){
   let weight=0,weighted=0;
   for(const [id,p] of previous){
    const c=current.get(id);if(!c)continue;
    if((Number.isFinite(p.listedShares)&&Number.isFinite(c.listedShares)&&p.listedShares!==c.listedShares)||(c.shareVolume===0&&c.close!==p.close)){broken=true;break;}
    weight+=p.marketCap;weighted+=p.marketCap*(c.close/p.close-1);
   }
   if(broken||weight<=0){broken=true;out.push({date,close:null});continue;}
   level*=1+weighted/weight;
  }
  out.push({date,close:level});previous=current;
 }
 return out;
}

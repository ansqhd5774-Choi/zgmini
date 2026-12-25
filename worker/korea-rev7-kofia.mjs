import {fetchFscRows} from './korea-rev7-fsc.mjs';
const fields=['crdTrFingScrs','crdTrFingKosdaq','invrDpsgAmt','ucolMnyVsOppsTrdRlImpt'];
function number(v){if(v==null||String(v).trim()==='')throw Error('KOFIA_MISSING');const n=Number(String(v).replaceAll(',',''));if(!Number.isFinite(n)||n<0)throw Error('KOFIA_INVALID');return n;}
export async function fetchRev7KofiaHistory(start,end,{fscKey,fetchImpl=globalThis.fetch}={}){
 if(!/^\d{8}$/.test(start)||!/^\d{8}$/.test(end)||start>end)throw Error('KOFIA_DATE');
 const next=new Date(end.slice(0,4)+'-'+end.slice(4,6)+'-'+end.slice(6)+'T00:00:00Z');next.setUTCDate(next.getUTCDate()+1);
 const filters={beginBasDt:start,endBasDt:next.toISOString().slice(0,10).replaceAll('-','')};
 const maps=await Promise.all(['credit','capital'].map(async(kind,i)=>{
  const {rows}=await fetchFscRows({FSC_API_KEY:fscKey},kind,filters,{fetchImpl});
  const map=new Map();for(const row of rows){const date=row.basDt;if(!/^\d{8}$/.test(date)||date<start||date>end||map.has(date))throw Error('KOFIA_DATE_OR_DUPLICATE');
   map.set(date,Object.fromEntries(fields.slice(i*2,i*2+2).map(f=>[f,number(row[f])])));}
  return map;
 }));
 const result=new Map();for(const [date,credit] of maps[0])if(maps[1].has(date))result.set(date,{...credit,...maps[1].get(date)});
 return result;
}

export async function backfillRev7Kofia(store,options={}){
 if(!await store.acquireLease())throw Error('LEASE_BUSY');
 try{
  const dates=[];
  for(const date of (await store.dates()).reverse()){if((await store.getDate(date))?.status==='SUCCESS')dates.push(date);if(dates.length===955)break;}
  if(!dates.length)throw Error('KOFIA_NO_HISTORY');
  const missing=[];
  for(const date of dates){const row=await store.getKofiaDate(date);if(!fields.every(f=>Number.isFinite(row?.[f])&&row[f]>=0))missing.push(date);}
  const values=new Map();
  // Group adjacent missing trading sessions, never re-fetch a covered session.
  const groups=[];let group=null;
  for(const date of dates){if(!missing.includes(date)){group=null;continue;}if(!group){group=[];groups.push(group);}group.push(date);}
  for(const group of groups){
   await store.renewLease();
   const rows=await fetchRev7KofiaHistory(group.at(-1),group[0],options);
   for(const date of group)if(rows.has(date))values.set(date,rows.get(date));
   await store.renewLease();
   await store.saveKofiaHistory(values);values.clear();
  }
  await store.renewLease();
  return await store.saveKofiaHistory(values);
 }finally{await store.releaseLease();}
}

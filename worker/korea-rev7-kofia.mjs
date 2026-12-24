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

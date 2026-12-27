import {calculateCommodities} from './commodities-v11-engine.mjs';
import {COMMODITIES_V11_ITEMS,COMMODITIES_V11_SECTORS} from './commodities-v11-catalog.mjs';
export const COMMODITIES_V11_METHOD='COMMODITIES_V11_MIDRANK';
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const day=t=>new Date(t).toISOString().slice(0,10);
export function buildCommoditiesV11PublicDomain({batch,asOfDate}={}){
 const base={methodologyVersion:COMMODITIES_V11_METHOD,asOfDate,historyMode:'CURRENT_VINTAGE_ONLY',lookAheadSafe:false,interpretation:'25-item commodity overheat; market score = 100 - overheat'};
 if(batch?.method!=='COMMODITIES_V11_PRIVATE_R1'||!asOfDate||batch.asOf>asOfDate)return {...base,status:'PARTIAL',score:null,missingFactors:['COMMODITIES_PRIVATE_INPUT_PENDING'],indicators:[],sectors:[],trend:[]};
 const series={...batch.fred.series,...batch.precious.series};
 const coverage={...batch.fred.coverage};
 for(const id of ['P1','P2'])coverage[id]={stale_flag:batch.precious.status!=='STORED'};
 let previous={},trend=[];
 const end=Date.parse(asOfDate),start=end-364*86400000;
 for(let t=start;t<=end;t+=86400000){
  const date=day(t);
  const result=calculateCommodities({series,asOf:date,previous,coverage:t===end?coverage:{}});
  previous=result;
  if(finite(result.marketFavorable))trend.push({label:date,value:result.marketFavorable});
 }
 const indicators=COMMODITIES_V11_ITEMS.map(i=>({id:i.id,name:i.label,sector:i.sector,score:previous.items?.[i.id]?.score??null,status:previous.items?.[i.id]?.stale_flag?'STALE':'READY',frequency:i.frequency,source:i.source}));
 const sectors=COMMODITIES_V11_SECTORS.map(s=>({id:s.id,name:s.label,weight:s.weight,score:previous.sectors?.[s.id]?.score??null,status:previous.sectors?.[s.id]?.stale_flag?'STALE':'READY'}));
 const ready=finite(previous.marketFavorable);
 return {...base,status:ready?'READY':'PARTIAL',score:previous.marketFavorable??null,overheat:previous.overheat??null,indicators,sectors,trend,missingFactors:indicators.filter(i=>i.status!=='READY').map(i=>i.id),freshness:indicators.some(i=>i.status!=='READY')?'STALE':'STORED',updatedAt:batch.asOf};
}

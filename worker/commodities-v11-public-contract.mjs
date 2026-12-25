import {COMMODITIES_V11_ITEMS,COMMODITIES_V11_SECTORS} from '../lib/market-score/commodities-v11-catalog.mjs';
const score=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100;
const keys=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(x=>k.includes(x));
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v));
const status=v=>['READY','STALE'].includes(v);
export function isValidatedCommodityScoreDomain(d){
 if(!keys(d,['id','name','weight','score','status','state','interpretation','trend','indicators','freshness','updatedAt','methodologyVersion','observationDate','asOfDate','missingFactors','overheat','sectors','historyMode','lookAheadSafe','previousObservation','scoreComparisons']))return false;
 if(d.name!=='유가·원자재'||d.weight!==6||d.state!=null||d.interpretation!=='25-item commodity overheat; market score = 100 - overheat'||d.historyMode!=='CURRENT_VINTAGE_ONLY'||d.lookAheadSafe!==false||!['STALE','STORED'].includes(d.freshness))return false;
 if(!date(d.updatedAt)||!date(d.observationDate)|| (d.asOfDate!=null&&!date(d.asOfDate)))return false;
 if(!Array.isArray(d.missingFactors)||!d.missingFactors.every(x=>COMMODITIES_V11_ITEMS.some(i=>i.id===x)))return false;
 if(d.previousObservation!=null&&(!keys(d.previousObservation,['date','currentDate','score'])||!date(d.previousObservation.date)||!date(d.previousObservation.currentDate)||!score(d.previousObservation.score)))return false;
 if(d.scoreComparisons!=null){const periods=['week','month','threeMonth','sixMonth','year'];if(!keys(d.scoreComparisons,periods)||!periods.every(k=>Object.hasOwn(d.scoreComparisons,k)&&(d.scoreComparisons[k]===null||(typeof d.scoreComparisons[k]==='number'&&Number.isFinite(d.scoreComparisons[k])&&Math.abs(d.scoreComparisons[k])<=100))))return false;}
 if(d?.id!=='commodities'||d.methodologyVersion!=='COMMODITIES_V11_MIDRANK'||d.status!=='READY'||!score(d.score)||!score(d.overheat)||Math.abs(d.score+d.overheat-100)>0.011)return false;
 if(!Array.isArray(d.indicators)||d.indicators.length!==25||!Array.isArray(d.sectors)||d.sectors.length!==5||!Array.isArray(d.trend)||!d.trend.length||d.trend.length>365)return false;
 if(!COMMODITIES_V11_ITEMS.every((s,i)=>{const x=d.indicators[i];return keys(x,['id','name','sector','score','status','frequency','source'])&&x.id===s.id&&x.name===s.label&&x.sector===s.sector&&x.frequency===s.frequency&&x.source===s.source&&score(x.score)&&status(x.status);}))return false;
 if(!COMMODITIES_V11_SECTORS.every((s,i)=>{const x=d.sectors[i];return keys(x,['id','name','weight','score','status'])&&x.id===s.id&&x.name===s.label&&x.weight===s.weight&&score(x.score)&&status(x.status);}))return false;
 return d.trend.every((p,i)=>keys(p,['label','value'])&&date(p.label)&&score(p.value)&&(!i||p.label>d.trend[i-1].label))&&d.trend.at(-1).value===d.score;
}

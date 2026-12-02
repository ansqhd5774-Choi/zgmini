// PC-only stored calculation for W01. Never imported by a visitor GET.
import {previewInflation19} from './inflation-causal-public-preview-r1.mjs';
import {previewInflationCandidates7} from './inflation-causal-candidates-public-7-preview-r1.mjs';
import {loadStoredInflationSeries} from '../../worker/inflation-history-reader.mjs';
import {normalizeInflation30Inputs} from '../../lib/market-score/inflation30-inputs-v1.mjs';
import {INFLATION_CAUSAL_19} from '../../lib/inflation-causal-public-catalog.mjs';
import {INFLATION_CANDIDATES_7} from '../../lib/inflation-causal-candidates-public-7-catalog.mjs';
import {LEGACY_MARKET_INFLATION_PARTS} from '../../lib/market-score/inflation-legacy-public-domain.mjs';
import {verifiedEconomicInflationScore,verifiedEconomicInflationChart} from '../../lib/economic-inflation-stored-display-r4.mjs';
const METHOD='CM_INFLATION_30_V1';
const LEGACY=Object.freeze({corePce:'PCEPILFE',coreCpi:'CPILFESL',cpi:'CPIAUCSL',inflationExpectations:'EXPINF5YR',headlinePce:'PCEPI'});
const metadata=new Map([...LEGACY_MARKET_INFLATION_PARTS,...INFLATION_CAUSAL_19,...INFLATION_CANDIDATES_7].map(x=>[x.id,x]));
export async function calculateStoredInflation30({base,db,now,previous,readLegacy=loadStoredInflationSeries,read19=previewInflation19,read7=previewInflationCandidates7}={}){
 const asOf=new Date(now).toISOString().slice(0,10),sources={};
 const capture=row=>{sources[row.id]=row};
 try{
  const stored=await readLegacy(db,{asOf});
  for(const [id,series] of Object.entries(LEGACY)){
   if(stored?.snapshots?.[series]?.historyMode!=='CURRENT_VINTAGE_ONLY')continue;
   sources[id]={id,series,sourceStoredAt:stored.snapshots[series].retrievedAt,observations:stored.series?.[series]};
  }
 }catch{}
 // Each established reader owns its provenance and storage checks; no provider fallback.
 try{read19(base,{now,onStoredHistory:capture});}catch{}
 try{read7(base,{now,onStoredHistory:capture});}catch{}
 const {rows,result,reasons}=normalizeInflation30Inputs({sources,asOf,now});
 const previousReady=previous?.methodologyVersion===METHOD&&
  verifiedEconomicInflationScore(previous,asOf)!==null&&
  verifiedEconomicInflationChart(previous,asOf,previous.score).length>0;
 if(result.status!=='READY'){
  // Preserve an actual prior new-method result without changing its date/version.
  // Before the first valid new calculation, the established legacy path remains active.
  return {domain:previousReady?previous:null,status:'PARTIAL',missingFactors:result.missingFactors,reasons};
 }
 const indicators=result.indicators.map(item=>{
  const m=metadata.get(item.id);
  return {...item,status:'READY',observationDate:rows[item.id].observationDate,
   name:m.name,label:m.name,source:m.source??m.provider??m.series};
 });
 const previousTrend=previousReady?previous.trend:[];
 const dates=new Map((Array.isArray(previousTrend)?previousTrend:[]).filter(p=>typeof p.label==='string'&&p.label<asOf).map(p=>[p.label,p.value]));
 const start=new Date(asOf+'T00:00:00Z');start.setUTCFullYear(start.getUTCFullYear()-1);
 const first=start.toISOString().slice(0,10);
 // No current-vintage data masquerades as a historical PIT score.
 // Keep the existing one-year anchor dates and explicit gaps until actual
 // stored, historically available inputs or prior same-method scores exist.
 if(!dates.has(first))dates.set(first,null);
 const [y,m]=asOf.split('-').map(Number);
 for(let i=0;i<13;i++){const d=new Date(Date.UTC(y,m-i,0)).toISOString().slice(0,10);if(d>=first&&d<asOf&&!dates.has(d))dates.set(d,null);}
 dates.set(asOf,result.score);
 const trend=[...dates].filter(([d])=>d>=first&&d<=asOf).sort(([a],[b])=>a.localeCompare(b)).map(([label,value])=>({label,value}));
 const domain={id:'inflation',...result,indicators,trend,asOfDate:asOf,updatedAt:new Date(now).toISOString(),source:'STORED_INFLATION30',freshness:'CURRENT_VINTAGE_ONLY'};
 return {domain,status:'READY',missingFactors:[],reasons:{}};
}

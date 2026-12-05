// PC-only stored calculation for W01. Never imported by a visitor GET.
import {previewInflation19} from './inflation-causal-public-preview-r1.mjs';
import {previewInflationCandidates7} from './inflation-causal-candidates-public-7-preview-r1.mjs';
import {loadStoredInflationSeries} from '../../worker/inflation-history-reader.mjs';
import {calculateInflation30Backcast,normalizeInflation30InputsV2,selectInflation30SnapshotsAsOf,INFLATION30_MIXED_METHOD} from '../../lib/market-score/inflation30-inputs-v2.mjs';
import {INFLATION30_WEIGHTS,INFLATION30_BACKCAST_POLICY} from '../../lib/market-score/inflation30-v1.mjs';
import {INFLATION_CAUSAL_19} from '../../lib/inflation-causal-public-catalog.mjs';
import {INFLATION_CANDIDATES_7} from '../../lib/inflation-causal-candidates-public-7-catalog.mjs';
import {LEGACY_MARKET_INFLATION_PARTS} from '../../lib/market-score/inflation-legacy-public-domain.mjs';
import {verifiedEconomicInflationScore,verifiedEconomicInflationChart,verifiedInflationBackcast} from '../../lib/economic-inflation-stored-display-r4.mjs';
const METHOD=INFLATION30_MIXED_METHOD;
const LEGACY=Object.freeze({corePce:'PCEPILFE',coreCpi:'CPILFESL',cpi:'CPIAUCSL',inflationExpectations:'EXPINF5YR',headlinePce:'PCEPI'});
const metadata=new Map([...LEGACY_MARKET_INFLATION_PARTS,...INFLATION_CAUSAL_19,...INFLATION_CANDIDATES_7].map(x=>[x.id,x]));
export async function calculateStoredInflation30({base,db,now,previous,readLegacy=loadStoredInflationSeries,read19=previewInflation19,read7=previewInflationCandidates7}={}){
 const asOf=new Date(now).toISOString().slice(0,10),sources={},histories={};
 const capture=row=>{sources[row.id]=row;};
 const remember=row=>{
  if(!row||typeof row.id!=='string'||!Number.isFinite(Date.parse(row.sourceStoredAt)))return;
  (histories[row.id]??=[]).push(row);
 };
 const readLegacyAt=async date=>{
  const rows={};
  try{
   const stored=await readLegacy(db,{asOf:date});
   for(const [id,series] of Object.entries(LEGACY)){
    if(stored?.snapshots?.[series]?.historyMode!=='CURRENT_VINTAGE_ONLY')continue;
    rows[id]={id,series,sourceStoredAt:stored.snapshots[series].retrievedAt,observations:stored.series?.[series]};
   }
  }catch{}
  return rows;
 };
 Object.assign(sources,await readLegacyAt(asOf));
 // Each established reader owns its provenance and storage checks; no provider fallback.
 try{read19(base,{now,onStoredHistory:capture});}catch{}
 try{read7(base,{now,onStoredHistory:capture});}catch{}
 for(const row of Object.values(sources))remember(row);
 const {rows,result,reasons}=normalizeInflation30InputsV2({sources,asOf,now});
 const previousReady=['CM_INFLATION_30_V1',METHOD].includes(previous?.methodologyVersion)&&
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
 const previousTrend=previousReady&&previous.methodologyVersion===METHOD?previous.trend:[];
 const dates=new Map((Array.isArray(previousTrend)?previousTrend:[]).filter(p=>typeof p.label==='string'&&p.label<asOf).map(p=>[p.label,p.value]));
 const start=new Date(asOf+'T00:00:00Z');start.setUTCFullYear(start.getUTCFullYear()-1);
 const first=start.toISOString().slice(0,10);
 // Reconstruct only days for which the established private readers can prove
 // the input snapshot was already available. Legacy SQLite can select older
 // snapshots; other readers currently expose their validated latest snapshot.
 // A missing historic input never blocks today's independently READY result.
 const nonLegacyIds=Object.keys(INFLATION30_WEIGHTS).filter(id=>!Object.hasOwn(LEGACY,id));
 const earliestComplete=Math.max(...nonLegacyIds.map(id=>Math.min(...(histories[id]??[]).map(row=>Date.parse(row.sourceStoredAt)))));
 for(let t=Date.parse(first+'T00:00:00Z');t<Date.parse(asOf+'T00:00:00Z');t+=86400000){
  const date=new Date(t).toISOString().slice(0,10);
  if(typeof dates.get(date)==='number')continue; // preserve actual same-method scores
  const cutoff=t+86400000-1;
  if(cutoff<earliestComplete){dates.set(date,null);continue;}
  // The latest available legacy vintage may change on any evaluation date.
  // Query the existing indexed as-of reader on each uncalculated eligible day,
  // not only when an older snapshot is absent. No provider calls.
  const selected=selectInflation30SnapshotsAsOf(histories,cutoff);
  for(const id of Object.keys(LEGACY))delete selected[id];
  Object.assign(selected,await readLegacyAt(date));
  if([...Object.keys(INFLATION30_WEIGHTS),'headlinePce'].some(id=>!selected[id])){
   dates.set(date,null);continue;
  }
  // An independent historic calculation failure does not discard today's score.
  try{
   const historical=normalizeInflation30InputsV2({sources:selected,asOf:date,now:cutoff}).result;
   dates.set(date,historical.status==='READY'?historical.score:null);
  }catch{dates.set(date,null);}
 }
 dates.set(asOf,result.score);
 const trend=[...dates].filter(([d])=>d>=first&&d<=asOf).sort(([a],[b])=>a.localeCompare(b)).map(([label,value])=>({label,value}));
 const domain={id:'inflation',...result,indicators,trend,asOfDate:asOf,updatedAt:new Date(now).toISOString(),source:'STORED_INFLATION30',freshness:'CURRENT_VINTAGE_ONLY'};
 // Backcast is optional chart data, never a prerequisite for today's score.
 // Reuse today's validated backcast rather than repeat the one-year loop in
 // every Writer cycle. A later actual PIT point always has display precedence.
 try{
  const prior=verifiedInflationBackcast(previous,asOf);
  const backcast=prior?.asOfDate===asOf&&prior.policy===INFLATION30_BACKCAST_POLICY?prior:calculateInflation30Backcast({sources,asOf,now,trend});
  if(backcast)domain.inflationBackcast=backcast;
 }catch{}
 return {domain,status:'READY',missingFactors:[],reasons:{}};
}

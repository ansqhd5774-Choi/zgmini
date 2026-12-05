// W06 R4 #49 — display-only provenance guard for the economic12 CM-R1
// *four-factor* inflation domain. The separate risk Inflation R2 must never
// be relabeled as the economic domain or used as its one-year history.
import {
 LEGACY_MARKET_INFLATION_METHOD,LEGACY_MARKET_INFLATION_PARTS,
} from './market-score/inflation-legacy-public-domain.mjs';
import {INFLATION30_WEIGHTS,INFLATION30_BACKCAST_POLICY,inflation30BackcastCoverage} from './market-score/inflation30-v1.mjs';
const INFLATION30_METHODS=new Set(['CM_INFLATION_30_V1','CM_INFLATION_30_V2']);
const score=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100;
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)
 &&Number.isFinite(Date.parse(x+'T00:00:00Z'))
 &&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;

function verifyInflation30(domain,asOf){
 if(domain?.id!=='inflation'||domain.status!=='READY'||domain.freshness!=='CURRENT_VINTAGE_ONLY'||
  !date(asOf)||!date(domain.asOfDate)||domain.asOfDate>asOf||!score(domain.score)||
  !Array.isArray(domain.indicators)||domain.indicators.length!==30||
  !Array.isArray(domain.missingFactors)||domain.missingFactors.length!==0)return null;
 const ids=new Set();let expected=0;
 for(const row of domain.indicators){
  if(!row||typeof row.id!=='string'||!Object.hasOwn(INFLATION30_WEIGHTS,row.id)||ids.has(row.id)||row.status!=='READY'||
   row.weight!==INFLATION30_WEIGHTS[row.id]/100||!score(row.score)||!date(row.observationDate)||
   row.observationDate>domain.asOfDate)return null;
  ids.add(row.id);expected+=row.score*row.weight;
 }
 return Math.abs(expected-domain.score)<=1e-6?domain.score:null;
}
export function verifiedEconomicInflationScore(domain,asOf){
 if(INFLATION30_METHODS.has(domain?.methodologyVersion))return verifyInflation30(domain,asOf);
 if(domain?.id!=='inflation'||domain.status!=='READY'
  ||domain.methodologyVersion!==LEGACY_MARKET_INFLATION_METHOD
  ||domain.freshness!=='CURRENT_VINTAGE_ONLY'
  ||!score(domain.score)||!date(asOf)
  ||!Array.isArray(domain.indicators)
  ||domain.indicators.length!==LEGACY_MARKET_INFLATION_PARTS.length)
  return null;
 let expected=0;
 for(let i=0;i<LEGACY_MARKET_INFLATION_PARTS.length;i++){
  const row=domain.indicators[i],part=LEGACY_MARKET_INFLATION_PARTS[i];
  if(row?.id!==part.id||row.status!=='READY'||!score(row.score)
   ||!date(row.observationDate)||row.observationDate>asOf)return null;
  expected+=row.score*part.weight;
 }
 return Math.abs(expected-domain.score)<=1e-6?domain.score:null;
}
export function verifiedEconomicInflationChart(domain,asOf,currentScore){
 if(!score(currentScore)||verifiedEconomicInflationScore(domain,asOf)!==currentScore)return [];
 if(INFLATION30_METHODS.has(domain?.methodologyVersion))asOf=domain.asOfDate;
 const byDay=new Map(),conflicts=new Set();
 for(const row of Array.isArray(domain.trend)?domain.trend:[]){
  const d=row?.date??row?.label;
  if(!date(d)||d>asOf)continue;
  // Explicit missing published scores are a chart gap, not zero.
  const value=row?.score===null?null:(row?.score??row?.value);
  const valid=value===null||score(value);
  if(!valid)continue;
  if(byDay.has(d)&&byDay.get(d)!==value){conflicts.add(d);continue;}
  byDay.set(d,value);
 }
 if(conflicts.size)return [];
 const current=byDay.get(asOf);
 if(!score(current)||Math.abs(current-currentScore)>1e-6)return [];
 const start=new Date(asOf+'T00:00:00Z');
 start.setUTCFullYear(start.getUTCFullYear()-1);
 return [...byDay].filter(([d])=>d>=start.toISOString().slice(0,10))
  .sort(([a],[b])=>a.localeCompare(b))
  .map(([date,score])=>({date,score}));
}

// Backcast is an optional, independently validated display projection. Never
// feed this into verifiedEconomicInflationChart or composite trend. Only the
// detail view may compare the separately validated historical display series.
export function verifiedInflationBackcast(domain,asOf){
 const b=domain?.inflationBackcast;
 if(domain?.methodologyVersion!=='CM_INFLATION_30_V2'||verifiedEconomicInflationScore(domain,asOf)===null||
  b?.historyMode!=='CURRENT_VINTAGE_OBSERVATION_PERIOD_NOT_PIT'||b.lookAheadSafe!==false||
  b.methodologyVersion!==domain.methodologyVersion||b.asOfDate!==domain.asOfDate||!date(b.asOfDate)||
  typeof b.calculatedAt!=='string'||!Number.isFinite(Date.parse(b.calculatedAt))||
  new Date(b.calculatedAt).toISOString()!==b.calculatedAt||b.calculatedAt.slice(0,10)!==b.asOfDate||
  !Array.isArray(b.points)||b.points.length>366)return null;
 const partialPolicy=b.policy===INFLATION30_BACKCAST_POLICY;
 if(b.policy!==undefined&&!partialPolicy)return null;
 const start=new Date(b.asOfDate+'T00:00:00Z');start.setUTCFullYear(start.getUTCFullYear()-1);
 let prev='';
 for(const p of b.points){
  if(!date(p?.label)||p.label<start.toISOString().slice(0,10)||p.label>=b.asOfDate||p.label<=prev||
   !(p.value===null||score(p.value)))return null;
  if(partialPolicy){
   if(p.value===null){
    if(p.coverage!==null||!Array.isArray(p.missingFactors)||p.missingFactors.length!==0)return null;
   }else{
    const coverage=inflation30BackcastCoverage(p.missingFactors);
    if(coverage===null||p.coverage!==coverage)return null;
   }
  }
  prev=p.label;
 }
 // Only the approved metadata and score points may leave this projection.
 return {historyMode:b.historyMode,lookAheadSafe:false,methodologyVersion:b.methodologyVersion,asOfDate:b.asOfDate,calculatedAt:b.calculatedAt,...(partialPolicy?{policy:INFLATION30_BACKCAST_POLICY}:{}),points:b.points.map(p=>({label:p.label,value:p.value,...(partialPolicy?{coverage:p.coverage,missingFactors:[...p.missingFactors]}:{})}))};
}
export function inflationChartDisplay(domain,asOf,currentScore){
 const actual=verifiedEconomicInflationChart(domain,asOf,currentScore);
 const b=verifiedInflationBackcast(domain,asOf);
 if(!actual.length||!b)return {points:actual,reconstructed:false,calculatedAt:null,policy:null};
 const values=new Map(actual.map(p=>[p.date,p.score]));
 let reconstructed=false;
 for(const p of b.points)if(!score(values.get(p.label))&&score(p.value)){
  values.set(p.label,p.value);reconstructed=true;
 }
 return {points:[...values].sort(([a],[b])=>a.localeCompare(b)).map(([date,score])=>({date,score})),reconstructed,calculatedAt:reconstructed?b.calculatedAt:null,policy:b.policy??null};
}

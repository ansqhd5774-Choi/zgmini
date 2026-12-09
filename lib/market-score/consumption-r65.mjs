// R6.5 approved calculation; legacy R5 retained separately for historical compatibility.
// Verified official gap registry: BLS CPS/CPI shutdown notices, 2025-10.
// https://www.bls.gov/cps/methods/2025-federal-government-shutdown-impact-cps.htm
// https://www.bls.gov/cpi/additional-resources/2025-federal-government-shutdown-impact-cpi-faq.htm
import {R5_WEIGHTS,consumptionPercentile} from './consumption-r5.mjs';
export const CONSUMPTION_R65="CONSUMPTION_R65";
const finite=v=>typeof v==="number"&&Number.isFinite(v);
const month=date=>/^\d{4}-\d{2}-01$/.test(date??"")&&+date.slice(5,7)>0&&+date.slice(5,7)<13?+date.slice(0,4)*12+ +date.slice(5,7)-1:null;
const dateOf=i=>`${Math.floor(i/12)}-${String(i%12+1).padStart(2,"0")}-01`;
const validDay=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T00:00:00Z"))&&new Date(d+"T00:00:00Z").toISOString().slice(0,10)===d;
const OFFICIAL_GAPS=Object.freeze([
  {
    "seriesId": "employmentRatio",
    "date": "2025-10-01",
    "code": "BLS_CPS_2025_10_NOT_PUBLISHED"
  },
  {
    "seriesId": "realPayroll",
    "date": "2025-10-01",
    "code": "BLS_CPI_2025_10_NOT_PUBLISHED",
    "requiredNull": "cpi",
    "requiredFinite": [
      "privateEmployment",
      "weeklyEarnings"
    ]
  }
].map(Object.freeze));
export function calculateConsumptionR65(input,{asOfDate}={}){
 if(!validDay(asOfDate))throw Error("R65_INVALID_ASOF");
 const maps=new Map();
 for(const [id,rows] of Object.entries(input?.series??{})){
  const map=new Map();
  for(const row of rows){
   const i=month(row.observationDate);
   if(i===null)throw Error("R65_INVALID_OBSERVATION_DATE");
   if(map.has(i))throw Error("R65_DUPLICATE_OBSERVATION");
   if(!validDay(row.availableDate))throw Error("R65_RELEASE_DATE_REQUIRED");
   map.set(i,row);
  }
  maps.set(id,map);
 }
 const eligibleRow=(id,i,c)=>{const row=maps.get(id)?.get(i);return row&&row.availableDate<=c?row:null;};
 const value=(id,i,c)=>{const row=eligibleRow(id,i,c);return row&&finite(row.value)?row.value:null;};
 const explicitNull=(id,i,c)=>eligibleRow(id,i,c)?.value===null;
 // Null alone is not proof of official nonpublication. Add only independently
 // verified source/observation entries, not generic collection failures.
 const officialGap=(id,i,c)=>{
  const e=OFFICIAL_GAPS.find(x=>x.seriesId===id&&x.date===dateOf(i));
  if(!e||!explicitNull(id,i,c)||e.requiredNull&&!explicitNull(e.requiredNull,i,c)
   ||e.requiredFinite?.some(key=>!finite(value(key,i,c))))return null;
  return e.code;
 };
 const growth=(id,i,k,c,annualize=true)=>{
  const a=value(id,i,c),b=value(id,i-k,c);
  if(id==="employmentRatio")return finite(a)&&finite(b)?(k===12?a-b:(a-b)*12/k):null;
  return a>0&&b>0?100*((a/b)**(annualize?12/k:1)-1):null;
 };
 const comparison=(id,i,k,c)=>{
  const exact=growth(id,i,k,c);
  if(finite(exact))return {lags:[k],mode:"EXACT",code:null};
  const current=value(id,i,c);
  const code=(id==="employmentRatio"?finite(current):current>0)?officialGap(id,i-k,c):null;
  if(!code)return {lags:[k],mode:"EXACT",code:null};
  const usable=j=>finite(growth(id,i,j,c));
  const adjacent=[k-1,k+1];
  const candidates=k===3?[2,3,4,5]:[10,11,12,13,14];
  const lags=adjacent.every(usable)?adjacent:candidates.filter(usable);
  return {lags,mode:lags.length?"OFFICIAL_GAP_ALTERNATIVE":"OFFICIAL_GAP_UNRESOLVED",code};
 };
 const definitions=[
  ["pce3","D","실질 소비 최근 3개월",.40,"% 연율",1,"realPce",3],
  ["pce12","D","실질 소비 전년 대비",.35,"%",1,"realPce",12],
  ["perCapita","D","1인당 실질 소비 전년 대비",.25,"%",1,"realPcePerCapita",12],
  ["income3","Y","실질 가처분소득 최근 3개월",.60,"% 연율",1,"realIncome",3],
  ["income12","Y","실질 가처분소득 전년 대비",.40,"%",1,"realIncome",12],
  ["employment","L","고용인구비율 전년 대비 변화",.50,"%p",1,"employmentRatio",12],
  ["payroll","L","실질 총급여 전년 대비",.50,"%",1,"realPayroll",12],
  ["saving","H","개인 저축률",.25,"%",1,"savingRate",0],
  ["debt","H","소비자 부채 상환부담률",.35,"%",3,"consumerDebtService",0],
  ["delinquency","H","소비자대출 연체율",.40,"%",3,"consumerDelinquency",0],
  ["diffusion","B","세부 소비 증가 비중",.50,"%",1,null,0],
  ["goods","B","실질 상품 소비 전년 대비",.25,"%",1,"realGoods",12],
  ["services","B","실질 서비스 소비 전년 대비",.25,"%",1,"realServices",12]
 ];
 const diffusion=(i,c)=>{
  const ids=input?.categoryIds??[];
  if(!ids.length||new Set(ids).size!==ids.length)return null;
  const g=ids.map(id=>growth(id,i,3,c,false));
  return g.every(finite)?100*g.filter(x=>x>0).length/g.length:null;
 };
 const results=[];
 const pceRows=maps.get("realPce");
 const indices=[...(pceRows?.keys()??[])].filter(i=>dateOf(i)<=asOfDate&&pceRows.get(i).availableDate<=asOfDate).sort((a,b)=>a-b).slice(-13);
 for(const entry of [...indices.map(index=>({index,current:false})),...(indices.length?[{index:indices.at(-1),current:true}]:[])]){
  const {index,current}=entry;
  const date=dateOf(index),cutoff=current||index===indices.at(-1)?asOfDate:pceRows.get(index).availableDate;
  const indicators=definitions.map(([id,area,name,weight,unit,step,seriesId,lag])=>{
   let observed=index;
   if(step===3)observed=[...(maps.get(seriesId)?.keys()??[])].filter(i=>i<=index&&finite(value(seriesId,i,cutoff))).sort((a,b)=>a-b).at(-1);
   // The latest evaluation uses each independently available observation.
   // Historical monthly reconstructions remain aligned to their original PCE month.
   if(current){
    const candidates=id==="diffusion"?[...new Set((input?.categoryIds??[]).flatMap(key=>[...(maps.get(key)?.keys()??[])]))]:[...(maps.get(seriesId)?.keys()??[])];
    const eligible=candidates.filter(i=>dateOf(i)<=cutoff&&(id==="diffusion"
      ?(input?.categoryIds??[]).every(key=>finite(value(key,i,cutoff)))
      :finite(value(seriesId,i,cutoff))));
    const latest=eligible.sort((a,b)=>a-b).at(-1);
    // Do not silently hide a missing current anchor or stale quarterly input.
    if(latest!==undefined&&(observed===undefined||latest>observed))observed=latest;
   }
   const method=lag?comparison(seriesId,observed,lag,cutoff):null;
   // Fix the comparison lag set chosen for the current factor across every
   // historical reference. Never substitute different lags within that sample.
   const feature=i=>{
    if(id==="diffusion")return diffusion(i,cutoff);
    if(!lag)return value(seriesId,i,cutoff);
    const g=method.lags.map(k=>growth(seriesId,i,k,cutoff));
    return g.length&&g.every(finite)?g.reduce((s,x)=>s+x,0)/g.length:null;
   };
   const raw=observed===undefined?null:feature(observed);
   const reference=observed===undefined?[]:Array.from({length:120/step},(_,j)=>feature(observed-(j+1)*step));
   let score=id==="diffusion"?raw:consumptionPercentile(raw,reference,120/step);
   if(["debt","delinquency"].includes(id)&&finite(score))score=100-score;
   if(step===3&&observed!==undefined&&index-observed>6)score=null;
   return {id,area,name,weight:R5_WEIGHTS[area]*weight,areaWeight:weight*100,value:raw,unit,score,status:finite(score)?"READY":"PARTIAL",
    referenceCount:reference.filter(finite).length,referenceExpected:120/step,observationDate:observed===undefined?null:dateOf(observed),source:input?.sources?.[id]??null,
    ...(method?{comparisonBaseLag:lag,comparisonLags:method.lags,comparisonMode:method.mode,officialGapCode:method.code,officialPriorGap:method.code!==null}:{} )};
  });
  const areas=Object.keys(R5_WEIGHTS).map(id=>{
   const parts=indicators.filter(x=>x.area===id),valid=parts.filter(x=>finite(x.score));
   const validWeight=valid.reduce((s,x)=>s+x.weight,0);
   return {id,weight:R5_WEIGHTS[id],validWeight,score:valid.length===parts.length?parts.reduce((s,x)=>s+x.score*x.areaWeight/100,0):validWeight?valid.reduce((s,x)=>s+x.score*x.weight,0)/validWeight:null};
  });
  const valid=indicators.filter(x=>finite(x.score)),coverageWeight=valid.reduce((s,x)=>s+x.weight,0);
  const alternativeWeight=valid.filter(x=>x.comparisonMode==="OFFICIAL_GAP_ALTERNATIVE").reduce((s,x)=>s+x.weight,0);
  const ready=valid.length===indicators.length;
  // Preserve exact R5 arithmetic order for complete normal rows. Partial
  // scores are calculable, but PARTIAL is not authorization to publish READY.
  const score=ready?areas.reduce((s,x)=>s+x.score*x.weight,0)/coverageWeight:coverageWeight?valid.reduce((s,x)=>s+x.score*x.weight,0)/coverageWeight:null;
  results.push({date,status:ready?"READY":"PARTIAL",score,coverageWeight,alternativeWeight,areas,indicators,missingFactors:indicators.filter(x=>!finite(x.score)).map(x=>x.id)});
 }
 const latest=results.pop(),i=indices.at(-1);
 const pce=i===undefined?null:growth("realPce",i,3,asOfDate),income=i===undefined?null:growth("realIncome",i,3,asOfDate),prior=i===undefined?null:growth("realPce",i-3,3,asOfDate);
 const diagnostics=[["gap","소비–소득 증가율 격차",finite(pce)&&finite(income)?pce-income:null],["acceleration","소비 가속·둔화",finite(pce)&&finite(prior)?pce-prior:null]].map(([id,name,value])=>({id,name,value,score:null,weight:0,unit:"%p",status:finite(value)?"READY":"PARTIAL",observationDate:latest?.date??null,source:"BEA U20306 / T20600 · 점수 합산 제외"}));
 return {status:latest?.status??"PARTIAL",score:latest?.score??null,coverageWeight:latest?.coverageWeight??0,alternativeWeight:latest?.alternativeWeight??0,methodologyVersion:CONSUMPTION_R65,updatedAt:latest?.date??null,asOfDate,indicators:[...(latest?.indicators??[]),...diagnostics],areas:latest?.areas??[],missingFactors:latest?.missingFactors??["R65_INPUT_PENDING"],
  // The legacy public trend uses null for non-publishable rows. Private rows
  // retain the actual partial calculation and coverage for audit.
  trend:results.map(x=>({date:x.date,value:x.status==="READY"?x.score:null,status:x.status})),historyMode:"CURRENT_VINTAGE_ONLY",lookAheadSafe:false,interpretation:"소비·소득·고용·가계 금융 여력·소비 확산의 종합 참고 지수. 50점은 역사적 중앙 수준이며 확률이 아닙니다.",rows:results,currentEvaluation:latest??null};
}

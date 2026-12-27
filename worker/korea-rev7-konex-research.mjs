// Explicit research model. Never substitute these factors into published R7.
import {calculateRev7,observedScore} from './korea-rev7-engine.mjs';
import {candidateCorrelation} from './korea-rev7-konex-replay.mjs';
const finite=Number.isFinite;
export const KONEX_RESEARCH_FACTORS=Object.freeze(['momentum','strength','breadth','downsidePressure','volatility','safeHaven','liquidity']);
const mean=x=>x.reduce((a,b)=>a+b,0)/x.length;
function window(xs,i,n){const x=xs.slice(i-n+1,i+1);return i>=n-1&&x.length===n&&x.every(finite)?x:null;}
export function konexResearchReturns(snapshots,{minimumWeightCoverage=0.9}={}){
 if(!finite(minimumWeightCoverage)||minimumWeightCoverage<0||minimumWeightCoverage>1)throw Error('KONEX_COVERAGE_POLICY_INVALID');
 const dates=new Set(),out=[];let previous=null;
 for(const s of [...snapshots].sort((a,b)=>a.series.date.localeCompare(b.series.date))){
  const date=s.series.date;if(dates.has(date))throw Error('KONEX_DUPLICATE_DATE');dates.add(date);
  const rows=s.marketInputs?.KONEX?.rows??[],current=new Map();
  for(const r of rows){if(current.has(r.securityId))throw Error('KONEX_DUPLICATE_SECURITY');current.set(r.securityId,r);}
  let total=0,eligible=0,weighted=0,excluded=0;
  for(const [id,p] of previous??[]){
   if(!(finite(p.marketCap)&&p.marketCap>0))continue;total+=p.marketCap;
   const c=current.get(id);
   if(!c||!(finite(p.close)&&p.close>0&&finite(c.close)&&c.close>0&&finite(c.shareVolume)&&c.shareVolume>=0)||!finite(p.listedShares)||!finite(c.listedShares)||p.listedShares!==c.listedShares||(c.shareVolume===0&&c.close!==p.close)){excluded++;continue;}
   eligible+=p.marketCap;weighted+=p.marketCap*(c.close/p.close-1);
  }
  const coverage=total>0?eligible/total:null;
  const value=eligible>0&&coverage>=minimumWeightCoverage?weighted/eligible:null;
  out.push({date,return:finite(value)&&value>-1?value:null,weightCoverage:coverage,excludedPairs:excluded});previous=current;
 }
 return out;
}
export function calculateKonexResearch(snapshots,{minimumWeightCoverage=0.9,liquidityVariant='TURNOVER'}={}){
 if(!['TURNOVER','ZERO_VOLUME_SHARE'].includes(liquidityVariant))throw Error('KONEX_LIQUIDITY_VARIANT_INVALID');
 const data=snapshots.filter(s=>s.status==='SUCCESS'&&s.series).sort((a,b)=>a.series.date.localeCompare(b.series.date));
 const returns=konexResearchReturns(data,{minimumWeightCoverage}),logs=returns.map(r=>finite(r.return)?Math.log1p(r.return):null);
 const prior=new Map(),episodes=new Map(),marketRows=[];let historyResets=0;
 for(const s of data)for(const r of s.marketInputs?.KONEX?.rows??[]){
  const p=prior.get(r.securityId),reset=p&&(p.listedShares!==r.listedShares||(r.shareVolume===0&&r.close!==p.close));
  if(reset){episodes.set(r.securityId,(episodes.get(r.securityId)??0)+1);historyResets++;}
  // Never compare pre-action prices with post-action 52-week extrema.
  // Nontraded high/low placeholders are not observed trading extrema.
  if(r.shareVolume>0&&r.high>=r.close&&r.low<=r.close&&r.low>0)marketRows.push({...r,securityId:r.securityId+'@'+(episodes.get(r.securityId)??0)});
  prior.set(r.securityId,r);
 }
 const base=calculateRev7({marketRows,dailySeries:data.map(s=>({date:s.series.date}))});
 const raw={momentum:[],downsidePressure:[],volatility:[],safeHaven:[],liquidity:[]},rv=[],down=[];
 for(let i=0;i<data.length;i++){
  const x=window(logs,i,20);rv.push(x?Math.sqrt(x.reduce((sum,v)=>sum+(v-mean(x))**2,0)/19*252):null);
  const rows=data[i].marketInputs?.KONEX?.rows??[];let up=0,sell=0,value=0,cap=0,zero=0;
  const valid=rows.length>0&&rows.every(r=>finite(r.tradeValue)&&r.tradeValue>=0&&finite(r.marketCap)&&r.marketCap>=0&&finite(r.shareVolume)&&r.shareVolume>=0&&finite(r.changeAmount));
  for(const r of valid?rows:[]){value+=r.tradeValue;cap+=r.marketCap;if(r.changeAmount>0)up+=r.tradeValue;if(r.changeAmount<0)sell+=r.tradeValue;if(r.shareVolume===0)zero++;}
  down.push(valid&&up+sell>0?sell/(up+sell):null);
  const m=window(logs,i,124);let levels=null;if(m){levels=[1];for(const r of m)levels.push(levels.at(-1)*Math.exp(r));}
  raw.momentum.push(levels?levels.at(-1)/mean(levels)-1:null);
  const d=window(down,i,5);raw.downsidePressure.push(d?mean(d):null);
  const v=window(rv,i,50);raw.volatility.push(v&&mean(v)>0?rv[i]/mean(v)-1:null);
  const bond=data[i].series.ktbTotalReturn,oldBond=data[i-20]?.series.ktbTotalReturn;
  raw.safeHaven.push(x&&finite(bond)&&bond>0&&finite(oldBond)&&oldBond>0?Math.expm1(x.reduce((a,b)=>a+b,0))-(bond/oldBond-1):null);
  raw.liquidity.push(valid?(liquidityVariant==='TURNOVER'?(cap>0?value/cap:null):zero/rows.length):null);
 }
 const history=data.map((s,i)=>{
  const factors={};for(const id of KONEX_RESEARCH_FACTORS){factors[id]=['strength','breadth'].includes(id)?base.history[i].factors[id]:{raw:raw[id][i],score:observedScore(raw[id],i,['downsidePressure','volatility'].includes(id)||id==='liquidity'&&liquidityVariant==='ZERO_VOLUME_SHARE'?-1:1)};}
  const scores=KONEX_RESEARCH_FACTORS.map(id=>factors[id].score),ready=scores.every(finite);
  return {date:s.series.date,factors,score:ready?mean(scores):null,status:ready?'READY':'WARMUP'};
 });
 return {methodologyVersion:'kr-fg-konex-market-only-research-v1',researchOnly:true,productionEligible:false,publicationAllowed:false,pointInTimeVerified:false,weights:Object.fromEntries(KONEX_RESEARCH_FACTORS.map(id=>[id,1/7])),minimumWeightCoverage,liquidityVariant,historyResets,returns,history};
}

export function evaluateKonexStress(model,{calibrationSize=755}={}){
 const daily=model.returns.map(p=>finite(p.return)?Math.log1p(p.return):null);
 const returns20=daily.map((_,i)=>{const x=window(daily,i,20);return x?Math.expm1(x.reduce((a,b)=>a+b,0)):null;});
 const calibration=returns20.slice(0,calibrationSize).filter(finite).sort((a,b)=>a-b);
 const threshold=calibration.length?calibration[Math.floor((calibration.length-1)*.1)]:null;
 const groups={stress:[],other:[]};
 for(let i=calibrationSize;i<model.history.length;i++)if(finite(model.history[i].score)&&finite(returns20[i])&&finite(threshold))groups[returns20[i]<=threshold?'stress':'other'].push(model.history[i].score);
 return {definition:'CALIBRATION_BOTTOM_DECILE_TRAILING_20D_RETURN',calibrationObservations:calibration.length,threshold20d:threshold,groups:Object.fromEntries(Object.entries(groups).map(([k,x])=>[k,{observations:x.length,meanScore:x.length?mean(x):null,belowNeutral:x.filter(v=>v<50).length}])),interpretation:'CONCURRENT_SANITY_CHECK_NOT_PREDICTIVE_ACCURACY'};
}

export async function researchStoredKonex(store){
 const dates=await store.dates();if(new Set(dates).size!==dates.length)throw Error('KONEX_DUPLICATE_DATE');
 const data=[];for(const date of [...dates].sort()){const s=await store.getDate(date);if(s?.status!=='SUCCESS')continue;if(s.series?.date!==date)throw Error('KONEX_DATE_MISMATCH');data.push(s);}
 const models=[],referenceHistories=new Map(),stressChecks=[];
 for(const minimumWeightCoverage of [.5,.7,.8,.9,.95])for(const liquidityVariant of ['TURNOVER','ZERO_VOLUME_SHARE']){
  const r=calculateKonexResearch(data,{minimumWeightCoverage,liquidityVariant}),ready=r.history.filter(p=>p.status==='READY');
  if(minimumWeightCoverage===.5)referenceHistories.set(liquidityVariant,ready);
  if(minimumWeightCoverage===.5)stressChecks.push({liquidityVariant,...evaluateKonexStress(r)});
  const coverage=r.returns.slice(1).map(r=>r.weightCoverage).filter(finite).sort((a,b)=>a-b);
  const pairs={};for(let a=0;a<KONEX_RESEARCH_FACTORS.length;a++)for(let b=a+1;b<KONEX_RESEARCH_FACTORS.length;b++){
   const x=KONEX_RESEARCH_FACTORS[a],y=KONEX_RESEARCH_FACTORS[b];pairs[x+':'+y]=candidateCorrelation(ready.map(p=>[p.factors[x].score,p.factors[y].score]));
  }
  const checks=[755,850,900].filter(n=>n<data.length);let prefixPass=true;
  // Reference and strict thresholds have full prefix checks; others share the
  // causal code and remain sensitivity comparisons, not new acceptance claims.
  if([.5,.9].includes(minimumWeightCoverage))for(const n of checks){const p=calculateKonexResearch(data.slice(0,n),{minimumWeightCoverage,liquidityVariant});if(JSON.stringify(p.history)!==JSON.stringify(r.history.slice(0,n)))prefixPass=false;}
  models.push({minimumWeightCoverage,liquidityVariant,historyResets:r.historyResets,readyDates:ready.length,holdoutReadyDates:ready.filter(p=>p.date>data[754]?.series.date).length,firstReadyDate:ready[0]?.date??null,lastReadyDate:ready.at(-1)?.date??null,latestStatus:r.history.at(-1)?.status??'EMPTY',latestResearchScore:r.history.at(-1)?.score??null,invalidScores:ready.filter(p=>!finite(p.score)||p.score<0||p.score>100).length,missingReturns:r.returns.slice(1).filter(p=>p.return===null).length,weightCoverage:{min:coverage[0]??null,p05:coverage[Math.floor(coverage.length*.05)]??null,median:coverage[Math.floor(coverage.length*.5)]??null},factorCoverage:Object.fromEntries(KONEX_RESEARCH_FACTORS.map(id=>[id,r.history.filter(p=>finite(p.factors[id].score)).length])),factorCorrelations:pairs,prefixChecks:[.5,.9].includes(minimumWeightCoverage)?checks.length:0,prefixPass:[.5,.9].includes(minimumWeightCoverage)?prefixPass:null});
 }
 const turnover=referenceHistories.get('TURNOVER')??[],zero=new Map((referenceHistories.get('ZERO_VOLUME_SHARE')??[]).map(p=>[p.date,p.score]));
 const paired=turnover.filter(p=>finite(zero.get(p.date))).map(p=>[p.score,zero.get(p.date)]),differences=paired.map(([a,b])=>Math.abs(a-b));
 const liquiditySensitivity={...candidateCorrelation(paired),meanAbsPointDifference:differences.length?mean(differences):null,maxAbsPointDifference:differences.length?Math.max(...differences):null};
 return {status:'RESEARCH_COMPLETE_NOT_PRODUCTION_ACCEPTED',methodologyVersion:'kr-fg-konex-market-only-research-v1',tradingDates:data.length,firstDate:data[0]?.series.date??null,lastDate:data.at(-1)?.series.date??null,calibrationEnd:data[754]?.series.date??null,holdoutDates:Math.max(0,data.length-755),models,liquiditySensitivity,stressChecks,pointInTimeVerified:false,productionEligible:false,publicationAllowed:false};
}

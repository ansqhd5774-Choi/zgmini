import {AXES,METRICS,COVERAGE_MIN,VERSION} from './registry.mjs';
import {calculateMetrics} from './metrics.mjs';
import {peerScore,midRank} from './percentile.mjs';
import {survival} from './survival.mjs';
// Internal output only. Public serialization belongs to a separate allowlisted boundary.
export function aggregate(scores,substitute=false){
 const sums=Object.fromEntries(Object.keys(AXES).map(a=>[a,{sum:0,weight:0}]));
 let coverageWeight=0;
 for(const m of METRICS){
 const weight=m.id==='V04'?(substitute?5:0):m.id==='V01'&&substitute?0:m.weight;
 const score=scores[m.id];
 if(!weight||!Number.isFinite(score)||score<0||score>100)continue;
 sums[m.axis].sum+=weight*score;sums[m.axis].weight+=weight;coverageWeight+=weight;
 }
 const axes={};let sum=0,w=0;
 for(const [axis,x] of Object.entries(sums)){
 axes[axis]=x.weight?x.sum/x.weight:null;
 if(x.weight){sum+=AXES[axis]*axes[axis];w+=AXES[axis];}
 }
 return {axes,coverageWeight,baseScore:w?sum/w:null,status:!coverageWeight?'MISSING':coverageWeight<COVERAGE_MIN?'PARTIAL':'READY'};
}
export function evaluateCompany(f,market,peers){
 const calculated=calculateMetrics(f,market);
 const scores={};let peerFallback=false;
 for(const m of METRICS){
 if(m.id==='V04'&&!calculated.substitute||m.id==='V01'&&calculated.substitute)continue;
 if(Object.hasOwn(calculated.fixedScores,m.id)){scores[m.id]=calculated.fixedScores[m.id];continue;}
 if(!Number.isFinite(calculated.values[m.id]))continue;
 const result=peerScore(calculated.values[m.id],m.id,f.sector,peers,m.direction);
 scores[m.id]=result.score;peerFallback||=result.peerFallback;
 }
 const result=aggregate(scores,calculated.substitute);
 const risk=survival(f,calculated.fcf);
 const status=risk.grade==='Excluded'?'EXCLUDED':!Number.isFinite(f.revenue)||!Number.isFinite(f.total_assets)||f.total_assets<=0?'MISSING':result.status;
 const finalScore=status==='EXCLUDED'||status==='MISSING'?null:Math.min(result.baseScore,risk.cap);
 return {...result,status,finalScore,peerFallback,risk,metricScores:scores,rawValues:calculated.values,engineVersion:VERSION};
}
export function evaluateUniverse(companies){
 const peers=companies.map(({facts,market})=>({profile:facts.profile,sector:facts.sector,values:calculateMetrics(facts,market).values})).filter((p,i)=>survival(companies[i].facts,calculateMetrics(companies[i].facts,companies[i].market).fcf).grade!=='Excluded');
 const rows=companies.map(({facts,market})=>({cik:facts.cik,...evaluateCompany(facts,market,peers)}));
 const sample=rows.filter(r=>Number.isFinite(r.finalScore)).map(r=>r.finalScore);
 return rows.map(r=>({...r,rankPct:midRank(r.finalScore,sample)}));
}

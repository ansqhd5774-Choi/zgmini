// Review only. Accepts an already recovered, authenticated #5701 value.
// No re-collection, publication, runtime change, or protected-path access.
const markets=['nasdaq','dow','russell'],models=['A','B','C','D','E'];
const finite=Number.isFinite;
const requireOk=(ok,code)=>{if(!ok)throw Error(code);};
export function reviewStoredComparison(value){
 requireOk(value?.status==='CANDIDATE'&&value.publicationAllowed===false&&value.providerCalls===0&&value.d1Writes===0,'REVIEW_INPUT_INVALID');
 const reports={};
 for(const market of markets){
  const r=value.reports?.[market];
  requireOk(r?.market===market&&r.status==='CANDIDATE'&&r.required===753&&r.points?.length===250&&r.points.every((p,i)=>models.every(k=>finite(p[k])&&p[k]>=0&&p[k]<=100)&&typeof p.date==='string'&&(!i||p.date>r.points[i-1].date)),'REVIEW_POINTS_INVALID');
  const {development,holdout}=r.regimeEvaluation??{};
  requireOk(development?.expected===150&&holdout?.expected===100&&development.pairedCount===150&&holdout.pairedCount===100,'REVIEW_SPLIT_INVALID');
  const valid=s=>s.sufficientRegimeDays===true&&s.counts?.stress>=10&&s.counts?.riskOn>=10&&models.every(k=>['stressMean','riskOnMean','stressFearRate','riskOnGreedRate','regimeSeparation'].every(f=>finite(s.models?.[k]?.[f])));
  // Development ranks only; holdout never used to tune weights or select a runner-up.
  const rank=s=>[...models].sort((a,b)=>s.models[b].regimeSeparation-s.models[a].regimeSeparation||models.indexOf(a)-models.indexOf(b));
  const dev=valid(development),hold=valid(holdout),order=dev?rank(development):[];
  const winner=order[0]??null;
  const nonWorse=(s,k)=>s.models[k].stressMean<=s.models.A.stressMean&&s.models[k].riskOnMean>=s.models.A.riskOnMean&&s.models[k].stressFearRate>=s.models.A.stressFearRate&&s.models[k].riskOnGreedRate>=s.models.A.riskOnGreedRate;
  const confirmed=dev&&hold&&winner!=='A'&&development.models[winner].regimeSeparation>development.models.A.regimeSeparation&&holdout.models[winner].regimeSeparation>holdout.models.A.regimeSeparation&&nonWorse(development,winner)&&nonWorse(holdout,winner);
  requireOk(r.factorCorrelations?.length===21&&models.every(k=>r.summary?.[k]?.count===250&&r.diagnostics?.[k]?.pairedCount===250),'REVIEW_DIAGNOSTICS_INVALID');
  reports[market]={recommendation:confirmed?winner:'A',developmentCandidate:winner,reason:!dev||!hold?'INSUFFICIENT_REGIME_EVIDENCE':confirmed?'HOLDOUT_BASELINE_DOMINANCE':'NO_CONFIRMED_IMPROVEMENT',developmentRank:order,holdoutRank:hold?rank(holdout):[],summary:r.summary,diagnostics:r.diagnostics,regimeEvaluation:r.regimeEvaluation,factorCorrelations:r.factorCorrelations};
 }
 return {status:'CANDIDATE',reports,publicationAllowed:false,independentAccuracyValidated:false,selectionMethod:'DEVELOPMENT_SEPARATION_HOLDOUT_BASELINE_DOMINANCE_V1'};
}

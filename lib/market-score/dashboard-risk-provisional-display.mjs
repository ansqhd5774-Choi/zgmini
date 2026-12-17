// Select only an independently validated, published provisional score for a matching
// risk card. Other cards retain their existing stored/confirmed scoring contract.
const validScore=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100;
const validIso=value=>typeof value==='string'&&Number.isFinite(Date.parse(value))&&/^\d{4}-\d\d-\d\dT/.test(value);

export function selectDashboardRiskDisplay({key,confirmed,stagflation}){
 const fallback={score:validScore(confirmed)?confirmed:null,provisional:false};
 if(key==='stagflationSafety'){
  const p=stagflation;
  if(p?.status==='READY'&&p.phase==='PROVISIONAL'&&
   p.methodologyVersion==='STAGFLATION_LATEST_PUBLISHED_R1'&&
   p.evaluationMode==='LATEST_PUBLISHED_INPUTS_NOT_COMMON_MONTH_OR_FORECAST'&&
   p.inputCount===8&&validScore(p.score)&&validIso(p.observedAt)&&
   Array.isArray(p.history)&&p.history.length>0&&
   p.history.at(-1)?.observedAt===p.observedAt&&p.history.at(-1)?.score===p.score){
   return {score:p.score,provisional:true};
  }
 }
 return fallback;
}

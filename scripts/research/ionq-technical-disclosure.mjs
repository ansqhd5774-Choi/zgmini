// #1883 D108: private disclosure research only; not a public API or authorization.
// Caller must provide the exact authenticated #6075 and #6076 result values.
export function buildIonqDisclosureCandidate(candidate,audit){
 const ids=['RSI14','SMA20','SMA50','SMA200','VOLUME20','RETURN20','RETURN60','RETURN120','RETURN250'];
 const invalid=()=>({status:'INVALID',publicationAllowed:false,preview:null});
 if(candidate?.status!=='CANDIDATE'||candidate.ticker!=='IONQ'||candidate.formulaCandidate!=='WILDER_RSI14_SMA_VOLUME_MEAN_SIMPLE_RETURN_V1'||candidate.priceMode!=='SPLIT_ADJUSTED_DAILY_CLOSE'||candidate.publicationAllowed!==false||candidate.through!=='2026-12-02'||candidate.expectedSessions!==254||candidate.validSessions!==254||candidate.observedSessions!==254||audit?.status!=='CANDIDATE'||audit.through!==candidate.through||audit.publicationAllowed!==false||audit.matched!==9||audit.countsOk!==true||audit.provenanceOk!==true||audit.expectedSessions!==254||audit.validSessions!==254)return invalid();
 if(!Array.isArray(candidate.metrics)||candidate.metrics.length!==9||!Array.isArray(audit.comparisons)||audit.comparisons.length!==9)return invalid();
 const v={};for(const id of ids){const m=candidate.metrics.filter(x=>x?.id===id);const c=audit.comparisons.filter(x=>x?.id===id);if(m.length!==1||!Number.isFinite(m[0].value)||c.length!==1||c[0].matched!==true||c[0].verified!==1)return invalid();v[id]=m[0].value;}
 if(v.RSI14<0||v.RSI14>100||[v.SMA20,v.SMA50,v.SMA200].some(x=>x<=0)||v.VOLUME20<0||[20,60,120,250].some(n=>v['RETURN'+n]<=-100))return invalid();
 const direction=x=>x>0?'UP':x<0?'DOWN':'FLAT';
 return {status:'CANDIDATE',publicationAllowed:false,preview:{ticker:'IONQ',asOf:candidate.through,momentum:v.RSI14<=30?'OVERSOLD':v.RSI14>=70?'OVERBOUGHT':'NEUTRAL',movingAverageAlignment:v.SMA20>v.SMA50&&v.SMA50>v.SMA200?'BULLISH':v.SMA20<v.SMA50&&v.SMA50<v.SMA200?'BEARISH':'MIXED',returnDirection20:direction(v.RETURN20),returnDirection60:direction(v.RETURN60),returnDirection120:direction(v.RETURN120),returnDirection250:direction(v.RETURN250)}};
}

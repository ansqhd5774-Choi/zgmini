// #1883: consume the exact completed protected research result; no file or network access.
const fields=['revenue','netIncome','operatingIncome','assets','liabilities','equity','cash','operatingCashFlow','eps','shares'];
const count=n=>Number.isSafeInteger(n)&&n>=0;
const sum=(t,keys)=>keys.reduce((n,k)=>n+t[k],0);
const need=(ok,code)=>{if(!ok)throw Error(code)};
export function summarizeStoredCoverage(prior){
 need(prior?.scope==='STORED_SUBMISSIONS_REPORTED_NASDAQ_NYSE_NYSE_AMERICAN_NOT_OFFICIAL_LISTED_UNIVERSE'&&prior?.coverage?.scope==='USER_SELECTED_SECURITY_UNIVERSE'&&prior.operationalWrites===0&&prior.providerCalls===0&&prior.publicationAllowed===false,'PRIOR_SCOPE_INVALID');
 const c=prior.coverage,t=c.total,n=t?.securities;
 const prices=['priceAvailable','priceMissing','priceAmbiguous','priceInvalid'],facts=['factsAvailable','factsMissing','factsInvalid'],ciks=['cikMatched','cikMissing','cikAmbiguous','cikExchangeMismatch'];
 need(count(n)&&n>0&&[...prices,...facts,...ciks].every(k=>count(t[k]))&&sum(t,prices)===n&&sum(t,ciks)===n&&sum(t,facts)===t.cikMatched,'COVERAGE_ACCOUNTING_INVALID');
 need(t.cikMatched===n&&count(c.uniqueMatchedIssuers)&&c.uniqueMatchedIssuers<=n,'MATCH_SCOPE_INVALID');
 const ratio=x=>100*x/n;
 const metrics=fields.map(field=>{
  const historical=t.fields?.[field],recent=t.recentFields?.[field];
  need(count(historical)&&count(recent)&&recent<=historical&&historical<=t.factsAvailable,'FIELD_COUNTS_INVALID');
  return {field,historical,recent,historicalPct:ratio(historical),recentPct:ratio(recent),missingRecent:n-recent};
 });
 const population=[{securities:n,uniqueIssuers:c.uniqueMatchedIssuers,priceAvailable:t.priceAvailable,pricePct:ratio(t.priceAvailable),factsAvailable:t.factsAvailable,factsPct:ratio(t.factsAvailable),factsMissing:t.factsMissing,factsInvalid:t.factsInvalid}];
 return {status:'CANDIDATE',scope:prior.scope,asOf:c.asOf,stockObservationDate:prior.stockObservationDate,population,metrics,rankedRecent:metrics.map(x=>({field:x.field,recentPct:x.recentPct})).sort((a,b)=>b.recentPct-a.recentPct||a.field.localeCompare(b.field)),publicationAllowed:false,operationalWrites:0,providerCalls:0};
}

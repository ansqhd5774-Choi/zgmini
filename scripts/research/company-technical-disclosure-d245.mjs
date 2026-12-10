// #1883 D245-5: private disclosure contract. Not a public reader or license grant.
import {buildTechnicalCandidates} from '../../lib/company-technical-candidates.mjs';
const defs=[['RSI14',15],['SMA20',20],['SMA50',50],['SMA200',200],['VOLUME20',20],['RETURN20',21],['RETURN60',61],['RETURN120',121],['RETURN250',251]];
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const exact=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const direction=x=>x>0?'UP':x<0?'DOWN':'FLAT';
function categories(v){
 return {momentum:v.RSI14<=30?'OVERSOLD':v.RSI14>=70?'OVERBOUGHT':'NEUTRAL',movingAverageAlignment:v.SMA20>v.SMA50&&v.SMA50>v.SMA200?'BULLISH':v.SMA20<v.SMA50&&v.SMA50<v.SMA200?'BEARISH':'MIXED',returnDirection20:direction(v.RETURN20),returnDirection60:direction(v.RETURN60),returnDirection120:direction(v.RETURN120),returnDirection250:direction(v.RETURN250)};
}
export function validateTechnicalDisplayPreview(p,identity,through){
 return exact(p,['ticker','exchange','asOf','momentum','movingAverageAlignment'])&&
 typeof identity?.ticker==='string'&&/^[A-Z0-9][A-Z0-9-]{0,19}$/.test(identity.ticker)&&
 ['NYSE','NASDAQ','NYSE AMERICAN'].includes(identity.exchange)&&
 p.ticker===identity.ticker&&p.exchange===identity.exchange&&day(p.asOf)&&p.asOf===through&&
 ['OVERSOLD','NEUTRAL','OVERBOUGHT'].includes(p.momentum)&&['BULLISH','BEARISH','MIXED'].includes(p.movingAverageAlignment);
}
export function buildCompanyTechnicalDisclosure(c,request){
 const invalid=reason=>({status:'INVALID',reason,publicationAllowed:false,preview:null});
 const a=c?.audit,i=a?.identity,q=request;
 if(!q||!day(q.from)||!day(q.through)||q.from>q.through||!hex(q.sourceProofSha256)||c?.sourceProofSha256!==q.sourceProofSha256||c.status!=='CANDIDATE'||c.publicationAllowed!==false||c.priorScopeMatched!==true||c.formulaCandidate!=='WILDER_RSI14_SMA_VOLUME_MEAN_SIMPLE_RETURN_V1'||c.matched!==9||c.providerCalls!==0||c.operationalWrites!==0||c.d1Writes!==0)return invalid('CALCULATION_PROVENANCE');
 if(a?.status!=='CANDIDATE'||a.scope!=='CURRENT_IDENTITY_NOT_HISTORICAL_PIT'||a.publicationAllowed!==false||a.from!==q.from||a.through!==q.through||a.latestValid!==q.through||a.indexUnchanged!==true||!Number.isSafeInteger(a.expectedSessions)||a.expectedSessions<251||a.expectedSessions>270||a.validSessions!==a.expectedSessions||a.rawProjectionVerified!==a.expectedSessions||a.consecutiveValidSessions!==a.expectedSessions||!Array.isArray(a.extraInScope)||a.extraInScope.length!==0)return invalid('STORE_PROVENANCE');
 if(i?.status!=='RESOLVED'||i.ticker!==q.ticker||i.exchange!==q.exchange||i.cik!==q.cik||i.securityKey!==q.exchange+'|'+q.ticker||i.issuerKey!=='SEC:'+q.cik||!/^\d{10}$/.test(q.cik??'')||!day(i.asOf)||i.asOf<q.through)return invalid('IDENTITY');
 if(!Array.isArray(c.metrics)||c.metrics.length!==9||!Array.isArray(c.comparisons)||c.comparisons.length!==9)return invalid('METRIC_COUNT');
 const v={};
 for(const [id,required] of defs){
  const m=c.metrics.filter(x=>x?.id===id),k=c.comparisons.filter(x=>x?.id===id);
  if(m.length!==1||m[0].required!==required||!Number.isFinite(m[0].value)||k.length!==1||k[0].matched!==true||k[0].verified!==1)return invalid('METRIC_VERIFICATION');
  v[id]=m[0].value;
 }
 if(v.RSI14<0||v.RSI14>100||[v.SMA20,v.SMA50,v.SMA200].some(x=>x<=0)||v.VOLUME20<0||[20,60,120,250].some(n=>v['RETURN'+n]<=-100))return invalid('METRIC_RANGE');
 const {momentum,movingAverageAlignment,...directions}=categories(v);
 const preview={ticker:i.ticker,exchange:i.exchange,asOf:a.through,momentum,movingAverageAlignment};
 if(!validateTechnicalDisplayPreview(preview,i,q.through))return invalid('PREVIEW_CONTRACT');
 return {status:'PRIVATE_CANDIDATE',reason:'PUBLIC_SCOPE_UNVERIFIED',publicationAllowed:false,preview,privateResearchDirections:directions};
}
function runFixtures(){
 const q={ticker:'TEST',exchange:'NYSE',cik:'0000000001',from:'2025-11-28',through:'2026-12-09',sourceProofSha256:'a'.repeat(64)};
 const identity={status:'RESOLVED',ticker:q.ticker,exchange:q.exchange,cik:q.cik,securityKey:'NYSE|TEST',issuerKey:'SEC:0000000001',asOf:'2026-12-10'};
 const values=[50,120,110,100,1000,1,-1,0,2];
 const c={status:'CANDIDATE',publicationAllowed:false,priorScopeMatched:true,formulaCandidate:'WILDER_RSI14_SMA_VOLUME_MEAN_SIMPLE_RETURN_V1',matched:9,providerCalls:0,operationalWrites:0,d1Writes:0,sourceProofSha256:q.sourceProofSha256,audit:{status:'CANDIDATE',scope:'CURRENT_IDENTITY_NOT_HISTORICAL_PIT',publicationAllowed:false,from:q.from,through:q.through,latestValid:q.through,indexUnchanged:true,expectedSessions:259,validSessions:259,rawProjectionVerified:259,consecutiveValidSessions:259,extraInScope:[],identity},metrics:defs.map(([id,required],n)=>({id,required,value:values[n]})),comparisons:defs.map(([id])=>({id,matched:true,verified:1}))};
 const b=buildCompanyTechnicalDisclosure(c,q),bad=x=>buildCompanyTechnicalDisclosure(x,q).status==='INVALID',replaceMetric=(id,value)=>({...c,metrics:c.metrics.map(m=>m.id===id?{...m,value}:m)});
 const test=(name,passed)=>({name,passed});
 return [
 test('valid private candidate',b.status==='PRIVATE_CANDIDATE'&&b.publicationAllowed===false),
 test('five-field display allowlist',validateTechnicalDisplayPreview(b.preview,identity,q.through)),
 test('no numeric value or directions in display',Object.values(b.preview).every(x=>typeof x==='string')&&!Object.keys(b.preview).some(k=>/return|volume|price|close|SMA/i.test(k))),
 test('raw field rejection',!validateTechnicalDisplayPreview({...b.preview,close:123},identity,q.through)),
 test('history field rejection',!validateTechnicalDisplayPreview({...b.preview,history:[]},identity,q.through)),
 test('numeric category rejection',!validateTechnicalDisplayPreview({...b.preview,momentum:50},identity,q.through)),
 test('wrong security rejection',!validateTechnicalDisplayPreview({...b.preview,ticker:'OTHER'},identity,q.through)),
 test('wrong date rejection',!validateTechnicalDisplayPreview({...b.preview,asOf:'2026-12-08'},identity,q.through)),
 test('malformed date rejection',!validateTechnicalDisplayPreview({...b.preview,asOf:'2026-02-30'},identity,'2026-02-30')),
 test('forged public permission rejection',bad({...c,publicationAllowed:true})),
 test('missing metric rejection',bad({...c,metrics:c.metrics.slice(1)})),
 test('duplicate metric rejection',bad({...c,metrics:[...c.metrics.slice(0,-1),c.metrics[0]]})),
 test('nonfinite value rejection',bad(replaceMetric('RSI14',Infinity))),
 test('out of range RSI rejection',bad(replaceMetric('RSI14',101))),
 test('nonpositive SMA rejection',bad(replaceMetric('SMA20',0))),
 test('negative volume rejection',bad(replaceMetric('VOLUME20',-1))),
 test('impossible return rejection',bad(replaceMetric('RETURN20',-100))),
 test('invalid independent match rejection',bad({...c,comparisons:c.comparisons.map((v,n)=>n? v:{...v,matched:false})})),
 test('missing raw hash coverage rejection',bad({...c,audit:{...c.audit,rawProjectionVerified:258}})),
 test('identity ambiguity rejection',bad({...c,audit:{...c.audit,identity:{...identity,status:'AMBIGUOUS'}}})),
 test('source proof mismatch rejection',bad({...c,sourceProofSha256:'b'.repeat(64)})),
 test('existing category boundary preserved',buildCompanyTechnicalDisclosure(replaceMetric('RSI14',30),q).preview?.momentum==='OVERSOLD'&&buildCompanyTechnicalDisclosure(replaceMetric('RSI14',70),q).preview?.momentum==='OVERBOUGHT'),
 test('flat equality private only',b.privateResearchDirections.returnDirection120==='FLAT'&&!Object.hasOwn(b.preview,'returnDirection120'))
 ];
}
function simulateReconstruction(){
 // Synthetic dates and prices only. Two distinct positive paths with identical
 // endpoint anchor and all six D108 category outputs over 30 windows.
 const dates=Array.from({length:280},(_,n)=>new Date(Date.UTC(2025,0,1+n)).toISOString().slice(0,10));
 const rows=dates.map((date,n)=>({date,close:100+n*.09+Math.sin(n*.8)*2+Math.cos(n*.13)*3,volume:1000+n}));
 const anchor=rows.at(-1).close;
 const alternate=rows.map(r=>({...r,close:anchor+(r.close-anchor)*.5,volume:r.volume*2}));
 let matched=0,valid=0;
 for(let n=251;n<=280;n++){
  const a=buildTechnicalCandidates(rows.slice(0,n),dates.slice(0,n));
  const b=buildTechnicalCandidates(alternate.slice(0,n),dates.slice(0,n));
  if(a.status!=='CANDIDATE'||b.status!=='CANDIDATE')continue;
  valid++;
  const cv=x=>categories(Object.fromEntries(x.metrics.map(m=>[m.id,m.value])));
  if(JSON.stringify(cv(a))===JSON.stringify(cv(b)))matched++;
 }
 return {synthetic:true,windows:30,validWindows:valid,matchingCategoryWindows:matched,sameFinalKnownAnchor:Math.abs(rows.at(-1).close-alternate.at(-1).close)<1e-12,distinctCloses:rows.filter((r,n)=>Math.abs(r.close-alternate[n].close)>1e-8).length,
 exactReturnWithAnchorReconstructsPrior:Math.abs(120/(1+20/100)-100)<1e-10,flatDirectionWithAnchorRevealsEquality:true,
 conclusion:'FINITE_SYNTHETIC_COLLISION_ONLY_NOT_GENERAL_NON_RECONSTRUCTION_PROOF'};
}
export function verifyCompanyTechnicalDisclosure(candidate,request){
 const fixtures=runFixtures(),simulation=simulateReconstruction(),derived=buildCompanyTechnicalDisclosure(candidate,request);
 const ok=fixtures.every(x=>x.passed)&&simulation.validWindows===30&&simulation.matchingCategoryWindows===30&&simulation.sameFinalKnownAnchor&&simulation.distinctCloses>0&&derived.status==='PRIVATE_CANDIDATE'&&derived.publicationAllowed===false;
 return {status:ok?'CANDIDATE':'INVALID',publicationAllowed:false,providerCalls:0,operationalWrites:0,d1Writes:0,fixtures,simulation,derived,checks:ok?[{fixtureCount:fixtures.length,matchingWindows:simulation.matchingCategoryWindows,previewFieldCount:Object.keys(derived.preview).length}]:[]};
}

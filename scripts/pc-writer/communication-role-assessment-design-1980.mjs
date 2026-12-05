// DESIGN PROTOTYPE ONLY: not imported by operational Writer, collector, alert or UI.
// Verified exact input adapter is not implemented; do not publish its outputs.
export function assessScope(receipts, context={}){
 // Input is the existing exact, verified receipt projection for ONE scope and batch.
 // Never replace the PC endpoint ledger or classify old ambiguous NETWORK_ERROR as actual network evidence.
 context=context&&typeof context==='object'&&!Array.isArray(context)?context:{};
 const validScope=['fed_calendar','sec_earnings'].includes(context.scope)&&typeof context.batchId==='string'&&context.batchId.trim().length>0;
 const validMonth=m=>typeof m==='string'&&/^20\d{2}-(0[1-9]|1[0-2])$/.test(m);
 const monthShift=(m,delta)=>{const [y,n]=m.split('-').map(Number);const d=new Date(Date.UTC(y,n-1+delta,1));return d.toISOString().slice(0,7);};
 const futureMonths=validMonth(context.currentMonth)?[monthShift(context.currentMonth,1),monthShift(context.currentMonth,2)]:[];
 const frames=Array.isArray(context.frames)&&context.frames.length===2?context.frames:[];
 const currentFrame=typeof frames[0]==='string'?/^CY(20\d{2})Q([1-4])$/.exec(frames[0]):null;
 const framePairValid=!!currentFrame&&frames[1]==='CY'+(Number(currentFrame[1])-1)+'Q'+currentFrame[2];
 const rows=validScope&&Array.isArray(receipts)?receipts:[];
 let ok=0,failed=0,unknown=0,hard=0,optional=0,unclassified404=0,limited=0;
 const proof=context.proof;
 const proofValid=validScope&&proof&&proof.batchId===context.batchId&&proof.scope===context.scope&&proof.readbackVerified===true;
 const fedReady=proofValid&&context.scope==='fed_calendar'&&validMonth(proof.currentMonth)&&
  proof.currentMonth===context.currentMonth&&Array.isArray(proof.coveredMonths)&&proof.coveredMonths.includes(context.currentMonth)&&
  Number.isSafeInteger(proof.currentEventCount)&&proof.currentEventCount>0;
 const ratio=(n,d)=>Number.isSafeInteger(n)&&n>=0&&n<=d&&n/d>=0.8;
 const secReady=proofValid&&context.scope==='sec_earnings'&&framePairValid&&Number.isSafeInteger(proof.issuerCount)&&proof.issuerCount>=480&&
  ratio(proof.freshEpsCount,proof.issuerCount)&&ratio(proof.freshRevenueCount,proof.issuerCount)&&ratio(proof.freshBreadthCount,proof.issuerCount)&&
  Number.isSafeInteger(proof.freshMarginCount)&&proof.freshMarginCount>0&&proof.freshMarginCount<=proof.issuerCount&&proof.alternativePairsVerified===true;
 let sameFedCurrentOk=false,sameSecAlternativeOk=false,conflicts=0;
 const unique=new Map();
 for(const r of rows){
  // Caller has validated exact request identities, status totals, timestamps and batch linkage.
  // A conflicting duplicated identity is not eligible for an optional exception.
  if(!r||typeof r.id!=='string'||!r.id.trim()||r.scope!==context.scope||r.batchId!==context.batchId||r.verified!==true)continue;
  const old=unique.get(r.id);
  if(old){if(old.conflict||['status','role','period','tag','actualTransport','pairVerified'].some(k=>old[k]!==r[k]))unique.set(r.id,{...old,conflict:true});}
  else unique.set(r.id,r);
 }
 for(const r of unique.values()){
  if(r.conflict)continue;
  if(Number.isInteger(r.status)&&(r.status>=200&&r.status<300||r.status===304)){
   if(r.role==='fed_current_month'&&r.period===context.currentMonth)sameFedCurrentOk=true;
   if(r.role==='sec_alternative_pair'&&r.pairVerified===true&&framePairValid&&r.period===frames[0])sameSecAlternativeOk=true;
  }
 }
 for(const r of unique.values()){
  const s=r.status;
  if(r.conflict){unknown++;conflicts++;continue;}
  if(Number.isInteger(s)&&(s>=200&&s<300||s===304)){ok++;continue;}
  if(s==='NETWORK_ERROR'||s==='TIMEOUT'){
   if(r.actualTransport===true){failed++;hard++;}else unknown++;
   continue;
  }
  if(!Number.isInteger(s)||s<400||s>599){unknown++;continue;}
  failed++;
  if(s===429){limited++;continue;}
  if(s!==404){hard++;continue;}
  // A 404 never becomes endpoint OK. Narrow optional-resource classification
  // requires exact role + same-run verified alternative/current data proof.
  const fedOptional=fedReady&&sameFedCurrentOk&&r.role==='fed_future_month'&&
   futureMonths.includes(r.period);
  const secOptional=secReady&&sameSecAlternativeOk&&r.role==='sec_revenue_fallback'&&r.tag==='SalesRevenueNet'&&
   framePairValid&&frames.includes(r.period);
  if(fedOptional||secOptional)optional++;else unclassified404++;
 }
 const rawVerdict=failed?'failed':conflicts?'unknown':ok?'normal':'unknown';
 const resourceReady=context.scope==='fed_calendar'?fedReady&&sameFedCurrentOk:context.scope==='sec_earnings'?secReady&&sameSecAlternativeOk:false;
 const resourceState=hard||unclassified404?'failed':limited?'rate_limited':unknown||!ok||!resourceReady?'unknown':optional?'optional_unavailable':'normal';
 const observedConnectivity=hard?'failed':conflicts?'unknown':ok?'reachable':failed?'http_response_only':'unknown';
 return {rawVerdict,counts:{ok,failed,unknown,total:ok+failed+unknown},observedConnectivity,resourceState,optional,limited,unclassified404};
}
export function simulate(){
 const fed={scope:"fed_calendar",batchId:"F",currentMonth:"2026-12",futureMonths:["2027-01","2027-02"],proof:{scope:"fed_calendar",batchId:"F",readbackVerified:true,currentMonth:"2026-12",coveredMonths:["2026-12"],currentEventCount:1}};
 const sec={scope:"sec_earnings",batchId:"S",frames:["CY2026Q2","CY2025Q2"],proof:{scope:"sec_earnings",batchId:"S",readbackVerified:true,issuerCount:500,freshEpsCount:450,freshRevenueCount:450,freshBreadthCount:450,freshMarginCount:430,alternativePairsVerified:true}};
 const row=(ctx,id,status,role,period,extra={})=>({scope:ctx.scope,batchId:ctx.batchId,verified:true,id,status,role,period,...extra});
 const curr=row(fed,"dec",200,"fed_current_month","2026-12"),jan=row(fed,"jan",404,"fed_future_month","2027-01"),feb=row(fed,"feb",404,"fed_future_month","2027-02");
 const alt=row(sec,"alt",200,"sec_alternative_pair","CY2026Q2",{pairVerified:true}),s404=row(sec,"sales",404,"sec_revenue_fallback","CY2026Q2",{tag:"SalesRevenueNet"}),p404={...s404,id:"salesPrior",period:"CY2025Q2"};
 const cases=[
 ["FED current+two optional 404",[curr,jan,feb],fed,"failed","reachable","optional_unavailable",2],
 ["FED current 404",[{...curr,status:404},jan],fed,"failed","http_response_only","failed",0],
 ["FED no current receipt",[jan,feb],fed,"failed","http_response_only","failed",0],
 ["FED no readback",[curr,jan],{...fed,proof:null},"failed","reachable","failed",0],
 ["FED stale batch proof",[curr,jan],{...fed,proof:{...fed.proof,batchId:"OLD"}},"failed","reachable","failed",0],
 ["FED zero events",[curr,jan],{...fed,proof:{...fed.proof,currentEventCount:0}},"failed","reachable","failed",0],
 ["FED future outside approved horizon",[curr,{...jan,period:"2027-03"}],fed,"failed","reachable","failed",0],
 ["FED future 503",[curr,{...jan,status:503}],fed,"failed","failed","failed",0],
 ["FED optional 401",[curr,{...jan,status:401}],fed,"failed","failed","failed",0],
 ["FED optional actual timeout",[curr,{...jan,status:"TIMEOUT",actualTransport:true}],fed,"failed","failed","failed",0],
 ["SEC alternate coverage proven",[alt,s404,p404],sec,"failed","reachable","optional_unavailable",2],
 ["SEC fresh revenue under gate",[alt,s404],{...sec,proof:{...sec.proof,freshRevenueCount:399}},"failed","reachable","failed",0],
 ["SEC preserved only",[alt,s404],{...sec,proof:{...sec.proof,freshRevenueCount:0}},"failed","reachable","failed",0],
 ["SEC pair not verified",[{...alt,pairVerified:false},s404],sec,"failed","reachable","failed",0],
 ["SEC other revenue tag",[alt,{...s404,tag:"Revenues"}],sec,"failed","reachable","failed",0],
 ["SEC required frame failure",[alt,{...s404,role:"sec_required_eps"}],sec,"failed","reachable","failed",0],
 ["SEC prior frame outside current pair",[alt,{...p404,period:"CY2024Q2"}],sec,"failed","reachable","failed",0],
 ["SEC 429 only",[{...s404,status:429}],sec,"failed","http_response_only","rate_limited",0],
 ["SEC 429 mixed",[alt,{...s404,status:429}],sec,"failed","reachable","rate_limited",0],
 ["SEC generic old network",[{...s404,status:"NETWORK_ERROR"}],sec,"unknown","unknown","unknown",0],
 ["SEC real network",[alt,{...s404,status:"NETWORK_ERROR",actualTransport:true}],sec,"failed","failed","failed",0],
 ["duplicate identical",[curr,jan,jan],fed,"failed","reachable","optional_unavailable",1],
 ["duplicate conflict",[curr,jan,{...jan,status:200}],fed,"unknown","unknown","unknown",0],
 ["cross scope does not clear",[jan,alt],fed,"failed","http_response_only","failed",0],
 ["other batch cannot clear",[jan,{...curr,batchId:"OLD"}],fed,"failed","http_response_only","failed",0],
 ["unverified receipt",[jan,{...curr,verified:false}],fed,"failed","http_response_only","failed",0],
 ["304 receipt",[ {...curr,status:304}],fed,"normal","reachable","normal",0],
 ["missing receipts",[],fed,"unknown","unknown","unknown",0],
 ["unknown quota",[ {...curr,status:"PROVIDER_QUOTA_GUARD"}],fed,"unknown","unknown","unknown",0],
 ["independent valid group",[curr],fed,"normal","reachable","normal",0],
 ["optional plus unknown response",[curr,jan,{...feb,status:302}],fed,"failed","reachable","unknown",1],
 ["missing batch identity",[{...curr,batchId:undefined},{...jan,batchId:undefined}],{...fed,batchId:undefined,proof:{...fed.proof,batchId:undefined}},"unknown","unknown","unknown",0],
 ["conflicting receipts do not hide confirmed failure",[curr,jan,{...jan,status:200},{...feb,status:503}],fed,"failed","failed","failed",0]
 ];
 const results=cases.map(([name,rows,ctx,raw,connect,resource,opt])=>{const before=JSON.stringify({rows,ctx}),v=assessScope(rows,ctx);return {name,pass:v.rawVerdict===raw&&v.observedConnectivity===connect&&v.resourceState===resource&&v.optional===opt&&v.counts.total===v.counts.ok+v.counts.failed+v.counts.unknown&&before===JSON.stringify({rows,ctx})};});
 return {total:results.length,pass:results.filter(r=>r.pass).length,fail:results.filter(r=>!r.pass),results};
}

export function simulateInterference(){
 const fed={scope:"fed_calendar",batchId:"F",currentMonth:"2026-12",futureMonths:["2027-01","2027-02"],proof:{scope:"fed_calendar",batchId:"F",readbackVerified:true,currentMonth:"2026-12",coveredMonths:["2026-12"],currentEventCount:64}};
 // Counts from #5970; same-run adapter proof is intentionally modeled, not asserted operationally.
 const sec={scope:"sec_earnings",batchId:"S",frames:["CY2026Q2","CY2025Q2"],proof:{scope:"sec_earnings",batchId:"S",readbackVerified:true,issuerCount:500,freshEpsCount:420,freshRevenueCount:409,freshBreadthCount:420,freshMarginCount:319,alternativePairsVerified:true}};
 const row=(ctx,id,status,role,period,e={})=>({scope:ctx.scope,batchId:ctx.batchId,verified:true,id,status,role,period,...e});
 const curr=row(fed,"dec",200,"fed_current_month","2026-12"),jan=row(fed,"jan",404,"fed_future_month","2027-01"),feb={...jan,id:"feb",period:"2027-02"};
 const alt=row(sec,"alt",200,"sec_alternative_pair","CY2026Q2",{pairVerified:true}),missing=row(sec,"sales",404,"sec_revenue_fallback","CY2026Q2",{tag:"SalesRevenueNet"}),prior={...missing,id:"prior",period:"CY2025Q2"},net=row(sec,"net","NETWORK_ERROR","sec_required_eps","CY2026Q2",{actualTransport:true});
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const assess=assessScope;
 const cases=[
 ["duplicate tag discrepancy order invariant",()=>same(assess([alt,missing,{...missing,tag:"Revenues"}],sec),assess([alt,{...missing,tag:"Revenues"},missing],sec))],
 ["duplicate alternative proof discrepancy",()=>same(assess([alt,{...alt,pairVerified:false},missing],sec),assess([{...alt,pairVerified:false},alt,missing],sec))],
 ["duplicate actual transport flag discrepancy",()=>same(assess([alt,net,{...net,actualTransport:false}],sec),assess([alt,{...net,actualTransport:false},net],sec))],
 ["invalid context isolated",()=>assess([curr],null).rawVerdict==="unknown"],
 ["no proof cannot certify resource normal",()=>assess([curr],{...fed,proof:null}).resourceState==="unknown"],
 ["future beyond actual horizon",()=>assess([curr,{...jan,period:"2027-12"}],{...fed,futureMonths:["2027-12"]}).optional===0],
 ["missing prior frame",()=>assess([alt,missing],{...sec,frames:["CY2026Q2"]}).optional===0],
 ["blank identity excluded",()=>assess([{...curr,id:" "}],fed).rawVerdict==="unknown"],
 ["conflicting current cannot clear future failure",()=>assess([curr,{...curr,status:503},jan],fed).optional===0],
 ["unmapped role cannot certify resource",()=>assess([{...curr,role:"unmapped"}],fed).resourceState==="unknown"],
 ["actual FED counts conditional replay",()=>{const a=assess([curr,jan,feb],fed);return a.counts.failed===2&&a.optional===2&&a.resourceState==="optional_unavailable"&&a.rawVerdict==="failed";}],
 ["actual SEC counts conditional replay",()=>{const a=assess([alt,missing,prior],sec);return a.counts.failed===2&&a.optional===2&&a.resourceState==="optional_unavailable"&&a.rawVerdict==="failed";}],
 ["actual counts without batch proof fail closed",()=>assess([curr,jan,feb],{...fed,proof:null}).resourceState==="failed"&&assess([alt,missing,prior],{...sec,proof:null}).resourceState==="failed"],
 ["prior quarter mismatch",()=>assess([alt,missing],{...sec,frames:["CY2026Q2","CY2025Q1"]}).optional===0],
 ["future year rollover",()=>assess([curr,jan,feb],fed).optional===2],
 ["month invalid",()=>assess([curr,jan],{...fed,currentMonth:"2026-13",proof:{...fed.proof,currentMonth:"2026-13",coveredMonths:["2026-13"]}}).optional===0],
 ["current frame mismatch",()=>assess([{...alt,period:"CY2025Q2"},missing],sec).optional===0],
 ["scope isolation on same ID",()=>same(assess([curr,jan,{...alt,id:curr.id}],fed),assess([curr,jan],fed))],
 ["batch isolation on same ID",()=>same(assess([curr,jan,{...curr,status:503,batchId:"old"}],fed),assess([curr,jan],fed))],
 ["mixed success and hard failure",()=>assess([curr,jan,{...feb,status:503}],fed).resourceState==="failed"],
 ["mixed scope with missing proof",()=>assess([alt,missing,curr],{...sec,proof:null}).optional===0],
 ["repeated same call independent",()=>{const base=assess([curr,jan,feb],fed);for(let i=0;i<100;i++){assess([alt,net,missing],sec);if(!same(base,assess([curr,jan,feb],fed)))return false;}return true;}],
 ["inputs unchanged even on conflict",()=>{const input=[curr,jan,{...jan,status:503}],before=JSON.stringify([input,fed]);assess(input,fed);return before===JSON.stringify([input,fed]);}],
 ];
 const results=cases.map(([name,fn])=>({name,pass:fn()}));
 // Deterministic permutations: no shared mutable state, no dependence on receipt insertion order.
 const permutations=a=>a.length<2?[a]:a.flatMap((v,i)=>permutations(a.filter((_,j)=>i!==j)).map(p=>[v,...p]));
 const variants=[[curr,jan,feb,{...jan,tag:"conflict"}],[alt,missing,prior,{...alt,pairVerified:false}],[alt,net,{...net,actualTransport:false},missing]];
 let permutationsChecked=0,permutationFailures=0;
 variants.forEach((input,i)=>{const ctx=i===0?fed:sec,expected=assess(input,ctx);for(const p of permutations(input)){permutationsChecked++;if(!same(assess(p,ctx),expected))permutationFailures++;}});
 results.push({name:"permutation invariance",pass:permutationFailures===0});
 // Synthetic load with bounded existing log size (16,000) and 4x stress.
 // These are model-only computations, not actual PC timing or lock measurements.
 const load=[102,1000,16000,64000].map(size=>{
  const rows=Array.from({length:size},(_,i)=>({...curr,id:"load-"+i}));
  const started=Date.now();let last;for(let i=0;i<5;i++)last=assess(rows,fed);
  return {size,repetitions:5,elapsedMs:Date.now()-started,pass:last.counts.ok===size&&last.counts.total===size&&last.resourceState==="normal"};
 });
 results.push({name:"large input count invariants",pass:load.every(x=>x.pass)});
 return {total:results.length,pass:results.filter(x=>x.pass).length,fail:results.filter(x=>!x.pass),results,permutationsChecked,permutationFailures,load};
}

/** Existing collector readbacks are accepted only through an explicit trusted,
 * exact-run adapter. A historical aggregate by itself is not a run proof.
 * No HTTP/DB I/O, mutations, import into production, or operational authority.
 */
export function assessCollectorReadback({scope,batchId,requestRows,readback}={}){
 const base={scope,batchId};
 const valid=typeof batchId==='string'&&batchId.length>0&&readback?.batchId===batchId&&
  readback?.scope===scope&&readback?.linkage==='EXACT_SAME_RUN'&&readback?.verified===true;
 const rows=Array.isArray(requestRows)?requestRows:[];
 if(scope==='fed_calendar'){
  const currentMonth=readback?.currentMonth;
  const proof=valid&&readback.status==='READY'&&readback.inputReadbackVerified===true&&readback.outputReadbackVerified===true?
   {scope,batchId,readbackVerified:true,currentMonth,coveredMonths:readback.coveredMonths,currentEventCount:readback.currentEventCount}:null;
  return assessScope(rows,{...base,currentMonth,proof});
 }
 if(scope==='sec_earnings'){
  const frames=readback?.frames;
  // Fresh metric counts come from same-run issuer rows verified against
  // stored readback, not the merged total that can include older observations.
  const proof=valid&&readback.status==='SUCCESS'&&readback.issuerMembershipVerified===true&&
   readback.metricReadbackVerified===true&&readback.alternativePairsVerified===true?
   {scope,batchId,readbackVerified:true,issuerCount:readback.issuerCount,
    freshEpsCount:readback.freshEpsCount,freshRevenueCount:readback.freshRevenueCount,
    freshBreadthCount:readback.freshBreadthCount,freshMarginCount:readback.freshMarginCount,
    alternativePairsVerified:true}:null;
  return assessScope(rows,{...base,frames,proof});
 }
 return assessScope(rows,base);
}
export function simulateCollectorAdapter(){
 const fr={scope:'fed_calendar',batchId:'fed-run',linkage:'EXACT_SAME_RUN',verified:true,status:'READY',
 currentMonth:'2026-12',coveredMonths:['2026-12'],currentEventCount:64,inputReadbackVerified:true,outputReadbackVerified:true};
 const sr={scope:'sec_earnings',batchId:'sec-run',linkage:'EXACT_SAME_RUN',verified:true,status:'SUCCESS',frames:['CY2026Q2','CY2025Q2'],
 issuerMembershipVerified:true,metricReadbackVerified:true,issuerCount:500,freshEpsCount:420,freshRevenueCount:409,freshBreadthCount:420,freshMarginCount:319,alternativePairsVerified:true};
 const row=(c,id,status,role,period,extra={})=>({scope:c.scope,batchId:c.batchId,id,status,role,period,verified:true,...extra});
 const frows=[row(fr,'current',200,'fed_current_month','2026-12'),row(fr,'future1',404,'fed_future_month','2027-01'),row(fr,'future2',404,'fed_future_month','2027-02')];
 const srows=[row(sr,'alternative',200,'sec_alternative_pair','CY2026Q2',{pairVerified:true}),row(sr,'current',404,'sec_revenue_fallback','CY2026Q2',{tag:'SalesRevenueNet'}),row(sr,'prior',404,'sec_revenue_fallback','CY2025Q2',{tag:'SalesRevenueNet'})];
 const call=(readback,requestRows,batchId=readback.batchId)=>assessCollectorReadback({scope:readback.scope,batchId,requestRows,readback});
 const checks=[
 ['FED exact current source and output verified',()=>call(fr,frows).optional===2],
 ['FED historical summary cannot substitute exact linkage',()=>call({...fr,linkage:'HISTORICAL_SUMMARY'},frows).optional===0],
 ['FED missing input readback',()=>call({...fr,inputReadbackVerified:false},frows).optional===0],
 ['FED missing output readback',()=>call({...fr,outputReadbackVerified:false},frows).optional===0],
 ['FED source partial',()=>call({...fr,status:'PARTIAL'},frows).optional===0],
 ['SEC exact fresh coverage verified',()=>call(sr,srows).optional===2],
 ['SEC old merged coverage without fresh proof',()=>call({...sr,freshRevenueCount:undefined,revenueCount:412},srows).optional===0],
 ['SEC issuer membership unavailable',()=>call({...sr,issuerMembershipVerified:false},srows).optional===0],
 ['SEC same-run readback unavailable',()=>call({...sr,metricReadbackVerified:false},srows).optional===0],
 ['SEC alternative pair provenance unavailable',()=>call({...sr,alternativePairsVerified:false},srows).optional===0],
 ['SEC run mismatch',()=>call(sr,srows,'new-run').optional===0],
 ['SEC failed collection',()=>call({...sr,status:'FAIL'},srows).optional===0],
 ['SEC required actual transport failure survives',()=>call(sr,[...srows,row(sr,'eps',503,'sec_required_eps','CY2026Q2')]).resourceState==='failed'],
 ['raw response failures preserved',()=>call(fr,frows).rawVerdict==='failed'&&call(sr,srows).rawVerdict==='failed'],
 ['no receipt or readback mutation',()=>{const before=JSON.stringify([fr,sr,frows,srows]);call(fr,frows);call(sr,srows);return before===JSON.stringify([fr,sr,frows,srows]);}]
 ];
 const results=checks.map(([name,fn])=>({name,pass:fn()}));
 return {total:results.length,pass:results.filter(x=>x.pass).length,fail:results.filter(x=>!x.pass),results};
}

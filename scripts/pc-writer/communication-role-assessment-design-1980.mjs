// DESIGN PROTOTYPE ONLY: not imported by operational Writer, collector, alert or UI.
// Verified exact input adapter is not implemented; do not publish its outputs.
export function assessScope(receipts, context={}){
 // Input is the existing exact, verified receipt projection for ONE scope and batch.
 // Never replace the PC endpoint ledger or classify old ambiguous NETWORK_ERROR as actual network evidence.
 const validScope=['fed_calendar','sec_earnings'].includes(context.scope)&&typeof context.batchId==='string'&&context.batchId.length>0;
 const rows=validScope&&Array.isArray(receipts)?receipts:[];
 let ok=0,failed=0,unknown=0,hard=0,optional=0,unclassified404=0,limited=0;
 const proof=context.proof;
 const proofValid=validScope&&proof&&proof.batchId===context.batchId&&proof.scope===context.scope&&proof.readbackVerified===true;
 const fedReady=proofValid&&context.scope==='fed_calendar'&&typeof proof.currentMonth==='string'&&
  proof.currentMonth===context.currentMonth&&Array.isArray(proof.coveredMonths)&&proof.coveredMonths.includes(context.currentMonth)&&
  Number.isSafeInteger(proof.currentEventCount)&&proof.currentEventCount>0;
 const ratio=(n,d)=>Number.isSafeInteger(n)&&n>=0&&n<=d&&n/d>=0.8;
 const secReady=proofValid&&context.scope==='sec_earnings'&&Number.isSafeInteger(proof.issuerCount)&&proof.issuerCount>=480&&
  ratio(proof.freshEpsCount,proof.issuerCount)&&ratio(proof.freshRevenueCount,proof.issuerCount)&&ratio(proof.freshBreadthCount,proof.issuerCount)&&
  Number.isSafeInteger(proof.freshMarginCount)&&proof.freshMarginCount>0&&proof.freshMarginCount<=proof.issuerCount&&proof.alternativePairsVerified===true;
 let sameFedCurrentOk=false,sameSecAlternativeOk=false,conflicts=0;
 const unique=new Map();
 for(const r of rows){
  // Caller has validated exact request identities, status totals, timestamps and batch linkage.
  // A conflicting duplicated identity is not eligible for an optional exception.
  if(!r||typeof r.id!=='string'||r.scope!==context.scope||r.batchId!==context.batchId||r.verified!==true)continue;
  const old=unique.get(r.id);
  if(old){if(old.status!==r.status||old.role!==r.role||old.period!==r.period)unique.set(r.id,{...old,conflict:true});}
  else unique.set(r.id,r);
 }
 for(const r of unique.values()){
  if(r.conflict)continue;
  if(Number.isInteger(r.status)&&(r.status>=200&&r.status<300||r.status===304)){
   if(r.role==='fed_current_month'&&r.period===context.currentMonth)sameFedCurrentOk=true;
   if(r.role==='sec_alternative_pair'&&r.pairVerified===true)sameSecAlternativeOk=true;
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
   Array.isArray(context.futureMonths)&&context.futureMonths.includes(r.period)&&r.period>context.currentMonth;
  const secOptional=secReady&&sameSecAlternativeOk&&r.role==='sec_revenue_fallback'&&r.tag==='SalesRevenueNet'&&
   Array.isArray(context.frames)&&context.frames.includes(r.period);
  if(fedOptional||secOptional)optional++;else unclassified404++;
 }
 const rawVerdict=failed?'failed':conflicts?'unknown':ok?'normal':'unknown';
 const resourceState=hard||unclassified404?'failed':limited?'rate_limited':unknown||!ok?'unknown':optional?'optional_unavailable':'normal';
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
